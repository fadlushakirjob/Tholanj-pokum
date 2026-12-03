from decimal import Decimal
import uuid

from django.db import transaction
from django.db.models import Q, Sum
from django_filters.rest_framework import DjangoFilterBackend
import django_filters
from rest_framework import filters, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from finance.models import CategoryBudget
from finance.services import calculate_budget_summary, get_active_budget_period
from notifications.models import NotificationCategory
from notifications.services import (
    create_notification_once_per_day,
    sync_achievements_and_notifications,
    update_user_streak,
)
from payments.models import Transaction, TransactionStatus, TransactionType
from .models import Category, Expense, ensure_default_categories
from .serializers import CategorySerializer, ExpenseSerializer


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

        summary = calculate_budget_summary(expense.user)
        if not summary['budget_exceeded']:
            update_user_streak(expense.user)
        sync_achievements_and_notifications(expense.user)

    @transaction.atomic
    def perform_create(self, serializer):
        expense = serializer.save(user=self.request.user)
        self._sync_transaction_and_alerts(expense)

    @transaction.atomic
    def perform_update(self, serializer):
        expense = serializer.save()
        self._sync_transaction_and_alerts(expense)
