import base64
import io

from PIL import Image, ImageOps, UnidentifiedImageError
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from finance.models import FinancialProfile
from .serializers import (
    ChangePasswordSerializer,
    DeleteAccountSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserProfileSerializer,
)

User = get_user_model()


def _tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    """Register a new user account and initialize their financial profile."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        FinancialProfile.objects.get_or_create(user=user)
        tokens = _tokens_for_user(user)
        return Response(
            {
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Authenticate an existing user and return JWT access/refresh tokens."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        FinancialProfile.objects.get_or_create(user=user)
        tokens = _tokens_for_user(user)
        return Response(
            {
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    """Blacklist the provided refresh token to log out securely."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except TokenError:
            return Response({'detail': 'Invalid or expired refresh token.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


def _encode_profile_image(uploaded_file) -> str:
    """Validate, EXIF-orient, resize, and encode an uploaded avatar image as a data URI."""
    if uploaded_file.size > 5 * 1024 * 1024:
        raise ValueError('Profile photo must be 5 MB or smaller.')
    try:
        img = Image.open(uploaded_file)
        img = ImageOps.exif_transpose(img)
        if img.mode not in ('RGB', 'RGBA'):
            img = img.convert('RGBA' if 'A' in img.getbands() else 'RGB')
        img.thumbnail((320, 320))
        buf = io.BytesIO()
        img.save(buf, format='WEBP', quality=82, method=4)
        encoded = base64.b64encode(buf.getvalue()).decode('ascii')
        return f'data:image/webp;base64,{encoded}'
    except (UnidentifiedImageError, OSError):
        raise ValueError('Upload a valid image file (PNG, JPG, or WebP).')


class ProfileView(APIView):
    """Retrieve or update the authenticated user's profile and persistent profile photo."""

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        FinancialProfile.objects.get_or_create(user=request.user)
        return Response(UserProfileSerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        old_image = request.user.profile_image
        remove_flag = str(request.data.get('remove_profile_image', '')).lower() in ('true', '1', 'yes')
        uploaded_file = request.FILES.get('profile_image')

        # Validate uploaded image before saving scalar fields
        new_image_data = None
        if uploaded_file is not None:
            try:
                new_image_data = _encode_profile_image(uploaded_file)
            except ValueError as exc:
                return Response({'profile_image': [str(exc)]}, status=status.HTTP_400_BAD_REQUEST)

        serializer = UserProfileSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        if new_image_data is not None:
            if old_image:
                old_image.delete(save=False)
            user.profile_image = None
            user.profile_image_data = new_image_data
            user.save(update_fields=['profile_image', 'profile_image_data'])
        elif remove_flag:
            if old_image:
                old_image.delete(save=False)
            user.profile_image = None
            user.profile_image_data = ''
            user.save(update_fields=['profile_image', 'profile_image_data'])

        return Response(UserProfileSerializer(user, context={'request': request}).data)


class ChangePasswordView(APIView):
    """Allow an authenticated user to change their password."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        return Response({'detail': 'Password updated successfully.'})


class PasswordResetRequestView(APIView):
    """Send password reset instructions to the user's email if registered."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()
        response_data = {
            'detail': 'If an account exists for that email, password reset instructions have been sent.'
        }

        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_link = f'{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}'
            send_mail(
                subject='Tholanju Pokum — Password Reset',
                message=(
                    f'Hi {user.full_name},\n\n'
                    f'Use the link below to reset your password:\n{reset_link}\n\n'
                    'If you did not request this, you can safely ignore this email.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
            if settings.DEBUG:
                response_data['dev_reset'] = {'uid': uid, 'token': token, 'reset_link': reset_link}

        return Response(response_data, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    """Verify uid/token and apply a new password."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password'])
        return Response({'detail': 'Password has been reset successfully.'})


class DeleteAccountView(APIView):
    """Permanently delete the authenticated user's account and all associated data."""

    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request):
        serializer = DeleteAccountSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.delete()
        return Response({'detail': 'Account deleted permanently.'}, status=status.HTTP_200_OK)
