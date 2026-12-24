import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarCheck2,
  Check,
  Database,
  Eye,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  Shield,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import {
  listAllBookings,
  listEnquiries,
  listGallery,
  listPackages,
  listProfiles,
  listReviews,
  listServices,
  runTableDiagnostics,
  updateBookingStatus,
} from '../lib/db';
import {
  formatDate,
  formatStatusLabel,
  getStatusTone,
  getStringField,
  normalizeStatus,
} from '../lib/format';
import { BUSINESS_CONFIG, isSupabaseConfigured, STORAGE_BUCKET } from '../lib/supabase';
import { InlineNotice, LoadingState } from '../components/Feedback';
import {
  EnquiriesManager,
  GalleryManager,
  PackagesManager,
  ReviewsManager,
  ServicesManager,
} from '../components/admin/AdminSubPanels';
import type {
  BookingRecord,
  EnquiryRecord,
  GalleryItem,
  PackageRecord,
  Profile,
  ReviewRecord,
  ServiceRecord,
  TableDiagnostic,
} from '../types';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'customers'
  | 'services'
  | 'packages'
  | 'gallery'
  | 'enquiries'
  | 'reviews'
  | 'settings';

const SIDEBAR_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'services', label: 'Services', icon: Briefcase },
  { id: 'packages', label: 'Packages', icon: Package },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AdminDashboard() {
  useSeo(
    'Admin Dashboard — Eventqora Management Console',
    'Independent Eventqora administrator panel for bookings, customers, services, packages, gallery, enquiries, and reviews.'
  );
  const { user, profile, isAdmin, loading: authLoading, signOut } = useAuth();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [bookingNotice, setBookingNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [detailBooking, setDetailBooking] = useState<BookingRecord | null>(null);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);

  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');

  const [diagnostics, setDiagnostics] = useState<TableDiagnostic[] | null>(null);
  const [runningDiag, setRunningDiag] = useState(false);

  // Route protection and role enforcement are handled by <AdminRoute> in App.tsx.

  const loadAll = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setBookingsError(null);
    setServicesError(null);
    setGalleryError(null);
    setReviewsError(null);
    try {
      const [bRes, sRes, pRes, gRes, prRes, eRes, rRes] = await Promise.all([
        listAllBookings(),
        listServices(),
        listPackages(),
        listGallery(),
        listProfiles(),
        listEnquiries(),
        listReviews(),
      ]);

      const firstError =
        bRes.error || sRes.error || pRes.error || gRes.error || prRes.error || eRes.error || rRes.error;
      if (firstError) setError(firstError);
      setBookingsError(bRes.error);
      setServicesError(sRes.error);
      setGalleryError(gRes.error);
      setReviewsError(rRes.error);

      setBookings(bRes.data ?? []);
      setServices(sRes.data ?? []);
      setPackages(pRes.data ?? []);
      setGallery(gRes.data ?? []);
      setProfiles(prRes.data ?? []);
      setEnquiries(eRes.data ?? []);
      setReviews(rRes.data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync studio records right now.';
      setError(msg);
      setBookingsError(msg);
      setServicesError(msg);
      setGalleryError(msg);
      setReviewsError(msg);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAdmin || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    void loadAll();
  }, [authLoading, isAdmin, loadAll]);

  const packageMap = useMemo(() => {
    const map = new Map<string, string>();
    packages.forEach((pkg) => {
      if (pkg.id && pkg.name) map.set(pkg.id, pkg.name);
    });
    return map;
  }, [packages]);

  const resolvePackageName = useCallback(
    (packageId: string | null | undefined) => {
      if (!packageId) return '—';
      return packageMap.get(String(packageId)) ?? 'Selected Package';
    },
    [packageMap]
  );

  const metrics = useMemo(() => {
    const out = {
      total: bookings.length,
      pending: 0,
      confirmed: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
      customers: profiles.filter((p) => (p.role || 'customer').toLowerCase() !== 'admin').length,
    };
    bookings.forEach((b) => {
      const s = normalizeStatus(b.status);
      if (s === 'pending') out.pending += 1;
      else if (s === 'confirmed') out.confirmed += 1;
      else if (s === 'completed') out.completed += 1;
      else if (s === 'rejected') out.rejected += 1;
      else if (s === 'cancelled') out.cancelled += 1;
    });
    return out;
  }, [bookings, profiles]);

  const bookingCountByEmail = useMemo(() => {
    const map = new Map<string, number>();
    bookings.forEach((b) => {
      const em = (b.email || '').toLowerCase();
      if (em) map.set(em, (map.get(em) ?? 0) + 1);
    });
    return map;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const status = normalizeStatus(b.status);
      const matchesStatus = bookingStatusFilter === 'all' || status === bookingStatusFilter;
      const needle = bookingSearch.toLowerCase().trim();
      const pkgName = resolvePackageName(b.package_id).toLowerCase();
      const matchesSearch =
        !needle ||
        (b.customer_name || '').toLowerCase().includes(needle) ||
        (b.email || '').toLowerCase().includes(needle) ||
        (b.phone || '').toLowerCase().includes(needle) ||
        (b.event_type || '').toLowerCase().includes(needle) ||
        (b.event_location || '').toLowerCase().includes(needle) ||
        pkgName.includes(needle);
      return matchesStatus && matchesSearch;
    });
  }, [bookings, bookingSearch, bookingStatusFilter, resolvePackageName]);

  const filteredCustomers = useMemo(() => {
    const needle = customerSearch.toLowerCase().trim();
    if (!needle) return profiles;
    return profiles.filter(
      (p) =>
        getStringField(p, ['full_name', 'name']).toLowerCase().includes(needle) ||
        getStringField(p, ['email']).toLowerCase().includes(needle) ||
        getStringField(p, ['phone']).toLowerCase().includes(needle)
    );
  }, [profiles, customerSearch]);

  const handleBookingStatus = async (id: string, status: string) => {
    setBookingNotice(null);
    const res = await updateBookingStatus(id, status);
    if (res.error) {
      setBookingNotice({ type: 'error', text: res.error });
      return;
    }
    setBookings((prev) => prev.map((b) => (b.id === id ? (res.data ?? { ...b, status }) : b)));
    if (detailBooking?.id === id) {
      setDetailBooking(res.data ?? { ...detailBooking, status });
    }
    setBookingNotice({ type: 'success', text: `Booking updated to ${formatStatusLabel(status)}.` });
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/admin/login');
  };

  const handleRunDiagnostics = async () => {
    setRunningDiag(true);
    const results = await runTableDiagnostics();
    setDiagnostics(results);
    setRunningDiag(false);
  };

  if (authLoading || !user || !isAdmin) {
    return null;
  }

  const adminName =
    getStringField(profile as Record<string, unknown> | null, ['full_name', 'name']) ||
    user.email?.split('@')[0] ||
    'Administrator';

  const currentLabel = SIDEBAR_ITEMS.find((i) => i.id === tab)?.label ?? 'Dashboard';

  const barStats = [
    { label: 'Pending', value: metrics.pending, color: 'bg-[#B6904B]' },
    { label: 'Confirmed', value: metrics.confirmed, color: 'bg-[#1F6A45]' },
    { label: 'Completed', value: metrics.completed, color: 'bg-[#244E75]' },
    { label: 'Rejected / Cancelled', value: metrics.rejected + metrics.cancelled, color: 'bg-[#9B2C2C]' },
  ];
  const barMax = Math.max(1, metrics.total);

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Desktop Independent Sidebar */}
      <aside className="hidden lg:flex lg:w-64 bg-obsidian text-ivory border-r border-champagne/15 flex-col shrink-0 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-ivory/10">
          <p className="font-display text-2xl font-semibold tracking-wide text-champagne">
            Eventqora
          </p>
          <p className="text-xs text-ivory-muted mt-0.5">Management Console</p>
        </div>

        <nav aria-label="Admin sidebar" className="flex-1 overflow-y-auto p-3 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-champagne text-obsidian font-medium'
                    : 'text-ivory/80 hover:text-champagne hover:bg-ivory/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-ivory/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-[#F2A6A0] hover:bg-ivory/5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="absolute inset-0 bg-obsidian/70" />
          <aside
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-72 max-w-[82vw] bg-obsidian text-ivory h-full flex flex-col border-r border-champagne/20"
          >
            <div className="px-5 py-4 border-b border-ivory/10 flex items-center justify-between">
              <div>
                <p className="font-display text-2xl font-semibold text-champagne">Eventqora</p>
                <p className="text-xs text-ivory-muted">Management Console</p>
              </div>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOpen(false)}
                className="text-ivory-muted hover:text-ivory cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-left cursor-pointer ${
                      active
                        ? 'bg-champagne text-obsidian font-medium'
                        : 'text-ivory/80 hover:text-champagne hover:bg-ivory/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-ivory/10">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-[#F2A6A0] hover:bg-ivory/5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Right Column: Independent Top Bar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-sand px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-ink hover:text-gold-deep cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-ink-muted truncate">Admin / {currentLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={loadAll}
              className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-medium border border-sand text-ink hover:border-ink transition-colors cursor-pointer"
            >
              Refresh Data
            </button>
            <div className="flex items-center gap-2.5 pl-4 border-l border-sand">
              <span className="w-8 h-8 rounded-full bg-charcoal text-champagne flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </span>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-ink">{adminName}</p>
                <p className="text-[11px] text-ink-muted">Administrator</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 space-y-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl text-ink">{currentLabel}</h1>
          </div>

          {error && (
            <div className="space-y-3">
              <InlineNotice type="error" title="Supabase query notice" message={error} />
              <button
                type="button"
                onClick={() => void loadAll()}
                className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                Retry Sync
              </button>
            </div>
          )}
          {loading && <LoadingState label="Syncing studio records…" />}

          {/* 1. DASHBOARD OVERVIEW */}
          {!loading && tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-sand divide-y lg:divide-y-0 lg:divide-x divide-sand">
                {[
                  { label: 'Total Bookings', value: metrics.total },
                  { label: 'Pending', value: metrics.pending },
                  { label: 'Confirmed', value: metrics.confirmed },
                  { label: 'Completed', value: metrics.completed },
                  { label: 'Total Customers', value: metrics.customers },
                ].map((stat) => (
                  <div key={stat.label} className="p-5 sm:p-6">
                    <p className="text-xs uppercase tracking-wide text-ink-muted">{stat.label}</p>
                    <p className="mt-2 font-display text-4xl text-ink tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                {/* Booking Statistics Distribution */}
                <div className="xl:col-span-5 bg-white border border-sand p-6 space-y-5">
                  <h2 className="font-display text-2xl text-ink">Booking Statistics</h2>
                  <div className="space-y-4">
                    {barStats.map((row) => {
                      const pct = Math.round((row.value / barMax) * 100);
                      return (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-ink font-medium">{row.label}</span>
                            <span className="font-mono text-ink-muted tabular-nums">
                              {row.value} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full bg-linen overflow-hidden">
                            <div
                              className={`h-full ${row.color} transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Bookings */}
                <div className="xl:col-span-7 bg-white border border-sand p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-2xl text-ink">Recent Bookings</h2>
                    <button
                      type="button"
                      onClick={() => setTab('bookings')}
                      className="text-xs text-gold-deep hover:text-ink underline underline-offset-4 cursor-pointer"
                    >
                      View all bookings
                    </button>
                  </div>
                  {bookings.length === 0 ? (
                    <p className="text-sm text-ink-muted py-6">No bookings recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left min-w-[460px]">
                        <thead className="border-b border-sand text-xs uppercase text-ink-muted">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Customer</th>
                            <th className="py-2.5 pr-4 font-medium">Event</th>
                            <th className="py-2.5 pr-4 font-medium">Date</th>
                            <th className="py-2.5 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand">
                          {bookings.slice(0, 6).map((b) => {
                            const status = b.status || 'pending';
                            return (
                              <tr key={b.id} className="hover:bg-cream/50">
                                <td className="py-3 pr-4 font-medium text-ink">
                                  {b.customer_name || 'Customer'}
                                </td>
                                <td className="py-3 pr-4 text-ink-muted">
                                  {b.event_type || 'Event'}
                                </td>
                                <td className="py-3 pr-4 text-ink-muted tabular-nums whitespace-nowrap">
                                  {formatDate(b.event_date)}
                                </td>
                                <td className={`py-3 text-right font-medium ${getStatusTone(status)}`}>
                                  {formatStatusLabel(status)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. BOOKINGS */}
          {!loading && tab === 'bookings' && (
            <div className="space-y-5">
              {bookingNotice && <InlineNotice type={bookingNotice.type} message={bookingNotice.text} />}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {['all', 'pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setBookingStatusFilter(s)}
                      className={`px-3.5 py-1.5 text-xs font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                        bookingStatusFilter === s
                          ? 'bg-charcoal text-champagne'
                          : 'text-ink-muted hover:text-ink hover:bg-linen'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search name, email, event…"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-sand focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="bg-white border border-sand overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[920px]">
                  <thead className="bg-linen border-b border-sand">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 font-semibold">Date & Location</th>
                      <th className="px-4 py-3 font-semibold text-right">Guests</th>
                      <th className="px-4 py-3 font-semibold">Package</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand">
                    {filteredBookings.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-ink-muted">
                          {bookingsError
                            ? 'Unable to load bookings right now. Click Retry Sync above to try again.'
                            : 'No bookings match your current search or filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredBookings.map((b) => {
                        const status = normalizeStatus(b.status);
                        return (
                          <tr key={b.id} className="hover:bg-cream/50 align-top">
                            <td className="px-4 py-3.5">
                              <p className="font-medium text-ink">
                                {b.customer_name || 'Customer'}
                              </p>
                              <p className="text-xs text-ink-muted">{b.email}</p>
                              <p className="text-xs text-ink-muted tabular-nums">{b.phone}</p>
                            </td>
                            <td className="px-4 py-3.5 text-ink">{b.event_type}</td>
                            <td className="px-4 py-3.5 text-ink-muted">
                              <p className="tabular-nums">{formatDate(b.event_date)}</p>
                              <p className="text-xs">{b.event_location || '—'}</p>
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-ink-muted">
                              {b.guest_count}
                            </td>
                            <td className="px-4 py-3.5 text-ink-muted">
                              {resolvePackageName(b.package_id)}
                            </td>
                            <td className={`px-4 py-3.5 font-medium ${getStatusTone(status)}`}>
                              {formatStatusLabel(status)}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailBooking(b)}
                                  title="View booking details"
                                  aria-label="View booking details"
                                  className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleBookingStatus(b.id, 'confirmed')}
                                      title="Accept booking"
                                      className="p-1.5 text-[#1F6A45] hover:bg-[#F1F7F4] cursor-pointer"
                                    >
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleBookingStatus(b.id, 'rejected')}
                                      title="Reject booking"
                                      className="p-1.5 text-[#9B2C2C] hover:bg-[#FDF4F3] cursor-pointer"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                                <select
                                  aria-label="Change booking status"
                                  value={status}
                                  onChange={(e) => handleBookingStatus(b.id, e.target.value)}
                                  className="px-2 py-1 text-xs bg-cream border border-sand focus:border-gold focus:outline-none text-ink cursor-pointer"
                                >
                                  <option value="pending">Pending</option>
                                  <option value="confirmed">Confirmed</option>
                                  <option value="completed">Completed</option>
                                  <option value="rejected">Rejected</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CUSTOMERS */}
          {!loading && tab === 'customers' && (
            <div className="space-y-4">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customers…"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-sand focus:border-gold focus:outline-none"
                />
              </div>
              <div className="bg-white border border-sand overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[680px]">
                  <thead className="bg-linen border-b border-sand">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Name</th>
                      <th className="px-5 py-3 font-semibold">Email</th>
                      <th className="px-5 py-3 font-semibold">Phone</th>
                      <th className="px-5 py-3 font-semibold">Role</th>
                      <th className="px-5 py-3 font-semibold text-right">Bookings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand">
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-ink-muted">
                          No profiles found.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((p) => {
                        const em = getStringField(p, ['email']).toLowerCase();
                        return (
                          <tr key={p.id} className="hover:bg-cream/50">
                            <td className="px-5 py-3.5 font-medium text-ink">
                              {getStringField(p, ['full_name', 'name'], 'Customer')}
                            </td>
                            <td className="px-5 py-3.5 text-ink-muted">
                              {getStringField(p, ['email'], '—')}
                            </td>
                            <td className="px-5 py-3.5 text-ink-muted tabular-nums">
                              {getStringField(p, ['phone'], '—')}
                            </td>
                            <td className="px-5 py-3.5 capitalize text-ink">
                              {getStringField(p, ['role'], 'customer')}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono tabular-nums text-ink-muted">
                              {em ? bookingCountByEmail.get(em) ?? 0 : 0}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. SERVICES */}
          {!loading && tab === 'services' && (
            <ServicesManager services={services} loadError={servicesError} onRefresh={loadAll} />
          )}

          {/* 5. PACKAGES */}
          {!loading && tab === 'packages' && (
            <PackagesManager packages={packages} onRefresh={loadAll} />
          )}

          {/* 6. GALLERY */}
          {!loading && tab === 'gallery' && (
            <GalleryManager items={gallery} loadError={galleryError} onRefresh={loadAll} />
          )}

          {/* 7. ENQUIRIES */}
          {!loading && tab === 'enquiries' && (
            <EnquiriesManager
              enquiries={enquiries}
              onRefresh={loadAll}
              onEnquiryUpdated={(updated) =>
                setEnquiries((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                )
              }
            />
          )}

          {/* 8. REVIEWS */}
          {!loading && tab === 'reviews' && (
            <ReviewsManager
              reviews={reviews}
              loadError={reviewsError}
              onRefresh={loadAll}
              onReviewUpdated={(updated) =>
                setReviews((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                )
              }
            />
          )}

          {/* 9. SETTINGS */}
          {!loading && tab === 'settings' && (
            <div className="space-y-8 max-w-4xl">
              <div className="bg-white border border-sand p-6 sm:p-8 space-y-4">
                <h2 className="font-display text-2xl text-ink">Studio Configuration</h2>
                <dl className="divide-y divide-sand text-sm">
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Brand Name</dt>
                    <dd className="sm:col-span-2 text-ink font-medium">{BUSINESS_CONFIG.brand}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Contact Email</dt>
                    <dd className="sm:col-span-2 text-ink">{BUSINESS_CONFIG.email}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Contact Phone</dt>
                    <dd className="sm:col-span-2 text-ink tabular-nums">{BUSINESS_CONFIG.phone}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Storage Bucket</dt>
                    <dd className="sm:col-span-2 font-mono text-ink">{STORAGE_BUCKET}</dd>
                  </div>
                  <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <dt className="text-ink-muted">Admin Account</dt>
                    <dd className="sm:col-span-2 text-ink">{user.email}</dd>
                  </div>
                </dl>
              </div>

              <div className="bg-white border border-sand p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl text-ink flex items-center gap-2">
                      <Database className="w-5 h-5 text-gold-deep" />
                      <span>Supabase Table Diagnostics</span>
                    </h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      Verify live read access and row counts across your 7 existing tables.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={runningDiag}
                    onClick={handleRunDiagnostics}
                    className="px-5 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {runningDiag ? 'Checking Tables…' : 'Run Check'}
                  </button>
                </div>

                {diagnostics && (
                  <div className="border border-sand divide-y divide-sand text-sm">
                    {diagnostics.map((d) => (
                      <div key={d.table} className="px-4 py-3 flex items-center justify-between gap-4">
                        <span className="font-mono text-ink">{d.table}</span>
                        {d.ok ? (
                          <span className="text-xs font-medium text-[#1F6A45] tabular-nums">
                            Connected · {d.count} rows
                          </span>
                        ) : (
                          <span className="text-xs text-[#9B2C2C] text-right max-w-md truncate">
                            {d.error}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Booking Details Modal */}
      {detailBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Booking details"
          onClick={() => setDetailBooking(null)}
          className="fixed inset-0 z-50 bg-obsidian/75 p-4 sm:p-6 flex items-center justify-center animate-eq-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-sand max-w-lg w-full p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-sand pb-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-gold-deep">Booking Details</p>
                <h3 className="mt-1 font-display text-3xl text-ink">
                  {detailBooking.customer_name || 'Customer'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDetailBooking(null)}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="divide-y divide-sand text-sm">
              {[
                ['Event Type', detailBooking.event_type || '—'],
                ['Event Date', formatDate(detailBooking.event_date)],
                ['Location', detailBooking.event_location || '—'],
                ['Guest Count', String(detailBooking.guest_count)],
                ['Package', resolvePackageName(detailBooking.package_id)],
                ['Email', detailBooking.email || '—'],
                ['Phone', detailBooking.phone || '—'],
                ['Status', formatStatusLabel(detailBooking.status)],
                ['Requirements', detailBooking.requirements || 'None specified'],
              ].map(([label, val]) => (
                <div key={label} className="py-2.5 grid grid-cols-3 gap-4">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="col-span-2 text-ink break-words">{val}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              {normalizeStatus(detailBooking.status) === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleBookingStatus(detailBooking.id, 'confirmed')}
                    className="px-4 py-2 text-sm font-medium bg-[#1F6A45] text-white hover:opacity-90 cursor-pointer"
                  >
                    Accept Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBookingStatus(detailBooking.id, 'rejected')}
                    className="px-4 py-2 text-sm font-medium bg-[#9B2C2C] text-white hover:opacity-90 cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setDetailBooking(null)}
                className="px-5 py-2 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
