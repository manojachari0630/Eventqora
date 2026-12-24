import type {
  BookingRecord,
  DbResult,
  EnquiryRecord,
  EnquiryStatus,
  GalleryItem,
  PackageRecord,
  Profile,
  ReviewRecord,
  ServiceRecord,
  TableDiagnostic,
} from '../types';
import { STORAGE_BUCKET, SUPABASE_NOT_CONFIGURED_MESSAGE, supabase } from './supabase';

function notConfigured<T>(): DbResult<T> {
  return { data: null, error: SUPABASE_NOT_CONFIGURED_MESSAGE, isNotConfigured: true };
}

function formatError(err: unknown): string {
  if (!err) return 'An unexpected database error occurred.';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return 'Request failed. Please verify your Supabase RLS policies and table schema.';
}

export const DB_REQUEST_TIMEOUT_MS = 12000;

export function withTimeout<T>(
  promise: PromiseLike<T>,
  ms = DB_REQUEST_TIMEOUT_MS,
  message = 'Request timed out while waiting for Supabase.'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(message));
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/* ---------------- DIAGNOSTICS ---------------- */

export async function runTableDiagnostics(): Promise<TableDiagnostic[]> {
  const tables = [
    'profiles',
    'services',
    'packages',
    'bookings',
    'gallery',
    'enquiries',
    'reviews',
  ];
  if (!supabase) {
    return tables.map((table) => ({
      table,
      ok: false,
      count: null,
      error: SUPABASE_NOT_CONFIGURED_MESSAGE,
    }));
  }

  return Promise.all(
    tables.map(async (table) => {
      try {
        const { count, error } = await withTimeout(
          supabase!.from(table).select('*', { count: 'exact', head: true }),
          DB_REQUEST_TIMEOUT_MS,
          `Diagnostic check timed out for "${table}".`
        );
        return {
          table,
          ok: !error,
          count: error ? null : count ?? 0,
          error: error ? formatError(error) : null,
        };
      } catch (err) {
        return {
          table,
          ok: false,
          count: null,
          error: formatError(err),
        };
      }
    })
  );
}

/* ---------------- PROFILES ---------------- */

