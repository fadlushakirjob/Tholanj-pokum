from django.urls import path

from .views import (
    AchievementListView,
    AchievementSyncView,
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
    NotificationPreferencesView,
)

urlpatterns = [
    path('', NotificationListView.as_view(), name='notifications-list'),
    path('<int:pk>/read/', NotificationMarkReadView.as_view(), name='notifications-mark-read'),
    path('mark-all-read/', NotificationMarkAllReadView.as_view(), name='notifications-mark-all-read'),
    path('preferences/', NotificationPreferencesView.as_view(), name='notifications-preferences'),
    path('achievements/', AchievementListView.as_view(), name='achievements-list'),
    path('achievements/sync/', AchievementSyncView.as_view(), name='achievements-sync'),
]
