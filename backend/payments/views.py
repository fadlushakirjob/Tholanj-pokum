import csv
import django_filters
from django.http import HttpResponse
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, viewsets
from rest_framework.decorators import action

from .models import Transaction
from .serializers import TransactionSerializer


class TransactionFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name='date', lookup_expr='gte')
    date_to = django_filters.DateFilter(field_name='date', lookup_expr='lte')
    status = django_filters.CharFilter(field_name='status')
    transaction_type = django_filters.CharFilter(field_name='transaction_type')
    payment_method = django_filters.CharFilter(field_name='payment_method')
    category = django_filters.NumberFilter(field_name='category_id')

    class Meta:
        model = Transaction
        fields = ['status', 'transaction_type', 'payment_method', 'category', 'date_from', 'date_to']


class TransactionViewSet(viewsets.ReadOnlyModelViewSet):
    """Search, filter, paginate, and export transaction history."""

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = TransactionFilter
    search_fields = ['title', 'reference_id', 'notes']
    ordering_fields = ['date', 'amount', 'created_at']
    ordering = ['-date', '-created_at']

    def get_queryset(self):
        return Transaction.objects.filter(user=self.request.user).select_related('category')

    @action(detail=False, methods=['get'])
    def export(self, request):
        qs = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="tholanju_pokum_transactions.csv"'
        writer = csv.writer(response)
        writer.writerow([
            'Date',
            'Title',
            'Amount',
            'Category',
            'Payment Method',
            'Status',
            'Type',
            'Reference ID',
        ])
        for tx in qs:
            writer.writerow([
                tx.date.isoformat(),
                tx.title,
                str(tx.amount),
                tx.category.name if tx.category else 'General',
                tx.payment_method,
                tx.status,
                tx.transaction_type,
                tx.reference_id or '',
            ])
        return response
