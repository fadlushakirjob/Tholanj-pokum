from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CategoryBudgetViewSet,
    FinancialProfileView,
    IncomeViewSet,
    MonthlyBudgetViewSet,
    OnboardingView,
)

router = DefaultRouter()
router.register('monthly-budgets', MonthlyBudgetViewSet, basename='monthly-budget')
router.register('category-budgets', CategoryBudgetViewSet, basename='category-budget')
router.register('incomes', IncomeViewSet, basename='income')

urlpatterns = [
    path('profile/', FinancialProfileView.as_view(), name='finance-profile'),
    path('onboarding/', OnboardingView.as_view(), name='finance-onboarding'),
    path('', include(router.urls)),
]
