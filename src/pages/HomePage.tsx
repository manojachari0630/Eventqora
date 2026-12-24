import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import {
  EVENTQORA_IMAGES,
  SHOWCASE_GALLERY,
  SHOWCASE_PACKAGES,
  SHOWCASE_REVIEWS,
  SHOWCASE_SERVICES,
} from '../lib/catalog';
import { listActiveGallery, listActivePackages, listActiveServices, listApprovedReviews } from '../lib/db';
import { buildWhatsAppUrl, formatCurrency, getStringField, parseFeatures } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import { InlineNotice } from '../components/Feedback';
import { ReviewsSection } from '../components/ReviewsSection';
import { SmartImage } from '../components/SmartImage';
import type { GalleryItem, PackageRecord, ReviewRecord, ServiceRecord } from '../types';

export function HomePage() {
  useSeo(
    'Eventqora — Every Event, Beautifully Crafted',
    'Eventqora designs and produces bespoke weddings, engagements, corporate galas, birthdays, anniversaries, and private celebrations. Explore packages and book online.'
  );

  const { navigate } = useRouter();
  const [services, setServices] = useState<ServiceRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_SERVICES.slice(0, 6)
  );
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [packages, setPackages] = useState<PackageRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_PACKAGES
  );
  const [packagesError, setPackagesError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>(
    isSupabaseConfigured ? [] : SHOWCASE_GALLERY.slice(0, 6)
  );
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<ReviewRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_REVIEWS
  );
  const [reviewsLoading, setReviewsLoading] = useState(isSupabaseConfigured);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const loadReviews = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setReviewsLoading(false);
      return;
    }
    setReviewsLoading(true);
    setReviewsError(null);
    const revRes = await listApprovedReviews();
    setReviewsLoading(false);
    if (revRes.error) {
      setReviews([]);
      setReviewsError(revRes.error);
      return;
    }
    setReviews((revRes.data ?? []).filter((r) => r.is_approved === true));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    Promise.all([
      listActiveServices(),
      listActivePackages(),
      listActiveGallery(),
      listApprovedReviews(),
    ]).then(([srvRes, pkgRes, galRes, revRes]) => {
      if (!active) return;
      if (srvRes.error) {
        setServices([]);
        setServicesError(srvRes.error);
      } else {
        setServices((srvRes.data ?? []).slice(0, 6));
      }
      if (pkgRes.error) {
        setPackages([]);
        setPackagesError(pkgRes.error);
      } else {
        setPackages((pkgRes.data ?? []).slice(0, 3));
      }
      if (galRes.error) {
        setGallery([]);
        setGalleryError(galRes.error);
      } else {
        setGallery((galRes.data ?? []).slice(0, 6));
      }
      setReviewsLoading(false);
      if (revRes.error) {
        setReviews([]);
        setReviewsError(revRes.error);
      } else {
        setReviews((revRes.data ?? []).filter((r) => r.is_approved === true));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* 1. HERO */}
      <section className="relative min-h-[88vh] lg:min-h-[92vh] bg-obsidian text-ivory flex items-end lg:items-center overflow-hidden">
        <div className="absolute inset-0">
          <SmartImage
            src={EVENTQORA_IMAGES.heroGala}
            alt="Candlelit evening wedding gala reception inside a stone ballroom"
            loading="eager"
            className="w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-obsidian/92 via-obsidian/68 to-obsidian/30"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-obsidian/35"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-28 pb-16 sm:pb-24 w-full">
          <div className="max-w-2xl animate-eq-fade-up">
            <p className="text-xs font-medium tracking-[0.22em] uppercase text-champagne">
              Eventqora · Bespoke Event Management
            </p>
            <h1 className="mt-5 font-display text-5xl sm:text-6xl lg:text-7xl font-normal tracking-tight text-ivory leading-[1.04]">
              Every Event,
              <span className="block italic text-champagne">Beautifully Crafted.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-ivory/85 leading-relaxed max-w-xl">
              From candlelit weddings and milestone dinners to executive galas, our planners compose
              the architecture, hospitality, and timing that let you stay fully present.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => navigate('/services')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/book')}
                className="inline-flex items-center gap-2 text-sm text-ivory hover:text-champagne border-b border-ivory/40 hover:border-champagne pb-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Reserve Your Date</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet credential strip directly beneath hero */}
      <section className="bg-charcoal text-ivory border-b border-champagne/15">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { figure: '340+', label: 'Celebrations Produced' },
            { figure: '6', label: 'Signature Event Disciplines' },
            { figure: '100%', label: 'Dedicated On-Site Direction' },
            { figure: '9 Years', label: 'Craft & Hospitality Practice' },
          ].map((stat) => (
            <div key={stat.label} className="space-y-1">
              <p className="font-display text-3xl sm:text-4xl text-champagne tabular-nums">
                {stat.figure}
              </p>
              <p className="text-xs tracking-wide text-ivory-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. ABOUT EVENTQORA */}
      <section className="bg-cream py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
            <div className="lg:col-span-6 overflow-hidden bg-linen">
              <SmartImage
                src={EVENTQORA_IMAGES.wedding}
                alt="Golden hour luxury villa courtyard wedding ceremony arch"
                className="w-full h-full min-h-[340px] object-cover hover:scale-[1.02] transition-transform duration-500"
              />
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
                About Eventqora
              </p>
              <h2 className="mt-4 font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
                Calm precision behind every unforgettable room.
              </h2>
              <p className="mt-6 text-base text-ink-muted leading-relaxed">
                Eventqora brings architectural restraint and warm human hospitality together. Every
                floral stem, lighting cue, seating contour, and kitchen call is orchestrated from a
                single production ledger so hosts never carry logistical friction.
              </p>
              <p className="mt-4 text-base text-ink-muted leading-relaxed">
                Whether staging a three-day destination wedding or an intimate rooftop anniversary,
                we treat proportion, candlelight, and guest comfort as the true markers of luxury.
              </p>
              <div className="mt-8 pt-6 border-t border-sand flex flex-wrap items-center gap-8 text-sm">
                <button
                  type="button"
                  onClick={() => navigate('/about')}
                  className="inline-flex items-center gap-2 font-medium text-ink hover:text-gold-deep transition-colors cursor-pointer"
                >
                  <span>Read Our Story</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-ink-muted">Weddings · Corporate · Private Estates</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED SERVICES */}
      <section className="bg-linen py-20 lg:py-28 border-y border-sand">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
                Our Craft
              </p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
                Featured Event Services
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/services')}
              className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-gold-deep border-b border-ink/25 hover:border-gold-deep pb-1 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>View All Services</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {servicesError && (
            <InlineNotice
              type="error"
              title="Unable to load services"
              message={servicesError}
              className="mb-8"
            />
          )}

          {!servicesError && services.length === 0 ? (
            <p className="text-sm text-ink-muted py-6">
              No active services are available right now.
            </p>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {services.map((service, idx) => {
              const name = service.name || 'Signature Event';
              const description =
                service.description || 'Bespoke design, production, and on-site management.';
              const img = service.image_url || EVENTQORA_IMAGES.heroGala;

              return (
                <article key={service.id} className="group flex flex-col">
                  <div className="aspect-[4/3] overflow-hidden bg-charcoal/5">
                    <SmartImage
                      src={img}
                      alt={name}
                      fallbackLabel={name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                  <div className="pt-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span>Signature Service</span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl sm:text-3xl text-ink">{name}</h3>
                    <p className="mt-2.5 text-sm text-ink-muted leading-relaxed flex-1">
                      {description}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/book', { eventType: name })}
                      className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-gold-deep transition-colors self-start cursor-pointer"
                    >
                      <span>Plan This Event</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      </section>

      {/* 4. POPULAR PACKAGES */}
      <section className="bg-charcoal text-ivory py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-champagne">
                Curated Investment
              </p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ivory leading-[1.1]">
                Popular Packages
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/packages')}
              className="inline-flex items-center gap-2 text-sm text-champagne hover:text-ivory border-b border-champagne/40 hover:border-ivory pb-1 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Compare All Features</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {packagesError ? (
            <InlineNotice
              type="error"
              title="Unable to load packages"
              message={packagesError}
            />
          ) : packages.length === 0 ? (
            <p className="text-sm text-ivory-muted">No active packages available at the moment.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {packages.map((pkg) => {
                const name = pkg.name || 'Package';
                const description = pkg.description || '';
                const features = parseFeatures(pkg.features);
                const isPopular = name.trim().toLowerCase() === 'standard';

                return (
                  <article
                    key={pkg.id}
                    className={`flex flex-col p-8 lg:p-10 border transition-colors ${
                      isPopular
                        ? 'bg-charcoal-soft border-champagne/55'
                        : 'bg-obsidian/60 border-ivory/12 hover:border-champagne/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span className="tracking-[0.16em] uppercase text-champagne">
                        Curated Edition
                      </span>
                      {isPopular && <span className="text-ivory/80">Most Requested</span>}
                    </div>
                    <h3 className="mt-4 font-display text-3xl text-ivory">{name}</h3>
                    <p className="mt-3 font-display text-4xl text-champagne tabular-nums">
                      {formatCurrency(pkg.price)}
                    </p>
                    {description && (
                      <p className="mt-4 text-sm text-ivory-muted leading-relaxed">{description}</p>
                    )}
                    <ul className="mt-7 pt-6 border-t border-ivory/10 space-y-3 text-sm text-ivory/90 flex-1">
                      {features.slice(0, 6).map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="text-champagne mt-0.5">—</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => navigate('/book', { packageId: pkg.id })}
                      className={`mt-8 w-full py-3.5 text-sm font-medium transition-colors cursor-pointer ${
                        isPopular
                          ? 'bg-champagne text-obsidian hover:bg-ivory'
                          : 'border border-champagne/50 text-champagne hover:bg-champagne hover:text-obsidian'
                      }`}
                    >
                      Select {name}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 5. FEATURED GALLERY */}
      <section className="bg-cream py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
                Archive
              </p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
                Featured Event Gallery
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/gallery')}
              className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-gold-deep border-b border-ink/25 hover:border-gold-deep pb-1 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Explore Full Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {galleryError && (
            <InlineNotice
              type="error"
              title="Unable to load gallery"
              message={galleryError}
              className="mb-8"
            />
          )}

          {!galleryError && gallery.length === 0 ? (
            <p className="text-sm text-ink-muted py-6">
              No gallery photographs are available right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {gallery.map((item, idx) => {
                const title = item.title || 'Event Moment';
                const category = item.category || 'Event';
                const src = item.image_url || '';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className={`group relative overflow-hidden bg-charcoal text-left cursor-pointer ${
                      idx === 0 ? 'sm:col-span-2 aspect-[16/9] sm:aspect-[2/1]' : 'aspect-[4/3]'
                    }`}
                  >
                    <SmartImage
                      src={src}
                      alt={title}
                      fallbackLabel={title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/15 to-transparent opacity-85 group-hover:opacity-95 transition-opacity"
                    />
                    <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                      <p className="text-xs tracking-wide text-champagne">{category}</p>
                      <p className="mt-1 font-display text-xl sm:text-2xl text-ivory">{title}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 6. WHAT OUR CLIENTS SAY (TESTIMONIALS) */}
      <ReviewsSection
        reviews={reviews}
        loading={reviewsLoading}
        error={reviewsError}
        onRetry={() => void loadReviews()}
        maxItems={6}
        surface="linen"
        sectionId="reviews"
      />

      {/* 7. CONTACT CALL TO ACTION */}
      <section className="bg-charcoal text-ivory py-20 lg:py-24">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 text-center">
          <p className="text-xs font-medium tracking-[0.22em] uppercase text-champagne">
            Begin Planning
          </p>
          <h2 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl font-normal text-ivory leading-[1.08]">
            Let us compose your next remarkable gathering.
          </h2>
          <p className="mt-5 text-base text-ivory-muted max-w-xl mx-auto leading-relaxed">
            Share your preferred date, guest count, and atmosphere. Our senior planners respond
            personally within one business day.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors cursor-pointer"
            >
              <span>Book Your Event</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-7 py-3.5 text-sm border border-ivory/30 text-ivory hover:border-champagne hover:text-champagne transition-colors"
            >
              <span>Chat on WhatsApp</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Lightbox modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title || 'Gallery preview'}
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-obsidian/92 p-5 sm:p-8 flex items-center justify-center animate-eq-fade-in"
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label="Close image preview"
            className="absolute top-5 right-5 w-11 h-11 flex items-center justify-center text-ivory hover:text-champagne transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full bg-charcoal border border-ivory/15 overflow-hidden"
          >
            <div className="max-h-[72vh] overflow-hidden bg-obsidian">
              <SmartImage
                src={lightboxItem.image_url || ''}
                alt={lightboxItem.title || 'Event photo'}
                className="w-full h-full max-h-[72vh] object-contain mx-auto"
              />
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-champagne tracking-wide">
                  {lightboxItem.category || 'Event'}
                </p>
                <h3 className="mt-1 font-display text-2xl text-ivory">
                  {lightboxItem.title || 'Event Moment'}
                </h3>
                {lightboxItem.description && (
                  <p className="mt-1 text-sm text-ivory-muted">{lightboxItem.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const category = lightboxItem.category || '';
                  setLightboxItem(null);
                  navigate('/book', { eventType: category });
                }}
                className="px-5 py-2.5 text-sm bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inquire About This Style
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
