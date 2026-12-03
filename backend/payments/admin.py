from django.contrib import admin
from .models import RazorpayPaymentOrder, Transaction

admin.site.register(Transaction)
admin.site.register(RazorpayPaymentOrder)
