from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, Expense, ensure_default_categories
from finance.models import FinancialProfile

User = get_user_model()


class AnalyticsAndReportTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='analyst@example.com',
            full_name='Analyst User',
            password='Password123!',
        )
        FinancialProfile.objects.create(
            user=self.user,
            monthly_salary=Decimal('10000.00'),
            monthly_savings_goal=Decimal('2000.00'),
            onboarding_completed=True,
        )
        cat = Category.objects.filter(slug='food').first()
        Expense.objects.create(
            user=self.user,
            title='Lunch',
            amount=Decimal('250.00'),
            category=cat,
            date=timezone.localdate(),
        )
        self.client.force_authenticate(user=self.user)

    def test_dashboard_overview_and_monthly_report(self):
        dash = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(dash.data['summary']['total_expenses']), Decimal('250.00'))
        self.assertEqual(Decimal(dash.data['summary']['remaining_budget']), Decimal('7750.00'))

        overview = self.client.get('/api/analytics/overview/?period=month')
        self.assertEqual(overview.status_code, status.HTTP_200_OK)
        self.assertTrue(len(overview.data['category_pie']) >= 1)

        report = self.client.get('/api/analytics/monthly-report/')
        self.assertEqual(report.status_code, status.HTTP_200_OK)
        self.assertEqual(report.data['most_expensive_category']['name'], 'Food')
        self.assertEqual(report.data['most_frequent_expense']['title'], 'Lunch')

        csv_resp = self.client.get('/api/analytics/monthly-report/export/')
        self.assertEqual(csv_resp.status_code, status.HTTP_200_OK)
        self.assertIn('text/csv', csv_resp['Content-Type'])

        # Pre-signup month in 6-month overview must not fabricate historical income
        if len(overview.data['income_vs_expense']) >= 2:
            oldest_month = overview.data['income_vs_expense'][0]
            self.assertEqual(oldest_month['income'], 0.0)
