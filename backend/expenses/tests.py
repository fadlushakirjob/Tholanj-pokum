from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, Expense, ensure_default_categories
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


class ExpenseStatementTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='statement@example.com',
            full_name='Statement User',
            password='StrongPassword123!',
        )
        self.other_user = User.objects.create_user(
            email='otherstmt@example.com',
            full_name='Other User',
            password='StrongPassword123!',
        )
        FinancialProfile.objects.create(
            user=self.user,
            monthly_salary=Decimal('50000.00'),
            monthly_savings_goal=Decimal('10000.00'),
            currency='INR',
            onboarding_completed=True,
        )
        self.food_cat = Category.objects.filter(slug='food').first()
        self.bills_cat = Category.objects.filter(slug='bills').first() or self.food_cat
        today = timezone.localdate()

        # Create 25 expenses (> PAGE_SIZE=20) to verify statement returns all entries unpaginated
        Expense.objects.bulk_create([
            Expense(
                user=self.user,
                title=f'Expense #{i + 1}',
                amount=Decimal('100.00') if i < 24 else Decimal('600.00'),
                category=self.food_cat if i < 20 else self.bills_cat,
                date=today,
                payment_method='upi' if i < 20 else 'card',
            )
            for i in range(25)
        ])
        Expense.objects.create(
            user=self.other_user,
            title='Other User Expense',
            amount=Decimal('9999.00'),
            category=self.food_cat,
            date=today,
            payment_method='cash',
        )
        self.client.force_authenticate(user=self.user)

    def test_statement_returns_all_user_expenses_and_breakdowns(self):
        resp = self.client.get('/api/expenses/statement/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['total_count'], 25)
        self.assertEqual(len(resp.data['expenses']), 25)
        self.assertEqual(Decimal(resp.data['total_amount']), Decimal('3000.00'))
        self.assertEqual(Decimal(resp.data['highest_amount']), Decimal('600.00'))
        self.assertEqual(Decimal(resp.data['average_amount']), Decimal('120.00'))
        self.assertEqual(resp.data['currency'], 'INR')
        self.assertTrue(all(item['title'] != 'Other User Expense' for item in resp.data['expenses']))
        self.assertGreaterEqual(len(resp.data['category_breakdown']), 1)
        self.assertGreaterEqual(len(resp.data['payment_breakdown']), 1)
