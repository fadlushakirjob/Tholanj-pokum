from decimal import Decimal
from django.db.models import Sum
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView


def _parse_int_param(value, name: str, min_val: int, max_val: int, default: int) -> int:
    if value is None or value == '':
        return default
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        raise ValidationError({name: f'Invalid integer for {name}.'})
    if parsed < min_val or parsed > max_val:
        raise ValidationError({name: f'{name} must be between {min_val} and {max_val}.'})
    return parsed

from expenses.models import Expense, ensure_default_categories
from savings.models import SavingsGoal
from .models import CategoryBudget, FinancialProfile, Income, MonthlyBudget
from .serializers import (
    CategoryBudgetSerializer,
    FinancialProfileSerializer,
    IncomeSerializer,
    MonthlyBudgetSerializer,
    OnboardingSerializer,
)
from .services import calculate_budget_summary, get_active_budget_period


class FinancialProfileView(APIView):
    """Retrieve or update the user's financial profile and sync current month budget."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        return Response(FinancialProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        serializer = FinancialProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()

        # Keep active period's MonthlyBudget & primary SavingsGoal synced when salary/goal changes
        if any(k in request.data for k in ('monthly_salary', 'monthly_savings_goal', 'budget_period', 'salary_receiving_date')):
            _, _, _, _, target_year, target_month = get_active_budget_period(profile)
            MonthlyBudget.objects.update_or_create(
                user=request.user,
                year=target_year,
                month=target_month,
                defaults={
                    'monthly_salary': profile.monthly_salary,
                    'savings_target': profile.monthly_savings_goal,
                },
            )
            if profile.monthly_savings_goal > Decimal('0.00'):
                goal = SavingsGoal.objects.filter(
                    user=request.user,
                    target_year=target_year,
                    target_month=target_month,
                    is_primary=True,
                ).first()
                if goal:
                    goal.target_amount = profile.monthly_savings_goal
                    goal.save(update_fields=['target_amount', 'updated_at'])
                else:
                    SavingsGoal.objects.create(
                        user=request.user,
                        title='Monthly Savings Goal',
                        target_amount=profile.monthly_savings_goal,
                        target_month=target_month,
                        target_year=target_year,
                        is_primary=True,
                    )

        return Response(FinancialProfileSerializer(profile).data)


class OnboardingView(APIView):
    """Complete initial financial setup and calculate initial monthly spending budget."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ensure_default_categories()
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        serializer = OnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        profile.monthly_salary = data['monthly_salary']
        profile.salary_receiving_date = data['salary_receiving_date']
        profile.monthly_savings_goal = data['monthly_savings_goal']
        profile.currency = data['currency'].upper()
        profile.motivation_mode = data['motivation_mode']
        profile.budget_period = data['budget_period']
        profile.onboarding_completed = True
        profile.save()

        _, _, _, _, target_year, target_month = get_active_budget_period(profile)
        MonthlyBudget.objects.update_or_create(
            user=request.user,
            year=target_year,
            month=target_month,
            defaults={
                'monthly_salary': profile.monthly_salary,
                'savings_target': profile.monthly_savings_goal,
            },
        )
        if profile.monthly_savings_goal > Decimal('0.00'):
            SavingsGoal.objects.update_or_create(
                user=request.user,
                target_year=target_year,
                target_month=target_month,
                is_primary=True,
                defaults={
                    'title': 'Monthly Savings Goal',
                    'target_amount': profile.monthly_savings_goal,
                },
            )

        return Response(
            {
                'detail': 'Financial onboarding completed.',
                'profile': FinancialProfileSerializer(profile).data,
            },
            status=status.HTTP_200_OK,
        )


class MonthlyBudgetViewSet(viewsets.ModelViewSet):
    """CRUD for monthly budget history and active monthly targets."""

    serializer_class = MonthlyBudgetSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return MonthlyBudget.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        year = serializer.validated_data['year']
        month = serializer.validated_data['month']
        existing = MonthlyBudget.objects.filter(user=self.request.user, year=year, month=month).first()
        if existing:
            for key, val in serializer.validated_data.items():
                setattr(existing, key, val)
            existing.save()
            serializer.instance = existing
        else:
            serializer.save(user=self.request.user)


