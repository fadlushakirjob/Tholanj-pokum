from decimal import Decimal
from rest_framework import serializers

from .models import SavingsCheckIn, SavingsGoal


class SavingsGoalSerializer(serializers.ModelSerializer):
    """Serializer for monthly/custom savings goals with computed progress percent."""

    progress_percent = serializers.SerializerMethodField()
    remaining_amount = serializers.SerializerMethodField()

    class Meta:
        model = SavingsGoal
        fields = (
            'id',
            'title',
            'target_amount',
            'current_amount',
            'remaining_amount',
            'progress_percent',
            'target_month',
            'target_year',
            'is_primary',
            'status',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'remaining_amount', 'progress_percent', 'created_at', 'updated_at')

    def get_progress_percent(self, obj):
        if obj.target_amount <= Decimal('0.00'):
            return 0.0
        pct = (obj.current_amount / obj.target_amount) * Decimal('100')
        return float(min(Decimal('100.00'), pct.quantize(Decimal('0.01'))))

    def get_remaining_amount(self, obj):
        rem = max(Decimal('0.00'), obj.target_amount - obj.current_amount)
        return str(rem.quantize(Decimal('0.01')))


class SavingsCheckInSerializer(serializers.ModelSerializer):
    """Serializer for user-reported savings check-ins."""

    class Meta:
        model = SavingsCheckIn
        fields = (
            'id',
            'previous_amount',
            'current_amount',
            'difference',
            'status',
            'headline',
            'motivation_message',
            'note',
            'checked_in_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'previous_amount',
            'difference',
            'status',
            'headline',
            'motivation_message',
            'updated_at',
        )


class CreateSavingsCheckInSerializer(serializers.Serializer):
    """Input serializer for creating a new savings check-in."""

    current_amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.00'))
    note = serializers.CharField(required=False, allow_blank=True, default='')


class DecreaseSavingsSerializer(serializers.Serializer):
    """Input serializer for explicitly decreasing/withdrawing from reported savings."""

    decrease_amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0.01'))
    note = serializers.CharField(required=False, allow_blank=True, default='')
