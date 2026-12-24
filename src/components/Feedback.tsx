import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export function InlineNotice({
  type = 'info',
  title,
  message,
  className = '',
}: {
  type?: 'info' | 'success' | 'error';
  title?: string;
  message: string;
  className?: string;
}) {
  const styles =
    type === 'error'
      ? 'bg-[#FDF4F3] border-[#E7C2BE] text-[#7D211B]'
      : type === 'success'
      ? 'bg-[#F1F7F4] border-[#BFD8CC] text-[#1C5B3B]'
      : 'bg-linen border-sand text-ink';

  const Icon =
    type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : Info;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`border px-4 py-3.5 text-sm flex items-start gap-3 ${styles} ${className}`}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <p>{message}</p>
      </div>
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-ink-muted text-sm">
      <Loader2 className="w-4 h-4 animate-spin text-gold-deep" />
      <span>{label}</span>
    </div>
  );
}

export function PageHero({
  kicker,
  title,
  subtitle,
}: {
  kicker: string;
  title: string;
  subtitle: string;
}) {
  return (
    <section className="bg-charcoal text-ivory pt-28 pb-16 sm:pt-32 sm:pb-20 border-b border-champagne/15">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-champagne">{kicker}</p>
        <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-ivory max-w-3xl leading-[1.08]">
          {title}
        </h1>
        <p className="mt-5 text-base sm:text-lg text-ivory-muted max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      </div>
    </section>
  );
}
