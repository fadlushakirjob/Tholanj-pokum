const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function getCurrencySymbol(currency = 'INR'): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency} `;
}

export function formatCurrency(value: string | number | null | undefined, currency = 'INR'): string {
  const num = typeof value === 'number' ? value : parseFloat(value || '0');
  const safeNum = Number.isFinite(num) ? num : 0;
  const symbol = getCurrencySymbol(currency);
  const absFormatted = Math.abs(safeNum).toLocaleString('en-IN', {
    minimumFractionDigits: safeNum % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return safeNum < 0 ? `-${symbol}${absFormatted}` : `${symbol}${absFormatted}`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function extractApiError(err: unknown, fallback = 'Something went wrong.'): string {
  if (typeof err === 'object' && err !== null) {
    const anyErr = err as {
      response?: { data?: Record<string, unknown> | string };
      message?: string;
    };
    const data = anyErr.response?.data;
    if (typeof data === 'string') {
      if (data.trim().startsWith('<')) {
        return fallback;
      }
      return data;
    }
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') return data.detail;
      const firstKey = Object.keys(data)[0];
      if (firstKey) {
        const val = data[firstKey];
        if (Array.isArray(val) && val.length > 0) return String(val[0]);
        if (typeof val === 'string') return val;
      }
    }
    if (anyErr.message) return anyErr.message;
  }
  return fallback;
}
