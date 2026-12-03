from datetime import timedelta
from rest_framework import serializers

from finance.models import FinancialProfile
from .models import Achievement, Notification, UserAchievement


class NotificationSerializer(serializers.ModelSerializer):
    """Serializer for user notifications with 2-day auto-expiration timestamp."""

    expires_at = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ('id', 'title', 'message', 'category', 'is_read', 'metadata', 'created_at', 'expires_at')
        read_only_fields = ('id', 'title', 'message', 'category', 'metadata', 'created_at', 'expires_at')

    def get_expires_at(self, obj):
        return (obj.created_at + timedelta(days=2)).isoformat()


class NotificationPreferencesSerializer(serializers.ModelSerializer):
    """Serializer for user notification settings stored on FinancialProfile."""

    class Meta:
        model = FinancialProfile
        fields = (
            'browser_notifications_enabled',
            'reminder_time',
            'reminder_frequency',
            'monthly_report_reminder',
        )


class AchievementSerializer(serializers.ModelSerializer):
    """Serializer for achievement catalog items."""

    class Meta:
        model = Achievement
        fields = ('id', 'code', 'name', 'description', 'icon', 'milestone_percent', 'badge_color')


class UserAchievementSerializer(serializers.ModelSerializer):
    """Serializer for user unlocked achievement records."""

    achievement = AchievementSerializer(read_only=True)

    class Meta:
        model = UserAchievement
        fields = ('id', 'achievement', 'unlocked_at', 'progress_snapshot')
