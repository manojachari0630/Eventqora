import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { EVENT_CATEGORIES, SHOWCASE_GALLERY } from '../lib/catalog';
import { listActiveGallery } from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';
import { InlineNotice, LoadingState, PageHero } from '../components/Feedback';
import { SmartImage } from '../components/SmartImage';
import type { GalleryItem } from '../types';

export function GalleryPage() {
  useSeo(
    'Event Gallery — Eventqora',
    'Browse curated photography from Eventqora weddings, engagements, corporate galas, birthday soirées, and anniversary celebrations.'
  );
  const { navigate } = useRouter();
  const [items, setItems] = useState<GalleryItem[]>(
    isSupabaseConfigured ? [] : SHOWCASE_GALLERY
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const loadGallery = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await listActiveGallery();
    setLoading(false);
    if (res.error) {
      setItems([]);
      setError(res.error);
      return;
    }
    setItems(res.data ?? []);
  }, []);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const categories = useMemo(() => {
    const found = new Set<string>(EVENT_CATEGORIES);
    items.forEach((item) => {
      const cat = (item.category || '').trim();
      if (cat) found.add(cat);
    });
    return Array.from(found);
  }, [items]);

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return items.filter((item) => {
      const cat = item.category || '';
      const title = (item.title || '').toLowerCase();
      const description = (item.description || '').toLowerCase();
      const matchesCat = category === 'All' || cat.toLowerCase() === category.toLowerCase();
      const matchesSearch =
        !term.trim() ||
        title.includes(term) ||
        description.includes(term) ||
        cat.toLowerCase().includes(term);
      return matchesCat && matchesSearch;
    });
  }, [items, category, searchTerm]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered.length]);

  const activeItem = activeIndex !== null ? filtered[activeIndex] ?? null : null;

  return (
    <div>
      <PageHero
        kicker="Portfolio"
        title="Moments composed in candlelight, stone, and bloom."
        subtitle="Filter our archive by celebration type or open any photograph to inspect full staging details."
      />

      <section className="bg-cream py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          {error && (
            <div className="mb-8 space-y-3">
              <InlineNotice
                type="error"
                title="Unable to load live gallery"
                message={error}
              />
              <button
                type="button"
                onClick={() => void loadGallery()}
                className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                Retry Loading Gallery
              </button>
            </div>
          )}

          {/* Filter toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-10 border-b border-sand">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setActiveIndex(null);
                    }}
                    className={`px-4 py-2 text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-charcoal text-champagne'
                        : 'text-ink-muted hover:text-ink hover:bg-linen'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search gallery…"
                aria-label="Search event gallery"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-sand focus:border-gold focus:outline-none text-ink placeholder:text-ink-muted/70"
              />
            </div>
          </div>

          {loading ? (
            <LoadingState label="Loading gallery images…" />
          ) : error ? null : items.length === 0 ? (
            <div className="bg-white border border-sand mt-12 py-16 px-6 text-center">
              <p className="font-display text-2xl text-ink">No gallery items available yet.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Please check back shortly to browse our latest event photography.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-display text-2xl text-ink">No gallery photographs match.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Select another category or clear the search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setSearchTerm('');
                }}
                className="mt-5 px-5 py-2.5 text-sm bg-charcoal text-ivory hover:bg-charcoal-soft cursor-pointer"
              >
                Show All Photos
              </button>
            </div>
          ) : (
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((item, idx) => {
                const title = item.title || 'Event Photograph';
                const cat = item.category || 'Event';
                const description = item.description || '';
                const url = item.image_url || '';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="group text-left flex flex-col cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-linen w-full">
                      <SmartImage
                        src={url}
                        alt={title}
                        fallbackLabel={title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                    <div className="pt-4">
                      <p className="text-xs text-gold-deep tracking-wide">{cat}</p>
                      <h2 className="mt-1 font-display text-2xl text-ink group-hover:text-gold-deep transition-colors">
                        {title}
                      </h2>
                      {description && (
                        <p className="mt-1 text-sm text-ink-muted line-clamp-2">{description}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Lightbox */}
      {activeItem && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title || 'Gallery preview'}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-obsidian/94 p-4 sm:p-8 flex items-center justify-center animate-eq-fade-in"
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center text-ivory hover:text-champagne cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((activeIndex - 1 + filtered.length) % filtered.length);
                }}
                className="hidden sm:flex absolute left-5 top-1/2 -translate-y-1/2 w-12 h-12 items-center justify-center text-ivory/80 hover:text-champagne border border-ivory/20 hover:border-champagne transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((activeIndex + 1) % filtered.length);
                }}
                className="hidden sm:flex absolute right-5 top-1/2 -translate-y-1/2 w-12 h-12 items-center justify-center text-ivory/80 hover:text-champagne border border-ivory/20 hover:border-champagne transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full bg-charcoal border border-ivory/15 overflow-hidden"
          >
            <div className="bg-obsidian max-h-[70vh] overflow-hidden">
              <SmartImage
                src={activeItem.image_url || ''}
                alt={activeItem.title || 'Event photo'}
                className="w-full h-full max-h-[70vh] object-contain mx-auto"
              />
            </div>
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-champagne tracking-wide">
                  {activeItem.category || 'Event'} ·{' '}
                  <span className="tabular-nums">
                    {activeIndex + 1} / {filtered.length}
                  </span>
                </p>
                <h3 className="mt-1 font-display text-2xl text-ivory">
                  {activeItem.title || 'Event Moment'}
                </h3>
                {activeItem.description && (
                  <p className="mt-1 text-sm text-ivory-muted">{activeItem.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const cat = activeItem.category || '';
                  setActiveIndex(null);
                  navigate('/book', { eventType: cat });
                }}
                className="px-5 py-2.5 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Book Similar Style
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
