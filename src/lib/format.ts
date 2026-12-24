import { BUSINESS_CONFIG } from './supabase';

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Custom quote';
  const numeric = typeof value === 'string' ? Number(value.replace(/[^\d.]/g, '')) : value;
  if (Number.isNaN(numeric) || numeric <= 0) {
    return typeof value === 'string' ? value : 'Custom quote';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Date TBD';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function buildWhatsAppUrl(message?: string): string {
  const text = encodeURIComponent(
    message ?? 'Hello Eventqora, I would like to enquire about planning an upcoming event.'
  );
  return `https://wa.me/${BUSINESS_CONFIG.whatsappNumber}?text=${text}`;
}

export function normalizeStatus(status: string | null | undefined): string {
  if (!status) return 'pending';
  return status.trim().toLowerCase();
}

export function formatStatusLabel(status: string | null | undefined): string {
  const normalized = normalizeStatus(status);
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function getStatusTone(status: string | null | undefined): string {
  switch (normalizeStatus(status)) {
    case 'confirmed':
    case 'approved':
    case 'resolved':
    case 'closed':
      return 'text-[#1F6A45]';
    case 'completed':
      return 'text-[#244E75]';
    case 'cancelled':
    case 'rejected':
      return 'text-[#9B2C2C]';
    case 'contacted':
    default:
      return 'text-[#86652A]';
  }
}

export function getStringField(
  row: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = ''
): string {
  if (!row) return fallback;
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'string' && val.trim().length > 0) return val.trim();
    if (typeof val === 'number') return String(val);
  }
  return fallback;
}

export function parseFeatures(features: unknown): string[] {
  if (!features) return [];
  if (Array.isArray(features)) {
    return features.map((f) => String(f).trim()).filter(Boolean);
  }
  if (typeof features === 'string') {
    const trimmed = features.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((f) => String(f).trim()).filter(Boolean);
        }
      } catch {
        // fall through to delimiter split
      }
    }
    return trimmed
      .split(/\r?\n|,/)
      .map((item) => item.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
  }
  if (typeof features === 'object') {
    const obj = features as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      return obj.items.map((f) => String(f).trim()).filter(Boolean);
    }
    return Object.entries(obj)
      .filter(([, val]) => val !== false && val !== null && val !== undefined && String(val).trim() !== '')
      .map(([key, val]) => (typeof val === 'boolean' ? key : String(val).trim()));
  }
  return [];
}

export function isFutureOrTodayDate(dateStr: string): boolean {
  if (!dateStr) return false;
  const input = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(input.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return input >= today;
}
