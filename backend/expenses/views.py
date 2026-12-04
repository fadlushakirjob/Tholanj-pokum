from decimal import Decimal
import uuid

from django.db import transaction
from django.db.models import Count, Max, Min, Q, Sum
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
import django_filters
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from finance.models import CategoryBudget, FinancialProfile
from finance.services import calculate_budget_summary, get_active_budget_period
from notifications.models import NotificationCategory
from notifications.services import (
    create_notification_once_per_day,
    sync_achievements_and_notifications,
    update_user_streak,
)
from payments.models import Transaction, TransactionStatus, TransactionType
from savings.services import format_money
from .models import Category, Expense, ensure_default_categories
from .serializers import CategorySerializer, ExpenseSerializer

DAILY_EXPENSE_WARNING_LIMIT = Decimal('1000.00')


def evaluate_daily_expense_warning(user, target_date):
    """Return (day_total, warning_message_or_none) when a day's total expenses exceed 1000."""
    day_total = (
        Expense.objects.filter(user=user, date=target_date).aggregate(total=Sum('amount'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'))
    if day_total > DAILY_EXPENSE_WARNING_LIMIT:
        profile = FinancialProfile.objects.filter(user=user).first()
        currency = profile.currency if profile else 'INR'
        warning_msg = (
            f'Daily spending warning: You have spent {format_money(day_total, currency)} '
            f'on {target_date.isoformat()}, which is more than {format_money(DAILY_EXPENSE_WARNING_LIMIT, currency)} per day!'
        )
        return day_total, warning_msg
    return day_total, None


class CategoryViewSet(viewsets.ModelViewSet):
    """List global + custom categories, and create/update/delete user custom categories."""

    serializer_class = CategorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        ensure_default_categories()
        return Category.objects.filter(Q(user__isnull=True) | Q(user=self.request.user)).order_by(
            '-is_default', 'name'
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, is_default=False)

    def perform_update(self, serializer):
        if serializer.instance.is_default or serializer.instance.user_id != self.request.user.id:
            raise PermissionDenied('Default categories cannot be modified.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.is_default or instance.user_id != self.request.user.id:
            raise PermissionDenied('Default categories cannot be deleted.')
        if instance.expenses.exists():
            fallback = Category.objects.filter(user__isnull=True, slug='other').first()
            if fallback:
                instance.expenses.update(category=fallback)
        instance.delete()


class ExpenseFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name='date', lookup_expr='gte')
    date_to = django_filters.DateFilter(field_name='date', lookup_expr='lte')
    min_amount = django_filters.NumberFilter(field_name='amount', lookup_expr='gte')
    max_amount = django_filters.NumberFilter(field_name='amount', lookup_expr='lte')
    category = django_filters.NumberFilter(field_name='category_id')
    payment_method = django_filters.CharFilter(field_name='payment_method')

    class Meta:
        model = Expense
        fields = ['category', 'payment_method', 'date_from', 'date_to', 'min_amount', 'max_amount']


class ExpenseViewSet(viewsets.ModelViewSet):
    """Full CRUD, search, filter, sort, and receipt upload for user expenses."""

    serializer_class = ExpenseSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = ExpenseFilter
    search_fields = ['title', 'notes', 'category__name', 'payment_method']
    ordering_fields = ['date', 'time', 'amount', 'title', 'created_at']
    ordering = ['-date', '-time', '-created_at']

    def get_queryset(self):
        return Expense.objects.filter(user=self.request.user).select_related('category')

    def _sync_transaction_and_alerts(self, expense: Expense):
        Transaction.objects.update_or_create(
            expense=expense,
            defaults={
                'user': expense.user,
                'title': expense.title,
                'amount': expense.amount,
                'category': expense.category,
                'date': expense.date,
                'payment_method': expense.payment_method,
                'status': TransactionStatus.SUCCESS,
                'transaction_type': TransactionType.EXPENSE,
                'reference_id': f'EXP-{expense.id}',
                'notes': expense.notes,
            },
        )

        # Check category budget threshold
        profile = getattr(expense.user, 'financial_profile', None)
        if profile:
            start, end, _, _, target_year, target_month = get_active_budget_period(
                profile, reference_date=expense.date
            )
            cat_budget = CategoryBudget.objects.filter(
                user=expense.user,
                category=expense.category,
                year=target_year,
                month=target_month,
            ).first()
            if cat_budget and cat_budget.amount > Decimal('0.00'):
                cat_spent = (
                    Expense.objects.filter(
                        user=expense.user,
                        category=expense.category,
                        date__range=(start, end),
                    ).aggregate(total=Sum('amount'))['total']
                    or Decimal('0.00')
                )
                pct = (cat_spent / cat_budget.amount) * Decimal('100')
                if pct >= Decimal('100'):
                    create_notification_once_per_day(
                        expense.user,
                        NotificationCategory.OVERSPENDING,
                        f'{expense.category.name} Budget Exceeded',
                        f'You spent {profile.currency} {cat_spent} of your {profile.currency} {cat_budget.amount} {expense.category.name} budget.',
                        {'category_id': expense.category_id},
                    )
                elif pct >= Decimal('80'):
                    create_notification_once_per_day(
                        expense.user,
                        NotificationCategory.BUDGET_WARNING,
                        f'{expense.category.name} Budget Warning ({pct:.0f}%)',
                        f'You have used {pct:.0f}% of your {expense.category.name} budget this month.',
                        {'category_id': expense.category_id},
                    )

        # Daily >1000 expense warning
        day_total, daily_warning = evaluate_daily_expense_warning(expense.user, expense.date)
        if daily_warning:
            create_notification_once_per_day(
                expense.user,
                NotificationCategory.BUDGET_WARNING,
                f'Daily Expense Alert ({expense.date.isoformat()})',
                daily_warning,
                {'date': expense.date.isoformat(), 'day_total': str(day_total)},
            )

        summary = calculate_budget_summary(expense.user)
        if not summary['budget_exceeded']:
            update_user_streak(expense.user)
        sync_achievements_and_notifications(expense.user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        expense = serializer.save(user=request.user)
        self._sync_transaction_and_alerts(expense)
        day_total, daily_warning = evaluate_daily_expense_warning(request.user, expense.date)
        data = dict(self.get_serializer(expense).data)
        data['daily_total'] = str(day_total)
        data['daily_warning'] = daily_warning
        headers = self.get_success_headers(serializer.data)
        return Response(data, status=status.HTTP_201_CREATED, headers=headers)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        expense = serializer.save()
        self._sync_transaction_and_alerts(expense)
        day_total, daily_warning = evaluate_daily_expense_warning(request.user, expense.date)
        data = dict(self.get_serializer(expense).data)
        data['daily_total'] = str(day_total)
        data['daily_warning'] = daily_warning
        return Response(data)

    @action(detail=False, methods=['get'], url_path='today-summary')
    def today_summary(self, request):
        today = timezone.localdate()
        day_total, daily_warning = evaluate_daily_expense_warning(request.user, today)
        return Response({
            'date': today.isoformat(),
            'today_total': str(day_total),
            'limit': str(DAILY_EXPENSE_WARNING_LIMIT),
            'exceeded': daily_warning is not None,
            'warning': daily_warning,
        })

    @action(detail=False, methods=['get'], url_path='statement')
    def statement(self, request):
        """Return an unpaginated, structured expense statement with summary totals and breakdowns."""
        qs = self.filter_queryset(self.get_queryset())
        agg = qs.aggregate(
            total_amount=Sum('amount'),
            total_count=Count('id'),
            highest_amount=Max('amount'),
            period_start=Min('date'),
            period_end=Max('date'),
        )
        total_count = agg['total_count'] or 0
        total_amount = (agg['total_amount'] or Decimal('0.00')).quantize(Decimal('0.01'))
        highest_amount = (agg['highest_amount'] or Decimal('0.00')).quantize(Decimal('0.01'))
        average_amount = (
            (total_amount / total_count).quantize(Decimal('0.01'))
            if total_count > 0
            else Decimal('0.00')
        )

        category_rows = (
            qs.values('category__name', 'category__color')
            .annotate(amount=Sum('amount'), count=Count('id'))
            .order_by('-amount')
        )
        category_breakdown = []
        for row in category_rows:
            cat_amt = (row['amount'] or Decimal('0.00')).quantize(Decimal('0.01'))
            pct = float(((cat_amt / total_amount) * Decimal('100')).quantize(Decimal('0.1'))) if total_amount > 0 else 0.0
            category_breakdown.append({
                'name': row['category__name'] or 'Other',
                'color': row['category__color'] or '#64748b',
                'count': row['count'],
                'amount': str(cat_amt),
                'percent': pct,
            })

        payment_rows = (
            qs.values('payment_method')
            .annotate(amount=Sum('amount'), count=Count('id'))
            .order_by('-amount')
        )
        payment_breakdown = []
        for row in payment_rows:
            pay_amt = (row['amount'] or Decimal('0.00')).quantize(Decimal('0.01'))
            pct = float(((pay_amt / total_amount) * Decimal('100')).quantize(Decimal('0.1'))) if total_amount > 0 else 0.0
            payment_breakdown.append({
                'method': row['payment_method'] or 'other',
                'count': row['count'],
                'amount': str(pay_amt),
                'percent': pct,
            })

        profile = FinancialProfile.objects.filter(user=request.user).first()
        currency = profile.currency if profile else 'INR'
        serialized_expenses = self.get_serializer(qs, many=True).data

        return Response({
            'currency': currency,
            'total_count': total_count,
            'total_amount': str(total_amount),
            'average_amount': str(average_amount),
            'highest_amount': str(highest_amount),
            'period_start': agg['period_start'].isoformat() if agg['period_start'] else None,
            'period_end': agg['period_end'].isoformat() if agg['period_end'] else None,
            'generated_at': timezone.now().isoformat(),
            'category_breakdown': category_breakdown,
            'payment_breakdown': payment_breakdown,
            'expenses': serialized_expenses,
        })
