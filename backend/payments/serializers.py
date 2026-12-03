from rest_framework import serializers

from .models import Transaction


class TransactionSerializer(serializers.ModelSerializer):
    """Serializer for user transaction ledger entries."""

    category_name = serializers.CharField(source='category.name', read_only=True, default='General')
    category_color = serializers.CharField(source='category.color', read_only=True, default='#10b981')

    class Meta:
        model = Transaction
        fields = (
            'id',
            'title',
            'amount',
            'category',
            'category_name',
            'category_color',
            'date',
            'payment_method',
            'status',
            'transaction_type',
            'reference_id',
            'notes',
            'created_at',
        )
