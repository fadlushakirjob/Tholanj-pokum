from django.utils.text import slugify
from rest_framework import serializers

from .models import Category, Expense


class CategorySerializer(serializers.ModelSerializer):
    """Serializer for default and custom user expense categories."""

    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'icon', 'color', 'is_default', 'created_at')
        read_only_fields = ('id', 'slug', 'is_default', 'created_at')

    def validate_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Category name must be at least 2 characters.')
        user = self.context['request'].user
        slug = slugify(cleaned)
        qs = Category.objects.filter(slug=slug).filter(user__isnull=True) | Category.objects.filter(
            slug=slug, user=user
        )
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A category with this name already exists.')
        return cleaned


class ExpenseSerializer(serializers.ModelSerializer):
    """Serializer for user expense records including category details and optional receipt."""

    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    category_icon = serializers.CharField(source='category.icon', read_only=True)

    class Meta:
        model = Expense
        fields = (
            'id',
            'title',
            'amount',
            'category',
            'category_name',
            'category_color',
            'category_icon',
            'date',
            'time',
            'payment_method',
            'notes',
            'receipt_image',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def validate_category(self, category):
        user = self.context['request'].user
        if category.user is not None and category.user_id != user.id:
            raise serializers.ValidationError('You cannot use another user’s custom category.')
        return category

    def validate_title(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Expense title cannot be empty.')
        return cleaned
