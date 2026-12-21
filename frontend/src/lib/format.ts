import type { BatchStatus, Crop, DisplayStatus, IssueCategory, Unit } from '../api';

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });

export const formatKobo = (kobo: number) => naira.format(Math.round(kobo / 100));
export const nairaToKobo = (naira: number) => Math.round(naira * 100);

const TZ = 'Africa/Lagos';

export function formatDay(date: string) {
  return new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('en-NG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TZ,
  }).format(new Date(iso));
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(
    new Date(iso),
  );
}

export function timeLeft(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return 'closed';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h ${mins % 60} min`;
  return `${Math.floor(hours / 24)} days`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export function todayLagos(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const cropLabel: Record<Crop, string> = { TOMATO: 'Tomatoes', PEPPER: 'Peppers' };
export const unitLabel = (unit: Unit, qty = 2) =>
  unit === 'CRATE' ? (qty === 1 ? 'crate' : 'crates') : qty === 1 ? 'bag' : 'bags';

export const batchStatusLabel: Record<BatchStatus, string> = {
  OPEN: 'Taking reservations',
  POOLED: 'Pooled',
  SUPPLY_CONFIRMED: 'Supply confirmed',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Delivered',
  RELEASED: "Didn't fill",
  CANCELLED: 'Cancelled',
};

export const displayStatusLabel: Record<DisplayStatus, string> = {
  RESERVED: 'Reserved',
  POOLED: 'Pooled',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Delivered',
  RECEIVED: 'Received',
  DIDNT_FILL: "Didn't fill",
  ROLLED_OVER: 'Rolled over',
  RELEASED: 'Released',
  CANCELLED: 'Cancelled',
};

export const issueCategoryLabel: Record<IssueCategory, string> = {
  BRUISED_OR_SPOILED: 'Bruised or spoiled',
  FEWER_UNITS: 'Fewer than ordered',
  WRONG_CROP: 'Wrong crop',
  OTHER: 'Something else',
};

export type Tone = 'neutral' | 'green' | 'amber' | 'danger' | 'primary';

export function batchTone(status: BatchStatus): Tone {
  if (status === 'DELIVERED') return 'green';
  if (status === 'RELEASED' || status === 'CANCELLED') return 'danger';
  if (status === 'IN_TRANSIT' || status === 'SUPPLY_CONFIRMED') return 'primary';
  if (status === 'POOLED') return 'amber';
  return 'neutral';
}

export function displayTone(status: DisplayStatus): Tone {
  if (status === 'DELIVERED' || status === 'RECEIVED') return 'green';
  if (status === 'DIDNT_FILL') return 'amber';
  if (status === 'RELEASED' || status === 'CANCELLED') return 'danger';
  if (status === 'IN_TRANSIT' || status === 'POOLED') return 'primary';
  return 'neutral';
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function whatsappHref(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function closesIn(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return 'Closed';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${Math.max(mins, 1)} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export const shortDay = (date: string) => formatDay(date).replace(',', '').split(' ').slice(0, 2).join(' ');
export const unitName = (unit: Unit) => (unit === 'CRATE' ? 'crate' : 'bag');
