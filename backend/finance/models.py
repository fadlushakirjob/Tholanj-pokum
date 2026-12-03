from decimal import Decimal
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class MotivationMode(models.TextChoices):
    GENTLE = 'gentle', 'Gentle Mode'
    NORMAL = 'normal', 'Normal Mode'
    ROAST = 'roast', 'Roast Mode'


class BudgetPeriodType(models.TextChoices):
    CALENDAR_MONTH = 'calendar_month', 'Calendar Month'
    SALARY_CYCLE = 'salary_cycle', 'Salary Cycle'


class ReminderFrequency(models.TextChoices):
    DAILY = 'daily', 'Daily'
    EVERY_3_DAYS = 'every_3_days', 'Every 3 Days'
    WEEKLY = 'weekly', 'Weekly'


class ThemePreference(models.TextChoices):
    DARK = 'dark', 'Dark Mode'
    LIGHT = 'light', 'Light Mode'
    SYSTEM = 'system', 'System Theme'


class FinancialProfile(models.Model):
    """Stores user's core financial configuration, notification preferences, and streak state."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='financial_profile',
    )
    monthly_salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    salary_receiving_date = models.PositiveSmallIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(31)],
    )
    monthly_savings_goal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    currency = models.CharField(max_length=10, default='INR')
    motivation_mode = models.CharField(
        max_length=16,
        choices=MotivationMode.choices,
        default=MotivationMode.NORMAL,
    )
    budget_period = models.CharField(
        max_length=20,
        choices=BudgetPeriodType.choices,
        default=BudgetPeriodType.CALENDAR_MONTH,
    )
    onboarding_completed = models.BooleanField(default=False)

    # Notification & UI preferences
    browser_notifications_enabled = models.BooleanField(default=False)
    reminder_time = models.TimeField(default='20:00:00')
    reminder_frequency = models.CharField(
        max_length=20,
        choices=ReminderFrequency.choices,
        default=ReminderFrequency.DAILY,
    )
    monthly_report_reminder = models.BooleanField(default=True)
    theme_preference = models.CharField(
        max_length=16,
        choices=ThemePreference.choices,
        default=ThemePreference.LIGHT,
    )

    # Savings discipline streak
    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)
    last_streak_date = models.DateField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def spending_budget(self) -> Decimal:
        """Backend-computed monthly spending budget: Salary - Savings Target."""
        return (self.monthly_salary - self.monthly_savings_goal).quantize(Decimal('0.01'))

    def __str__(self):
        return f'FinancialProfile({self.user.email})'


class MonthlyBudget(models.Model):
    """Historical and active monthly budget snapshots per user."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='monthly_budgets',
    )
    year = models.PositiveSmallIntegerField()
    month = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    monthly_salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    savings_target = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    spending_budget = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-year', '-month']
        constraints = [
            models.UniqueConstraint(fields=['user', 'year', 'month'], name='unique_user_monthly_budget')
        ]
        indexes = [
            models.Index(fields=['user', 'year', 'month']),
        ]

    def save(self, *args, **kwargs):
        self.spending_budget = (self.monthly_salary - self.savings_target).quantize(Decimal('0.01'))
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.user.email} - {self.year}-{self.month:02d}'


class CategoryBudget(models.Model):
    """Per-category monthly spending limit."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='category_budgets',
    )
    category = models.ForeignKey(
        'expenses.Category',
        on_delete=models.CASCADE,
        related_name='category_budgets',
    )
    year = models.PositiveSmallIntegerField()
    month = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['category__name']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'category', 'year', 'month'],
                name='unique_user_category_budget_month',
            )
        ]
        indexes = [
            models.Index(fields=['user', 'year', 'month']),
        ]

    def __str__(self):
        return f'{self.user.email} | {self.category.name} ({self.year}-{self.month:02d}): {self.amount}'


class IncomeSourceType(models.TextChoices):
    SALARY = 'salary', 'Salary'
    FREELANCE = 'freelance', 'Freelance'
    BONUS = 'bonus', 'Bonus'
    INVESTMENT = 'investment', 'Investment'
    OTHER = 'other', 'Other'


class Income(models.Model):
    """Additional or explicit income records."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='incomes',
    )
    source = models.CharField(max_length=120)
    source_type = models.CharField(
        max_length=20,
        choices=IncomeSourceType.choices,
        default=IncomeSourceType.FREELANCE,
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    date = models.DateField(db_index=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
        ]

    def __str__(self):
        return f'{self.source} ({self.amount}) on {self.date}'