export async function fetchUserProfile(
  userId: string,
  options?: { retryOnceOnMissing?: boolean }
): Promise<DbResult<Profile>> {
  if (!supabase) return notConfigured();

  const queryOnce = () =>
    withTimeout(
      supabase!.from('profiles').select('*').eq('id', userId).maybeSingle(),
      DB_REQUEST_TIMEOUT_MS,
      'Profile lookup timed out. Please verify your connection and Supabase RLS policies.'
    );

  try {
    let { data, error } = await queryOnce();
    if (error) return { data: null, error: formatError(error) };

    // Handle brief timing delay when a Supabase auth trigger creates the profile row
    if (!data && options?.retryOnceOnMissing) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      const retry = await queryOnce();
      if (retry.error) return { data: null, error: formatError(retry.error) };
      data = retry.data;
    }

    return { data: (data as Profile) ?? null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function updateCustomerProfile(
  userId: string,
  updates: { full_name: string; phone?: string | null }
): Promise<DbResult<Profile>> {
  if (!supabase) return notConfigured();

  // Strictly allow only safe profile fields; never permit role updates from frontend.
  const payload: Record<string, unknown> = {
    full_name: updates.full_name.trim(),
    phone: updates.phone?.trim() || null,
  };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select()
    .maybeSingle();

  if (error) {
    // Fallback if existing profiles table uses `name` instead of `full_name`
    if (error.message.toLowerCase().includes('full_name')) {
      const alt = await supabase
        .from('profiles')
        .update({ name: updates.full_name.trim(), phone: updates.phone?.trim() || null })
        .eq('id', userId)
        .select()
        .maybeSingle();
      if (alt.error) return { data: null, error: formatError(alt.error) };
      return { data: (alt.data as Profile) ?? null, error: null };
    }
    return { data: null, error: formatError(error) };
  }

  return { data: (data as Profile) ?? null, error: null };
}

export async function listProfiles(): Promise<DbResult<Profile[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading profiles timed out. Please check your connection and try again.'
    );

    if (error) {
      const fallback = await withTimeout(
        supabase.from('profiles').select('*'),
        DB_REQUEST_TIMEOUT_MS,
        'Loading profiles timed out. Please check your connection and try again.'
      );
      if (fallback.error) return { data: null, error: formatError(fallback.error) };
      return { data: (fallback.data as Profile[]) ?? [], error: null };
    }
    return { data: (data as Profile[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

/* ---------------- SERVICES ---------------- */

const SERVICE_COLUMNS = 'id, name, description, image_url, is_active, created_at';

export interface ServicePayload {
  name: string;
  description?: string | null;
  image_url?: string | null;
  is_active: boolean;
}

export async function listServices(): Promise<DbResult<ServiceRecord[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase.from('services').select(SERVICE_COLUMNS).order('created_at', { ascending: true }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading services timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: (data as ServiceRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listActiveServices(): Promise<DbResult<ServiceRecord[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('services')
        .select(SERVICE_COLUMNS)
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading active services timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: (data as ServiceRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function createService(
  payload: ServicePayload
): Promise<DbResult<ServiceRecord>> {
  if (!supabase) return notConfigured();
  const name = payload.name.trim();
  if (!name) return { data: null, error: 'Service name is required.' };

  try {
    const { data, error } = await withTimeout(
      supabase
        .from('services')
        .insert({
          name,
          description: payload.description?.trim() || null,
          image_url: payload.image_url?.trim() || null,
          is_active: payload.is_active,
        })
        .select(SERVICE_COLUMNS)
        .single(),
      DB_REQUEST_TIMEOUT_MS,
      'Saving service timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as ServiceRecord, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function updateService(
  id: string,
  payload: Partial<ServicePayload>
): Promise<DbResult<ServiceRecord>> {
  if (!supabase) return notConfigured();
  const updates: Record<string, unknown> = {};
  if (payload.name !== undefined) {
    const name = payload.name.trim();
    if (!name) return { data: null, error: 'Service name is required.' };
    updates.name = name;
  }
  if (payload.description !== undefined) {
    updates.description = payload.description?.trim() || null;
  }
  if (payload.image_url !== undefined) {
    updates.image_url = payload.image_url?.trim() || null;
  }
  if (payload.is_active !== undefined) {
    updates.is_active = payload.is_active;
  }

  try {
    const { data, error } = await withTimeout(
      supabase
        .from('services')
        .update(updates)
        .eq('id', id)
        .select(SERVICE_COLUMNS)
        .single(),
      DB_REQUEST_TIMEOUT_MS,
      'Updating service timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as ServiceRecord, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function toggleServiceActive(
  id: string,
  isActive: boolean
): Promise<DbResult<ServiceRecord>> {
  return updateService(id, { is_active: isActive });
}

export async function deleteService(id: string): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  try {
    const { error } = await withTimeout(
      supabase.from('services').delete().eq('id', id),
      DB_REQUEST_TIMEOUT_MS,
      'Deleting service timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function importDefaultServices(
  defaults: ServicePayload[]
): Promise<DbResult<{ inserted: number; skipped: number }>> {
  if (!supabase) return notConfigured();
  try {
    const { data: existing, error: fetchError } = await withTimeout(
      supabase.from('services').select('name'),
      DB_REQUEST_TIMEOUT_MS,
      'Checking existing services timed out. Please check your connection and try again.'
    );
    if (fetchError) return { data: null, error: formatError(fetchError) };

    const existingNames = new Set(
      ((existing as { name?: string | null }[]) ?? [])
        .map((row) => (row.name || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const seenInBatch = new Set<string>();
    const toInsert = defaults
      .map((srv) => ({
        name: srv.name.trim(),
        description: srv.description?.trim() || null,
        image_url: srv.image_url?.trim() || null,
        is_active: srv.is_active,
      }))
      .filter((srv) => {
        const key = srv.name.toLowerCase();
        if (!key || existingNames.has(key) || seenInBatch.has(key)) return false;
        seenInBatch.add(key);
        return true;
      });

    const skipped = defaults.length - toInsert.length;
    if (toInsert.length === 0) {
      return { data: { inserted: 0, skipped }, error: null };
    }

    const { data: insertedRows, error: insertError } = await withTimeout(
      supabase.from('services').insert(toInsert).select(SERVICE_COLUMNS),
      DB_REQUEST_TIMEOUT_MS,
      'Importing default services timed out. Please check your connection and try again.'
    );
    if (insertError) return { data: null, error: formatError(insertError) };

    return {
      data: {
        inserted: (insertedRows as ServiceRecord[] | null)?.length ?? toInsert.length,
        skipped,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

/* ---------------- PACKAGES ---------------- */

const PACKAGE_COLUMNS = 'id, name, description, price, features, is_active, created_at';

export interface PackagePayload {
  name: string;
  description?: string | null;
  price: number;
  features: string[];
  is_active: boolean;
}

export async function listPackages(options?: {
  activeOnly?: boolean;
}): Promise<DbResult<PackageRecord[]>> {
  if (!supabase) return notConfigured();

  let query = supabase
    .from('packages')
    .select(PACKAGE_COLUMNS)
    .order('price', { ascending: true });

  if (options?.activeOnly) {
    query = query.eq('is_active', true);
  }

  try {
    const { data, error } = await withTimeout(
      query,
      DB_REQUEST_TIMEOUT_MS,
      'Loading packages timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: (data as PackageRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listActivePackages(): Promise<DbResult<PackageRecord[]>> {
  return listPackages({ activeOnly: true });
}

export async function createPackage(
  payload: PackagePayload
): Promise<DbResult<PackageRecord>> {
  if (!supabase) return notConfigured();
  const { data, error } = await supabase
    .from('packages')
    .insert({
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
      price: payload.price,
      features: payload.features,
      is_active: payload.is_active,
    })
    .select(PACKAGE_COLUMNS)
    .single();
  if (error) return { data: null, error: formatError(error) };
  return { data: data as PackageRecord, error: null };
}

export async function updatePackage(
  id: string,
  payload: Partial<PackagePayload>
): Promise<DbResult<PackageRecord>> {
  if (!supabase) return notConfigured();
  const updates: Record<string, unknown> = {};
  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.description !== undefined) updates.description = payload.description?.trim() || null;
  if (payload.price !== undefined) updates.price = payload.price;
  if (payload.features !== undefined) updates.features = payload.features;
  if (payload.is_active !== undefined) updates.is_active = payload.is_active;

  const { data, error } = await supabase
    .from('packages')
    .update(updates)
    .eq('id', id)
    .select(PACKAGE_COLUMNS)
    .single();
  if (error) return { data: null, error: formatError(error) };
  return { data: data as PackageRecord, error: null };
}

export async function togglePackageActive(
  id: string,
  isActive: boolean
): Promise<DbResult<PackageRecord>> {
  return updatePackage(id, { is_active: isActive });
}

export async function deletePackage(id: string): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  const { error } = await supabase.from('packages').delete().eq('id', id);
  if (error) return { data: null, error: formatError(error) };
  return { data: null, error: null };
}

/* ---------------- BOOKINGS ---------------- */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

const BOOKING_COLUMNS =
  'id, user_id, customer_name, email, phone, event_type, package_id, event_date, event_location, guest_count, requirements, status, created_at';

export interface CreateBookingInput {
  customerName: string;
  email: string;
  phone: string;
  eventType: string;
  packageId: string;
  eventDate: string;
  eventLocation: string;
  guestCount: number;
  requirements?: string | null;
}

export async function listMyBookings(userId: string): Promise<DbResult<BookingRecord[]>> {
  if (!supabase) return notConfigured();
  if (!isValidUuid(userId)) {
    return { data: null, error: 'Invalid authenticated user ID.' };
  }

  try {
    const { data, error } = await withTimeout(
      supabase
        .from('bookings')
        .select(BOOKING_COLUMNS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading your bookings timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as BookingRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listAllBookings(): Promise<DbResult<BookingRecord[]>> {
  if (!supabase) return notConfigured();

  try {
    const { data, error } = await withTimeout(
      supabase
        .from('bookings')
        .select(BOOKING_COLUMNS)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading bookings timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as BookingRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

/**
 * Inserts a booking using ONLY the exact columns of public.bookings.
 * Always derives user_id from supabase.auth.getUser() and verifies that
 * package_id is a real UUID present in public.packages.
 */
export async function createBooking(input: CreateBookingInput): Promise<DbResult<BookingRecord>> {
  if (!supabase) return notConfigured();

  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData?.user?.id) {
    return {
      data: null,
      error: authErr?.message || 'Please sign in to submit a booking.',
    };
  }
  const userId = userData.user.id;

  const packageId = input.packageId.trim();
  if (!isValidUuid(packageId)) {
    return {
      data: null,
      error: 'Please select a valid package from the database before booking.',
    };
  }

  // Confirm the selected package UUID exists and is active in public.packages
  const { data: pkgRow, error: pkgErr } = await supabase
    .from('packages')
    .select('id, is_active')
    .eq('id', packageId)
    .maybeSingle();

  if (pkgErr) {
    return {
      data: null,
      error: `Could not verify the selected package: ${formatError(pkgErr)}`,
    };
  }
  if (!pkgRow?.id) {
    return {
      data: null,
      error: 'The selected package could not be found in the packages table.',
    };
  }
  if (pkgRow.is_active === false) {
    return {
      data: null,
      error: 'The selected package is no longer active. Please choose an active package.',
    };
  }

  const guestCount = Math.round(Number(input.guestCount));
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 50000) {
    return { data: null, error: 'Number of guests must be a valid whole number.' };
  }

  const payload = {
    user_id: userId,
    customer_name: input.customerName.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    event_type: input.eventType.trim(),
    package_id: pkgRow.id as string,
    event_date: input.eventDate,
    event_location: input.eventLocation.trim(),
    guest_count: guestCount,
    requirements: input.requirements?.trim() || null,
    status: 'pending',
  };

  const { data, error } = await supabase
    .from('bookings')
    .insert(payload)
    .select(BOOKING_COLUMNS)
    .single();

  if (error) return { data: null, error: formatError(error) };
  if (!data) return { data: null, error: 'Booking was not returned by the database.' };

  return { data: data as BookingRecord, error: null };
}

export async function updateBookingStatus(
  id: string,
  status: string
): Promise<DbResult<BookingRecord>> {
  if (!supabase) return notConfigured();

  const { data, error } = await supabase
    .from('bookings')
    .update({ status })
    .eq('id', id)
    .select(BOOKING_COLUMNS)
    .single();

  if (error) return { data: null, error: formatError(error) };
  return { data: data as BookingRecord, error: null };
}

/* ---------------- GALLERY & STORAGE (eventora-gallery) ---------------- */

const GALLERY_COLUMNS = 'id, title, category, image_url, description, is_active, created_at';

export interface GalleryInput {
  title: string;
  category?: string | null;
  image_url: string;
  description?: string | null;
  is_active?: boolean;
}

export async function listGallery(): Promise<DbResult<GalleryItem[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('gallery')
        .select(GALLERY_COLUMNS)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading gallery timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as GalleryItem[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listActiveGallery(): Promise<DbResult<GalleryItem[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('gallery')
        .select(GALLERY_COLUMNS)
        .eq('is_active', true)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading gallery timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as GalleryItem[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function uploadGalleryImage(
  file: File,
  folder = 'events'
): Promise<DbResult<{ publicUrl: string; storagePath: string; bucket: string }>> {
  if (!supabase) return notConfigured();

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  if (!allowedTypes.includes(file.type)) {
    return { data: null, error: 'Please upload a valid JPEG, PNG, WebP, or AVIF image.' };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { data: null, error: 'Image size must be 10 MB or smaller.' };
  }

  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const safeBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 40);
  const path = `${folder}/${Date.now()}-${safeBase || 'photo'}.${ext}`;

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });

  if (error) {
    return {
      data: null,
      error: `Upload to bucket "${STORAGE_BUCKET}" failed: ${formatError(error)}`,
    };
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return {
    data: {
      publicUrl: data.publicUrl,
      storagePath: path,
      bucket: STORAGE_BUCKET,
    },
    error: null,
  };
}

export async function uploadServiceImage(
  file: File
): Promise<DbResult<{ publicUrl: string; storagePath: string; bucket: string }>> {
  if (!supabase) return notConfigured();

  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const allowedExts = ['jpg', 'jpeg', 'png', 'webp'];
  const validType = allowedMimes.includes(file.type.toLowerCase()) || (!file.type && allowedExts.includes(ext));

  if (!validType || !allowedExts.includes(ext)) {
    return {
      data: null,
      error: 'Please select a valid JPG, JPEG, PNG, or WEBP image file.',
    };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { data: null, error: 'Image size must be 10 MB or smaller.' };
  }

  const safeBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 40);
  const path = `services/${Date.now()}-${safeBase || 'service'}.${ext}`;
  const contentType =
    file.type && allowedMimes.includes(file.type.toLowerCase())
      ? file.type
      : ext === 'png'
      ? 'image/png'
      : ext === 'webp'
      ? 'image/webp'
      : 'image/jpeg';

  try {
    const { error } = await withTimeout(
      supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType,
      }),
      25000,
      `Uploading image to "${STORAGE_BUCKET}" timed out. Please check your connection and try again.`
    );

    if (error) {
      return {
        data: null,
        error: `Upload to bucket "${STORAGE_BUCKET}" failed: ${formatError(error)}`,
      };
    }

    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return {
      data: {
        publicUrl: data.publicUrl,
        storagePath: path,
        bucket: STORAGE_BUCKET,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function createGalleryItem(
  input: GalleryInput
): Promise<DbResult<GalleryItem>> {
  if (!supabase) return notConfigured();
  const title = input.title.trim();
  const imageUrl = input.image_url.trim();
  if (!title) return { data: null, error: 'Title is required.' };
  if (!imageUrl) return { data: null, error: 'Image URL is required.' };

  const payload = {
    title,
    category: input.category?.trim() || null,
    image_url: imageUrl,
    description: input.description?.trim() || null,
    is_active: input.is_active !== false,
  };

  try {
    const { data, error } = await withTimeout(
      supabase.from('gallery').insert(payload).select(GALLERY_COLUMNS).single(),
      DB_REQUEST_TIMEOUT_MS,
      'Saving gallery item timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as GalleryItem, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function updateGalleryItem(
  id: string,
  input: Partial<GalleryInput>
): Promise<DbResult<GalleryItem>> {
  if (!supabase) return notConfigured();

  const payload: {
    title?: string;
    category?: string | null;
    image_url?: string;
    description?: string | null;
    is_active?: boolean;
  } = {};

  if (input.title !== undefined) {
    const trimmed = input.title.trim();
    if (!trimmed) return { data: null, error: 'Title is required.' };
    payload.title = trimmed;
  }
  if (input.category !== undefined) {
    payload.category = input.category?.trim() || null;
  }
  if (input.image_url !== undefined) {
    const trimmed = input.image_url.trim();
    if (!trimmed) return { data: null, error: 'Image URL is required.' };
    payload.image_url = trimmed;
  }
  if (input.description !== undefined) {
    payload.description = input.description?.trim() || null;
  }
  if (input.is_active !== undefined) {
    payload.is_active = input.is_active;
  }

  try {
    const { data, error } = await withTimeout(
      supabase.from('gallery').update(payload).eq('id', id).select(GALLERY_COLUMNS).single(),
      DB_REQUEST_TIMEOUT_MS,
      'Updating gallery item timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as GalleryItem, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function toggleGalleryActive(
  id: string,
  isActive: boolean
): Promise<DbResult<GalleryItem>> {
  return updateGalleryItem(id, { is_active: isActive });
}

export async function deleteGalleryItem(id: string): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  try {
    const { error } = await withTimeout(
      supabase.from('gallery').delete().eq('id', id),
      DB_REQUEST_TIMEOUT_MS,
      'Deleting gallery item timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function importDefaultGallery(
  defaults: GalleryInput[]
): Promise<DbResult<{ inserted: number; skipped: number }>> {
  if (!supabase) return notConfigured();
  try {
    const { data: existing, error: fetchError } = await withTimeout(
      supabase.from('gallery').select('id, title, image_url'),
      DB_REQUEST_TIMEOUT_MS,
      'Checking existing gallery items timed out. Please check your connection and try again.'
    );
    if (fetchError) return { data: null, error: formatError(fetchError) };

    const existingRows = (existing as Pick<GalleryItem, 'id' | 'title' | 'image_url'>[]) ?? [];
    const existingUrls = new Set(
      existingRows
        .map((row) => String(row.image_url || '').trim().toLowerCase())
        .filter(Boolean)
    );
    const existingTitles = new Set(
      existingRows
        .map((row) => String(row.title || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const toInsert = defaults
      .map((item) => ({
        title: item.title.trim(),
        category: item.category?.trim() || null,
        image_url: item.image_url.trim(),
        description: item.description?.trim() || null,
        is_active: item.is_active !== false,
      }))
      .filter((item) => {
        const urlKey = item.image_url.toLowerCase();
        const titleKey = item.title.toLowerCase();
        if (
          !titleKey ||
          !urlKey ||
          existingUrls.has(urlKey) ||
          existingTitles.has(titleKey) ||
          seenUrls.has(urlKey) ||
          seenTitles.has(titleKey)
        ) {
          return false;
        }
        seenUrls.add(urlKey);
        seenTitles.add(titleKey);
        return true;
      });

    const skipped = defaults.length - toInsert.length;
    if (toInsert.length === 0) {
      return { data: { inserted: 0, skipped }, error: null };
    }

    const { data: insertedRows, error: insertError } = await withTimeout(
      supabase.from('gallery').insert(toInsert).select(GALLERY_COLUMNS),
      DB_REQUEST_TIMEOUT_MS,
      'Importing default gallery items timed out. Please check your connection and try again.'
    );
    if (insertError) return { data: null, error: formatError(insertError) };

    return {
      data: {
        inserted: (insertedRows as GalleryItem[] | null)?.length ?? toInsert.length,
        skipped,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

/* ---------------- ENQUIRIES ---------------- */

export async function createEnquiry(
  payload: Partial<EnquiryRecord>
): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  try {
    // Do NOT chain .select() here: public visitors are only permitted to INSERT
    // into public.enquiries, never SELECT. Requesting RETURNING * violates RLS.
    const { error } = await withTimeout(
      supabase.from('enquiries').insert({
        name: payload.name,
        email: payload.email,
        phone: payload.phone ?? null,
        subject: payload.subject ?? 'General Enquiry',
        message: payload.message,
        status: payload.status ?? 'new',
      }),
      DB_REQUEST_TIMEOUT_MS,
      'Submitting your enquiry timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listEnquiries(): Promise<DbResult<EnquiryRecord[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase.from('enquiries').select('*').order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading enquiries timed out. Please check your connection and try again.'
    );

    if (error) {
      const fallback = await withTimeout(
        supabase.from('enquiries').select('*'),
        DB_REQUEST_TIMEOUT_MS,
        'Loading enquiries timed out. Please check your connection and try again.'
      );
      if (fallback.error) return { data: null, error: formatError(fallback.error) };
      return { data: (fallback.data as EnquiryRecord[]) ?? [], error: null };
    }
    return { data: (data as EnquiryRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

const VALID_ENQUIRY_STATUSES: readonly EnquiryStatus[] = ['new', 'contacted', 'closed'];

export async function updateEnquiryStatus(
  id: string,
  status: EnquiryStatus
): Promise<DbResult<EnquiryRecord>> {
  if (!supabase) return notConfigured();
  if (!VALID_ENQUIRY_STATUSES.includes(status)) {
    return {
      data: null,
      error: `Invalid enquiry status "${status}". Allowed values are new, contacted, or closed.`,
    };
  }
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('enquiries')
        .update({ status })
        .eq('id', id)
        .select()
        .single(),
      DB_REQUEST_TIMEOUT_MS,
      'Updating enquiry status timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as EnquiryRecord, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function deleteEnquiry(id: string): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  const { error } = await supabase.from('enquiries').delete().eq('id', id);
  if (error) return { data: null, error: formatError(error) };
  return { data: null, error: null };
}

/* ---------------- REVIEWS ---------------- */

const REVIEW_COLUMNS = 'id, user_id, customer_name, rating, comment, is_approved, created_at';

export interface CreateReviewInput {
  user_id?: string | null;
  customer_name: string;
  rating: number;
  comment: string;
}

export async function listReviews(): Promise<DbResult<ReviewRecord[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('reviews')
        .select(REVIEW_COLUMNS)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading reviews timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as ReviewRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function listApprovedReviews(): Promise<DbResult<ReviewRecord[]>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('reviews')
        .select(REVIEW_COLUMNS)
        .eq('is_approved', true)
        .order('created_at', { ascending: false }),
      DB_REQUEST_TIMEOUT_MS,
      'Loading reviews timed out. Please check your connection and try again.'
    );

    if (error) return { data: null, error: formatError(error) };
    return { data: (data as ReviewRecord[]) ?? [], error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function createReview(
  input: CreateReviewInput
): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();

  const customerName = input.customer_name.trim();
  const comment = input.comment.trim();
  const rating = Math.round(Number(input.rating));

  if (!customerName) return { data: null, error: 'Customer name is required.' };
  if (!comment) return { data: null, error: 'Review comment is required.' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { data: null, error: 'Rating must be a whole number between 1 and 5.' };
  }

  const payload = {
    user_id: input.user_id && isValidUuid(input.user_id) ? input.user_id : null,
    customer_name: customerName,
    rating,
    comment,
    is_approved: false,
  };

  try {
    // Do not chain .select() so INSERT succeeds even when public SELECT RLS only allows is_approved = true.
    const { error } = await withTimeout(
      supabase.from('reviews').insert(payload),
      DB_REQUEST_TIMEOUT_MS,
      'Submitting your review timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function updateReviewApproval(
  id: string,
  isApproved: boolean
): Promise<DbResult<ReviewRecord>> {
  if (!supabase) return notConfigured();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('reviews')
        .update({ is_approved: isApproved })
        .eq('id', id)
        .select(REVIEW_COLUMNS)
        .single(),
      DB_REQUEST_TIMEOUT_MS,
      'Updating review status timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: data as ReviewRecord, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}

export async function deleteReview(id: string): Promise<DbResult<null>> {
  if (!supabase) return notConfigured();
  try {
    const { error } = await withTimeout(
      supabase.from('reviews').delete().eq('id', id),
      DB_REQUEST_TIMEOUT_MS,
      'Deleting review timed out. Please check your connection and try again.'
    );
    if (error) return { data: null, error: formatError(error) };
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatError(err) };
  }
}
