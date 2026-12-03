from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify


DEFAULT_CATEGORIES = [
    ('Food', 'Utensils', '#10b981'),
    ('Transport', 'Car', '#38bdf8'),
    ('Shopping', 'ShoppingBag', '#f59e0b'),
    ('Entertainment', 'Film', '#a855f7'),
    ('Bills', 'Receipt', '#f97316'),
    ('Rent', 'Home', '#6366f1'),
    ('Healthcare', 'HeartPulse', '#ef4444'),
    ('Education', 'GraduationCap', '#14b8a6'),
    ('Travel', 'Plane', '#06b6d4'),
    ('Personal care', 'Sparkles', '#ec4899'),
    ('Subscriptions', 'Repeat', '#84cc16'),
    ('Other', 'CircleDot', '#94a3b8'),
]


class Category(models.Model):
    """Expense category supporting both system defaults and user custom categories."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='custom_categories',
    )
    name = models.CharField(max_length=60)
    slug = models.SlugField(max_length=75)
    icon = models.CharField(max_length=40, default='Tag')
    color = models.CharField(max_length=20, default='#10b981')
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Categories'
        ordering = ['is_default', 'name']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'slug'],
                condition=Q(user__isnull=False),
                name='unique_user_category_slug',
            ),
            models.UniqueConstraint(
                fields=['slug'],
                condition=Q(user__isnull=True),
                name='unique_global_category_slug',
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


def ensure_default_categories():
    """Ensure the 12 core expense categories exist in the database."""
    for name, icon, color in DEFAULT_CATEGORIES:
        slug = slugify(name)
        Category.objects.get_or_create(
            user=None,
            slug=slug,
            defaults={
                'name': name,
                'icon': icon,
                'color': color,
                'is_default': True,
            },
        )


class PaymentMethod(models.TextChoices):
    UPI = 'upi', 'UPI'
    CARD = 'card', 'Card'
    CASH = 'cash', 'Cash'
    NETBANKING = 'netbanking', 'Net Banking'
    WALLET = 'wallet', 'Wallet'
    OTHER = 'other', 'Other'


def current_local_time():
    """Return current local time without date component for TimeField default."""
    return timezone.localtime().time().replace(microsecond=0)


class Expense(models.Model):
    """Daily expense record owned by a user."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='expenses',
    )
    title = models.CharField(max_length=160)
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name='expenses',
    )
    date = models.DateField(default=timezone.localdate, db_index=True)
    time = models.TimeField(default=current_local_time)
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.UPI,
    )
    notes = models.TextField(blank=True, default='')
    receipt_image = models.ImageField(upload_to='receipts/%Y/%m/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', '-time', '-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['user', 'category']),
        ]

    def __str__(self):
        return f'{self.title} - {self.amount} ({self.date})'