class CategoryBudgetViewSet(viewsets.ModelViewSet):
    """CRUD and progress summary for per-category monthly budgets."""

    serializer_class = CategoryBudgetSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = CategoryBudget.objects.filter(user=self.request.user).select_related('category')
        year = self.request.query_params.get('year')
        month = self.request.query_params.get('month')
        if year:
            qs = qs.filter(year=_parse_int_param(year, 'year', 2000, 2100, timezone.localdate().year))
        if month:
            qs = qs.filter(month=_parse_int_param(month, 'month', 1, 12, timezone.localdate().month))
        return qs

    def perform_create(self, serializer):
        data = serializer.validated_data
        existing = CategoryBudget.objects.filter(
            user=self.request.user,
            category=data['category'],
            year=data['year'],
            month=data['month'],
        ).first()
        if existing:
            existing.amount = data['amount']
            existing.save()
            serializer.instance = existing
        else:
            serializer.save(user=self.request.user)

    @action(detail=False, methods=['get'])
    def summary(self, request):
        ensure_default_categories()
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        today = timezone.localdate()
        year = _parse_int_param(request.query_params.get('year'), 'year', 2000, 2100, today.year)
        month = _parse_int_param(request.query_params.get('month'), 'month', 1, 12, today.month)

        start, end, _, _, target_year, target_month = get_active_budget_period(
            profile, year=year, month=month
        )
        budget_summary = calculate_budget_summary(request.user, year=target_year, month=target_month)

        cat_budgets = CategoryBudget.objects.filter(
            user=request.user, year=target_year, month=target_month
        ).select_related('category')

        spent_by_cat = {
            row['category_id']: (row['total'] or Decimal('0.00')).quantize(Decimal('0.01'))
            for row in Expense.objects.filter(
                user=request.user, date__range=(start, end)
            ).values('category_id').annotate(total=Sum('amount'))
        }

        items = []
        for cb in cat_budgets:
            spent = spent_by_cat.get(cb.category_id, Decimal('0.00'))
            remaining = (cb.amount - spent).quantize(Decimal('0.01'))
            pct = float((spent / cb.amount * Decimal('100')).quantize(Decimal('0.01'))) if cb.amount > 0 else 0.0
            items.append({
                'id': cb.id,
                'category': cb.category_id,
                'category_name': cb.category.name,
                'category_color': cb.category.color,
                'category_icon': cb.category.icon,
                'year': cb.year,
                'month': cb.month,
                'budget_amount': str(cb.amount),
                'spent_amount': str(spent),
                'remaining_amount': str(remaining),
                'percent_used': pct,
                'status': 'exceeded' if pct >= 100 else ('warning' if pct >= 80 else 'healthy'),
            })

        return Response({
            'year': target_year,
            'month': target_month,
            'overview': {k: str(v) if isinstance(v, Decimal) else v for k, v in budget_summary.items()},
            'category_budgets': items,
        })


class IncomeViewSet(viewsets.ModelViewSet):
    """CRUD for additional income entries with filtering and period totals."""

    serializer_class = IncomeSerializer
    permission_classes = [permissions.IsAuthenticated]
    search_fields = ['source', 'notes']
    ordering_fields = ['date', 'amount', 'created_at']

    def get_queryset(self):
        qs = Income.objects.filter(user=self.request.user)
        source_type = self.request.query_params.get('source_type')
        year = self.request.query_params.get('year')
        month = self.request.query_params.get('month')
        if source_type:
            qs = qs.filter(source_type=source_type)
        if year:
            qs = qs.filter(date__year=_parse_int_param(year, 'year', 2000, 2100, timezone.localdate().year))
        if month:
            qs = qs.filter(date__month=_parse_int_param(month, 'month', 1, 12, timezone.localdate().month))
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
