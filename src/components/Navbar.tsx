import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, LogOut, Menu, User, X } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useAuth } from '../contexts/AuthContext';
import { getStringField } from '../lib/format';
import type { RoutePath } from '../types';

const NAV_LINKS: { label: string; to: RoutePath }[] = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Services', to: '/services' },
  { label: 'Packages', to: '/packages' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Contact', to: '/contact' },
];

export function Navbar() {
  const { path, navigate } = useRouter();
  const { user, profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const isHomeHero = path === '/' && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
  }, [path]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dropdownOpen]);

  const displayName =
    getStringField(profile as Record<string, unknown> | null, ['full_name', 'name']) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Account';

  const handleLogout = async () => {
    setDropdownOpen(false);
    setMobileOpen(false);
    await signOut();
    navigate('/login');
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 ${
        isHomeHero
          ? 'bg-obsidian/45 backdrop-blur-sm text-ivory border-b border-ivory/10'
          : 'bg-charcoal text-ivory border-b border-champagne/15 shadow-sm'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Brand logo */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="font-display text-2xl font-semibold tracking-wide text-champagne whitespace-nowrap shrink-0 cursor-pointer"
        >
          Eventqora
        </button>

        {/* Primary customer navigation links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const active = path === link.to;
            return (
              <button
                key={link.to}
                type="button"
                onClick={() => navigate(link.to)}
                className={`relative text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                  active ? 'text-champagne' : 'text-ivory/85 hover:text-champagne'
                }`}
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 bottom-0 h-px bg-champagne transition-opacity duration-200 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Auth zone (strictly customer-only, no admin links) */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {!user ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className={`text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  path === '/login' ? 'text-champagne' : 'text-ivory/85 hover:text-champagne'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="px-5 py-2 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register
              </button>
            </>
          ) : (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
                aria-label="Open profile menu"
                className="inline-flex items-center gap-2.5 px-3 py-1.5 border border-champagne/35 hover:border-champagne text-ivory transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-champagne text-obsidian flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
                <span className="text-sm max-w-[120px] truncate">{displayName}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-champagne transition-transform duration-150 ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 bg-charcoal border border-champagne/25 shadow-xl py-1 animate-eq-fade-in"
                >
                  <div className="px-4 py-3 border-b border-ivory/10">
                    <p className="text-sm font-medium text-ivory truncate">{displayName}</p>
                    <p className="text-xs text-ivory-muted truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate('/dashboard', { tab: 'profile' });
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-ivory/90 hover:bg-obsidian/60 hover:text-champagne transition-colors text-left cursor-pointer"
                  >
                    <User className="w-4 h-4 text-champagne" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate('/dashboard', { tab: 'bookings' });
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-ivory/90 hover:bg-obsidian/60 hover:text-champagne transition-colors text-left cursor-pointer"
                  >
                    <CalendarDays className="w-4 h-4 text-champagne" />
                    <span>My Bookings</span>
                  </button>
                  <div className="border-t border-ivory/10 mt-1 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#F2A6A0] hover:bg-obsidian/60 transition-colors text-left cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 text-ivory hover:text-champagne transition-colors shrink-0 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-obsidian border-t border-champagne/15 px-5 py-5 animate-eq-fade-in">
          <nav aria-label="Mobile" className="flex flex-col divide-y divide-ivory/10">
            {NAV_LINKS.map((link) => (
              <button
                key={link.to}
                type="button"
                onClick={() => navigate(link.to)}
                className={`py-3 text-left text-base tracking-wide cursor-pointer ${
                  path === link.to ? 'text-champagne' : 'text-ivory/90 hover:text-champagne'
                }`}
              >
                {link.label}
              </button>
            ))}

            {!user ? (
              <div className="pt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="py-3 text-sm font-medium border border-ivory/25 text-ivory hover:border-champagne hover:text-champagne transition-colors cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="py-3 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors cursor-pointer"
                >
                  Register
                </button>
              </div>
            ) : (
              <div className="pt-3 flex flex-col divide-y divide-ivory/10">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard', { tab: 'profile' })}
                  className="py-3 text-left text-base text-ivory/90 hover:text-champagne flex items-center gap-2.5 cursor-pointer"
                >
                  <User className="w-4 h-4 text-champagne" />
                  <span>My Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard', { tab: 'bookings' })}
                  className="py-3 text-left text-base text-ivory/90 hover:text-champagne flex items-center gap-2.5 cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4 text-champagne" />
                  <span>My Bookings</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-3 text-left text-base text-[#F2A6A0] flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
