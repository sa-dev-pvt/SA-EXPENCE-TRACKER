export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthLabel(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function formatShortMonthLabel(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

export function shiftMonth(yearMonth, delta) {
  const [year, month] = yearMonth.split('-').map(Number);
  const next = new Date(year, month - 1 + delta, 1);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getLastNMonths(endYearMonth, count = 6) {
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    months.push(shiftMonth(endYearMonth, -i));
  }
  return months;
}

export function formatDisplayDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day);
  return dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatGroupDateLabel(isoDate) {
  const today = getTodayIsoDate();
  if (isoDate === today) return 'Today';

  const [ty, tm, td] = today.split('-').map(Number);
  const yesterdayObj = new Date(ty, tm - 1, td - 1);
  const y = yesterdayObj.getFullYear();
  const m = String(yesterdayObj.getMonth() + 1).padStart(2, '0');
  const d = String(yesterdayObj.getDate()).padStart(2, '0');
  if (isoDate === `${y}-${m}-${d}`) return 'Yesterday';

  return formatDisplayDate(isoDate);
}
