import calendar
import csv
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, Sum
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView


def _parse_year_month(request):
    today = timezone.localdate()
    raw_year = request.query_params.get('year')
    raw_month = request.query_params.get('month')
    try:
        year = int(raw_year) if raw_year not in (None, '') else today.year
        month = int(raw_month) if raw_month not in (None, '') else today.month
    except (TypeError, ValueError):
        raise ValidationError({'detail': 'year and month must be valid integers.'})
    if year < 2000 or year > 2100 or month < 1 or month > 12:
        raise ValidationError({'detail': 'year must be 2000–2100 and month must be 1–12.'})
    return year, month

from expenses.models import Expense
from expenses.views import evaluate_daily_expense_warning
from finance.models import FinancialProfile, Income, IncomeSourceType
from finance.services import calculate_budget_summary, get_active_budget_period
from notifications.models import Notification
from notifications.services import (
    generate_dashboard_notifications,
    get_motivational_message,
    notification_cutoff,
    purge_expired_notifications,
    sync_achievements_and_notifications,
)
from savings.models import SavingsCheckIn
from savings.serializers import SavingsCheckInSerializer


def _resolve_date_range(period: str, start_str: str | None, end_str: str | None):
    today = timezone.localdate()
    if period == 'week':
        return today - timedelta(days=6), today
    if period == 'prev_month':
        prev_month = 12 if today.month == 1 else today.month - 1
        prev_year = today.year - 1 if today.month == 1 else today.year
        last_day = calendar.monthrange(prev_year, prev_month)[1]
        return date(prev_year, prev_month, 1), date(prev_year, prev_month, last_day)
    if period == '3m':
        start = (today.replace(day=1) - timedelta(days=62)).replace(day=1)
        return start, today
    if period == '6m':
        start = (today.replace(day=1) - timedelta(days=155)).replace(day=1)
        return start, today
    if period == 'custom' and start_str and end_str:
        try:
            s = date.fromisoformat(start_str)
            e = date.fromisoformat(end_str)
            if s <= e:
                return s, e
        except ValueError:
            pass
    # Default: active month
    return date(today.year, today.month, 1), date(today.year, today.month, calendar.monthrange(today.year, today.month)[1])


