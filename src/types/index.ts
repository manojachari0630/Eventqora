export type RoutePath =
  | '/'
  | '/about'
  | '/services'
  | '/packages'
  | '/gallery'
  | '/book'
  | '/contact'
  | '/login'
  | '/register'
  | '/forgot-password'
  | '/dashboard'
  | '/admin'
  | '/admin/login'
  | '/admin/dashboard';

export type UserRole = 'admin' | 'customer' | null;

export type ProfileStatus = 'idle' | 'loading' | 'loaded' | 'missing' | 'error';

export interface Profile {
  id: string;
  full_name?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface ServiceRecord {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PackageRecord {
  id: string;
  name: string;
  description: string | null;
  price: number | string;
  features: unknown;
  is_active: boolean;
  created_at: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';

export interface BookingRecord {
  id: string;
  user_id: string | null;
  customer_name: string;
  email: string;
  phone: string;
  event_type: string;
  package_id: string | null;
  event_date: string;
  event_location: string;
  guest_count: number;
  requirements: string | null;
  status: string;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string | null;
  image_url: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export type EnquiryStatus = 'new' | 'contacted' | 'closed';

export interface EnquiryRecord {
  id: string;
  name?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  subject?: string | null;
  event_type?: string | null;
  message?: string | null;
  status?: EnquiryStatus | string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface ReviewRecord {
  id: string;
  user_id: string | null;
  customer_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
}

export interface TableDiagnostic {
  table: string;
  ok: boolean;
  count: number | null;
  error: string | null;
}

export interface DbResult<T> {
  data: T | null;
  error: string | null;
  isNotConfigured?: boolean;
}
