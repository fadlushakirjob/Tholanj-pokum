from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from expenses.models import Category
from .models import CategoryBudget, FinancialProfile, Income, MonthlyBudget


class FinancialProfileSerializer(serializers.ModelSerializer):
    """Serializer for user financial settings, notifications, motivation, and streak."""

    spending_budget = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = FinancialProfile
        fields = (
            'id',
            'monthly_salary',
            'salary_receiving_date',
            'monthly_savings_goal',
            'spending_budget',
            'currency',
            'motivation_mode',
            'budget_period',
            'onboarding_completed',
            'browser_notifications_enabled',
            'reminder_time',
            'reminder_frequency',
            'monthly_report_reminder',
            'theme_preference',
            'current_streak',
            'longest_streak',
            'last_streak_date',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'spending_budget',
            'current_streak',
            'longest_streak',
            'last_streak_date',
            'updated_at',
        )

    def validate(self, attrs):
        salary = attrs.get('monthly_salary', getattr(self.instance, 'monthly_salary', Decimal('0.00')))
        goal = attrs.get('monthly_savings_goal', getattr(self.instance, 'monthly_savings_goal', Decimal('0.00')))
        if salary < Decimal('0.00'):
            raise serializers.ValidationError({'monthly_salary': 'Monthly salary cannot be negative.'})
        if goal < Decimal('0.00'):
            raise serializers.ValidationError({'monthly_savings_goal': 'Savings goal cannot be negative.'})
        if salary > Decimal('0.00') and goal > salary:
            raise serializers.ValidationError({
                'monthly_savings_goal': 'Monthly savings goal cannot exceed monthly salary.'
            })
        return attrs


class OnboardingSerializer(serializers.Serializer):
    """Validates and applies initial financial onboarding configuration."""

    monthly_salary = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.00'))
    salary_receiving_date = serializers.IntegerField(min_value=1, max_value=31, default=1)
    monthly_savings_goal = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.00'))
    currency = serializers.CharField(max_length=10, default='INR')
    motivation_mode = serializers.ChoiceField(choices=['gentle', 'normal', 'roast'], default='normal')
    budget_period = serializers.ChoiceField(choices=['calendar_month', 'salary_cycle'], default='calendar_month')

    def validate(self, attrs):
        if attrs['monthly_salary'] > Decimal('0.00') and attrs['monthly_savings_goal'] > attrs['monthly_salary']:
            raise serializers.ValidationError({
                'monthly_savings_goal': 'Savings goal cannot exceed your monthly salary.'
            })
        return attrs


class MonthlyBudgetSerializer(serializers.ModelSerializer):
    """Serializer for monthly budget records (spending_budget is backend-calculated)."""

    class Meta:
        model = MonthlyBudget
        fields = (
            'id',
            'year',
            'month',
            'monthly_salary',
            'savings_target',
            'spending_budget',
            'notes',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'spending_budget', 'created_at', 'updated_at')

    def validate(self, attrs):
        salary = attrs.get('monthly_salary', getattr(self.instance, 'monthly_salary', Decimal('0.00')))
        target = attrs.get('savings_target', getattr(self.instance, 'savings_target', Decimal('0.00')))
        if target > salary and salary > Decimal('0.00'):
            raise serializers.ValidationError({'savings_target': 'Savings target cannot exceed monthly salary.'})
        return attrs


class CategoryBudgetSerializer(serializers.ModelSerializer):
    """Serializer for per-category monthly spending budgets."""

    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    category_icon = serializers.CharField(source='category.icon', read_only=True)

    class Meta:
        model = CategoryBudget
        fields = (
            'id',
            'category',
            'category_name',
            'category_color',
            'category_icon',
            'year',
            'month',
            'amount',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_category(self, category: Category):
        user = self.context['request'].user
        if category.user is not None and category.user_id != user.id:
            raise serializers.ValidationError('You do not have access to this category.')
        return category


class IncomeSerializer(serializers.ModelSerializer):
    """Serializer for user income entries."""

    counts_toward_extra_income = serializers.SerializerMethodField()

    class Meta:
        model = Income
        fields = (
            'id',
            'source',
            'source_type',
            'amount',
            'date',
            'notes',
            'counts_toward_extra_income',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'counts_toward_extra_income', 'created_at', 'updated_at')

    def get_counts_toward_extra_income(self, obj):
        profile = getattr(obj.user, 'financial_profile', None)
        if obj.source_type == 'salary' and profile and profile.monthly_salary > Decimal('0.00'):
            return False
        return True
