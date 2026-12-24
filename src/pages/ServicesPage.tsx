import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { EVENTQORA_IMAGES, SHOWCASE_SERVICES } from '../lib/catalog';
import { listActiveServices } from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';
import { InlineNotice, LoadingState, PageHero } from '../components/Feedback';
import { SmartImage } from '../components/SmartImage';
import type { ServiceRecord } from '../types';

export function ServicesPage() {
  useSeo(
    'Event Services — Eventqora',
    'Explore wedding events, engagement ceremonies, corporate galas, birthday parties, anniversary celebrations, and private parties crafted by Eventqora.'
  );
  const { navigate } = useRouter();
  const [services, setServices] = useState<ServiceRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_SERVICES
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const loadServices = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await listActiveServices();
    setLoading(false);
    if (res.error) {
      setServices([]);
      setError(res.error);
      return;
    }
    setServices(res.data ?? []);
  }, []);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return services.filter((service) => {
      if (service.is_active === false) return false;
      if (!q) return true;
      const name = (service.name || '').toLowerCase();
      const desc = (service.description || '').toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [services, searchTerm]);

  return (
    <div>
      <PageHero
        kicker="Services"
        title="Bespoke production across every occasion."
        subtitle="Select an event discipline below to explore how our studio composes each celebration and reserve your preferred date."
      />

      <section className="bg-cream py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          {error && (
            <div className="mb-8 space-y-3">
              <InlineNotice
                type="error"
                title="Unable to load live services"
                message={error}
              />
              <button
                type="button"
                onClick={() => void loadServices()}
                className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                Retry Loading Services
              </button>
            </div>
          )}

          {/* Search toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-10 border-b border-sand">
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-ink-muted">
              {loading
                ? 'Loading Eventqora services…'
                : `${filtered.length} ${filtered.length === 1 ? 'Service' : 'Services'} Available`}
            </p>

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search services…"
                aria-label="Search event services"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink placeholder:text-ink-muted/70"
              />
            </div>
          </div>

          {loading ? (
            <LoadingState label="Loading services from Eventqora catalog…" />
          ) : error ? null : services.length === 0 ? (
            <div className="bg-white border border-sand mt-12 py-16 px-6 text-center">
              <p className="font-display text-2xl text-ink">No active services available.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Please check back shortly or contact our planning studio directly.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-display text-2xl text-ink">No matching services found.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Try clearing your search to browse all available Eventqora services.
              </p>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-5 px-5 py-2.5 text-sm bg-charcoal text-ivory hover:bg-charcoal-soft cursor-pointer"
              >
                Reset Search
              </button>
            </div>
          ) : (
            <div className="mt-12 space-y-16">
              {filtered.map((service, index) => {
                const name = service.name || 'Event Service';
                const description =
                  service.description || 'Tailored planning, styling, and on-site direction.';
                const img = service.image_url || EVENTQORA_IMAGES.heroGala;
                const reversed = index % 2 === 1;

                return (
                  <article
                    key={service.id}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-stretch pb-16 border-b border-sand last:border-b-0 last:pb-0"
                  >
                    <div
                      className={`lg:col-span-6 overflow-hidden bg-linen aspect-[4/3] lg:aspect-auto ${
                        reversed ? 'lg:order-2' : ''
                      }`}
                    >
                      <SmartImage
                        src={img}
                        alt={name}
                        fallbackLabel={name}
                        className="w-full h-full min-h-[280px] object-cover hover:scale-[1.02] transition-transform duration-500"
                      />
                    </div>
                    <div
                      className={`lg:col-span-6 flex flex-col justify-center ${
                        reversed ? 'lg:order-1' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs text-ink-muted">
                        <span className="font-mono text-gold-deep">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Eventqora Signature Service</span>
                      </div>
                      <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl text-ink">
                        {name}
                      </h2>
                      <p className="mt-4 text-base text-ink-muted leading-relaxed">{description}</p>
                      <div className="mt-6 pt-5 border-t border-sand flex flex-wrap items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => navigate('/book', { eventType: name })}
                          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian transition-colors cursor-pointer"
                        >
                          <span>Book This Event</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!error && !isSupabaseConfigured && (
            <p className="mt-12 text-xs text-ink-muted">
              Connect Supabase environment variables to load and manage live records from your
              existing services table.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
