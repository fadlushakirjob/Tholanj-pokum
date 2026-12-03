from django.contrib import admin
from .models import SavingsCheckIn, SavingsGoal

admin.site.register(SavingsGoal)
admin.site.register(SavingsCheckIn)
