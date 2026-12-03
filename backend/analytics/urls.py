from django.urls import path

from .views import (
    AnalyticsOverviewView,
    DashboardView,
    MonthlyReportExportView,
    MonthlyReportView,
)

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='analytics-dashboard'),
    path('overview/', AnalyticsOverviewView.as_view(), name='analytics-overview'),
    path('monthly-report/', MonthlyReportView.as_view(), name='analytics-monthly-report'),
    path('monthly-report/export/', MonthlyReportExportView.as_view(), name='analytics-monthly-report-export'),
]
