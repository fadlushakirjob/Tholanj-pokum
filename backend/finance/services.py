import calendar
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from expenses.models import Expense
from .models import BudgetPeriodType, FinancialProfile, Income, IncomeSourceType, MonthlyBudget


def _clamp_day(year: int, month: int, day: int) -> date:
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(max(day, 1), last_day))


def get_active_budget_period(
    profile: FinancialProfile,
    reference_date: date | None = None,
    year: int | None = None,
    month: int | None = None,
):
    """
    Compute the active (period_start, period_end, remaining_days, total_days, target_year, target_month)
    for either calendar_month or salary_cycle budget periods.
    """
    today = reference_date or timezone.localdate()

    if year is not None and month is not None:
        # Explicit month lookup uses that month's boundary
        if profile.budget_period == BudgetPeriodType.SALARY_CYCLE and profile.salary_receiving_date > 1:
            start = _clamp_day(year, month, profile.salary_receiving_date)
            next_month = 1 if month == 12 else month + 1
            next_year = year + 1 if month == 12 else year
            next_salary = _clamp_day(next_year, next_month, profile.salary_receiving_date)
            end = next_salary - timedelta(days=1)
        else:
            start = date(year, month, 1)
            end = date(year, month, calendar.monthrange(year, month)[1])
        total_days = (end - start).days + 1
        if today < start:
            remaining_days = total_days
        elif today > end:
            remaining_days = 0
        else:
            remaining_days = (end - today).days + 1
        return start, end, remaining_days, total_days, year, month

    if profile.budget_period == BudgetPeriodType.SALARY_CYCLE and profile.salary_receiving_date > 1:
        sal_day = profile.salary_receiving_date
        current_month_sal = _clamp_day(today.year, today.month, sal_day)
        if today >= current_month_sal:
            start = current_month_sal
            next_month = 1 if today.month == 12 else today.month + 1
            next_year = today.year + 1 if today.month == 12 else today.year
            end = _clamp_day(next_year, next_month, sal_day) - timedelta(days=1)
        else:
            prev_month = 12 if today.month == 1 else today.month - 1
            prev_year = today.year - 1 if today.month == 1 else today.year
            start = _clamp_day(prev_year, prev_month, sal_day)
            end = current_month_sal - timedelta(days=1)
        target_year, target_month = start.year, start.month
    else:
        start = date(today.year, today.month, 1)
        end = date(today.year, today.month, calendar.monthrange(today.year, today.month)[1])
        target_year, target_month = today.year, today.month

    total_days = (end - start).days + 1
    remaining_days = max(1, (end - today).days + 1) if start <= today <= end else 0
    return start, end, remaining_days, total_days, target_year, target_month


def calculate_budget_summary(user, reference_date: date | None = None, year: int | None = None, month: int | None = None):
    """
    Calculate salary, savings target, spending budget, extra income (without double-counting salary),
    expenses, remaining budget, and safe daily spending limit using Decimal arithmetic.
    """
    profile, _ = FinancialProfile.objects.get_or_create(user=user)
    start, end, remaining_days, total_days, target_year, target_month = get_active_budget_period(
        profile, reference_date=reference_date, year=year, month=month
    )

    monthly_budget = MonthlyBudget.objects.filter(
        user=user, year=target_year, month=target_month
    ).first()

    joined_local = timezone.localtime(user.date_joined).date() if getattr(user, 'date_joined', None) else timezone.localdate()
    is_before_signup_month = (target_year, target_month) < (joined_local.year, joined_local.month)

    if monthly_budget is not None:
        monthly_salary = monthly_budget.monthly_salary.quantize(Decimal('0.01'))
        savings_target = monthly_budget.savings_target.quantize(Decimal('0.01'))
    elif is_before_signup_month:
        monthly_salary = Decimal('0.00')
        savings_target = Decimal('0.00')
    else:
        monthly_salary = profile.monthly_salary.quantize(Decimal('0.01'))
        savings_target = profile.monthly_savings_goal.quantize(Decimal('0.01'))

    spending_budget = (monthly_salary - savings_target).quantize(Decimal('0.01'))

    period_incomes = Income.objects.filter(user=user, date__range=(start, end))
    non_salary_income = (
        period_incomes.exclude(source_type=IncomeSourceType.SALARY).aggregate(total=Sum('amount'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'))
    logged_salary_income = (
        period_incomes.filter(source_type=IncomeSourceType.SALARY).aggregate(total=Sum('amount'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'))

    # Avoid double-counting salary: only count logged salary income if base monthly_salary is 0.
    effective_salary = monthly_salary if monthly_salary > Decimal('0.00') else logged_salary_income
    if monthly_salary == Decimal('0.00') and logged_salary_income > Decimal('0.00'):
        spending_budget = (effective_salary - savings_target).quantize(Decimal('0.01'))

    extra_income = non_salary_income
    total_income = (effective_salary + extra_income).quantize(Decimal('0.01'))
    available_budget = (spending_budget + extra_income).quantize(Decimal('0.01'))

    period_expenses = (
        Expense.objects.filter(user=user, date__range=(start, end)).aggregate(total=Sum('amount'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'))

    remaining_budget = (available_budget - period_expenses).quantize(Decimal('0.01'))

    if remaining_budget <= Decimal('0.00') or remaining_days <= 0:
        daily_spending_limit = Decimal('0.00')
    else:
        daily_spending_limit = (remaining_budget / Decimal(remaining_days)).quantize(Decimal('0.01'))

    budget_exceeded = remaining_budget < Decimal('0.00')
    utilization_percent = (
        float((period_expenses / available_budget * Decimal('100')).quantize(Decimal('0.01')))
        if available_budget > Decimal('0.00')
        else (100.0 if period_expenses > Decimal('0.00') else 0.0)
    )

    return {
        'period_start': start,
        'period_end': end,
        'target_year': target_year,
        'target_month': target_month,
        'total_days': total_days,
        'remaining_days': remaining_days,
        'monthly_salary': effective_salary,
        'extra_income': extra_income,
        'total_income': total_income,
        'savings_target': savings_target,
        'spending_budget': spending_budget,
        'available_budget': available_budget,
        'total_expenses': period_expenses,
        'remaining_budget': remaining_budget,
        'daily_spending_limit': daily_spending_limit,
        'budget_exceeded': budget_exceeded,
        'budget_utilization_percent': utilization_percent,
    }
