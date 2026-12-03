from django.contrib import admin
from .models import CategoryBudget, FinancialProfile, Income, MonthlyBudget

admin.site.register(FinancialProfile)
admin.site.register(MonthlyBudget)
admin.site.register(CategoryBudget)
admin.site.register(Income)
