import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Eye, Loader2, LogOut, Star, User, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import {
  createReview,
  listMyBookings,
  listPackages,
  updateBookingStatus,
  updateCustomerProfile,
} from '../lib/db';
import {
  formatDate,
  formatStatusLabel,
  getStatusTone,
  getStringField,
  isValidPhone,
  normalizeStatus,
} from '../lib/format';
import { InlineNotice, LoadingState } from '../components/Feedback';
import type { BookingRecord, PackageRecord } from '../types';

type CustomerTab = 'bookings' | 'profile' | 'review';

export function CustomerDashboard() {
  useSeo(
    'My Dashboard — Eventqora',
    'Manage your Eventqora profile, view booking history, inspect event details, and cancel pending bookings.'
  );
  const {
    user,
    profile,
    profileStatus,
    profileError,
    loading: authLoading,
    signOut,
    refreshProfile,
  } = useAuth();
  const { navigate, query } = useRouter();

  const initialTab = (query.get('tab') as CustomerTab | null) || 'bookings';
  const [tab, setTab] = useState<CustomerTab>(
    initialTab === 'profile' || initialTab === 'review' ? initialTab : 'bookings'
  );

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [packagesError, setPackagesError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailBooking, setDetailBooking] = useState<BookingRecord | null>(null);

  // Edit profile state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Review state
  const [reviewCustomerName, setReviewCustomerName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const paramTab = query.get('tab');
    if (paramTab === 'profile' || paramTab === 'bookings' || paramTab === 'review') {
      setTab(paramTab);
    }
  }, [query]);

  // Route protection is enforced by <CustomerRoute> in App.tsx.

  useEffect(() => {
    if (user || profile) {
      const resolvedName =
        getStringField(profile as Record<string, unknown> | null, ['full_name', 'name']) ||
        (user?.user_metadata?.full_name as string | undefined) ||
        '';
      setProfileName(resolvedName);
      setReviewCustomerName((prev) => prev || resolvedName || user?.email?.split('@')[0] || '');
      setProfilePhone(
        getStringField(profile as Record<string, unknown> | null, ['phone']) ||
          (user?.user_metadata?.phone as string | undefined) ||
          ''
      );
    }
  }, [user, profile]);

  const loadBookings = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setPackagesError(null);
    try {
      const [bookingsRes, packagesRes] = await Promise.all([
        listMyBookings(user.id),
        listPackages(),
      ]);
      if (bookingsRes.error) {
        setBookings([]);
        setError(bookingsRes.error);
      } else {
        setBookings(bookingsRes.data ?? []);
      }
      if (packagesRes.error) {
        setPackagesError(packagesRes.error);
      } else if (packagesRes.data) {
        setPackages(packagesRes.data);
      }
    } catch (err) {
      setBookings([]);
      setError(
        err instanceof Error ? err.message : 'Unable to load your bookings right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLoading(false);
      return;
    }
    void loadBookings();
  }, [authLoading, user?.id, loadBookings]);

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

  const counts = useMemo(() => {
    const c = { total: bookings.length, pending: 0, confirmed: 0, completed: 0 };
    bookings.forEach((b) => {
      const s = normalizeStatus(b.status);
      if (s === 'pending') c.pending += 1;
      if (s === 'confirmed') c.confirmed += 1;
      if (s === 'completed') c.completed += 1;
    });
    return c;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => normalizeStatus(b.status) === statusFilter);
  }, [bookings, statusFilter]);

  const handleCancel = async (bookingId: string) => {
    setBusyId(bookingId);
    setActionMsg(null);
    const res = await updateBookingStatus(bookingId, 'cancelled');
    setBusyId(null);
    setConfirmCancelId(null);
    if (res.error) {
      setActionMsg({ type: 'error', text: res.error });
      return;
    }
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId ? (res.data ?? { ...item, status: 'cancelled' }) : item
      )
    );
    if (detailBooking?.id === bookingId) {
      setDetailBooking(res.data ?? { ...detailBooking, status: 'cancelled' });
    }
    setActionMsg({ type: 'success', text: 'Your pending booking has been cancelled.' });
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setProfileNotice(null);

    if (!profileName.trim() || profileName.trim().length < 2) {
      setProfileNotice({ type: 'error', text: 'Please enter a valid full name.' });
      return;
    }
    if (profilePhone.trim() && !isValidPhone(profilePhone)) {
      setProfileNotice({ type: 'error', text: 'Please enter a valid phone number.' });
      return;
    }

    setProfileSaving(true);
    const res = await updateCustomerProfile(user.id, {
      full_name: profileName,
      phone: profilePhone || null,
    });
    setProfileSaving(false);

    if (res.error) {
      setProfileNotice({ type: 'error', text: res.error });
      return;
    }

    await refreshProfile();
    setProfileNotice({ type: 'success', text: 'Your profile details have been updated.' });
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewNotice(null);
    const customerName =
      reviewCustomerName.trim() || profileName.trim() || user?.email?.split('@')[0] || '';
    if (!customerName) {
      setReviewNotice({ type: 'error', text: 'Please enter your name.' });
      return;
    }
    if (!reviewComment.trim()) {
      setReviewNotice({ type: 'error', text: 'Please write a short reflection about your event.' });
      return;
    }
    setReviewSubmitting(true);

    const res = await createReview({
      user_id: user?.id ?? null,
      customer_name: customerName,
      rating: reviewRating,
      comment: reviewComment.trim(),
    });
    setReviewSubmitting(false);
    if (res.error) {
      setReviewNotice({ type: 'error', text: res.error });
      return;
    }
    setReviewNotice({
      type: 'success',
      text: 'Thank you for sharing your review. It will appear publicly once approved by our team.',
    });
    setReviewRating(5);
    setReviewComment('');
  };

  if (authLoading) {
    return (
      <div className="min-h-[75vh] pt-28 bg-cream">
        <LoadingState label="Verifying your session…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[75vh] pt-28 pb-16 px-5 bg-cream flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-sand p-8 text-center space-y-4">
          <h1 className="font-display text-3xl text-ink">Sign In Required</h1>
          <p className="text-sm text-ink-muted">
            Your customer session could not be found. Please sign in to view and manage your bookings.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full py-3 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
          >
            Go to Customer Sign In
          </button>
        </div>
      </div>
    );
  }

  const displayName = profileName.trim() || user.email?.split('@')[0] || 'Guest';

  return (
    <div className="bg-cream min-h-screen">
      {/* Customer dashboard banner */}
      <section className="bg-charcoal text-ivory pt-28 pb-10 border-b border-champagne/15">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-champagne">
              Customer Dashboard
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl text-ivory">
              Welcome, {displayName}
            </h1>
            <p className="mt-2 text-sm text-ivory-muted">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="px-5 py-2.5 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book New Event
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm border border-ivory/25 text-ivory/90 hover:border-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="max-w-7xl mx-auto px-5 sm:px-8 mt-8 flex items-center gap-2 border-t border-ivory/10 pt-4 overflow-x-auto">
          {[
            { id: 'bookings' as CustomerTab, label: 'My Bookings', icon: CalendarDays },
            { id: 'profile' as CustomerTab, label: 'My Profile', icon: User },
            { id: 'review' as CustomerTab, label: 'Write a Review', icon: Star },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  navigate('/dashboard', { tab: item.id });
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-champagne text-obsidian font-medium'
                    : 'text-ivory/80 hover:text-champagne hover:bg-ivory/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 space-y-10">
        {profileStatus === 'missing' && (
          <InlineNotice
            type="info"
            title="Profile record pending"
            message="We could not find a profile row for your account yet. If you just registered, your profile trigger may still be initializing."
          />
        )}
        {profileStatus === 'error' && (
          <div className="space-y-3">
            <InlineNotice
              type="error"
              title="Unable to load profile details"
              message={profileError || 'Please verify your connection and retry.'}
            />
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep cursor-pointer"
            >
              Retry Profile Fetch
            </button>
          </div>
        )}
        {tab === 'bookings' && (
          <>
            {/* Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-sand bg-white divide-y lg:divide-y-0 lg:divide-x divide-sand">
              {[
                { label: 'Total Bookings', value: counts.total },
                { label: 'Pending Review', value: counts.pending },
                { label: 'Confirmed', value: counts.confirmed },
                { label: 'Completed', value: counts.completed },
              ].map((item) => (
                <div key={item.label} className="p-6">
                  <p className="text-xs text-ink-muted uppercase tracking-wide">{item.label}</p>
                  <p className="mt-2 font-display text-4xl text-ink tabular-nums">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="font-display text-3xl text-ink">Booking History</h2>
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {['all', 'pending', 'confirmed', 'completed', 'rejected', 'cancelled'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      className={`px-3.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === s
                          ? 'bg-charcoal text-champagne'
                          : 'text-ink-muted hover:text-ink hover:bg-linen'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="space-y-3">
                  <InlineNotice type="error" title="Could not load bookings" message={error} />
                  <button
                    type="button"
                    onClick={() => void loadBookings()}
                    className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
                  >
                    Retry Loading Bookings
                  </button>
                </div>
              )}
              {!error && packagesError && (
                <InlineNotice
                  type="info"
                  title="Package details unavailable"
                  message={`Your bookings loaded, but package names could not be fetched: ${packagesError}`}
                />
              )}
              {actionMsg && <InlineNotice type={actionMsg.type} message={actionMsg.text} />}

              {loading ? (
                <LoadingState label="Loading your reservations…" />
              ) : error ? null : filteredBookings.length === 0 ? (
                <div className="bg-white border border-sand py-16 px-6 text-center">
                  <p className="font-display text-2xl text-ink">No bookings found.</p>
                  <p className="mt-2 text-sm text-ink-muted">
                    {statusFilter === 'all'
                      ? 'Begin planning your first celebration to track it here.'
                      : `You have no ${statusFilter} bookings at this time.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/book')}
                    className="mt-5 px-6 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
                  >
                    Book an Event
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto bg-white border border-sand">
                  <table className="w-full text-sm text-left min-w-[780px]">
                    <thead className="bg-linen border-b border-sand text-ink">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Event</th>
                        <th className="px-5 py-3.5 font-semibold">Date</th>
                        <th className="px-5 py-3.5 font-semibold">Location</th>
                        <th className="px-5 py-3.5 font-semibold">Package</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Guests</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand">
                      {filteredBookings.map((booking) => {
                        const status = normalizeStatus(booking.status);
                        const isPending = status === 'pending';
                        const isConfirming = confirmCancelId === booking.id;
                        return (
                          <tr key={booking.id} className="hover:bg-cream/50 transition-colors">
                            <td className="px-5 py-4 font-medium text-ink">
                              {booking.event_type}
                            </td>
                            <td className="px-5 py-4 text-ink-muted tabular-nums">
                              {formatDate(booking.event_date)}
                            </td>
                            <td className="px-5 py-4 text-ink-muted">
                              {booking.event_location}
                            </td>
                            <td className="px-5 py-4 text-ink-muted">
                              {resolvePackageName(booking.package_id)}
                            </td>
                            <td className="px-5 py-4 text-ink-muted text-right tabular-nums">
                              {booking.guest_count}
                            </td>
                            <td className={`px-5 py-4 font-medium ${getStatusTone(status)}`}>
                              {formatStatusLabel(status)}
                            </td>
                            <td className="px-5 py-4 text-right whitespace-nowrap space-x-3">
                              <button
                                type="button"
                                onClick={() => setDetailBooking(booking)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-gold-deep cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                              {isPending &&
                                (isConfirming ? (
                                  <span className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busyId === booking.id}
                                      onClick={() => handleCancel(booking.id)}
                                      className="text-xs font-medium text-[#9B2C2C] hover:underline cursor-pointer"
                                    >
                                      {busyId === booking.id ? 'Cancelling…' : 'Confirm'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelId(null)}
                                      className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                                    >
                                      Keep
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(booking.id)}
                                    className="text-xs font-medium text-[#9B2C2C] hover:underline cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                ))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 bg-white border border-sand p-7 space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-charcoal text-champagne flex items-center justify-center shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-2xl text-ink truncate">{displayName}</h2>
                  <p className="text-sm text-ink-muted truncate">{user.email}</p>
                </div>
              </div>
              <dl className="divide-y divide-sand border-t border-sand text-sm pt-2">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-muted">Full Name</dt>
                  <dd className="text-ink font-medium">{displayName}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-muted">Email</dt>
                  <dd className="text-ink truncate">{user.email}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-muted">Phone</dt>
                  <dd className="text-ink tabular-nums">{profilePhone || 'Not provided'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-ink-muted">Total Bookings</dt>
                  <dd className="text-ink font-mono tabular-nums">{counts.total}</dd>
                </div>
              </dl>
            </div>

            <form
              onSubmit={handleProfileSave}
              className="lg:col-span-7 bg-white border border-sand p-7 space-y-5"
            >
              <div>
                <h2 className="font-display text-3xl text-ink">Edit Profile</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Keep your contact information up to date so our planners can reach you smoothly.
                </p>
              </div>
              {profileNotice && <InlineNotice type={profileNotice.type} message={profileNotice.text} />}
              <div>
                <label
                  htmlFor="pf-name"
                  className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="pf-name"
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="pf-email"
                  className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
                >
                  Email Address (read-only)
                </label>
                <input
                  id="pf-email"
                  type="email"
                  disabled
                  value={user.email ?? ''}
                  className="w-full px-4 py-3 text-sm bg-linen border border-sand text-ink-muted cursor-not-allowed"
                />
              </div>
              <div>
                <label
                  htmlFor="pf-phone"
                  className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="pf-phone"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={profileSaving}
                className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
              >
                {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{profileSaving ? 'Saving…' : 'Save Profile Changes'}</span>
              </button>
            </form>
          </div>
        )}

        {tab === 'review' && (
          <div className="bg-white border border-sand p-7 sm:p-9 max-w-2xl">
            <h2 className="font-display text-3xl text-ink">Share a Testimonial</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Tell us about your Eventqora experience. Approved reviews appear on our public site.
            </p>
            <form onSubmit={handleReviewSubmit} className="mt-6 space-y-5">
              {reviewNotice && <InlineNotice type={reviewNotice.type} message={reviewNotice.text} />}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rv-name"
                    className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
                  >
                    Your Name *
                  </label>
                  <input
                    id="rv-name"
                    type="text"
                    required
                    value={reviewCustomerName}
                    onChange={(e) => setReviewCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-4 py-2.5 text-sm bg-cream/60 border border-sand focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <span className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5">
                    Rating
                  </span>
                  <div className="flex items-center gap-1.5 pt-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating ? 'text-gold fill-gold' : 'text-sand'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label
                  htmlFor="rv-comment"
                  className="block text-xs font-medium tracking-wide uppercase text-ink mb-1.5"
                >
                  Your Review *
                </label>
                <textarea
                  id="rv-comment"
                  rows={4}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share a few words about our planning team and execution…"
                  className="w-full px-4 py-2.5 text-sm bg-cream/60 border border-sand focus:border-gold focus:outline-none resize-y"
                />
              </div>
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
              >
                {reviewSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Submit Review</span>
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Booking details modal */}
      {detailBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Booking details"
          onClick={() => setDetailBooking(null)}
          className="fixed inset-0 z-50 bg-obsidian/70 p-4 sm:p-6 flex items-center justify-center animate-eq-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-sand max-w-lg w-full p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-sand pb-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-gold-deep">Booking Details</p>
                <h3 className="mt-1 font-display text-3xl text-ink">
                  {detailBooking.event_type}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close booking details"
                onClick={() => setDetailBooking(null)}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="divide-y divide-sand text-sm">
              {[
                ['Status', formatStatusLabel(detailBooking.status)],
                ['Event Date', formatDate(detailBooking.event_date)],
                ['Location', detailBooking.event_location || '—'],
                ['Package', resolvePackageName(detailBooking.package_id)],
                ['Guests', String(detailBooking.guest_count)],
                ['Contact Name', detailBooking.customer_name || '—'],
                ['Email', detailBooking.email || '—'],
                ['Phone', detailBooking.phone || '—'],
                ['Requirements', detailBooking.requirements || 'None specified'],
              ].map(([label, val]) => (
                <div key={label} className="py-2.5 grid grid-cols-3 gap-4">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="col-span-2 text-ink break-words">{val}</dd>
                </div>
              ))}
            </dl>

            <div className="flex items-center justify-end gap-3 pt-2">
              {normalizeStatus(detailBooking.status) === 'pending' && (
                <button
                  type="button"
                  disabled={busyId === detailBooking.id}
                  onClick={() => handleCancel(detailBooking.id)}
                  className="px-4 py-2 text-sm text-[#9B2C2C] border border-[#E7C2BE] hover:bg-[#FDF4F3] cursor-pointer"
                >
                  Cancel Booking
                </button>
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
