import type { GalleryItem, PackageRecord, ReviewRecord, ServiceRecord } from '../types';

export const EVENTQORA_IMAGES = {
  heroGala: '/src/assets/images/hero_eventqora_gala_1797917460264.jpg',
  wedding: '/src/assets/images/service_wedding_1797917460625.jpg',
  corporate: '/src/assets/images/service_corporate_1797917461045.jpg',
  birthday: '/src/assets/images/service_birthday_1797917461695.jpg',
  engagement: '/src/assets/images/service_engagement_1797917462178.jpg',
  anniversary: '/src/assets/images/service_anniversary_1797917464259.jpg',
};

export const EVENT_CATEGORIES = [
  'All',
  'Weddings',
  'Engagements',
  'Corporate Events',
  'Birthdays',
  'Anniversaries',
  'Private Parties',
] as const;

export const SHOWCASE_SERVICES: ServiceRecord[] = [
  {
    id: 'showcase-wedding',
    name: 'Wedding Events',
    description:
      'Full-scale wedding architecture, ceremonial styling, floral artistry, hospitality logistics, and guest concierge across multi-day celebrations.',
    image_url: EVENTQORA_IMAGES.wedding,
    is_active: true,
    created_at: '',
  },
  {
    id: 'showcase-engagement',
    name: 'Engagement Ceremonies',
    description:
      'Intimate candlelit dinners, bespoke floral backdrops, curated menus, and quiet photography direction marking the opening chapter together.',
    image_url: EVENTQORA_IMAGES.engagement,
    is_active: true,
    created_at: '',
  },
  {
    id: 'showcase-corporate',
    name: 'Corporate Events',
    description:
      'Executive summits, annual galas, product unveilings, and board retreats executed with architectural lighting, AV precision, and white-glove hospitality.',
    image_url: EVENTQORA_IMAGES.corporate,
    is_active: true,
    created_at: '',
  },
  {
    id: 'showcase-birthday',
    name: 'Birthday Parties',
    description:
      'Milestone celebrations designed with bespoke patisserie tables, champagne towers, twilight lighting, and acoustic or live entertainment curation.',
    image_url: EVENTQORA_IMAGES.birthday,
    is_active: true,
    created_at: '',
  },
  {
    id: 'showcase-anniversary',
    name: 'Anniversary Celebrations',
    description:
      'Private terrace dinners, vow renewals, and family gatherings layered with warm lantern light, heirloom linen, and seasonal culinary pairings.',
    image_url: EVENTQORA_IMAGES.anniversary,
    is_active: true,
    created_at: '',
  },
  {
    id: 'showcase-private',
    name: 'Private Parties',
    description:
      'Salon dinners, housewarmings, bridal brunches, and collector evenings orchestrated discreetly inside private residences or heritage estates.',
    image_url: EVENTQORA_IMAGES.heroGala,
    is_active: true,
    created_at: '',
  },
];

export const SHOWCASE_PACKAGES: PackageRecord[] = [
  {
    id: 'pkg-basic',
    name: 'Basic',
    description:
      'Thoughtful coordination and classic styling for intimate gatherings and single-session celebrations up to 80 guests.',
    price: 75000,
    is_active: true,
    created_at: '',
    features: [
      'Dedicated event coordinator on site',
      'Venue styling and linen consultation',
      'Essential seasonal floral arrangements',
      'Vendor scheduling and timeline management',
      'Standard warm ambient lighting setup',
      'Digital guest check-in sheet',
    ],
  },
  {
    id: 'pkg-standard',
    name: 'Standard',
    description:
      'Our most requested balance of design direction, architectural florals, catering orchestration, and full-day production up to 200 guests.',
    price: 185000,
    is_active: true,
    created_at: '',
    features: [
      'Senior creative director and production lead',
      'Custom mood board and spatial floorplan',
      'Layered floral installations and candle tablescapes',
      'Full vendor sourcing, contracting, and supervision',
      'Acoustic, lighting, and sound engineering coordination',
      'Dedicated hospitality desk for arriving guests',
      'Run-of-show rehearsal prior to event day',
    ],
  },
  {
    id: 'pkg-premium',
    name: 'Premium',
    description:
      'End-to-end luxury design and multi-day execution for flagship weddings, executive galas, and destination estates.',
    price: 380000,
    is_active: true,
    created_at: '',
    features: [
      'Principal planner with full on-site production crew',
      'Architectural set build and custom drapery fabrication',
      'Couture botanical design with imported blooms',
      'Guest travel, valet, and concierge hospitality suite',
      'Curated live ensemble, chef tasting, and bar programme',
      'Editorial photography and cinema team direction',
      'Complete post-event breakdown and keepsake archive',
    ],
  },
];

