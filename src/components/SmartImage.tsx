import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { safeUrl } from '../lib/supabase';

interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function SmartImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);
  const validated = safeUrl(src);

  if (!validated || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full min-h-[160px] bg-gradient-to-br from-charcoal via-charcoal-soft to-obsidian flex flex-col items-center justify-center p-6 text-center text-champagne/80"
      >
        <ImageOff className="w-6 h-6 mb-2 stroke-[1.5]" />
        <span className="font-display text-lg text-ivory/90">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={validated}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
