from django.contrib import admin
from .models import Achievement, Notification, UserAchievement

admin.site.register(Notification)
admin.site.register(Achievement)
admin.site.register(UserAchievement)
