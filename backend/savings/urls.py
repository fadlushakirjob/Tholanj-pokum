from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import SavingsCheckInViewSet, SavingsGoalViewSet

router = DefaultRouter()
router.register('goals', SavingsGoalViewSet, basename='savings-goal')
router.register('check-ins', SavingsCheckInViewSet, basename='savings-checkin')

urlpatterns = [
    path('', include(router.urls)),
]
