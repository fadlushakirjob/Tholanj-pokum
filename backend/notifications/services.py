from datetime import timedelta
from decimal import Decimal
import random

from django.utils import timezone

from finance.models import FinancialProfile, MotivationMode
from finance.services import calculate_budget_summary
from .models import Achievement, Notification, NotificationCategory, UserAchievement, ensure_achievements

NOTIFICATION_RETENTION_DAYS = 2


def notification_cutoff():
    """Return the timestamp cutoff older than which notifications automatically vanish."""
    return timezone.now() - timedelta(days=NOTIFICATION_RETENTION_DAYS)


def purge_expired_notifications(user=None):
    """Delete notifications older than 2 days (for a user or globally)."""
    qs = Notification.objects.filter(created_at__lt=notification_cutoff())
    if user is not None:
        qs = qs.filter(user=user)
    deleted_count, _ = qs.delete()
    return deleted_count


MOTIVATION_MESSAGES = {
    MotivationMode.GENTLE: {
        'dashboard': [
            'Every rupee you protect today builds peace of mind for tomorrow.',
            'Small steady steps keep your savings safe and growing.',
            'You are doing great—stay mindful of your daily spending limit.',
        ],
        'overspending': [
            'Spending went above plan today, and that is okay. Let us gently reset tomorrow.',
            'A small pause on non-essentials will bring your budget right back on track.',
        ],
        'milestone': [
            'Wonderful progress! Your consistency is paying off.',
        ],
    },
    MotivationMode.NORMAL: {
        'dashboard': [
            'Stick to your daily limit and protect your monthly savings goal.',
            'Track every expense before it quietly drains your budget.',
            'Discipline today means financial freedom later.',
        ],
        'overspending': [
            'You have exceeded your spending budget. Cut discretionary expenses immediately.',
            'Budget threshold breached—review your top spending categories now.',
        ],
        'milestone': [
            'Milestone reached. Keep maintaining this budget discipline.',
        ],
    },
    MotivationMode.ROAST: {
        'dashboard': [
            'Tholanju pokum potta, try aak!',
            'Salary vannathu save cheyyan alle, tholanju pokan alla!',
            'Money is running faster than you!',
            '₹100 save cheyyan pattiyille? Try aak!',
        ],
        'overspending': [
            'Tholanju pokum potta! Budget okke thalli poyi, stop swiping now!',
            'Money is running faster than you! Put the card down and breathe.',
        ],
        'milestone': [
            'Kollaam mone! Money didn’t tholanju pokum this time!',
        ],
    },
}


def get_motivational_message(mode: str, context_type: str = 'dashboard', seed_index: int | None = None) -> str:
    mode_bucket = MOTIVATION_MESSAGES.get(mode, MOTIVATION_MESSAGES[MotivationMode.NORMAL])
    choices = mode_bucket.get(context_type) or mode_bucket['dashboard']
    if seed_index is not None:
        return choices[seed_index % len(choices)]
    return random.choice(choices)


def create_notification_once_per_day(user, category: str, title: str, message: str, metadata: dict | None = None):
    """Create a notification unless an identical category notification was already sent today."""
    today = timezone.localdate()
    exists = Notification.objects.filter(
        user=user,
        category=category,
        created_at__date=today,
        title=title,
    ).exists()
    if exists:
        return None
    return Notification.objects.create(
        user=user,
        category=category,
        title=title,
        message=message,
        metadata=metadata or {},
    )


def update_user_streak(user, activity_date=None):
    """
    Update savings discipline streak based on user actions (check-in or within-budget expense logging).
    """
    profile, _ = FinancialProfile.objects.get_or_create(user=user)
    today = activity_date or timezone.localdate()

    if profile.last_streak_date == today:
        return profile

    if profile.last_streak_date == today - timedelta(days=1):
        profile.current_streak += 1
    else:
        profile.current_streak = 1

    if profile.current_streak > profile.longest_streak:
        profile.longest_streak = profile.current_streak
    profile.last_streak_date = today
    profile.save(update_fields=['current_streak', 'longest_streak', 'last_streak_date'])
    return profile


def _unlock(user, code: str, snapshot: dict | None = None):
    achievement = Achievement.objects.filter(code=code).first()
    if not achievement:
        return None
    obj, created = UserAchievement.objects.get_or_create(
        user=user,
        achievement=achievement,
        defaults={'progress_snapshot': snapshot or {}},
    )
    if created:
        Notification.objects.create(
            user=user,
            category=NotificationCategory.MILESTONE,
            title=f'Achievement Unlocked: {achievement.name}',
            message=achievement.description,
            metadata={'achievement_code': code},
        )
    return obj if created else None


