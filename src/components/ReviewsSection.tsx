import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { SHOWCASE_REVIEWS } from '../lib/catalog';
import { listApprovedReviews } from '../lib/db';
import { formatDate } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import { InlineNotice, LoadingState } from './Feedback';
import type { ReviewRecord } from '../types';

interface ReviewsSectionProps {
  /** Pre-loaded approved reviews (when parent fetches alongside other data). */
  reviews?: ReviewRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Maximum number of approved reviews to display. Undefined shows all. */
  maxItems?: number;
  /** Background surface matching adjacent sections. */
  surface?: 'linen' | 'cream';
  sectionId?: string;
  showWriteCta?: boolean;
}

export function ReviewsSection({
  reviews: externalReviews,
  loading: externalLoading,
  error: externalError,
  onRetry,
  maxItems,
  surface = 'linen',
  sectionId = 'reviews',
  showWriteCta = true,
}: ReviewsSectionProps) {
  const { navigate } = useRouter();
  const isControlled = externalReviews !== undefined;

  const [localReviews, setLocalReviews] = useState<ReviewRecord[]>(
    isSupabaseConfigured ? [] : SHOWCASE_REVIEWS
  );
  const [localLoading, setLocalLoading] = useState(!isControlled && isSupabaseConfigured);
  const [localError, setLocalError] = useState<string | null>(null);

  const loadApproved = useCallback(async () => {
    if (isControlled || !isSupabaseConfigured) {
      setLocalLoading(false);
      return;
    }
    setLocalLoading(true);
    setLocalError(null);
    const res = await listApprovedReviews();
    setLocalLoading(false);
    if (res.error) {
      setLocalReviews([]);
      setLocalError(res.error);
      return;
    }
    setLocalReviews((res.data ?? []).filter((r) => r.is_approved === true));
  }, [isControlled]);

  useEffect(() => {
    if (!isControlled) {
      void loadApproved();
    }
  }, [isControlled, loadApproved]);

  const rawReviews = isControlled ? externalReviews : localReviews;
  const approvedReviews = rawReviews.filter((r) => r.is_approved === true);
  const displayed =
    typeof maxItems === 'number' ? approvedReviews.slice(0, maxItems) : approvedReviews;

  const loading = isControlled ? Boolean(externalLoading) : localLoading;
  const error = isControlled ? (externalError ?? null) : localError;
  const handleRetry = isControlled ? onRetry : () => void loadApproved();

  const avgRating =
    approvedReviews.length > 0
      ? approvedReviews.reduce(
          (sum, r) => sum + Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
          0
        ) / approvedReviews.length
      : null;

  const bgClass = surface === 'cream' ? 'bg-cream' : 'bg-linen';

  return (
    <section
      id={sectionId}
      className={`${bgClass} py-20 lg:py-28 border-t border-sand scroll-mt-24`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
              Client Reflections
            </p>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
              What Our Clients Say
            </h2>
            {avgRating !== null && (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
                <div
                  className="flex items-center gap-1 text-gold-deep"
                  aria-label={`Average rating ${avgRating.toFixed(1)} out of 5`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= Math.round(avgRating)
                          ? 'fill-current text-gold-deep'
                          : 'text-sand'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-medium text-ink tabular-nums">
                  {avgRating.toFixed(1)} / 5
                </span>
                <span className="text-ink-muted">
                  from {approvedReviews.length}{' '}
                  {approvedReviews.length === 1 ? 'verified review' : 'verified reviews'}
                </span>
              </div>
            )}
          </div>

          {showWriteCta && (
            <button
              type="button"
              onClick={() => navigate('/dashboard', { tab: 'review' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-ink/25 text-ink hover:bg-charcoal hover:text-ivory hover:border-charcoal transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Write a Review</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState label="Loading client reviews…" />
        ) : error ? (
          <div className="space-y-3">
            <InlineNotice
              type="error"
              title="Unable to load reviews"
              message={error}
            />
            {handleRetry && (
              <button
                type="button"
                onClick={handleRetry}
                className="px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                Retry Loading Reviews
              </button>
            )}
          </div>
        ) : displayed.length === 0 ? (
          <div className="bg-white border border-sand py-14 px-6 text-center max-w-2xl mx-auto">
            <div className="flex items-center justify-center gap-1 text-gold mb-4" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} className="w-4 h-4 fill-current opacity-50" />
              ))}
            </div>
            <p className="font-display text-2xl text-ink">
              No client reviews published yet.
            </p>
            <p className="mt-2 text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
              Have you recently celebrated with Eventqora? Share your experience and it will appear
              here once approved by our team.
            </p>
            {showWriteCta && (
              <button
                type="button"
                onClick={() => navigate('/dashboard', { tab: 'review' })}
                className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep transition-colors cursor-pointer"
              >
                <span>Share Your Review</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10">
            {displayed.map((review) => {
              const author = review.customer_name || 'Verified Client';
              const text = review.comment || '';
              const rating = Math.min(5, Math.max(1, Math.round(Number(review.rating) || 5)));
              const formattedDate = review.created_at ? formatDate(review.created_at) : null;

              return (
                <article
                  key={review.id}
                  className="bg-white border border-sand p-7 sm:p-8 flex flex-col justify-between transition-colors hover:border-gold/60"
                >
                  <div>
                    <div
                      className="flex items-center gap-1"
                      aria-label={`${rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= rating
                              ? 'text-gold-deep fill-current'
                              : 'text-sand fill-transparent'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-5 font-display text-xl leading-snug text-ink">
                      “{text}”
                    </p>
                  </div>
                  <div className="mt-7 pt-4 border-t border-sand/80 flex items-center justify-between gap-3 text-sm">
                    <p className="font-medium text-ink truncate">{author}</p>
                    {formattedDate && (
                      <p className="text-xs text-ink-muted whitespace-nowrap shrink-0 tabular-nums">
                        {formattedDate}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