export const SHOWCASE_GALLERY: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'Candlelit Stone Ballroom Reception',
    description: 'Long banquet tables dressed in ivory linen and brass taper holders beneath amber chandeliers.',
    category: 'Weddings',
    image_url: EVENTQORA_IMAGES.heroGala,
    is_active: true,
    created_at: '',
  },
  {
    id: 'gal-2',
    title: 'Villa Courtyard Ceremony Arch',
    description: 'Asymmetric garden rose and olive branch arch lined with champagne silk at golden hour.',
    category: 'Weddings',
    image_url: EVENTQORA_IMAGES.wedding,
    is_active: true,
    created_at: '',
  },
  {
    id: 'gal-3',
    title: 'Executive Atrium Gala Dinner',
    description: 'Charcoal and cream banquet staging for 260 guests overlooking the twilight skyline.',
    category: 'Corporate Events',
    image_url: EVENTQORA_IMAGES.corporate,
    is_active: true,
    created_at: '',
  },
  {
    id: 'gal-4',
    title: 'Twilight Terrace Milestone Soirée',
    description: 'Gold-leaf tiered patisserie table paired with a crystal coupe champagne tower.',
    category: 'Birthdays',
    image_url: EVENTQORA_IMAGES.birthday,
    is_active: true,
    created_at: '',
  },
  {
    id: 'gal-5',
    title: 'Intimate Orchid Engagement Table',
    description: 'Brushed brass cutlery, phalaenopsis orchids, and beeswax tapers against charcoal plaster.',
    category: 'Engagements',
    image_url: EVENTQORA_IMAGES.engagement,
    is_active: true,
    created_at: '',
  },
  {
    id: 'gal-6',
    title: 'Blue Hour Rooftop Anniversary',
    description: 'Travertine terrace dining styled with hurricane lanterns and garden roses.',
    category: 'Anniversaries',
    image_url: EVENTQORA_IMAGES.anniversary,
    is_active: true,
    created_at: '',
  },
];

export const SHOWCASE_REVIEWS: ReviewRecord[] = [
  {
    id: 'rev-1',
    user_id: null,
    customer_name: 'Ananya & Siddharth Nair',
    rating: 5,
    comment:
      'Eventqora held every moving part of our three-day wedding with remarkable calm. From the first lighting sketch to the final banquet toast, every room felt intentional and warmly composed.',
    is_approved: true,
    created_at: '',
  },
  {
    id: 'rev-2',
    user_id: null,
    customer_name: 'Vikramaditya Rao',
    rating: 5,
    comment:
      'Our leadership dinner required disciplined timing, quiet elegance, and seamless AV transitions for 240 guests. The Eventqora production team delivered on schedule down to the minute.',
    is_approved: true,
    created_at: '',
  },
  {
    id: 'rev-3',
    user_id: null,
    customer_name: 'Meera Kulkarni',
    rating: 5,
    comment:
      'They listened closely to the atmosphere our parents hoped for and transformed a simple terrace into a candlelit gathering our family still speaks about a year later.',
    is_approved: true,
    created_at: '',
  },
];

export const PLANNING_PROCESS = [
  {
    step: '01',
    title: 'Discovery & Vision',
    description:
      'We begin with an unhurried consultation to map your guest profile, atmosphere, cultural nuances, date flexibility, and investment range.',
  },
  {
    step: '02',
    title: 'Design Architecture',
    description:
      'Our studio prepares a cohesive spatial floorplan, material palette, floral narrative, lighting plan, and curated vendor shortlist.',
  },
  {
    step: '03',
    title: 'Production & Logistics',
    description:
      'Contracts, menu tastings, technical rehearsals, guest hospitality, and transport schedules are sequenced inside a single master timeline.',
  },
  {
    step: '04',
    title: 'Seamless Celebration',
    description:
      'Our planners remain quietly on site from first installation through final farewell so you experience every moment fully present.',
  },
];

export const WHY_CHOOSE_POINTS = [
  {
    title: 'Single-Point Stewardship',
    description:
      'One senior planner coordinates florists, chefs, lighting designers, musicians, and venue staff under one clear schedule.',
  },
  {
    title: 'Restrained Editorial Taste',
    description:
      'We favor natural botanicals, architectural lighting, and tactile linen over loud props or formulaic banquet templates.',
  },
  {
    title: 'Transparent Investment Tracking',
    description:
      'Every package scope, vendor quote, and guest count adjustment is documented plainly before approval.',
  },
  {
    title: 'Verified Vendor Collective',
    description:
      'We partner only with caterers, photographers, and production crews proven across live high-stakes celebrations.',
  },
];
