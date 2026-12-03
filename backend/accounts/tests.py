from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthenticationAndPermissionsTests(APITestCase):
    @override_settings(DEBUG=True)
    def test_registration_login_refresh_and_password_reset(self):
        # Register
        reg_resp = self.client.post('/api/auth/register/', {
            'full_name': 'Arjun Nair',
            'email': 'arjun@example.com',
            'password': 'StrongPassword123!',
            'confirm_password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', reg_resp.data['tokens'])
        self.assertIn('refresh', reg_resp.data['tokens'])

        # Login
        login_resp = self.client.post('/api/auth/login/', {
            'email': 'arjun@example.com',
            'password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        access = login_resp.data['tokens']['access']
        refresh = login_resp.data['tokens']['refresh']

        # Profile
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        prof_resp = self.client.get('/api/auth/profile/')
        self.assertEqual(prof_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(prof_resp.data['email'], 'arjun@example.com')

        # Refresh
        refresh_resp = self.client.post('/api/auth/token/refresh/', {'refresh': refresh}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data)

        # Password reset request + confirm
        reset_req = self.client.post('/api/auth/password-reset/', {'email': 'arjun@example.com'}, format='json')
        self.assertEqual(reset_req.status_code, status.HTTP_200_OK)
        dev_reset = reset_req.data.get('dev_reset')
        self.assertIsNotNone(dev_reset)

        confirm_resp = self.client.post('/api/auth/password-reset/confirm/', {
            'uid': dev_reset['uid'],
            'token': dev_reset['token'],
            'new_password': 'NewStrongPassword456!',
            'confirm_password': 'NewStrongPassword456!',
        }, format='json')
        self.assertEqual(confirm_resp.status_code, status.HTTP_200_OK)

        # Login with new password
        relogin = self.client.post('/api/auth/login/', {
            'email': 'arjun@example.com',
            'password': 'NewStrongPassword456!',
        }, format='json')
        self.assertEqual(relogin.status_code, status.HTTP_200_OK)

    def test_unauthenticated_access_blocked(self):
        resp = self.client.get('/api/analytics/dashboard/')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
