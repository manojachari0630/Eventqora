import { ArrowUpRight } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { BUSINESS_CONFIG } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/format';
import type { RoutePath } from '../types';

const COMPANY_LINKS: { label: string; to: RoutePath }[] = [
  { label: 'Home', to: '/' },
  { label: 'About Eventqora', to: '/about' },
  { label: 'Services', to: '/services' },
  { label: 'Packages', to: '/packages' },
  { label: 'Gallery', to: '/gallery' },
];

const CLIENT_LINKS: { label: string; to: RoutePath }[] = [
  { label: 'Book an Event', to: '/book' },
  { label: 'Contact Studio', to: '/contact' },
  { label: 'Customer Login', to: '/login' },
  { label: 'Create Account', to: '/register' },
  { label: 'My Bookings', to: '/dashboard' },
];

export function Footer() {
  const { navigate } = useRouter();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-obsidian text-ivory border-t border-champagne/15">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-10 pb-14 border-b border-ivory/10">
          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="font-display text-3xl font-semibold tracking-wide text-champagne cursor-pointer"
            >
              Eventqora
            </button>
            <p className="mt-3 text-base text-ivory/90 font-display italic">
              {BUSINESS_CONFIG.tagline}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-ivory-muted max-w-sm">
              Bespoke event architecture, production, and hospitality for weddings, engagements,
              executive galas, and private milestone celebrations.
            </p>
            <div className="mt-6">
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-champagne hover:text-ivory border-b border-champagne/40 hover:border-ivory pb-1 transition-colors"
              >
                <span>Message on WhatsApp</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-sans text-xs font-semibold tracking-widest uppercase text-champagne mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              {COMPANY_LINKS.map((item) => (
                <li key={item.to}>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="text-ivory-muted hover:text-ivory transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-sans text-xs font-semibold tracking-widest uppercase text-champagne mb-4">
              Client Portal
            </h3>
            <ul className="space-y-2.5 text-sm">
              {CLIENT_LINKS.map((item) => (
                <li key={item.to}>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="text-ivory-muted hover:text-ivory transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-semibold tracking-widest uppercase text-champagne mb-4">
              Atelier
            </h3>
            <div className="space-y-2.5 text-sm text-ivory-muted">
              <p>{BUSINESS_CONFIG.addressLine1}</p>
              <p>{BUSINESS_CONFIG.addressLine2}</p>
              <p className="pt-2">
                <a
                  href={`tel:${BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
                  className="text-ivory hover:text-champagne transition-colors tabular-nums"
                >
                  {BUSINESS_CONFIG.phone}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${BUSINESS_CONFIG.email}`}
                  className="text-ivory hover:text-champagne transition-colors"
                >
                  {BUSINESS_CONFIG.email}
                </a>
              </p>
              <p className="text-xs text-ivory-muted/80 pt-1">{BUSINESS_CONFIG.hours}</p>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ivory-muted">
          <p>© {year} Eventqora. All rights reserved.</p>
          <p>Weddings · Corporate Galas · Engagements · Private Celebrations</p>
        </div>
      </div>
    </footer>
  );
}
