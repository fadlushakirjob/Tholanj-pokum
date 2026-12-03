from decimal import Decimal
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class SavingsGoalStatus(models.TextChoices):
    ACTIVE = 'active', 'Active'
    ACHIEVED = 'achieved', 'Achieved'
    PAUSED = 'paused', 'Paused'


class SavingsGoal(models.Model):
    """User-defined savings target for a month or custom milestone."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='savings_goals',
    )
    title = models.CharField(max_length=120, default='Monthly Savings Goal')
    target_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    current_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    target_month = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    target_year = models.PositiveSmallIntegerField()
    is_primary = models.BooleanField(default=True)
    status = models.CharField(
        max_length=20,
        choices=SavingsGoalStatus.choices,
        default=SavingsGoalStatus.ACTIVE,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-target_year', '-target_month', '-created_at']
        indexes = [
            models.Index(fields=['user', 'target_year', 'target_month']),
        ]

    def __str__(self):
        return f'{self.title} ({self.current_amount}/{self.target_amount})'


class CheckInComparisonStatus(models.TextChoices):
    INCREASED = 'increased', 'Increased'
    DECREASED = 'decreased', 'Decreased'
    UNCHANGED = 'unchanged', 'Unchanged'
    DEPLETED = 'depleted', 'Savings Depleted'
    GOAL_ACHIEVED = 'goal_achieved', 'Goal Achieved'


class SavingsCheckIn(models.Model):
    """User-reported savings check-in record for accountability tracking."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='savings_check_ins',
    )
    previous_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    current_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))],
    )
    difference = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    status = models.CharField(
        max_length=24,
        choices=CheckInComparisonStatus.choices,
        default=CheckInComparisonStatus.UNCHANGED,
    )
    headline = models.CharField(max_length=140, blank=True, default='')
    motivation_message = models.TextField(blank=True, default='')
    note = models.TextField(blank=True, default='')
    checked_in_at = models.DateTimeField(default=timezone.now, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-checked_in_at', '-id']
        indexes = [
            models.Index(fields=['user', 'checked_in_at']),
        ]

    def __str__(self):
        return f'{self.user.email}: {self.previous_amount} -> {self.current_amount} ({self.status})'