def sync_achievements_and_notifications(user):
    """Evaluate all user achievements and contextual budget/milestone notifications."""
    from expenses.models import Expense
    from savings.models import CheckInComparisonStatus, SavingsCheckIn

    purge_expired_notifications(user)
    ensure_achievements()
    profile, _ = FinancialProfile.objects.get_or_create(user=user)
    summary = calculate_budget_summary(user)

    expense_count = Expense.objects.filter(user=user).count()
    checkin_qs = SavingsCheckIn.objects.filter(user=user).order_by('-checked_in_at', '-id')
    checkin_count = checkin_qs.count()
    latest_checkin = checkin_qs.first()

    if expense_count >= 1:
        _unlock(user, 'first_expense', {'expense_count': expense_count})

    if checkin_count >= 1:
        _unlock(user, 'first_checkin', {'checkin_count': checkin_count})

    if latest_checkin and latest_checkin.current_amount > Decimal('0.00'):
        _unlock(user, 'savings_starter', {'current_amount': str(latest_checkin.current_amount)})

    if profile.longest_streak >= 7:
        _unlock(user, 'streak_7', {'longest_streak': profile.longest_streak})

    if profile.longest_streak >= 30:
        _unlock(user, 'streak_30', {'longest_streak': profile.longest_streak})

    if expense_count >= 5 and not summary['budget_exceeded'] and summary['available_budget'] > Decimal('0.00'):
        _unlock(user, 'budget_guardian', {'expenses': str(summary['total_expenses'])})

    increased_count = checkin_qs.filter(
        status__in=[CheckInComparisonStatus.INCREASED, CheckInComparisonStatus.GOAL_ACHIEVED]
    ).count()
    if increased_count >= 3:
        _unlock(user, 'savings_champion', {'increased_checkins': increased_count})

    # Savings goal milestones
    savings_target = summary['savings_target']
    current_savings = latest_checkin.current_amount if latest_checkin else Decimal('0.00')
    if savings_target > Decimal('0.00'):
        pct = (current_savings / savings_target) * Decimal('100')
        if pct >= Decimal('25'):
            _unlock(user, 'milestone_25', {'percent': float(pct)})
        if pct >= Decimal('50'):
            _unlock(user, 'milestone_50', {'percent': float(pct)})
        if pct >= Decimal('75'):
            _unlock(user, 'milestone_75', {'percent': float(pct)})
        if pct >= Decimal('100'):
            newly = _unlock(user, 'goal_achiever', {'percent': float(pct)})
            if newly:
                Notification.objects.create(
                    user=user,
                    category=NotificationCategory.GOAL_ACHIEVED,
                    title='GOAL ACHIEVED! 🎉',
                    message=f'You reached your savings target of {profile.currency} {savings_target}!',
                    metadata={'target': str(savings_target), 'current': str(current_savings)},
                )

    # Overspending / high utilization notification
    if summary['budget_exceeded']:
        create_notification_once_per_day(
            user=user,
            category=NotificationCategory.OVERSPENDING,
            title='Budget Exceeded — Tholanju Pokum Alert!',
            message=get_motivational_message(profile.motivation_mode, 'overspending'),
            metadata={'remaining_budget': str(summary['remaining_budget'])},
        )
    elif summary['budget_utilization_percent'] >= 85.0:
        create_notification_once_per_day(
            user=user,
            category=NotificationCategory.BUDGET_WARNING,
            title='Approaching Monthly Budget Limit',
            message=f"You've used {summary['budget_utilization_percent']:.0f}% of your monthly spending budget.",
            metadata={'utilization': summary['budget_utilization_percent']},
        )


def generate_dashboard_notifications(user):
    """Create mid-month and monthly summary reminders when relevant."""
    from savings.models import SavingsCheckIn

    profile, _ = FinancialProfile.objects.get_or_create(user=user)
    today = timezone.localdate()
    summary = calculate_budget_summary(user)
    latest_checkin = SavingsCheckIn.objects.filter(user=user).order_by('-checked_in_at', '-id').first()
    current_savings = latest_checkin.current_amount if latest_checkin else Decimal('0.00')

    # Mid-month reminder on or after 15th if savings < 50% of goal
    if today.day >= 15 and summary['savings_target'] > Decimal('0.00'):
        half_goal = summary['savings_target'] / Decimal('2')
        if current_savings < half_goal:
            already_this_month = Notification.objects.filter(
                user=user,
                category=NotificationCategory.MID_MONTH,
                created_at__year=today.year,
                created_at__month=today.month,
            ).exists()
            if not already_this_month:
                Notification.objects.create(
                    user=user,
                    category=NotificationCategory.MID_MONTH,
                    title='Mid-Month Savings Check',
                    message=(
                        f"We're halfway through the month! You've saved {profile.currency} {current_savings} "
                        f"out of {profile.currency} {summary['savings_target']}. Don't let it tholanju pokum!"
                    ),
                )

    # Monthly summary reminder near end of month (day >= 28) if enabled
    if profile.monthly_report_reminder and today.day >= 28:
        already_summary = Notification.objects.filter(
            user=user,
            category=NotificationCategory.MONTHLY_SUMMARY,
            created_at__year=today.year,
            created_at__month=today.month,
        ).exists()
        if not already_summary:
            Notification.objects.create(
                user=user,
                category=NotificationCategory.MONTHLY_SUMMARY,
                title='Your Monthly Financial Report is Ready',
                message='Review your spending categories, savings change, and budget utilization in Monthly Reports.',
            )
