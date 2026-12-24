import { ArrowRight } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useSeo } from '../lib/seo';
import { EVENTQORA_IMAGES, PLANNING_PROCESS, WHY_CHOOSE_POINTS } from '../lib/catalog';
import { PageHero } from '../components/Feedback';
import { ReviewsSection } from '../components/ReviewsSection';
import { SmartImage } from '../components/SmartImage';

export function AboutPage() {
  useSeo(
    'About Eventqora — Our Story, Mission & Planning Process',
    'Discover the story, mission, vision, and four-stage planning process behind Eventqora — Every Event, Beautifully Crafted.'
  );
  const { navigate } = useRouter();

  return (
    <div>
      <PageHero
        kicker="Our Atelier"
        title="Crafted with restraint, executed with care."
        subtitle="Eventqora is a full-service event management house built for hosts who value calm execution, timeless materials, and deeply personal hospitality."
      />

      {/* Company story */}
      <section className="bg-cream py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          <div className="lg:col-span-6 space-y-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
              Who We Are
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
              An event studio built around the experience of being present.
            </h2>
            <p className="text-base text-ink-muted leading-relaxed">
              Founded to replace rushed checklists and formulaic décor with thoughtful design
              stewardship, Eventqora unites spatial stylists, logistics directors, and hospitality
              leads under one roof.
            </p>
            <p className="text-base text-ink-muted leading-relaxed">
              Over nine years we have orchestrated multi-day weddings, corporate leadership galas,
              intimate engagements, milestone birthdays, and private residence dinners — always
              anchoring each room in warm proportion and seamless guest flow.
            </p>
          </div>
          <div className="lg:col-span-6 overflow-hidden bg-linen">
            <SmartImage
              src={EVENTQORA_IMAGES.engagement}
              alt="Intimate candlelit engagement dining table styled with brass cutlery and white orchids"
              className="w-full h-full min-h-[340px] object-cover"
            />
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-linen py-20 lg:py-24 border-y border-sand">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
          <div className="pt-6 border-t border-ink/20">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">Mission</p>
            <h3 className="mt-3 font-display text-3xl sm:text-4xl text-ink">
              Remove every operational weight so every milestone feels effortless.
            </h3>
            <p className="mt-4 text-base text-ink-muted leading-relaxed">
              We commit to transparent budgets, verified vendor craftsmanship, and disciplined
              on-site coordination from first discovery conversation through final guest farewell.
            </p>
          </div>
          <div className="pt-6 border-t border-ink/20">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">Vision</p>
            <h3 className="mt-3 font-display text-3xl sm:text-4xl text-ink">
              Set the quiet benchmark for modern event architecture in India and beyond.
            </h3>
            <p className="mt-4 text-base text-ink-muted leading-relaxed">
              We envision celebrations remembered not for spectacle alone, but for the beauty of
              their light, the warmth of their welcome, and the ease felt by every person in the
              room.
            </p>
          </div>
        </div>
      </section>

      {/* Why Choose Eventqora */}
      <section className="bg-cream py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-xl mb-14">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold-deep">
              Why Eventqora
            </p>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ink leading-[1.1]">
              Principles that guide every production.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {WHY_CHOOSE_POINTS.map((point, index) => (
              <div key={point.title} className="pt-6 border-t border-ink/15">
                <p className="font-mono text-xs text-gold-deep tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <h3 className="mt-3 font-display text-2xl text-ink">{point.title}</h3>
                <p className="mt-3 text-sm text-ink-muted leading-relaxed">{point.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Planning Process */}
      <section className="bg-charcoal text-ivory py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-champagne">
                Our Method
              </p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl text-ivory leading-[1.1]">
                Event Planning Process
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/book')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-champagne text-obsidian hover:bg-ivory transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Start Your Inquiry</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-ivory/12 border-y border-ivory/12">
            {PLANNING_PROCESS.map((stage) => (
              <div
                key={stage.step}
                className="py-8 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-baseline"
              >
                <p className="md:col-span-2 font-mono text-sm text-champagne tabular-nums">
                  {stage.step}.
                </p>
                <h3 className="md:col-span-4 font-display text-3xl text-ivory">{stage.title}</h3>
                <p className="md:col-span-6 text-sm sm:text-base text-ivory-muted leading-relaxed">
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Client Reviews */}
      <ReviewsSection surface="linen" sectionId="reviews" />
    </div>
  );
}
