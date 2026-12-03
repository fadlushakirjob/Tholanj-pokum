from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from finance.models import FinancialProfile
from finance.services import calculate_budget_summary, get_active_budget_period
from notifications.models import Notification, NotificationCategory
from notifications.services import sync_achievements_and_notifications, update_user_streak
from .models import CheckInComparisonStatus, SavingsCheckIn, SavingsGoal, SavingsGoalStatus
from .serializers import (
    CreateSavingsCheckInSerializer,
    DecreaseSavingsSerializer,
    SavingsCheckInSerializer,
    SavingsGoalSerializer,
)
from .services import evaluate_checkin_comparison


class SavingsGoalViewSet(viewsets.ModelViewSet):
    """CRUD for user savings goals."""

    serializer_class = SavingsGoalSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return SavingsGoal.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        goal = serializer.save(user=self.request.user)
        if goal.current_amount >= goal.target_amount:
            goal.status = SavingsGoalStatus.ACHIEVED
            goal.save(update_fields=['status'])


class SavingsCheckInViewSet(viewsets.ModelViewSet):
    """
    Create, view, update, and analyze user-reported savings check-ins.
    """

    serializer_class = SavingsCheckInSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return SavingsCheckIn.objects.filter(user=self.request.user)

    def _sync_primary_goal(self, user, current_amount: Decimal):
        profile, _ = FinancialProfile.objects.get_or_create(user=user)
        _, _, _, _, target_year, target_month = get_active_budget_period(profile)
        goal = SavingsGoal.objects.filter(
            user=user,
            target_year=target_year,
            target_month=target_month,
            is_primary=True,
        ).first()
        if goal:
            goal.current_amount = current_amount
            goal.status = (
                SavingsGoalStatus.ACHIEVED
                if current_amount >= goal.target_amount
                else SavingsGoalStatus.ACTIVE
            )
            goal.save(update_fields=['current_amount', 'status', 'updated_at'])

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        input_ser = CreateSavingsCheckInSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        curr_amount = input_ser.validated_data['current_amount']
        note = input_ser.validated_data.get('note', '')

        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        summary = calculate_budget_summary(request.user)
        savings_target = summary['savings_target']

        last_checkin = SavingsCheckIn.objects.filter(user=request.user).order_by('-checked_in_at', '-id').first()
        previous_amount = last_checkin.current_amount if last_checkin else Decimal('0.00')

        diff, comp_status, headline, message = evaluate_checkin_comparison(
            previous_amount=previous_amount,
            current_amount=curr_amount,
            savings_target=savings_target,
            currency=profile.currency,
        )

        checkin = SavingsCheckIn.objects.create(
            user=request.user,
            previous_amount=previous_amount,
            current_amount=curr_amount,
            difference=diff,
            status=comp_status,
            headline=headline,
            motivation_message=message,
            note=note,
        )

        self._sync_primary_goal(request.user, curr_amount)

        if comp_status in (CheckInComparisonStatus.DECREASED, CheckInComparisonStatus.DEPLETED):
            Notification.objects.create(
                user=request.user,
                category=NotificationCategory.SAVINGS_DECREASE,
                title=headline,
                message=message,
                metadata={'difference': str(diff), 'current_amount': str(curr_amount)},
            )
            profile.current_streak = 0
            profile.save(update_fields=['current_streak'])
        else:
            update_user_streak(request.user)

        sync_achievements_and_notifications(request.user)

        return Response(SavingsCheckInSerializer(checkin).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def decrease(self, request):
        """Explicitly withdraw/decrease reported savings, resetting streak and sending a demotivating alert."""
        input_ser = DecreaseSavingsSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        decrease_amount = input_ser.validated_data['decrease_amount']
        note = input_ser.validated_data.get('note', '')

        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        summary = calculate_budget_summary(request.user)
        last_checkin = SavingsCheckIn.objects.filter(user=request.user).order_by('-checked_in_at', '-id').first()
        previous_amount = last_checkin.current_amount if last_checkin else Decimal('0.00')

        if previous_amount <= Decimal('0.00'):
            return Response(
                {'detail': 'Your savings are already at 0. Nothing left to decrease—tholanju poyi!'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        curr_amount = max(Decimal('0.00'), (previous_amount - decrease_amount).quantize(Decimal('0.01')))
        diff, comp_status, headline, message = evaluate_checkin_comparison(
            previous_amount=previous_amount,
            current_amount=curr_amount,
            savings_target=summary['savings_target'],
            currency=profile.currency,
        )

        checkin = SavingsCheckIn.objects.create(
            user=request.user,
            previous_amount=previous_amount,
            current_amount=curr_amount,
            difference=diff,
            status=comp_status,
            headline=headline,
            motivation_message=message,
            note=note or f'Decreased savings by {decrease_amount}',
        )

        self._sync_primary_goal(request.user, curr_amount)

        profile.current_streak = 0
        profile.save(update_fields=['current_streak'])

        Notification.objects.create(
            user=request.user,
            category=NotificationCategory.SAVINGS_DECREASE,
            title=headline,
            message=message,
            metadata={'difference': str(diff), 'current_amount': str(curr_amount), 'streak_reset': True},
        )
        sync_achievements_and_notifications(request.user)

        payload = dict(SavingsCheckInSerializer(checkin).data)
        payload['streak_reset'] = True
        payload['current_streak'] = 0
        return Response(payload, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        new_amount = request.data.get('current_amount', instance.current_amount)
        new_note = request.data.get('note', instance.note)
        try:
            curr_amount = Decimal(str(new_amount)).quantize(Decimal('0.01'))
        except Exception:
            return Response({'current_amount': 'Invalid decimal amount.'}, status=status.HTTP_400_BAD_REQUEST)
        if curr_amount < Decimal('0.00'):
            return Response({'current_amount': 'Amount cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)

        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        summary = calculate_budget_summary(request.user)

        diff, comp_status, headline, message = evaluate_checkin_comparison(
            previous_amount=instance.previous_amount,
            current_amount=curr_amount,
            savings_target=summary['savings_target'],
            currency=profile.currency,
        )
        instance.current_amount = curr_amount
        instance.difference = diff
        instance.status = comp_status
        instance.headline = headline
        instance.motivation_message = message
        instance.note = new_note
        instance.save()

        latest = SavingsCheckIn.objects.filter(user=request.user).order_by('-checked_in_at', '-id').first()
        if latest and latest.id == instance.id:
            self._sync_primary_goal(request.user, curr_amount)
        sync_achievements_and_notifications(request.user)

        return Response(SavingsCheckInSerializer(instance).data)

    @action(detail=False, methods=['get'])
    def status_summary(self, request):
        """Return latest check-in status, previous reported amount, and comparison metrics."""
        profile, _ = FinancialProfile.objects.get_or_create(user=request.user)
        summary = calculate_budget_summary(request.user)
        latest = SavingsCheckIn.objects.filter(user=request.user).order_by('-checked_in_at', '-id').first()
        today = timezone.localdate()
        checked_in_today = bool(latest and timezone.localtime(latest.checked_in_at).date() == today)

        current_savings = latest.current_amount if latest else Decimal('0.00')
        savings_target = summary['savings_target']
        progress_pct = (
            float(min(Decimal('100.00'), (current_savings / savings_target * Decimal('100')).quantize(Decimal('0.01'))))
            if savings_target > Decimal('0.00')
            else 0.0
        )

        return Response({
            'has_checked_in': latest is not None,
            'checked_in_today': checked_in_today,
            'should_prompt': not checked_in_today and profile.onboarding_completed,
            'previous_amount': str(current_savings),
            'savings_target': str(savings_target),
            'remaining_to_goal': str(max(Decimal('0.00'), savings_target - current_savings)),
            'progress_percent': progress_pct,
            'currency': profile.currency,
            'latest_checkin': SavingsCheckInSerializer(latest).data if latest else None,
        })

    @action(detail=False, methods=['get'])
    def trends(self, request):
        """Return chronological savings check-in trend points for charts."""
        checkins = SavingsCheckIn.objects.filter(user=request.user).order_by('checked_in_at', 'id')[:60]
        summary = calculate_budget_summary(request.user)
        data = [
            {
                'id': item.id,
                'date': timezone.localtime(item.checked_in_at).strftime('%Y-%m-%d'),
                'timestamp': item.checked_in_at.isoformat(),
                'amount': float(item.current_amount),
                'previous_amount': float(item.previous_amount),
                'difference': float(item.difference),
                'status': item.status,
                'target': float(summary['savings_target']),
            }
            for item in checkins
        ]
        return Response({'trends': data, 'savings_target': str(summary['savings_target'])})
