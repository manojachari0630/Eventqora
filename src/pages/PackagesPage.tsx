import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { SHOWCASE_PACKAGES } from '../lib/catalog';
import { listActivePackages } from '../lib/db';
import { formatCurrency, parseFeatures } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import { InlineNotice, LoadingState, PageHero } from '../components/Feedback';
import type { PackageRecord } from '../types';

export function PackagesPage() {
  useSeo(
    'Event Packages & Pricing — Eventqora',
    'Compare Basic, Standard, and Premium Eventqora packages tailored for intimate gatherings, signature celebrations, and grand productions.'
  );
  const { navigate } = useRouter();
  const [packages, setPackages] = useState<PackageRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_PACKAGES
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadPackages = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await listActivePackages();
    setLoading(false);
    if (res.error) {
      setPackages([]);
      setError(res.error);
      return;
    }
    setPackages(res.data ?? []);
  }, []);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  return (
    <div>
      <PageHero
        kicker="Packages"
        title="Transparent tiers built for the scale of your gathering."
        subtitle="Every package can be customized with bespoke floral architecture, catering direction, and multi-day guest hospitality."
      />

      <section className="bg-cream py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          {error && (
            <div className="mb-8 space-y-3">
              <InlineNotice
                type="error"
                title="Unable to load packages"
                message={error}
              />
              <button
                type="button"
                onClick={loadPackages}
                className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                Retry Loading Packages
              </button>
            </div>
          )}

          {loading ? (
            <LoadingState label="Loading packages from Eventqora…" />
          ) : !error && packages.length === 0 ? (
            <div className="bg-white border border-sand py-16 px-6 text-center">
              <p className="font-display text-2xl text-ink">No active packages available.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Please check back shortly or contact our planning studio directly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {packages.map((pkg) => {
                const name = pkg.name || 'Package';
                const description = pkg.description || '';
                const features = parseFeatures(pkg.features);
                const isPopular = name.trim().toLowerCase() === 'standard';

                return (
                  <article
                    key={pkg.id}
                    className={`flex flex-col p-8 lg:p-10 border ${
                      isPopular
                        ? 'bg-charcoal text-ivory border-champagne/60'
                        : 'bg-white text-ink border-sand'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span
                        className={`tracking-[0.16em] uppercase font-medium ${
                          isPopular ? 'text-champagne' : 'text-gold-deep'
                        }`}
                      >
                        Curated Scope
                      </span>
                      {isPopular && (
                        <span className="text-ivory/80 font-medium">Most Popular</span>
                      )}
                    </div>

                    <h2 className="mt-4 font-display text-4xl">{name}</h2>
                    <p
                      className={`mt-3 font-display text-4xl tabular-nums ${
                        isPopular ? 'text-champagne' : 'text-ink'
                      }`}
                    >
                      {formatCurrency(pkg.price)}
                    </p>

                    {description && (
                      <p
                        className={`mt-5 text-sm leading-relaxed ${
                          isPopular ? 'text-ivory-muted' : 'text-ink-muted'
                        }`}
                      >
                        {description}
                      </p>
                    )}

                    <ul
                      className={`mt-7 pt-6 border-t space-y-3 text-sm flex-1 ${
                        isPopular ? 'border-ivory/12 text-ivory/90' : 'border-sand text-ink'
                      }`}
                    >
                      {features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isPopular ? 'text-champagne' : 'text-gold-deep'
                            }`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => navigate('/book', { packageId: pkg.id })}
                      className={`mt-8 w-full py-3.5 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        isPopular
                          ? 'bg-champagne text-obsidian hover:bg-ivory'
                          : 'bg-charcoal text-ivory hover:bg-gold-deep'
                      }`}
                    >
                      <span>Book {name} Package</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Comparison matrix */}
          <div className="mt-20">
            <h2 className="font-display text-3xl sm:text-4xl text-ink mb-8">
              Scope at a Glance
            </h2>
            <div className="overflow-x-auto border border-sand bg-white">
              <table className="w-full text-sm text-left min-w-[600px]">
                <thead className="bg-linen text-ink border-b border-sand">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Included Deliverable</th>
                    <th className="px-6 py-4 font-semibold">Basic</th>
                    <th className="px-6 py-4 font-semibold">Standard</th>
                    <th className="px-6 py-4 font-semibold">Premium</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand">
                  {[
                    ['Dedicated Event Lead', '1 Coordinator', 'Senior Director', 'Principal + Crew'],
                    ['Spatial Floorplan & Mood Board', 'Consultation', 'Custom Deck', 'Architectural 3D'],
                    ['Floral Styling', 'Essential', 'Layered Installs', 'Couture Botanicals'],
                    ['Lighting & Sound Direction', 'Ambient Standard', 'Full Engineering', 'Custom Stage Design'],
                    ['Guest Hospitality Desk', 'Check-in Sheet', 'Dedicated Desk', 'Travel & Concierge'],
                    ['Post-Event Archive', 'Timeline Summary', 'Vendor Wrap', 'Cinema & Keepsake'],
                  ].map(([feature, basic, standard, premium]) => (
                    <tr key={feature} className="hover:bg-cream/60 transition-colors">
                      <td className="px-6 py-4 font-medium text-ink">{feature}</td>
                      <td className="px-6 py-4 text-ink-muted">{basic}</td>
                      <td className="px-6 py-4 text-ink font-medium">{standard}</td>
                      <td className="px-6 py-4 text-ink-muted">{premium}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
