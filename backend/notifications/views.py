from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from finance.models import FinancialProfile
from .models import Achievement, Notification, UserAchievement, ensure_achievements
from .serializers import (
    NotificationPreferencesSerializer,
    NotificationSerializer,
)
from .services import notification_cutoff, purge_expired_notifications, sync_achievements_and_notifications


class NotificationListView(APIView):
    """List non-expired user notifications (2-day TTL) with unread count."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        purge_expired_notifications(request.user)
        qs = Notification.objects.filter(
            user=request.user,
            created_at__gte=notification_cutoff(),
        )[:50]
        unread_count = Notification.objects.filter(
            user=request.user,
            is_read=False,
            created_at__gte=notification_cutoff(),
        ).count()
        return Response({
            'unread_count': unread_count,
            'retention_days': 2,
            'notifications': NotificationSerializer(qs, many=True).data,
        })


class NotificationMarkReadView(APIView):
    """Mark a single notification as read."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        purge_expired_notifications(request.user)
        notification = Notification.objects.filter(pk=pk, user=request.user).first()
        if not notification:
            return Response({'detail': 'Notification not found.'}, status=status.HTTP_404_NOT_FOUND)
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notification).data)


class NotificationMarkAllReadView(APIView):
    """Mark all notifications for the current user as read."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        purge_expired_notifications(request.user)
        updated = Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'marked_read': updated})


class NotificationPreferencesView(APIView):
    """Retrieve or update notification preferences."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        return Response(NotificationPreferencesSerializer(profile).data)

    def patch(self, request):
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        serializer = NotificationPreferencesSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AchievementListView(APIView):
    """List all achievements with unlock status and user streak details."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        ensure_achievements()
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        unlocked_map = {
            ua.achievement_id: ua
            for ua in UserAchievement.objects.filter(user=request.user).select_related('achievement')
        }
        items = []
        for ach in Achievement.objects.all():
            ua = unlocked_map.get(ach.id)
            items.append({
                'id': ach.id,
                'code': ach.code,
                'name': ach.name,
                'description': ach.description,
                'icon': ach.icon,
                'milestone_percent': ach.milestone_percent,
                'badge_color': ach.badge_color,
                'unlocked': ua is not None,
                'unlocked_at': ua.unlocked_at.isoformat() if ua else None,
            })
        return Response({
            'unlocked_count': len(unlocked_map),
            'total_count': len(items),
            'current_streak': profile.current_streak,
            'longest_streak': profile.longest_streak,
            'last_streak_date': profile.last_streak_date.isoformat() if profile.last_streak_date else None,
            'achievements': items,
        })


class AchievementSyncView(APIView):
    """Evaluate and unlock any earned achievements for the authenticated user."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        sync_achievements_and_notifications(request.user)
        return AchievementListView().get(request)
