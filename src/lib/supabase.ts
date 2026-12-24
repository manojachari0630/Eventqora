import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

// Existing Supabase Storage bucket keeps its exact original name: eventora-gallery
export const STORAGE_BUCKET =
  (import.meta.env.VITE_SUPABASE_STORAGE_BUCKET ?? '').trim() || 'eventora-gallery';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    /^https?:\/\//i.test(supabaseUrl) &&
    !supabaseUrl.includes('YOUR_SUPABASE') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  'Supabase is not connected yet. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables to enable live authentication, database, and storage operations.';

export function safeUrl(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const BUSINESS_CONFIG = {
  brand: 'Eventqora',
  tagline: 'Every Event, Beautifully Crafted.',
  phone: (import.meta.env.VITE_CONTACT_PHONE ?? '').trim() || '+91 98765 43210',
  email: (import.meta.env.VITE_CONTACT_EMAIL ?? '').trim() || 'concierge@eventqora.com',
  whatsappNumber: (
    (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').trim() || '919876543210'
  ).replace(/[^\d]/g, ''),
  addressLine1: '14 Atelier Courtyard, Lavelle Road',
  addressLine2: 'Bengaluru, Karnataka 560001, India',
  hours: 'Mon – Sun · 9:00 AM – 8:00 PM IST',
  mapQuery: 'Lavelle Road, Bengaluru, Karnataka 560001',
};
