import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Loader2, Mail, MapPin, Phone } from 'lucide-react';
import { useSeo } from '../lib/seo';
import { createEnquiry } from '../lib/db';
import { buildWhatsAppUrl, isValidEmail, isValidPhone } from '../lib/format';
import {
  BUSINESS_CONFIG,
  isSupabaseConfigured,
  SUPABASE_NOT_CONFIGURED_MESSAGE,
} from '../lib/supabase';
import { InlineNotice, PageHero } from '../components/Feedback';

export function ContactPage() {
  useSeo(
    'Contact Eventqora — Speak With Our Event Planners',
    'Get in touch with Eventqora via enquiry form, phone, email, or WhatsApp. Visit our Bengaluru atelier or reserve a planning consultation.'
  );

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phone.trim() && !isValidPhone(phone)) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (!message.trim()) {
      setError('Please share a short message about your event.');
      return;
    }
    if (!isSupabaseConfigured) {
      setError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }

    setSubmitting(true);
    const res = await createEnquiry({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      subject: subject.trim() || 'General Enquiry',
      message: message.trim(),
      status: 'new',
    });
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setSuccess('Your enquiry has been received. Our concierge team will respond within one business day.');
    setName('');
    setEmail('');
    setPhone('');
    setSubject('');
    setMessage('');
  };

  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    BUSINESS_CONFIG.mapQuery
  )}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  const googleMapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    BUSINESS_CONFIG.mapQuery
  )}`;

  return (
    <div>
      <PageHero
        kicker="Contact"
        title="Start a conversation with our atelier."
        subtitle="Send an enquiry below, message us directly on WhatsApp, or visit our studio by appointment."
      />

      <section className="bg-cream py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          {/* Contact Form */}
          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl sm:text-4xl text-ink mb-6">Send an Enquiry</h2>

            {!isSupabaseConfigured && (
              <InlineNotice
                type="info"
                title="Connect Supabase to save enquiries"
                message={SUPABASE_NOT_CONFIGURED_MESSAGE}
                className="mb-6"
              />
            )}

            <form onSubmit={handleSubmit} noValidate className="bg-white border border-sand p-6 sm:p-10 space-y-5">
              {error && <InlineNotice type="error" message={error} />}
              {success && <InlineNotice type="success" message={success} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="ct-name" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Your Name *
                  </label>
                  <input
                    id="ct-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="ct-phone" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Phone Number
                  </label>
                  <input
                    id="ct-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="ct-email" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Email Address *
                  </label>
                  <input
                    id="ct-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="ct-subject" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                    Subject / Event Type
                  </label>
                  <input
                    id="ct-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Wedding, Corporate Gala…"
                    className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ct-message" className="block text-xs font-medium tracking-wide uppercase text-ink mb-2">
                  Message *
                </label>
                <textarea
                  id="ct-message"
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your vision, tentative dates, or questions…"
                  className="w-full px-4 py-3 text-sm bg-cream/60 border border-sand focus:border-gold focus:bg-white focus:outline-none text-ink resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-medium bg-charcoal text-ivory hover:bg-champagne hover:text-obsidian disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submitting ? 'Sending…' : 'Send Enquiry'}</span>
              </button>
            </form>
          </div>

          {/* Direct Details */}
          <div className="lg:col-span-5 space-y-8">
            <h2 className="font-display text-3xl sm:text-4xl text-ink">Direct Contact</h2>
            <div className="divide-y divide-sand border-y border-sand">
              <div className="py-5 flex items-start gap-4">
                <Phone className="w-4 h-4 text-gold-deep mt-1 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-muted">Telephone</p>
                  <a
                    href={`tel:${BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
                    className="mt-1 block text-base text-ink hover:text-gold-deep transition-colors tabular-nums"
                  >
                    {BUSINESS_CONFIG.phone}
                  </a>
                </div>
              </div>
              <div className="py-5 flex items-start gap-4">
                <Mail className="w-4 h-4 text-gold-deep mt-1 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-muted">Email</p>
                  <a
                    href={`mailto:${BUSINESS_CONFIG.email}`}
                    className="mt-1 block text-base text-ink hover:text-gold-deep transition-colors"
                  >
                    {BUSINESS_CONFIG.email}
                  </a>
                </div>
              </div>
              <div className="py-5 flex items-start gap-4">
                <MapPin className="w-4 h-4 text-gold-deep mt-1 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-muted">Studio Address</p>
                  <p className="mt-1 text-base text-ink">{BUSINESS_CONFIG.addressLine1}</p>
                  <p className="text-sm text-ink-muted">{BUSINESS_CONFIG.addressLine2}</p>
                  <p className="mt-1 text-xs text-ink-muted">{BUSINESS_CONFIG.hours}</p>
                </div>
              </div>
            </div>

            <div className="bg-charcoal text-ivory p-7 border border-champagne/20">
              <h3 className="font-display text-2xl text-ivory">Instant WhatsApp Concierge</h3>
              <p className="mt-2 text-sm text-ivory-muted leading-relaxed">
                Speak directly with our coordination desk for date availability, package quotes, or
                venue walk-through scheduling.
              </p>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors"
              >
                <span>Open WhatsApp Chat</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* Google Maps Section */}
        <div className="max-w-7xl mx-auto px-5 sm:px-8 mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
                Location
              </p>
              <h2 className="mt-2 font-display text-3xl text-ink">Find the Eventqora Atelier</h2>
            </div>
            <a
              href={googleMapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-gold-deep border-b border-ink/25 pb-1 transition-colors self-start sm:self-auto"
            >
              <span>Open in Google Maps</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          <div className="w-full h-[380px] border border-sand bg-linen overflow-hidden">
            <iframe
              title="Eventqora Studio Location Map"
              src={mapEmbedUrl}
              className="w-full h-full border-0 grayscale-[20%] contrast-[1.02]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </div>
  );
}
