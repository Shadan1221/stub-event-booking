import type { EventCategory } from './types.ts';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatInr(paise: number): string {
  return inrFormatter.format(paise / 100);
}

export interface LocalDateBlock {
  day: string;
  month: string;
  weekday: string;
  time: string;
  year: string;
  full: string;
}

export function formatLocalDateBlock(iso: string): LocalDateBlock {
  const date = new Date(iso);
  return {
    day: new Intl.DateTimeFormat(undefined, { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date).toUpperCase(),
    weekday: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date).toUpperCase(),
    time: new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date),
    year: new Intl.DateTimeFormat(undefined, { year: 'numeric' }).format(date),
    full: new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date),
  };
}

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
};

export const CATEGORY_COLORS: Record<EventCategory, string> = {
  concert: '#1E4D45',
  conference: '#254666',
  sports: '#8A4B08',
  theatre: '#6B2737',
};
