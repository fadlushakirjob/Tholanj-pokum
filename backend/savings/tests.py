from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from finance.models import FinancialProfile

User = get_user_model()


class SavingsCheckInTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='kiran@example.com',
            full_name='Kiran Raj',
            password='Password123!',
        )
        FinancialProfile.objects.create(
            user=self.user,
            monthly_salary=Decimal('10000.00'),
            monthly_savings_goal=Decimal('2000.00'),
            onboarding_completed=True,
        )
        self.client.force_authenticate(user=self.user)

    def test_savings_checkin_comparison_scenarios(self):
        # Initial check-in: 1500
        r1 = self.client.post('/api/savings/check-ins/', {'current_amount': '1500.00'}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r1.data['status'], 'increased')
        self.assertEqual(Decimal(r1.data['difference']), Decimal('1500.00'))

        # 1500 -> 1800 (+300 increase)
        r2 = self.client.post('/api/savings/check-ins/', {'current_amount': '1800.00'}, format='json')
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r2.data['status'], 'increased')
        self.assertEqual(Decimal(r2.data['difference']), Decimal('300.00'))
        self.assertIn("That's the spirit!", r2.data['headline'])

        # 1800 -> 1500 (-300 decrease)
        r3 = self.client.post('/api/savings/check-ins/', {'current_amount': '1500.00'}, format='json')
        self.assertEqual(r3.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r3.data['status'], 'decreased')
        self.assertEqual(Decimal(r3.data['difference']), Decimal('-300.00'))
        self.assertIn('THOLANJU POKUM POTTA', r3.data['headline'])

        # 1500 -> 1500 (unchanged)
        r4 = self.client.post('/api/savings/check-ins/', {'current_amount': '1500.00'}, format='json')
        self.assertEqual(r4.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r4.data['status'], 'unchanged')
        self.assertEqual(Decimal(r4.data['difference']), Decimal('0.00'))

        # 1500 -> 0 (depleted)
        r5 = self.client.post('/api/savings/check-ins/', {'current_amount': '0.00'}, format='json')
        self.assertEqual(r5.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r5.data['status'], 'depleted')
        self.assertIn('THOLANJU POKUM', r5.data['headline'])

        # 0 -> 2000 (goal achieved!)
        r6 = self.client.post('/api/savings/check-ins/', {'current_amount': '2000.00'}, format='json')
        self.assertEqual(r6.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r6.data['status'], 'goal_achieved')
        self.assertIn('GOAL ACHIEVED', r6.data['headline'])

        # Explicit decrease endpoint: 2000 -> decrease 400 => 1600, resets streak, demotivates
        r7 = self.client.post('/api/savings/check-ins/decrease/', {
            'decrease_amount': '400.00',
            'note': 'Impulse shopping',
        }, format='json')
        self.assertEqual(r7.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(r7.data['current_amount']), Decimal('1600.00'))
        self.assertEqual(Decimal(r7.data['difference']), Decimal('-400.00'))
        self.assertEqual(r7.data['status'], 'decreased')
        self.assertTrue(r7.data['streak_reset'])
        self.assertEqual(r7.data['current_streak'], 0)
