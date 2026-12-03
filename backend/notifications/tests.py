from datetime import timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, ensure_default_categories
from finance.models import FinancialProfile
from notifications.models import Notification

User = get_user_model()


class NotificationAndAchievementTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='achiever@example.com',
            full_name='Achiever User',
            password='Password123!',
        )
        FinancialProfile.objects.create(
            user=self.user,
            monthly_salary=Decimal('10000.00'),
            monthly_savings_goal=Decimal('2000.00'),
            onboarding_completed=True,
        )
        self.client.force_authenticate(user=self.user)
        self.cat = Category.objects.filter(slug='food').first()

    def test_achievements_and_budget_warning_notifications(self):
        # Set category budget = 1000
        today = timezone.localdate()
        self.client.post('/api/finance/category-budgets/', {
            'category': self.cat.id,
            'year': today.year,
            'month': today.month,
            'amount': '1000.00',
        }, format='json')

        # Log expense of 850 (85% -> triggers warning notification + first_expense achievement)
        self.client.post('/api/expenses/', {
            'title': 'Dinner Party',
            'amount': '850.00',
            'category': self.cat.id,
            'date': today.isoformat(),
            'payment_method': 'upi',
        }, format='json')

        # Check-in 1000 (50% of 2000 -> unlocks first_checkin, savings_starter, milestone_25, milestone_50)
        self.client.post('/api/savings/check-ins/', {'current_amount': '1000.00'}, format='json')

        ach_resp = self.client.get('/api/notifications/achievements/')
        self.assertEqual(ach_resp.status_code, status.HTTP_200_OK)
        unlocked_codes = {
            item['code'] for item in ach_resp.data['achievements'] if item['unlocked']
        }
        self.assertIn('first_expense', unlocked_codes)
        self.assertIn('first_checkin', unlocked_codes)
        self.assertIn('savings_starter', unlocked_codes)
        self.assertIn('milestone_25', unlocked_codes)
        self.assertIn('milestone_50', unlocked_codes)
        self.assertGreaterEqual(ach_resp.data['current_streak'], 1)

        notif_resp = self.client.get('/api/notifications/')
        self.assertEqual(notif_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(notif_resp.data['unread_count'], 1)

    def test_notifications_vanish_after_two_days(self):
        old_notif = Notification.objects.create(
            user=self.user,
            title='Old Alert',
            message='Should vanish after 2 days',
        )
        Notification.objects.filter(pk=old_notif.pk).update(
            created_at=timezone.now() - timedelta(days=2, minutes=5)
        )
        fresh_notif = Notification.objects.create(
            user=self.user,
            title='Fresh Alert',
            message='Should stay visible within 2 days',
        )

        resp = self.client.get('/api/notifications/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        titles = [n['title'] for n in resp.data['notifications']]
        self.assertNotIn('Old Alert', titles)
        self.assertIn('Fresh Alert', titles)
        self.assertFalse(Notification.objects.filter(pk=old_notif.pk).exists())