class DashboardView(APIView):
    """Comprehensive backend-calculated dashboard payload."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        profile, _ = FinancialProfile.objects.get_or_create(user=user)
        generate_dashboard_notifications(user)
        sync_achievements_and_notifications(user)

        today = timezone.localdate()
        summary = calculate_budget_summary(user, reference_date=today)
        start = summary['period_start']
        end = summary['period_end']

        today_expenses = (
            Expense.objects.filter(user=user, date=today).aggregate(total=Sum('amount'))['total']
            or Decimal('0.00')
        ).quantize(Decimal('0.01'))

        week_start = today - timedelta(days=6)
        weekly_expenses = (
            Expense.objects.filter(user=user, date__range=(week_start, today)).aggregate(total=Sum('amount'))['total']
            or Decimal('0.00')
        ).quantize(Decimal('0.01'))

        recent_expenses = Expense.objects.filter(user=user).select_related('category')[:8]
        recent_transactions = [
            {
                'id': exp.id,
                'title': exp.title,
                'amount': str(exp.amount),
                'category_id': exp.category_id,
                'category_name': exp.category.name,
                'category_color': exp.category.color,
                'category_icon': exp.category.icon,
                'date': exp.date.isoformat(),
                'time': exp.time.strftime('%H:%M') if exp.time else '',
                'payment_method': exp.payment_method,
            }
            for exp in recent_expenses
        ]

        cat_rows = (
            Expense.objects.filter(user=user, date__range=(start, end))
            .values('category_id', 'category__name', 'category__color', 'category__icon')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('-total')
        )
        category_spending = [
            {
                'category_id': row['category_id'],
                'name': row['category__name'],
                'color': row['category__color'],
                'icon': row['category__icon'],
                'amount': float(row['total'] or Decimal('0.00')),
                'count': row['count'],
            }
            for row in cat_rows
        ]

        # Daily spending series across active period up to min(today, end)
        daily_map = {
            row['date']: float(row['total'] or Decimal('0.00'))
            for row in Expense.objects.filter(user=user, date__range=(start, end))
            .values('date')
            .annotate(total=Sum('amount'))
        }
        monthly_spending_chart = []
        cursor = start
        cumulative = 0.0
        chart_end = min(today, end)
        while cursor <= chart_end:
            amt = daily_map.get(cursor, 0.0)
            cumulative = round(cumulative + amt, 2)
            monthly_spending_chart.append({
                'date': cursor.strftime('%d %b'),
                'iso_date': cursor.isoformat(),
                'spent': amt,
                'cumulative': cumulative,
                'budget_pace': float(summary['available_budget']),
            })
            cursor += timedelta(days=1)

        latest_checkin = SavingsCheckIn.objects.filter(user=user).order_by('-checked_in_at', '-id').first()
        current_savings = latest_checkin.current_amount if latest_checkin else Decimal('0.00')
        savings_target = summary['savings_target']
        savings_progress_pct = (
            float(min(Decimal('100.00'), (current_savings / savings_target * Decimal('100')).quantize(Decimal('0.01'))))
            if savings_target > Decimal('0.00')
            else 0.0
        )
        checked_in_today = bool(latest_checkin and timezone.localtime(latest_checkin.checked_in_at).date() == today)

        checkins = SavingsCheckIn.objects.filter(user=user).order_by('checked_in_at', 'id')[:30]
        savings_progress_chart = [
            {
                'date': timezone.localtime(ci.checked_in_at).strftime('%d %b'),
                'amount': float(ci.current_amount),
                'target': float(savings_target),
            }
            for ci in checkins
        ]

        context_type = 'overspending' if summary['budget_exceeded'] else 'dashboard'
        motivational_message = get_motivational_message(profile.motivation_mode, context_type)

        purge_expired_notifications(user)
        unread_count = Notification.objects.filter(
            user=user,
            is_read=False,
            created_at__gte=notification_cutoff(),
        ).count()
        _, daily_expense_warning = evaluate_daily_expense_warning(user, today)

        return Response({
            'profile': {
                'currency': profile.currency,
                'motivation_mode': profile.motivation_mode,
                'budget_period': profile.budget_period,
                'onboarding_completed': profile.onboarding_completed,
                'current_streak': profile.current_streak,
                'longest_streak': profile.longest_streak,
                'salary_receiving_date': profile.salary_receiving_date,
            },
            'summary': {
                'period_start': start.isoformat(),
                'period_end': end.isoformat(),
                'monthly_salary': str(summary['monthly_salary']),
                'extra_income': str(summary['extra_income']),
                'total_income': str(summary['total_income']),
                'savings_target': str(summary['savings_target']),
                'spending_budget': str(summary['spending_budget']),
                'available_budget': str(summary['available_budget']),
                'total_expenses': str(summary['total_expenses']),
                'remaining_budget': str(summary['remaining_budget']),
                'daily_spending_limit': str(summary['daily_spending_limit']),
                'remaining_days': summary['remaining_days'],
                'total_days': summary['total_days'],
                'budget_exceeded': summary['budget_exceeded'],
                'budget_utilization_percent': summary['budget_utilization_percent'],
                'today_expenses': str(today_expenses),
                'weekly_expenses': str(weekly_expenses),
                'daily_expense_warning': daily_expense_warning,
            },
            'savings': {
                'current_reported_savings': str(current_savings),
                'savings_target': str(savings_target),
                'remaining_to_goal': str(max(Decimal('0.00'), savings_target - current_savings)),
                'progress_percent': savings_progress_pct,
                'has_checked_in': latest_checkin is not None,
                'checked_in_today': checked_in_today,
                'should_prompt_checkin': not checked_in_today and profile.onboarding_completed,
                'latest_checkin': SavingsCheckInSerializer(latest_checkin).data if latest_checkin else None,
            },
            'recent_transactions': recent_transactions,
            'category_spending': category_spending,
            'monthly_spending_chart': monthly_spending_chart,
            'savings_progress_chart': savings_progress_chart,
            'motivational_message': motivational_message,
            'unread_notifications_count': unread_count,
        })


class AnalyticsOverviewView(APIView):
    """Multi-chart analytics powered by real user expense, income, and savings data."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        profile, _ = FinancialProfile.objects.get_or_create(user=user)
        period = request.query_params.get('period', 'month')
        start_str = request.query_params.get('start_date')
        end_str = request.query_params.get('end_date')
        start, end = _resolve_date_range(period, start_str, end_str)

        expenses_qs = Expense.objects.filter(user=user, date__range=(start, end)).select_related('category')
        incomes_qs = Income.objects.filter(user=user, date__range=(start, end))

        # 1. Daily spending chart
        daily_totals = {
            row['date']: float(row['total'] or Decimal('0.00'))
            for row in expenses_qs.values('date').annotate(total=Sum('amount'))
        }
        daily_spending = []
        cursor = start
        while cursor <= end:
            daily_spending.append({
                'date': cursor.strftime('%d %b'),
                'iso_date': cursor.isoformat(),
                'amount': daily_totals.get(cursor, 0.0),
            })
            cursor += timedelta(days=1)

        # 2. Category pie chart
        cat_rows = (
            expenses_qs.values('category__name', 'category__color')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('-total')
        )
        category_pie = [
            {
                'name': r['category__name'],
                'color': r['category__color'],
                'value': float(r['total'] or Decimal('0.00')),
                'count': r['count'],
            }
            for r in cat_rows
        ]

        # 3. Monthly spending + Income vs Expense (last 6 months or across selected window)
        today = timezone.localdate()
        monthly_buckets = []
        for offset in range(5, -1, -1):
            m_idx = (today.month - offset - 1) % 12 + 1
            y_idx = today.year + ((today.month - offset - 1) // 12)
            m_start = date(y_idx, m_idx, 1)
            m_end = date(y_idx, m_idx, calendar.monthrange(y_idx, m_idx)[1])
            m_summary = calculate_budget_summary(user, year=y_idx, month=m_idx)
            monthly_buckets.append({
                'month': m_start.strftime('%b %Y'),
                'short_month': m_start.strftime('%b'),
                'income': float(m_summary['total_income']),
                'expenses': float(m_summary['total_expenses']),
                'budget': float(m_summary['available_budget']),
                'savings_target': float(m_summary['savings_target']),
            })

        # 4. Savings check-in history chart (strictly within selected range)
        checkins = SavingsCheckIn.objects.filter(
            user=user, checked_in_at__date__range=(start, end)
        ).order_by('checked_in_at', 'id')
        savings_history = [
            {
                'date': timezone.localtime(ci.checked_in_at).strftime('%d %b'),
                'amount': float(ci.current_amount),
                'difference': float(ci.difference),
                'target': float(profile.monthly_savings_goal),
                'status': ci.status,
            }
            for ci in checkins
        ]

        # 5. Monthly comparison (current vs previous month)
        curr_summary = calculate_budget_summary(user, year=today.year, month=today.month)
        prev_m = 12 if today.month == 1 else today.month - 1
        prev_y = today.year - 1 if today.month == 1 else today.year
        prev_summary = calculate_budget_summary(user, year=prev_y, month=prev_m)
        monthly_comparison = [
            {
                'metric': 'Income',
                'current': float(curr_summary['total_income']),
                'previous': float(prev_summary['total_income']),
            },
            {
                'metric': 'Expenses',
                'current': float(curr_summary['total_expenses']),
                'previous': float(prev_summary['total_expenses']),
            },
            {
                'metric': 'Spending Budget',
                'current': float(curr_summary['available_budget']),
                'previous': float(prev_summary['available_budget']),
            },
            {
                'metric': 'Savings Goal',
                'current': float(curr_summary['savings_target']),
                'previous': float(prev_summary['savings_target']),
            },
        ]

        total_period_expenses = (
            expenses_qs.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        ).quantize(Decimal('0.01'))
        total_period_extra_income = (
            incomes_qs.exclude(source_type=IncomeSourceType.SALARY).aggregate(total=Sum('amount'))['total']
            or Decimal('0.00')
        ).quantize(Decimal('0.01'))

        return Response({
            'period': period,
            'start_date': start.isoformat(),
            'end_date': end.isoformat(),
            'currency': profile.currency,
            'totals': {
                'expenses': str(total_period_expenses),
                'extra_income': str(total_period_extra_income),
                'transaction_count': expenses_qs.count(),
            },
            'daily_spending': daily_spending,
            'monthly_spending': monthly_buckets,
            'category_pie': category_pie,
            'savings_history': savings_history,
            'income_vs_expense': monthly_buckets,
            'monthly_comparison': monthly_comparison,
        })


class MonthlyReportView(APIView):
    """Generate comprehensive month-end financial report."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        profile, _ = FinancialProfile.objects.get_or_create(user=user)
        today = timezone.localdate()
        year, month = _parse_year_month(request)

        summary = calculate_budget_summary(user, year=year, month=month)
        start, end = summary['period_start'], summary['period_end']
        expenses_qs = Expense.objects.filter(user=user, date__range=(start, end)).select_related('category')

        # Category breakdown
        cat_rows = (
            expenses_qs.values('category__name', 'category__color')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('-total')
        )
        total_exp = summary['total_expenses']
        category_breakdown = [
            {
                'name': r['category__name'],
                'color': r['category__color'],
                'amount': str((r['total'] or Decimal('0.00')).quantize(Decimal('0.01'))),
                'count': r['count'],
                'percent': float(
                    ((r['total'] or Decimal('0.00')) / total_exp * Decimal('100')).quantize(Decimal('0.01'))
                ) if total_exp > Decimal('0.00') else 0.0,
            }
            for r in cat_rows
        ]

        most_expensive_category = category_breakdown[0] if category_breakdown else None

        freq_row = (
            expenses_qs.values('title')
            .annotate(count=Count('id'), total=Sum('amount'))
            .order_by('-count', '-total')
            .first()
        )
        most_frequent_expense = (
            {
                'title': freq_row['title'],
                'count': freq_row['count'],
                'total_amount': str((freq_row['total'] or Decimal('0.00')).quantize(Decimal('0.01'))),
            }
            if freq_row
            else None
        )

        # Average daily spending across elapsed days in the selected month/period
        if year == today.year and month == today.month:
            elapsed_days = max(1, (min(today, end) - start).days + 1)
        else:
            elapsed_days = max(1, (end - start).days + 1)
        average_daily_spending = (total_exp / Decimal(elapsed_days)).quantize(Decimal('0.01'))

        # Reported savings in selected month (latest check-in up to period end)
        month_checkins = SavingsCheckIn.objects.filter(
            user=user, checked_in_at__date__range=(start, end)
        ).order_by('checked_in_at', 'id')
        latest_in_month = month_checkins.last() or SavingsCheckIn.objects.filter(
            user=user, checked_in_at__date__lte=end
        ).order_by('-checked_in_at', '-id').first()
        first_in_month = month_checkins.first()

        current_reported_savings = latest_in_month.current_amount if latest_in_month else Decimal('0.00')
        savings_goal = summary['savings_target']
        savings_completion_pct = (
            float(min(Decimal('100.00'), (current_reported_savings / savings_goal * Decimal('100')).quantize(Decimal('0.01'))))
            if savings_goal > Decimal('0.00')
            else 0.0
        )

        # Previous month comparison
        prev_month = 12 if month == 1 else month - 1
        prev_year = year - 1 if month == 1 else year
        prev_summary = calculate_budget_summary(user, year=prev_year, month=prev_month)
        prev_end = prev_summary['period_end']
        prev_checkin = SavingsCheckIn.objects.filter(
            user=user, checked_in_at__date__lte=prev_end
        ).order_by('-checked_in_at', '-id').first()
        prev_savings = prev_checkin.current_amount if prev_checkin else Decimal('0.00')

        savings_change = (current_reported_savings - prev_savings).quantize(Decimal('0.01'))
        if first_in_month and latest_in_month and prev_checkin is None:
            savings_change = (latest_in_month.current_amount - first_in_month.previous_amount).quantize(Decimal('0.01'))

        prev_exp = prev_summary['total_expenses']
        if prev_exp > Decimal('0.00'):
            expense_change_pct = float(((total_exp - prev_exp) / prev_exp * Decimal('100')).quantize(Decimal('0.01')))
        else:
            expense_change_pct = 100.0 if total_exp > Decimal('0.00') else 0.0

        return Response({
            'year': year,
            'month': month,
            'month_label': date(year, month, 1).strftime('%B %Y'),
            'period_start': start.isoformat(),
            'period_end': end.isoformat(),
            'currency': profile.currency,
            'monthly_income': str(summary['total_income']),
            'salary': str(summary['monthly_salary']),
            'extra_income': str(summary['extra_income']),
            'expenses': str(total_exp),
            'spending_budget': str(summary['available_budget']),
            'remaining_budget': str(summary['remaining_budget']),
            'budget_utilization_percent': summary['budget_utilization_percent'],
            'savings_goal': str(savings_goal),
            'current_reported_savings': str(current_reported_savings),
            'savings_goal_completion_percent': savings_completion_pct,
            'savings_change': str(savings_change),
            'most_expensive_category': most_expensive_category,
            'most_frequent_expense': most_frequent_expense,
            'average_daily_spending': str(average_daily_spending),
            'expense_count': expenses_qs.count(),
            'previous_month': {
                'year': prev_year,
                'month': prev_month,
                'income': str(prev_summary['total_income']),
                'expenses': str(prev_exp),
                'reported_savings': str(prev_savings),
                'expense_change_percent': expense_change_pct,
            },
            'category_breakdown': category_breakdown,
        })


class MonthlyReportExportView(APIView):
    """Export month-end financial report and itemized expenses as CSV."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        year, month = _parse_year_month(request)
        summary = calculate_budget_summary(user, year=year, month=month)
        start, end = summary['period_start'], summary['period_end']

        latest_checkin = SavingsCheckIn.objects.filter(
            user=user, checked_in_at__date__lte=end
        ).order_by('-checked_in_at', '-id').first()
        reported_savings = latest_checkin.current_amount if latest_checkin else Decimal('0.00')

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="tholanju_pokum_report_{year}_{month:02d}.csv"'

        writer = csv.writer(response)
        writer.writerow(['Tholanju Pokum — Monthly Financial Report', f'{year}-{month:02d}'])
        writer.writerow(['Period', f'{start.isoformat()} to {end.isoformat()}'])
        writer.writerow(['Monthly Salary', str(summary['monthly_salary'])])
        writer.writerow(['Extra Income', str(summary['extra_income'])])
        writer.writerow(['Total Income', str(summary['total_income'])])
        writer.writerow(['Savings Goal', str(summary['savings_target'])])
        writer.writerow(['Available Spending Budget', str(summary['available_budget'])])
        writer.writerow(['Total Expenses', str(summary['total_expenses'])])
        writer.writerow(['Remaining Budget', str(summary['remaining_budget'])])
        writer.writerow(['Current Reported Savings', str(reported_savings)])
        writer.writerow([])
        writer.writerow(['Date', 'Title', 'Category', 'Amount', 'Payment Method', 'Notes'])

        expenses = Expense.objects.filter(user=user, date__range=(start, end)).select_related('category')
        for exp in expenses:
            writer.writerow([
                exp.date.isoformat(),
                exp.title,
                exp.category.name,
                str(exp.amount),
                exp.payment_method,
                exp.notes,
            ])

        return response
