from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from expenses.models import Category, ensure_default_categories

User = get_user_model()


class TransactionLedgerTests(APITestCase):
    def setUp(self):
        ensure_default_categories()
        self.user = User.objects.create_user(
            email='ledger@example.com',
            full_name='Ledger User',
            password='Password123!',
        )
        self.client.force_authenticate(user=self.user)
        self.food_cat = Category.objects.filter(slug='food').first()

    def test_transaction_ledger_sync_and_csv_export(self):
        self.client.post('/api/expenses/', {
            'title': 'Team Lunch',
            'amount': '420.00',
            'category': self.food_cat.id,
            'date': timezone.localdate().isoformat(),
            'payment_method': 'upi',
        }, format='json')

        list_resp = self.client.get('/api/payments/transactions/?search=Lunch')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data['count'], 1)
        self.assertEqual(list_resp.data['results'][0]['title'], 'Team Lunch')

        csv_resp = self.client.get('/api/payments/transactions/export/')
        self.assertEqual(csv_resp.status_code, status.HTTP_200_OK)
        self.assertIn('text/csv', csv_resp['Content-Type'])
        self.assertIn(b'Team Lunch', csv_resp.content)
