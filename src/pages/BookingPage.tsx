import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CheckCircle2, Loader2 } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useAuth } from '../contexts/AuthContext';
import { useSeo } from '../lib/seo';
import { EVENTQORA_IMAGES, SHOWCASE_PACKAGES, SHOWCASE_SERVICES } from '../lib/catalog';
import { createBooking, isValidUuid, listActivePackages, listActiveServices } from '../lib/db';
import {
  buildWhatsAppUrl,
  formatCurrency,
  formatDate,
  getStringField,
  isFutureOrTodayDate,
  isValidEmail,
  isValidPhone,
} from '../lib/format';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { InlineNotice, PageHero } from '../components/Feedback';
import { SmartImage } from '../components/SmartImage';
import type { BookingRecord, PackageRecord, ServiceRecord } from '../types';

interface BookingFormState {
  customerName: string;
  phone: string;
  email: string;
  eventType: string;
  eventDate: string;
  eventLocation: string;
  guestCount: string;
  packageId: string;
  requirements: string;
}

export function BookingPage() {
  useSeo(
    'Book an Event — Eventqora',
    'Reserve your wedding, engagement, corporate gala, birthday, anniversary, or private party with Eventqora.'
  );
  const { query, navigate } = useRouter();
  const { user, profile } = useAuth();

  const [services, setServices] = useState<ServiceRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_SERVICES
  );
  const [packages, setPackages] = useState<PackageRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_PACKAGES
  );
  const [packagesLoading, setPackagesLoading] = useState<boolean>(isSupabaseConfigured);
  const [packagesError, setPackagesError] = useState<string | null>(null);

  const [form, setForm] = useState<BookingFormState>({
    customerName: '',
    phone: '',
    email: '',
    eventType: query.get('eventType') || 'Wedding Events',
    eventDate: '',
    eventLocation: '',
    guestCount: '120',
    packageId: isSupabaseConfigured ? '' : SHOWCASE_PACKAGES[1]?.id ?? SHOWCASE_PACKAGES[0]?.id ?? '',
    requirements: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  const initialQueryRef = useRef({
    packageId: query.get('packageId'),
    packageName: query.get('package'),
  });

  const resolvePackageSelection = useCallback(
    (
      pkgList: PackageRecord[],
      paramId: string | null,
      paramName: string | null
    ): string => {
      if (pkgList.length === 0) return '';
      if (paramId) {
        const byId = pkgList.find((p) => p.id === paramId);
        if (byId) return byId.id;
      }
      if (paramName) {
        const byName = pkgList.find(
          (p) => (p.name || '').toLowerCase() === paramName.toLowerCase()
        );
        if (byName) return byName.id;
      }
      const standard = pkgList.find(
        (p) => (p.name || '').toLowerCase() === 'standard'
      );
      return standard?.id ?? pkgList[0].id;
    },
    []
  );

  useEffect(() => {
    const paramEvent = query.get('eventType');
    const paramPkgId = query.get('packageId');
    const paramPkgName = query.get('package');
    setForm((prev) => {
      const nextEventType = paramEvent || prev.eventType;
      const nextPackageId =
        packages.length > 0 && (paramPkgId || paramPkgName)
          ? resolvePackageSelection(packages, paramPkgId, paramPkgName)
          : prev.packageId;
      if (nextEventType === prev.eventType && nextPackageId === prev.packageId) return prev;
      return {
        ...prev,
        eventType: nextEventType,
        packageId: nextPackageId,
      };
    });
  }, [query, packages, resolvePackageSelection]);

  useEffect(() => {
    if (user || profile) {
      setForm((prev) => ({
        ...prev,
        customerName:
          prev.customerName ||
          getStringField(profile as Record<string, unknown> | null, ['full_name', 'name']) ||
          (user?.user_metadata?.full_name as string | undefined) ||
          '',
        email: prev.email || user?.email || '',
        phone:
          prev.phone ||
          getStringField(profile as Record<string, unknown> | null, ['phone']) ||
          (user?.user_metadata?.phone as string | undefined) ||
          '',
      }));
    }
  }, [user, profile]);

  const loadBookingOptions = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setPackagesLoading(false);
      return;
    }
    setPackagesLoading(true);
    setPackagesError(null);
    const [srvRes, pkgRes] = await Promise.all([listActiveServices(), listActivePackages()]);
    if (!srvRes.error) {
      setServices(srvRes.data ?? []);
    } else {
      setServices([]);
    }
    if (pkgRes.error) {
      setPackages([]);
      setPackagesError(pkgRes.error);
    } else if (pkgRes.data && pkgRes.data.length > 0) {
      setPackages(pkgRes.data);
      const { packageId: paramPkgId, packageName: paramPkgName } = initialQueryRef.current;
      setForm((prev) => ({
        ...prev,
        packageId:
          resolvePackageSelection(pkgRes.data!, paramPkgId, paramPkgName) || prev.packageId,
      }));
    } else {
      setPackages([]);
      setPackagesError('No active packages are currently available.');
    }
    setPackagesLoading(false);
  }, [resolvePackageSelection]);

  useEffect(() => {
    loadBookingOptions();
  }, [loadBookingOptions]);

  const updateField = (key: keyof BookingFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.customerName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidPhone(form.phone)) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!form.eventType.trim()) {
      setError('Please select an event type.');
      return;
    }
    if (!form.eventDate) {
      setError('Please choose your preferred event date.');
      return;
    }
    if (!isFutureOrTodayDate(form.eventDate)) {
      setError('Event date must be today or a future date.');
      return;
    }
    if (!form.eventLocation.trim()) {
      setError('Please enter your event city or venue location.');
      return;
    }
    const guestCount = Number(form.guestCount);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 50000) {
      setError('Please enter a valid whole number of guests.');
      return;
    }

    if (!isSupabaseConfigured) {
      setError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }

    if (!user?.id) {
      setError('Please sign in to your Eventqora account before submitting a booking.');
      return;
    }

    if (!isValidUuid(form.packageId)) {
      setError('Please select a valid package from the database.');
      return;
    }

    setSubmitting(true);
    const res = await createBooking({
      customerName: form.customerName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      eventType: form.eventType.trim(),
      packageId: form.packageId,
      eventDate: form.eventDate,
      eventLocation: form.eventLocation.trim(),
      guestCount,
      requirements: form.requirements.trim() || null,
    });
    setSubmitting(false);

    if (res.error || !res.data) {
      setError(res.error ?? 'Booking could not be saved. Please try again.');
      return;
    }

    setConfirmedBooking(res.data);
  };

  const selectedPackageLabel = (pkgId: string | null | undefined) => {
    if (!pkgId) return '—';
    const match = packages.find((p) => p.id === pkgId);
    return match ? match.name : pkgId;
  };

  return (
    <div>
      <PageHero
        kicker="Reservations"
        title="Book your celebration."
        subtitle="Complete the event brief below. Our planning studio reviews every booking personally and confirms availability within 24 hours."
      />

      <section className="bg-cream py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-8">
            {!isSupabaseConfigured && (
              <InlineNotice
                type="info"
                title="Database connection required for booking submission"
                message={SUPABASE_NOT_CONFIGURED_MESSAGE}
                className="mb-8"
              />
            )}

            {confirmedBooking ? (
              <div className="bg-white border border-sand p-8 sm:p-12 text-center animate-eq-fade-in">
                <CheckCircle2 className="w-10 h-10 text-[#1F6A45] mx-auto" />
                <h2 className="mt-4 font-display text-3xl sm:text-4xl text-ink">
                  Booking Saved Successfully
                </h2>
                <p className="mt-3 text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
                  Thank you, <strong className="text-ink">{confirmedBooking.customer_name}</strong>. Your{' '}
                  {confirmedBooking.event_type} booking has been saved to our database with status{' '}
                  <strong className="text-ink capitalize">{confirmedBooking.status}</strong>.
                </p>
                {confirmedBooking.id && (
                  <p className="mt-4 font-mono text-xs text-ink-muted">
                    Reference ID: {confirmedBooking.id}
                  </p>
                )}
                <dl className="mt-6 max-w-md mx-auto text-left text-sm border-t border-b border-sand divide-y divide-sand">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-ink-muted">Event Date</dt>
                    <dd className="text-ink font-medium tabular-nums">
                      {formatDate(confirmedBooking.event_date)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-ink-muted">Guests</dt>
                    <dd className="text-ink font-medium tabular-nums">
                      {confirmedBooking.guest_count}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-ink-muted">Package</dt>
                    <dd className="text-ink font-medium">
                      {selectedPackageLabel(confirmedBooking.package_id)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-ink-muted">Location</dt>
                    <dd className="text-ink font-medium text-right">
                      {confirmedBooking.event_location}
                    </dd>
                  </div>
                </dl>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  {user && (
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard', { tab: 'bookings' })}
                      className="px-6 py-3 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
                    >
                      View My Bookings
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedBooking(null);
                      setForm((prev) => ({
                        ...prev,
                        eventDate: '',
                        eventLocation: '',
                        requirements: '',
                      }));
                    }}
                    className="px-6 py-3 text-sm border border-ink/25 text-ink hover:border-ink transition-colors cursor-pointer"
                  >
                    Submit Another Booking
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white border border-sand p-6 sm:p-10 space-y-6"
              >
                {isSupabaseConfigured && !user && (
                  <InlineNotice
                    type="info"
                    title="Sign in required to save bookings"
                    message="Your booking is linked to your account ID so you can track its status securely in My Bookings."
                  />
                )}
                {packagesError && (
                  <div className="space-y-3">
                    <InlineNotice
                      type="error"
                      title="Could not load packages"
                      message={packagesError}
                    />
                    <button
                      type="button"
                      onClick={loadBookingOptions}
                      className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
                    >
                      Retry Loading Packages
                    </button>
                  </div>
                )}
                {error && <InlineNotice type="error" title="Could not submit booking" message={error} />}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="bk-name" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Customer Name *
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      value={form.customerName}
                      onChange={(e) => updateField('customerName', e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-phone" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Phone Number *
                    </label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="bk-email" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Email Address *
                    </label>
                    <input
                      id="bk-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-type" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Event Type *
                    </label>
                    <select
                      id="bk-type"
                      value={form.eventType}
                      onChange={(e) => updateField('eventType', e.target.value)}
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                    >
                      {services.length === 0 ? (
                        <option value={form.eventType}>{form.eventType}</option>
                      ) : (
                        services.map((srv) => (
                          <option key={srv.id} value={srv.name}>
                            {srv.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="bk-date" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Event Date *
                    </label>
                    <input
                      id="bk-date"
                      type="date"
                      required
                      value={form.eventDate}
                      onChange={(e) => updateField('eventDate', e.target.value)}
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-guests" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Number of Guests *
                    </label>
                    <input
                      id="bk-guests"
                      type="number"
                      min={1}
                      max={50000}
                      step={1}
                      required
                      value={form.guestCount}
                      onChange={(e) => updateField('guestCount', e.target.value)}
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-package" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                      Selected Package *
                    </label>
                    <select
                      id="bk-package"
                      required
                      disabled={packagesLoading || packages.length === 0}
                      value={form.packageId}
                      onChange={(e) => updateField('packageId', e.target.value)}
                      className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink disabled:opacity-60"
                    >
                      {packagesLoading ? (
                        <option value="">Loading packages…</option>
                      ) : packages.length === 0 ? (
                        <option value="">No active packages available</option>
                      ) : (
                        packages.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name} ({formatCurrency(pkg.price)})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="bk-location" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Event Location / Venue *
                  </label>
                  <input
                    id="bk-location"
                    type="text"
                    required
                    value={form.eventLocation}
                    onChange={(e) => updateField('eventLocation', e.target.value)}
                    placeholder="City, hotel, estate, or preferred venue"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                  />
                </div>

                <div>
                  <label htmlFor="bk-req" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Additional Requirements
                  </label>
                  <textarea
                    id="bk-req"
                    rows={4}
                    value={form.requirements}
                    onChange={(e) => updateField('requirements', e.target.value)}
                    placeholder="Tell us about your palette, floral mood, catering preferences, entertainment, or timing notes…"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink resize-y"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{submitting ? 'Submitting Booking…' : 'Confirm Booking Request'}</span>
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="text-xs text-ink-muted hover:text-gold-deep underline underline-offset-4 cursor-pointer"
                    >
                      Sign in first to track status online
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-8">
            {(() => {
              const selectedService = services.find((srv) => srv.name === form.eventType);
              if (!selectedService) return null;
              return (
                <div className="bg-white border border-sand overflow-hidden">
                  <div className="aspect-[16/10] bg-linen overflow-hidden">
                    <SmartImage
                      src={selectedService.image_url || EVENTQORA_IMAGES.heroGala}
                      alt={selectedService.name}
                      fallbackLabel={selectedService.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 space-y-1.5">
                    <p className="text-[11px] font-medium tracking-[0.18em] uppercase text-gold-deep">
                      Selected Event
                    </p>
                    <h3 className="font-display text-2xl text-ink">{selectedService.name}</h3>
                    {selectedService.description && (
                      <p className="text-sm text-ink-muted leading-relaxed line-clamp-3">
                        {selectedService.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
            <div className="bg-charcoal text-ivory p-8 border border-champagne/20">
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-champagne">
                What Happens Next
              </p>
              <ol className="mt-6 space-y-5 text-sm text-ivory-muted">
                <li className="pb-4 border-b border-ivory/10">
                  <p className="text-ivory font-medium">01. Availability Check</p>
                  <p className="mt-1 leading-relaxed">
                    We verify our senior planner team and partner vendors for your requested date.
                  </p>
                </li>
                <li className="pb-4 border-b border-ivory/10">
                  <p className="text-ivory font-medium">02. Personal Consultation</p>
                  <p className="mt-1 leading-relaxed">
                    A planner contacts you to refine scope, venue layout, and custom inclusions.
                  </p>
                </li>
                <li>
                  <p className="text-ivory font-medium">03. Proposal & Confirmation</p>
                  <p className="mt-1 leading-relaxed">
                    Track your booking status from Pending to Confirmed inside your dashboard.
                  </p>
                </li>
              </ol>
            </div>

            <div className="border border-sand bg-linen p-7">
              <h3 className="font-display text-2xl text-ink">Prefer to speak directly?</h3>
              <p className="mt-2 text-sm text-ink-muted leading-relaxed">
                Reach our concierge on WhatsApp for urgent date checks or multi-day wedding briefs.
              </p>
              <a
                href={buildWhatsAppUrl(
                  `Hello Eventqora, I would like to check availability for a ${form.eventType}${
                    form.eventDate ? ` on ${form.eventDate}` : ''
                  }.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-gold-deep border-b border-ink/30 pb-1 transition-colors"
              >
                <span>Message on WhatsApp</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
