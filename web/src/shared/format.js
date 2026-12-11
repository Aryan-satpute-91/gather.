const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'short' });
const dayFormat = new Intl.DateTimeFormat(undefined, { day: '2-digit' });
const priceFormat = new Intl.NumberFormat(undefined, {
  style: 'currency', currency: 'USD', maximumFractionDigits: 2,
});

function formatWith(formatter, value, fallback = 'Date unavailable') {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? formatter.format(parsed) : fallback;
}

export const formatDate = (value) => formatWith(dateFormat, value);
export const formatMonth = (value) => formatWith(monthFormat, value, '—');
export const formatDay = (value) => formatWith(dayFormat, value, '—');
export const formatPrice = (value) => Number.isFinite(value) ? priceFormat.format(value) : '—';
export const hasStarted = (value) => !(Date.parse(value) > Date.now());
