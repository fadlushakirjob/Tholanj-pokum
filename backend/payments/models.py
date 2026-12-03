from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class TransactionStatus(models.TextChoices):
    PENDING = 'pending', 'Pending'
    SUCCESS = 'success', 'Success'
    FAILED = 'failed', 'Failed'
    REFUNDED = 'refunded', 'Refunded'


class TransactionType(models.TextChoices):
    EXPENSE = 'expense', 'Manual Expense'
    INCOME = 'income', 'Income'
    RAZORPAY_PAYMENT = 'razorpay_payment', 'Razorpay Payment'


class Transaction(models.Model):
    """Unified ledger of manual expenses and verified Razorpay payments."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='transactions',
    )
    title = models.CharField(max_length=160)
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    category = models.ForeignKey(
        'expenses.Category',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='transactions',
    )
    expense = models.OneToOneField(
        'expenses.Expense',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='transaction_record',
    )
    date = models.DateField(db_index=True)
    payment_method = models.CharField(max_length=24, default='upi')
    status = models.CharField(
        max_length=20,
        choices=TransactionStatus.choices,
        default=TransactionStatus.SUCCESS,
    )
    transaction_type = models.CharField(
        max_length=24,
        choices=TransactionType.choices,
        default=TransactionType.EXPENSE,
    )
    reference_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    razorpay_order_id = models.CharField(max_length=100, blank=True, default='', db_index=True)
    razorpay_payment_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    razorpay_signature = models.CharField(max_length=255, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['user', 'status']),
            models.Index(fields=['user', 'transaction_type']),
        ]

    def __str__(self):
        return f'{self.title} ({self.amount}) - {self.status}'


class RazorpayOrderStatus(models.TextChoices):
    CREATED = 'created', 'Created'
    PAID = 'paid', 'Paid'
    FAILED = 'failed', 'Failed'
    REFUNDED = 'refunded', 'Refunded'


class RazorpayPaymentOrder(models.Model):
    """Tracks server-created Razorpay orders and signature/webhook verification."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='razorpay_orders',
    )
    order_id = models.CharField(max_length=100, unique=True)
    receipt = models.CharField(max_length=80, unique=True)
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('1.00'))],
    )
    amount_paise = models.PositiveIntegerField()
    currency = models.CharField(max_length=10, default='INR')
    title = models.CharField(max_length=160, default='Tholanju Pokum Payment')
    category = models.ForeignKey(
        'expenses.Category',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='razorpay_orders',
    )
    notes = models.TextField(blank=True, default='')
    status = models.CharField(
        max_length=20,
        choices=RazorpayOrderStatus.choices,
        default=RazorpayOrderStatus.CREATED,
    )
    razorpay_payment_id = models.CharField(max_length=100, blank=True, default='')
    razorpay_signature = models.CharField(max_length=255, blank=True, default='')
    refund_id = models.CharField(max_length=100, blank=True, default='')
    verified_at = models.DateTimeField(null=True, blank=True)
    raw_webhook_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
        ]

    def __str__(self):
        return f'RazorpayOrder({self.order_id} - {self.status})'
