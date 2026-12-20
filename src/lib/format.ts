import {
  format,
  parseISO,
  isToday,
  isTomorrow,
  isYesterday,
  isBefore,
  startOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subMonths,
  subDays,
  startOfYear,
  endOfYear,
} from 'date-fns';
import type { ReportPreset } from '../types';

export function formatCurrency(
  amount: number,
  symbol = '₹',
  maximumFractionDigits = 2
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.004;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits,
  }).format(safe);
  return `${symbol}${formatted}`;
}

export function formatCompactCurrency(amount: number, symbol = '₹'): string {
  const abs = Math.abs(amount);
  if (abs >= 10000000) return `${symbol}${(amount / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${symbol}${(amount / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${symbol}${(amount / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${symbol}${Math.round(amount)}`;
}

export function getTodayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function formatDateShort(dateStr: string): string {
  try {
    const d = parseISO(dateStr);
    if (isToday(d)) return 'Today';
    if (isYesterday(d)) return 'Yesterday';
    if (isTomorrow(d)) return 'Tomorrow';
    const currentYear = new Date().getFullYear();
    return format(d, d.getFullYear() === currentYear ? 'd MMM' : 'd MMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatDateFull(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'd MMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatTimestampDate(isoStr: string): string {
  try {
    const d = parseISO(isoStr);
    if (isToday(d)) return `Today, ${format(d, 'h:mm a')}`;
    if (isYesterday(d)) return `Yesterday, ${format(d, 'h:mm a')}`;
    const currentYear = new Date().getFullYear();
    return format(d, d.getFullYear() === currentYear ? 'd MMM' : 'd MMM yyyy');
  } catch {
    return isoStr;
  }
}

export function isDueDateOverdue(dueDate: string | null, completed: boolean): boolean {
  if (!dueDate || completed) return false;
  try {
    const due = startOfDay(parseISO(dueDate));
    const today = startOfDay(new Date());
    return isBefore(due, today);
  } catch {
    return false;
  }
}

export function getWeekBounds(weekStartsOn: 0 | 1 = 1): { start: string; end: string } {
  const now = new Date();
  return {
    start: format(startOfWeek(now, { weekStartsOn }), 'yyyy-MM-dd'),
    end: format(endOfWeek(now, { weekStartsOn }), 'yyyy-MM-dd'),
  };
}

export function getMonthBounds(date: Date = new Date()): { start: string; end: string } {
  return {
    start: format(startOfMonth(date), 'yyyy-MM-dd'),
    end: format(endOfMonth(date), 'yyyy-MM-dd'),
  };
}

export function getPresetRange(
  preset: ReportPreset,
  customStart: string,
  customEnd: string
): { start: string | null; end: string | null; label: string } {
  const now = new Date();
  switch (preset) {
    case 'this_month':
      return {
        start: format(startOfMonth(now), 'yyyy-MM-dd'),
        end: format(endOfMonth(now), 'yyyy-MM-dd'),
        label: format(now, 'MMMM yyyy'),
      };
    case 'last_month': {
      const prev = subMonths(now, 1);
      return {
        start: format(startOfMonth(prev), 'yyyy-MM-dd'),
        end: format(endOfMonth(prev), 'yyyy-MM-dd'),
        label: format(prev, 'MMMM yyyy'),
      };
    }
    case 'last_30_days':
      return {
        start: format(subDays(now, 29), 'yyyy-MM-dd'),
        end: format(now, 'yyyy-MM-dd'),
        label: 'Last 30 days',
      };
    case 'this_year':
      return {
        start: format(startOfYear(now), 'yyyy-MM-dd'),
        end: format(endOfYear(now), 'yyyy-MM-dd'),
        label: format(now, 'yyyy'),
      };
    case 'all_time':
      return {
        start: null,
        end: null,
        label: 'All time',
      };
    case 'custom':
      return {
        start: customStart || null,
        end: customEnd || null,
        label:
          customStart && customEnd
            ? `${formatDateFull(customStart)} – ${formatDateFull(customEnd)}`
            : customStart
              ? `From ${formatDateFull(customStart)}`
              : customEnd
                ? `Until ${formatDateFull(customEnd)}`
                : 'Custom range',
      };
  }
}

export function getMonthLabel(monthKey: string): string {
  try {
    return format(parseISO(`${monthKey}-01`), 'MMM yy');
  } catch {
    return monthKey;
  }
}

export function getFullMonthLabel(monthKey: string): string {
  try {
    return format(parseISO(`${monthKey}-01`), 'MMMM yyyy');
  } catch {
    return monthKey;
  }
}
