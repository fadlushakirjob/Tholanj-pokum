from django.conf import settings
from django.db import models


class NotificationCategory(models.TextChoices):
    OVERSPENDING = 'overspending', 'Overspending'
    MID_MONTH = 'mid_month', 'Mid-Month Reminder'
    MILESTONE = 'milestone', 'Savings Milestone'
    GOAL_ACHIEVED = 'goal_achieved', 'Goal Achieved'
    MONTHLY_SUMMARY = 'monthly_summary', 'Monthly Summary'
    SAVINGS_DECREASE = 'savings_decrease', 'Savings Decrease'
    BUDGET_WARNING = 'budget_warning', 'Budget Warning'
    REMINDER = 'reminder', 'Savings Reminder'


class Notification(models.Model):
    """Contextual user notifications for budget limits, milestones, and accountability."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    title = models.CharField(max_length=140)
    message = models.TextField()
    category = models.CharField(
        max_length=24,
        choices=NotificationCategory.choices,
        default=NotificationCategory.REMINDER,
    )
    is_read = models.BooleanField(default=False, db_index=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read']),
        ]

    def __str__(self):
        return f'{self.user.email}: {self.title}'


ACHIEVEMENT_CATALOG = [
    {
        'code': 'first_expense',
        'name': 'First Expense',
        'description': 'Logged your very first expense in Tholanju Pokum.',
        'icon': 'Receipt',
        'milestone_percent': None,
        'badge_color': '#38bdf8',
    },
    {
        'code': 'first_checkin',
        'name': 'First Check-in',
        'description': 'Completed your first savings accountability check-in.',
        'icon': 'CheckCircle2',
        'milestone_percent': None,
        'badge_color': '#10b981',
    },
    {
        'code': 'savings_starter',
        'name': 'Savings Starter',
        'description': 'Reported positive savings for the first time.',
        'icon': 'PiggyBank',
        'milestone_percent': None,
        'badge_color': '#84cc16',
    },
    {
        'code': 'milestone_25',
        'name': '25% Milestone',
        'description': 'Reached 25% of your monthly savings goal.',
        'icon': 'TrendingUp',
        'milestone_percent': 25,
        'badge_color': '#34d399',
    },
    {
        'code': 'milestone_50',
        'name': '50% Milestone',
        'description': 'Halfway there! Reached 50% of your monthly savings goal.',
        'icon': 'Flame',
        'milestone_percent': 50,
        'badge_color': '#a3e635',
    },
    {
        'code': 'milestone_75',
        'name': '75% Milestone',
        'description': '75% saved! Keep protecting your money from disappearing.',
        'icon': 'ShieldCheck',
        'milestone_percent': 75,
        'badge_color': '#10b981',
    },
    {
        'code': 'streak_7',
        'name': '7-Day Discipline',
        'description': 'Maintained a 7-day savings discipline streak.',
        'icon': 'CalendarCheck',
        'milestone_percent': None,
        'badge_color': '#f59e0b',
    },
    {
        'code': 'streak_30',
        'name': '30-Day Discipline',
        'description': 'Maintained an unstoppable 30-day savings discipline streak.',
        'icon': 'Crown',
        'milestone_percent': None,
        'badge_color': '#eab308',
    },
    {
        'code': 'budget_guardian',
        'name': 'Budget Guardian',
        'description': 'Kept spending within your monthly budget across tracked expenses.',
        'icon': 'Shield',
        'milestone_percent': None,
        'badge_color': '#6366f1',
    },
    {
        'code': 'savings_champion',
        'name': 'Savings Champion',
        'description': 'Increased your savings across 3 or more check-ins.',
        'icon': 'Trophy',
        'milestone_percent': None,
        'badge_color': '#10b981',
    },
    {
        'code': 'goal_achiever',
        'name': 'Goal Achiever',
        'description': 'Reached 100% of your monthly savings target!',
        'icon': 'Sparkles',
        'milestone_percent': 100,
        'badge_color': '#bef264',
    },
]


class Achievement(models.Model):
    """Catalog of unlockable savings & budgeting achievements."""

    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=100)
    description = models.TextField()
    icon = models.CharField(max_length=40, default='Award')
    milestone_percent = models.PositiveSmallIntegerField(null=True, blank=True)
    badge_color = models.CharField(max_length=20, default='#10b981')

    class Meta:
        ordering = ['id']

    def __str__(self):
        return self.name


def ensure_achievements():
    """Seed or update the achievement catalog."""
    for item in ACHIEVEMENT_CATALOG:
        Achievement.objects.update_or_create(
            code=item['code'],
            defaults={
                'name': item['name'],
                'description': item['description'],
                'icon': item['icon'],
                'milestone_percent': item['milestone_percent'],
                'badge_color': item['badge_color'],
            },
        )


class UserAchievement(models.Model):
    """Achievements unlocked by a specific user."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='user_achievements',
    )
    achievement = models.ForeignKey(
        Achievement,
        on_delete=models.CASCADE,
        related_name='unlocked_by',
    )
    unlocked_at = models.DateTimeField(auto_now_add=True)
    progress_snapshot = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-unlocked_at']
        constraints = [
            models.UniqueConstraint(fields=['user', 'achievement'], name='unique_user_achievement')
        ]

    def __str__(self):
        return f'{self.user.email} unlocked {self.achievement.name}'
