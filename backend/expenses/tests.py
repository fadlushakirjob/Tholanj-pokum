from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, ensure_default_categories
from finance.models import FinancialProfile

User = get_user_model()


class DailyExpenseWarningTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='dailywarn@example.com',
            full_name='Daily Warn',
            password='StrongPassword123!',
        )
        FinancialProfile.objects.create(
            user=self.user,
            monthly_salary=Decimal('30000.00'),
            monthly_savings_goal=Decimal('5000.00'),
            onboarding_completed=True,
        )
        self.client.force_authenticate(user=self.user)
        self.food_cat = Category.objects.filter(slug='food').first()

    def test_warning_triggers_only_when_daily_expenses_exceed_1000(self):
        today = timezone.localdate().isoformat()

        # Exactly 1000.00 -> should NOT trigger >1000 warning
        r1 = self.client.post('/api/expenses/', {
            'title': 'Dinner',
            'amount': '1000.00',
            'category': self.food_cat.id,
            'date': today,
            'payment_method': 'upi',
        }, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(r1.data['daily_warning'])

        # Another 50.00 -> total 1050.00 > 1000.00 -> triggers warning + notification
        r2 = self.client.post('/api/expenses/', {
            'title': 'Snacks',
            'amount': '50.00',
            'category': self.food_cat.id,
            'date': today,
            'payment_method': 'upi',
        }, format='json')
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)
        self.assertIsNotNone(r2.data['daily_warning'])
        self.assertEqual(Decimal(r2.data['daily_total']), Decimal('1050.00'))

        today_sum = self.client.get('/api/expenses/today-summary/')
        self.assertEqual(today_sum.status_code, status.HTTP_200_OK)
        self.assertTrue(today_sum.data['exceeded'])

        dash = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(dash.data['summary']['daily_expense_warning'])
