from decimal import Decimal

from finance.models import FinancialProfile
from .models import CheckInComparisonStatus


CURRENCY_SYMBOLS = {
    'INR': '₹',
    'USD': '$',
    'EUR': '€',
    'GBP': '£',
}


def format_money(amount: Decimal, currency: str = 'INR') -> str:
    sym = CURRENCY_SYMBOLS.get(currency.upper(), f'{currency} ')
    val = amount.quantize(Decimal('0.01'))
    if val == val.to_integral():
        return f'{sym}{int(val):,}'
    return f'{sym}{val:,.2f}'


def evaluate_checkin_comparison(
    previous_amount: Decimal,
    current_amount: Decimal,
    savings_target: Decimal,
    currency: str = 'INR',
):
    """
    Compare current reported savings against previous check-in and savings target.
    Returns (difference, status, headline, motivation_message).
    """
    prev = Decimal(previous_amount).quantize(Decimal('0.01'))
    curr = Decimal(current_amount).quantize(Decimal('0.01'))
    target = Decimal(savings_target).quantize(Decimal('0.01'))
    diff = (curr - prev).quantize(Decimal('0.01'))

    if curr == Decimal('0.00'):
        return (
            diff,
            CheckInComparisonStatus.DEPLETED,
            'THOLANJU POKUM 😭',
            (
                'Your savings just hit ZERO. All gone. Back to square one—your money literally '
                'disappeared right in front of you!'
            ),
        )

    if target > Decimal('0.00') and curr >= target:
        extra_note = (
            f' You increased your savings by {format_money(abs(diff), currency)}!'
            if diff > Decimal('0.00')
            else ''
        )
        return (
            diff,
            CheckInComparisonStatus.GOAL_ACHIEVED,
            'GOAL ACHIEVED! 🎉',
            f'You reached your savings target!{extra_note} Keep protecting your money.',
        )

    if diff > Decimal('0.00'):
        return (
            diff,
            CheckInComparisonStatus.INCREASED,
            "That's the spirit! 🔥",
            (
                f'You increased your savings by {format_money(diff, currency)}! '
                'Keep that money safe and keep building your savings. Every small increase counts!'
            ),
        )

    if diff < Decimal('0.00'):
        return (
            diff,
            CheckInComparisonStatus.DECREASED,
            'THOLANJU POKUM POTTA 😭',
            (
                f'{format_money(abs(diff), currency)} vanished from your savings! '
                'Enthada ithu! Savings kurayukayaanallo. Every rupee you pull out sets your goal backward—'
                'at this rate, nothing will be left by month-end. Tholanju pokum potta, stop touching your savings!'
            ),
        )

    return (
        diff,
        CheckInComparisonStatus.UNCHANGED,
        "At least your savings haven't disappeared!",
        'Consistency matters. Keep protecting your money.',
    )
