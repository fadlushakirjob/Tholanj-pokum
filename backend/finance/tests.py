from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, Expense, ensure_default_categories
from finance.services import calculate_budget_summary

User = get_user_model()


class FinanceExpenseAndBudgetTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='meera@example.com',
            full_name='Meera Menon',
            password='Password123!',
        )
        self.other_user = User.objects.create_user(
            email='other@example.com',
            full_name='Other User',
            password='Password123!',
        )
        self.client.force_authenticate(user=self.user)
        self.food_cat = Category.objects.filter(slug='food').first()

    def test_onboarding_and_budget_calculation_scenario(self):
        # Salary: 10000, Savings target: 2000 => Spending budget = 8000
        resp = self.client.post('/api/finance/onboarding/', {
            'monthly_salary': '10000.00',
            'salary_receiving_date': 1,
            'monthly_savings_goal': '2000.00',
            'currency': 'INR',
            'motivation_mode': 'roast',
            'budget_period': 'calendar_month',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(resp.data['profile']['spending_budget']), Decimal('8000.00'))

        # Add expense of 3000 -> Remaining budget = 5000
        exp_resp = self.client.post('/api/expenses/', {
            'title': 'Monthly Groceries',
            'amount': '3000.00',
            'category': self.food_cat.id,
            'date': timezone.localdate().isoformat(),
            'payment_method': 'upi',
        }, format='json')
        self.assertEqual(exp_resp.status_code, status.HTTP_201_CREATED)

        summary = calculate_budget_summary(self.user)
        self.assertEqual(summary['spending_budget'], Decimal('8000.00'))
        self.assertEqual(summary['total_expenses'], Decimal('3000.00'))
        self.assertEqual(summary['remaining_budget'], Decimal('5000.00'))
        self.assertGreater(summary['daily_spending_limit'], Decimal('0.00'))

        # Exceed budget -> daily limit must NEVER be positive
        self.client.post('/api/expenses/', {
            'title': 'Big Purchase',
            'amount': '6000.00',
            'category': self.food_cat.id,
            'date': timezone.localdate().isoformat(),
            'payment_method': 'card',
        }, format='json')
        exceeded_summary = calculate_budget_summary(self.user)
        self.assertEqual(exceeded_summary['remaining_budget'], Decimal('-1000.00'))
        self.assertEqual(exceeded_summary['daily_spending_limit'], Decimal('0.00'))
        self.assertTrue(exceeded_summary['budget_exceeded'])

    def test_income_crud_and_no_salary_double_counting(self):
        self.client.post('/api/finance/onboarding/', {
            'monthly_salary': '10000.00',
            'monthly_savings_goal': '2000.00',
        }, format='json')

        today_str = timezone.localdate().isoformat()
        # Adding a 'salary' income entry when monthly_salary > 0 must NOT double-count salary
        self.client.post('/api/finance/incomes/', {
            'source': 'Monthly Salary Credit',
            'source_type': 'salary',
            'amount': '10000.00',
            'date': today_str,
        }, format='json')
        # Adding freelance income SHOULD add to total_income and available_budget
        self.client.post('/api/finance/incomes/', {
            'source': 'Logo Design',
            'source_type': 'freelance',
            'amount': '2500.00',
            'date': today_str,
        }, format='json')

        summary = calculate_budget_summary(self.user)
        self.assertEqual(summary['monthly_salary'], Decimal('10000.00'))
        self.assertEqual(summary['extra_income'], Decimal('2500.00'))
        self.assertEqual(summary['total_income'], Decimal('12500.00'))

    def test_cross_user_expense_isolation(self):
        other_exp = Expense.objects.create(
            user=self.other_user,
            title='Secret Expense',
            amount=Decimal('500.00'),
            category=self.food_cat,
            date=timezone.localdate(),
        )
        list_resp = self.client.get('/api/expenses/')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data['count'], 0)

        detail_resp = self.client.get(f'/api/expenses/{other_exp.id}/')
        self.assertEqual(detail_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_multi_user_full_workspace_isolation(self):
        # User A configures salary 50000, goal 10000, custom category "Side Hustle", expense, income, check-in
        self.client.post('/api/finance/onboarding/', {
            'monthly_salary': '50000.00',
            'monthly_savings_goal': '10000.00',
            'motivation_mode': 'roast',
        }, format='json')
        cat_a = self.client.post('/api/expenses/categories/', {'name': 'Side Hustle'}, format='json')
        self.assertEqual(cat_a.status_code, status.HTTP_201_CREATED)

        exp_a = self.client.post('/api/expenses/', {
            'title': 'User A Camera Gear',
            'amount': '4000.00',
            'category': cat_a.data['id'],
            'date': timezone.localdate().isoformat(),
            'payment_method': 'card',
        }, format='json')
        self.assertEqual(exp_a.status_code, status.HTTP_201_CREATED)

        inc_a = self.client.post('/api/finance/incomes/', {
            'source': 'User A Consulting',
            'source_type': 'freelance',
            'amount': '5000.00',
            'date': timezone.localdate().isoformat(),
        }, format='json')
        self.assertEqual(inc_a.status_code, status.HTTP_201_CREATED)

        ci_a = self.client.post('/api/savings/check-ins/', {'current_amount': '8000.00'}, format='json')
        self.assertEqual(ci_a.status_code, status.HTTP_201_CREATED)

        # Switch to User B: configure independent profile, same custom category name, different expense & check-in
        self.client.force_authenticate(user=self.other_user)
        self.client.post('/api/finance/onboarding/', {
            'monthly_salary': '12000.00',
            'monthly_savings_goal': '3000.00',
            'motivation_mode': 'gentle',
        }, format='json')

        # Identical custom category name must succeed independently for User B
        cat_b = self.client.post('/api/expenses/categories/', {'name': 'Side Hustle'}, format='json')
        self.assertEqual(cat_b.status_code, status.HTTP_201_CREATED)

        # User B cannot use User A's custom category
        bad_exp = self.client.post('/api/expenses/', {
            'title': 'Cross User Category Attempt',
            'amount': '100.00',
            'category': cat_a.data['id'],
            'date': timezone.localdate().isoformat(),
        }, format='json')
        self.assertEqual(bad_exp.status_code, status.HTTP_400_BAD_REQUEST)

        exp_b = self.client.post('/api/expenses/', {
            'title': 'User B Coffee',
            'amount': '200.00',
            'category': cat_b.data['id'],
            'date': timezone.localdate().isoformat(),
            'payment_method': 'upi',
        }, format='json')
        self.assertEqual(exp_b.status_code, status.HTTP_201_CREATED)

        # Verify User B's dashboard, transactions, savings, incomes, notifications never see User A's data
        dash_b = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(Decimal(dash_b.data['summary']['monthly_salary']), Decimal('12000.00'))
        self.assertEqual(Decimal(dash_b.data['summary']['total_expenses']), Decimal('200.00'))
        self.assertEqual(Decimal(dash_b.data['summary']['extra_income']), Decimal('0.00'))
        self.assertEqual(Decimal(dash_b.data['savings']['current_reported_savings']), Decimal('0.00'))
        self.assertEqual(dash_b.data['profile']['motivation_mode'], 'gentle')

        tx_b = self.client.get('/api/payments/transactions/')
        self.assertEqual(tx_b.data['count'], 1)
        self.assertEqual(tx_b.data['results'][0]['title'], 'User B Coffee')

        incomes_b = self.client.get('/api/finance/incomes/')
        self.assertEqual(incomes_b.data['count'], 0)

        checkins_b = self.client.get('/api/savings/check-ins/')
        self.assertEqual(checkins_b.data['count'], 0)

        # User B cannot read, edit, or delete User A's records
        self.assertEqual(self.client.get(f"/api/expenses/{exp_a.data['id']}/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.delete(f"/api/finance/incomes/{inc_a.data['id']}/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get(f"/api/savings/check-ins/{ci_a.data['id']}/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.patch(f"/api/expenses/categories/{cat_a.data['id']}/", {'name': 'Hacked'}, format='json').status_code, status.HTTP_404_NOT_FOUND)

        # Switch back to User A and confirm User A's data wasn't altered by User B
        self.client.force_authenticate(user=self.user)
        dash_a = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(Decimal(dash_a.data['summary']['monthly_salary']), Decimal('50000.00'))
        self.assertEqual(Decimal(dash_a.data['summary']['total_expenses']), Decimal('4000.00'))
        self.assertEqual(Decimal(dash_a.data['summary']['extra_income']), Decimal('5000.00'))
        self.assertEqual(Decimal(dash_a.data['savings']['current_reported_savings']), Decimal('8000.00'))
