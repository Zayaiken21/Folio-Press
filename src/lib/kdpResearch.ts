import type { BindingType, BookConfig, PaperType } from './kdpSpecs';

export type ResearchNicheId =
  | 'jesus_faith'
  | 'prayer_devotional'
  | 'kids_christian'
  | 'event_planner'
  | 'cutout_color'
  | 'kids_story'
  | 'business_planner'
  | 'health_wellness'
  | 'recipes_home'
  | 'homeschool_learning';

export interface ResearchNicheProfile {
  id: ResearchNicheId;
  label: string;
  demandLevel: 'Very High' | 'High' | 'Steady';
  competitionLevel: 'Low' | 'Moderate' | 'High';
  recommendedTrim: string;
  recommendedPages: string;
  sweetSpotPrintPrice: string;
  sweetSpotEbookPrice: string;
  whatSells: string[];
  whatToAvoid: string[];
  seedKeywords: string[];
  audienceTags: string[];
  benefitTags: string[];
  formatTags: string[];
}

export interface KeywordOpportunity {
  phrase: string;
  demand: number; // 0-100 modeled index
  competition: number; // 0-100 modeled index
  opportunity: number; // 0-100 modeled index
  verdict: 'Strong Opportunity' | 'Solid Niche' | 'Differentiate' | 'Too Broad';
  intent: 'Buyer Ready' | 'Gift / Family' | 'Series Builder' | 'Research';
  recommendedPrice: string;
  charCount: number;
}

export interface KdpBackendBox {
  boxNumber: number; // 1..7
  text: string;
  charCount: number; // strictly <= 50
}

export interface RoyaltyBreakdown {
  paperbackPrintCost: number;
  paperbackRoyaltyRate: number;
  paperbackMinPrice: number;
  paperbackNetRoyalty: number;
  paperbackMarginPct: number;
  hardcoverPrintCost: number;
  hardcoverRoyaltyRate: number;
  hardcoverMinPrice: number;
  hardcoverNetRoyalty: number;
  hardcoverMarginPct: number;
  ebook70DeliveryFee: number;
  ebook70Eligible: boolean;
  ebook70NetRoyalty: number;
  ebook35NetRoyalty: number;
  recommendedEbookPlan: '70%' | '35%';
  bestEbookNetRoyalty: number;
}

export interface OpenLibraryBookSample {
  key?: string;
  title: string;
  author: string;
  authors: string[];
  firstPublishYear?: number;
  editionCount: number;
  numberOfPagesMedian?: number;
  ratingsAverage?: number;
  ratingsCount?: number;
  coverId?: number;
  publishers: string[];
  languages: string[];
  isbn?: string;
  subjects: string[];
  openLibraryUrl: string;
  amazonSearchUrl: string;
}

export interface OpenLibraryWorkDetails {
  description?: string;
  firstSentence?: string;
  subjects: string[];
  links: Array<{ title: string; url: string }>;
}

export interface PublicCatalogResearchResult {
  query: string;
  fetchedAt: number;
  numFound: number;
  recentCount: number;
  avgEditions: number;
  competitionSignal: 'Low Saturation' | 'Moderate' | 'Crowded';
  topSubjects: Array<{ tag: string; count: number }>;
  samples: OpenLibraryBookSample[];
}

export const RESEARCH_NICHES: ResearchNicheProfile[] = [
  {
    id: 'jesus_faith',
    label: 'Jesus & Holy Faith',
    demandLevel: 'Very High',
    competitionLevel: 'Moderate',
    recommendedTrim: '6×9" or 8.5×11"',
    recommendedPages: '100–160 pp',
    sweetSpotPrintPrice: '$11.99–$15.99',
    sweetSpotEbookPrice: '$3.99–$5.99',
    whatSells: [
      'Large-print Scripture reflection & devotional journals with unique daily Bible verses',
      'Faith-based coloring and activity books for kids and families with zero filler repeats',
      '30-day, 52-week, and 100-day guided Jesus prayer & gratitude notebooks',
    ],
    whatToAvoid: [
      'Generic blank lined notebooks with only a cross on the cover and no interior structure',
      'Repeating the same 10 famous Bible verses over and over across 100 pages',
      'Cluttered covers where the title blends into busy background rays',
    ],
    seedKeywords: ['jesus devotional', 'christian scripture journal', 'bible verse reflection', 'faith coloring book', 'holy bible study guide'],
    audienceTags: ['for women', 'for men', 'for kids', 'for teens', 'for families', 'for seniors', 'large print'],
    benefitTags: ['daily peace', 'with unique verses', 'guided reflection', 'encouraging', 'easy to read', 'step by step'],
    formatTags: ['devotional', 'journal', 'workbook', 'coloring book', 'study guide', 'prayer book'],
  },
  {
    id: 'prayer_devotional',
    label: 'Prayer Journals & Devotionals',
    demandLevel: 'Very High',
    competitionLevel: 'Moderate',
    recommendedTrim: '6×9" or 7×10"',
    recommendedPages: '110–180 pp',
    sweetSpotPrintPrice: '$10.99–$14.99',
    sweetSpotEbookPrice: '$2.99–$4.99',
    whatSells: [
      'SOAP Bible study method templates with generous handwriting room above page numbers',
      'Answered-prayer trackers, sermon note books, and small-group discussion guides',
      '5-minute morning and evening gratitude journals paired with unique Scripture prompts',
    ],
    whatToAvoid: [
      'Tight narrow lines under 0.25" that are frustrating to write on',
      'Unstructured empty pages with no verse anchor or reflection questions',
    ],
    seedKeywords: ['prayer journal', 'sermon notes notebook', 'soap bible study', 'gratitude devotional', 'quiet time journal'],
    audienceTags: ['for women', 'for men', 'for beginners', 'for pastors', 'for church group', 'large print'],
    benefitTags: ['52 weeks', '90 day', 'daily guided', 'answered prayers', 'peace and hope', 'morning evening'],
    formatTags: ['journal', 'notebook', 'tracker', 'planner', 'devotional', 'logbook'],
  },
  {
    id: 'kids_christian',
    label: 'Kids Bible Stories & Faith Craft',
    demandLevel: 'High',
    competitionLevel: 'Low',
    recommendedTrim: '8.5×8.5" or 8.5×11"',
    recommendedPages: '32–104 pp',
    sweetSpotPrintPrice: '$9.99–$13.99',
    sweetSpotEbookPrice: '$2.99–$4.99',
    whatSells: [
      'Paired read-aloud Bible story pages with matching full-bleed warm illustrations',
      'Christian bold-line coloring + cut-and-color Scripture activity books for ages 4–8',
      'Zero-magic, wholesome values stories focused on kindness, courage, and Jesus’ love',
    ],
    whatToAvoid: [
      'Tiny cluttered line art too difficult for preschool crayons or kid scissors',
      'Mixing secular holiday or magic tropes into faith-first family books',
    ],
    seedKeywords: ['kids bible stories', 'christian coloring book', 'jesus loves me activity', 'bible verse crafts', 'sunday school workbook'],
    audienceTags: ['ages 3-5', 'ages 4-7', 'ages 6-9', 'for toddlers', 'for boys and girls', 'homeschool'],
    benefitTags: ['bold easy lines', 'unique verses', 'read aloud', 'illustrated', 'bedtime peace', 'wholesome'],
    formatTags: ['story book', 'coloring book', 'activity book', 'cut and color', 'devotional', 'workbook'],
  },
  {
    id: 'event_planner',
    label: 'Event Planners & Organizers',
    demandLevel: 'High',
    competitionLevel: 'Low',
    recommendedTrim: '8.5×11" or 7×10"',
    recommendedPages: '100–160 pp',
    sweetSpotPrintPrice: '$12.99–$18.99',
    sweetSpotEbookPrice: '$4.99–$7.99',
    whatSells: [
      'All-in-one planners combining budget ledger, vendor contacts, guest/RSVP, seating grid, and day-of timeline',
      'Church event, retreat, conference, wedding, and baby shower niche-specific organizers',
      'Minimal crisp hairline tables with generous writing space and durable matte covers',
    ],
    whatToAvoid: [
      'Dark heavy ink backgrounds that waste readability and make pen writing impossible',
      'One generic checklist page repeated 100 times with no real event workflow',
    ],
    seedKeywords: ['event planner organizer', 'wedding planning workbook', 'church event binder', 'party planning checklist', 'conference organizer'],
    audienceTags: ['for beginners', 'for planners', 'for churches', 'for families', 'for coordinators', 'for brides'],
    benefitTags: ['budget and timeline', 'guest list seating', 'vendor tracker', 'all in one', 'step by step', 'printable'],
    formatTags: ['planner', 'organizer', 'workbook', 'checklist book', 'logbook', 'binder'],
  },
  {
    id: 'cutout_color',
    label: 'Cut & Color / Activity Books',
    demandLevel: 'Very High',
    competitionLevel: 'Moderate',
    recommendedTrim: '8.5×11"',
    recommendedPages: '80–120 pp',
    sweetSpotPrintPrice: '$9.99–$12.99',
    sweetSpotEbookPrice: '$2.99–$3.99',
    whatSells: [
      'Single-sided tear-out pages with blank/patterned backs so markers never bleed through',
      'Cohesive bold-line themes (animals, vehicles, ocean, faith) with clear 0.34" bottom clearance',
      'Kawaii & cozy chunky outlines designed specifically for ages 3–8',
    ],
    whatToAvoid: [
      'Double-sided coloring sheets (parents leave 1-star reviews over marker bleed-through)',
      'Inconsistent mixed art styles from random clip art inside one book',
    ],
    seedKeywords: ['cut and color', 'scissor skills workbook', 'bold easy coloring', 'kawaii cozy coloring', 'kids activity book'],
    audienceTags: ['ages 3-5', 'ages 4-8', 'for toddlers', 'for kids', 'for preschool', 'for beginners'],
    benefitTags: ['single sided', 'thick lines', 'no bleed backing', 'screen free fun', 'motor skills', 'big shapes'],
    formatTags: ['activity book', 'coloring book', 'craft book', 'workbook', 'cut and paste'],
  },
  {
    id: 'kids_story',
    label: 'Kids Illustrated Story Books',
    demandLevel: 'High',
    competitionLevel: 'Moderate',
    recommendedTrim: '8.5×8.5" or 8×10"',
    recommendedPages: '24–40 pp',
    sweetSpotPrintPrice: '$10.99–$14.99',
    sweetSpotEbookPrice: '$2.99–$4.99',
    whatSells: [
      'Clean paired spreads: short read-aloud text on one page, matching full-bleed art on the facing page',
      'Emotional growth, kindness, courage, faith, curiosity, and family adventure themes',
      'Consistent character design across every page + clean hardcover gift edition',
    ],
    whatToAvoid: [
      'Wall-of-text pages crowding small kids attention spans',
      'Blurry low-DPI (<300 DPI) AI art or mismatched faces between spreads',
    ],
    seedKeywords: ['kids picture book', 'bedtime read aloud', 'children kindness story', 'illustrated kids book', 'early reader story'],
    audienceTags: ['ages 2-5', 'ages 3-6', 'ages 4-8', 'for toddlers', 'for kindergarten', 'for boys and girls'],
    benefitTags: ['illustrated', 'short chapters', 'life lessons', 'wholesome values', 'full color', 'gift edition'],
    formatTags: ['picture book', 'story book', 'read aloud', 'hardcover', 'early reader'],
  },
  {
    id: 'business_planner',
    label: 'Business, Finance & Goals',
    demandLevel: 'High',
    competitionLevel: 'Moderate',
    recommendedTrim: '6×9" or 8.5×11"',
    recommendedPages: '120–200 pp',
    sweetSpotPrintPrice: '$11.99–$16.99',
    sweetSpotEbookPrice: '$3.99–$6.99',
    whatSells: [
      '90-day goal sprints, bill & debt snowball trackers, and small-business bookkeeping logs',
      'KDP publishing trackers, client pipeline logs, and daily top-3 priority planners',
    ],
    whatToAvoid: [
      'Undifferentiated plain dated calendars that expire every December',
    ],
    seedKeywords: ['budget planner', '90 day goal journal', 'small business ledger', 'debt payoff tracker', 'productivity planner'],
    audienceTags: ['for entrepreneurs', 'for families', 'for beginners', 'for sellers', 'for students', 'for adults'],
    benefitTags: ['undated', 'step by step', 'monthly weekly', 'financial freedom', 'easy tracking', 'clean layout'],
    formatTags: ['planner', 'ledger', 'workbook', 'tracker', 'logbook', 'organizer'],
  },
  {
    id: 'health_wellness',
    label: 'Health, Fitness & Wellness',
    demandLevel: 'High',
    competitionLevel: 'Moderate',
    recommendedTrim: '6×9" or 7×10"',
    recommendedPages: '100–150 pp',
    sweetSpotPrintPrice: '$9.99–$13.99',
    sweetSpotEbookPrice: '$2.99–$4.99',
    whatSells: [
      'Meal prep + grocery + hydration combined weekly logs',
      'Beginner walking, mobility, strength, and blood-pressure tracking notebooks',
    ],
    whatToAvoid: [
      'Medical cure claims or overly tiny crowded grid boxes',
    ],
    seedKeywords: ['fitness logbook', 'meal prep planner', 'walking challenge tracker', 'wellness journal', 'blood pressure log'],
    audienceTags: ['for beginners', 'for seniors', 'for women', 'for men', 'for busy moms', 'large print'],
    benefitTags: ['12 week', 'daily simple', 'habit building', 'easy to use', 'consistent routine', 'progress charts'],
    formatTags: ['tracker', 'logbook', 'journal', 'planner', 'workbook'],
  },
  {
    id: 'recipes_home',
    label: 'Recipes, Family & Home',
    demandLevel: 'Steady',
    competitionLevel: 'Low',
    recommendedTrim: '8.5×11" or 7×10"',
    recommendedPages: '100–140 pp',
    sweetSpotPrintPrice: '$11.99–$15.99',
    sweetSpotEbookPrice: '$2.99–$5.99',
    whatSells: [
      'Write-in family heirloom recipe books with table of contents and kitchen conversion guides',
      'Home cleaning schedules, pantry inventory, and garden planting journals',
    ],
    whatToAvoid: [
      'Low-contrast recipe cards with no space for prep/cook times or family notes',
    ],
    seedKeywords: ['blank recipe book', 'family cookbook journal', 'home cleaning planner', 'garden logbook', 'pantry organizer'],
    audienceTags: ['for families', 'for home cooks', 'for beginners', 'for gardeners', 'for newlyweds', 'gift idea'],
    benefitTags: ['write in', 'table of contents', 'easy organize', 'heirloom', 'weekly schedule', 'kitchen notes'],
    formatTags: ['recipe book', 'journal', 'planner', 'logbook', 'organizer', 'binder'],
  },
  {
    id: 'homeschool_learning',
    label: 'Homeschool & Early Learning',
    demandLevel: 'Very High',
    competitionLevel: 'Low',
    recommendedTrim: '8.5×11"',
    recommendedPages: '80–140 pp',
    sweetSpotPrintPrice: '$9.99–$13.99',
    sweetSpotEbookPrice: '$2.99–$4.99',
    whatSells: [
      'Letter tracing, phonics, sight words, clock-telling, and coin counting practice books',
      'Wide primary handwriting lines + visual reward charts for preschoolers and K–2',
    ],
    whatToAvoid: [
      'Small adult-sized lines that frustrate early learners',
    ],
    seedKeywords: ['preschool tracing workbook', 'homeschool planner', 'sight words practice', 'kindergarten math', 'letter handwriting'],
    audienceTags: ['ages 3-5', 'ages 4-7', 'for kindergarten', 'for homeschool', 'for first grade', 'for toddlers'],
    benefitTags: ['wide lines', 'step by step', 'fun practice', 'skill building', 'daily pages', 'screen free'],
    formatTags: ['workbook', 'practice book', 'activity book', 'planner', 'guide'],
  },
];

const BANNED_KDP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from',
  'is', 'are', 'be', 'best', 'free', 'cheap', 'book', 'books', 'ebook', 'ebooks', 'kindle',
  'amazon', 'kdp', 'new', 'top', 'bestseller', 'bestselling', 'buy', 'sale', 'discount',
  'magic', 'holiday', 'christmas', 'halloween', 'easter', 'santa', 'witch',
]);

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Generates ranked long-tail KDP keyword opportunities customized to any niche and optional topic seed.
 * Zero API keys, zero rate limits, deterministic and transparent.
 */
export function generateKeywordOpportunities(
  nicheId: ResearchNicheId,
  customTopic = ''
): KeywordOpportunity[] {
  const niche = RESEARCH_NICHES.find((n) => n.id === nicheId) ?? RESEARCH_NICHES[0];
  const topicClean = customTopic.trim().toLowerCase().replace(/[^a-z0-9\s'-]/g, '').replace(/\s+/g, ' ');
  const seeds = topicClean
    ? [topicClean, ...niche.seedKeywords.slice(0, 4)]
    : niche.seedKeywords;

  const seen = new Set<string>();
  const out: KeywordOpportunity[] = [];
  const pushPhrase = (phrase: string, intent: KeywordOpportunity['intent']) => {
    const cleaned = phrase.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!cleaned || seen.has(cleaned) || cleaned.length > 52) return;
    seen.add(cleaned);

    const h = hashString(`${nicheId}:${cleaned}`);
    const words = cleaned.split(' ').length;
    const specificityBonus = Math.min(24, Math.max(0, (words - 2) * 8));
    const baseDemand = niche.demandLevel === 'Very High' ? 78 : niche.demandLevel === 'High' ? 70 : 61;
    const baseComp = niche.competitionLevel === 'Low' ? 34 : niche.competitionLevel === 'Moderate' ? 52 : 68;

    const demand = Math.min(96, Math.max(42, baseDemand + ((h % 19) - 8)));
    const competition = Math.min(92, Math.max(18, baseComp - specificityBonus + (((h >> 5) % 17) - 8)));
    const opportunity = Math.min(98, Math.max(24, Math.round(demand * 0.62 + (100 - competition) * 0.38)));

    const verdict: KeywordOpportunity['verdict'] =
      words <= 2 && competition > 58
        ? 'Too Broad'
        : opportunity >= 72
        ? 'Strong Opportunity'
        : opportunity >= 58
        ? 'Solid Niche'
        : 'Differentiate';

    out.push({
      phrase: cleaned,
      demand,
      competition,
      opportunity,
      verdict,
      intent,
      recommendedPrice: niche.sweetSpotPrintPrice,
      charCount: cleaned.length,
    });
  };

  // Seed + audience + benefit combinations (high buyer intent long-tail phrases)
  seeds.forEach((seed, sIdx) => {
    pushPhrase(seed, 'Research');
    for (let a = 0; a < 3; a++) {
      const aud = niche.audienceTags[(sIdx + a) % niche.audienceTags.length];
      pushPhrase(`${seed} ${aud}`, a === 0 ? 'Buyer Ready' : 'Gift / Family');
    }
    for (let b = 0; b < 3; b++) {
      const ben = niche.benefitTags[(sIdx * 2 + b) % niche.benefitTags.length];
      pushPhrase(`${ben} ${seed}`, 'Buyer Ready');
    }
    const fmt = niche.formatTags[sIdx % niche.formatTags.length];
    const aud = niche.audienceTags[(sIdx + 2) % niche.audienceTags.length];
    if (!seed.includes(fmt)) {
      pushPhrase(`${seed} ${fmt} ${aud}`, 'Series Builder');
    }
  });

  return out.sort((a, b) => b.opportunity - a.opportunity).slice(0, 32);
}

/**
 * Packs unique, non-redundant high-intent words into Amazon KDP's EXACT 7 backend keyword boxes
 * (strictly <= 50 characters per box, excluding words already used in your book title/subtitle
 * and stripping fluff/banned words).
 */
export function generateSevenKdpKeywordBoxes(opts: {
  title: string;
  subtitle?: string;
  nicheId: ResearchNicheId;
  customTopic?: string;
  pinnedPhrases?: string[];
}): KdpBackendBox[] {
  const opportunities = generateKeywordOpportunities(opts.nicheId, opts.customTopic);
  const titleTokens = new Set(
    `${opts.title} ${opts.subtitle ?? ''}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  const usedWords = new Set<string>();
  const boxes: string[] = ['', '', '', '', '', '', ''];
  const wordSources = [
    ...(opts.pinnedPhrases ?? []),
    ...opportunities.map((o) => o.phrase),
  ];

  let boxIdx = 0;
  for (const phrase of wordSources) {
    const cleanWords = phrase
      .toLowerCase()
      .replace(/[^a-z0-9\s'-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !BANNED_KDP_WORDS.has(w) && !titleTokens.has(w) && !usedWords.has(w));

    for (const word of cleanWords) {
      if (usedWords.has(word)) continue;
      while (boxIdx < 7) {
        const candidate = boxes[boxIdx] ? `${boxes[boxIdx]} ${word}` : word;
        if (candidate.length <= 50) {
          boxes[boxIdx] = candidate;
          usedWords.add(word);
          break;
        }
        boxIdx++;
      }
      if (boxIdx >= 7) break;
    }
    if (boxIdx >= 7) break;
  }

  // Wrap back to fill any remaining space inside boxes 1..7 if extra room exists
  const niche = RESEARCH_NICHES.find((n) => n.id === opts.nicheId) ?? RESEARCH_NICHES[0];
  const fillerWords = [
    ...niche.formatTags,
    ...niche.benefitTags,
    ...niche.audienceTags,
    'gift', 'daily', 'unique', 'guided', 'printable', 'workbook', 'scripture', 'family', 'organizer',
  ]
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !BANNED_KDP_WORDS.has(w) && !titleTokens.has(w) && !usedWords.has(w));

  for (const word of fillerWords) {
    if (usedWords.has(word)) continue;
    for (let i = 0; i < 7; i++) {
      const candidate = boxes[i] ? `${boxes[i]} ${word}` : word;
      if (candidate.length <= 50) {
        boxes[i] = candidate;
        usedWords.add(word);
        break;
      }
    }
  }

  return boxes.map((text, idx) => ({
    boxNumber: idx + 1,
    text,
    charCount: text.length,
  }));
}

/**
 * Official Amazon KDP US printing cost + royalty calculator (Paperback, Hardcover, Kindle eBook 35% & 70%).
 */
export function calculateKdpRoyalties(opts: {
  pageCount: number;
  isLargeTrim: boolean;
  paperType: PaperType;
  paperbackPrice: number;
  hardcoverPrice: number;
  ebookPrice: number;
  ebookSizeMb: number;
  binding?: BindingType;
}): RoyaltyBreakdown {
  const pages = Math.max(24, Math.round(opts.pageCount));

  // US Paperback printing cost (Amazon KDP official formula)
  let pbCost = 0;
  if (opts.paperType === 'standard_color') {
    pbCost = opts.isLargeTrim ? 1.0 + pages * 0.04 : 1.0 + pages * 0.0255;
  } else if (opts.paperType === 'premium_color') {
    pbCost =
      pages <= 40
        ? opts.isLargeTrim ? 4.2 : 3.6
        : (opts.isLargeTrim ? 1.0 + pages * 0.08 : 1.0 + pages * 0.065);
  } else {
    // B&W white / cream / groundwood
    if (pages <= 108) {
      pbCost = opts.isLargeTrim ? 2.84 : 2.3;
    } else {
      pbCost = opts.isLargeTrim ? 1.0 + pages * 0.017 : 1.0 + pages * 0.012;
    }
  }

  // US KDP Paperback Royalty: 60% at standard list price >= $9.99, 50% below $9.99
  const pbRate = opts.paperbackPrice >= 9.99 ? 0.6 : 0.5;
  const pbMinPrice = pbCost / pbRate;
  const pbNet = opts.paperbackPrice * pbRate - pbCost;
  const pbMargin = opts.paperbackPrice > 0 ? (pbNet / opts.paperbackPrice) * 100 : 0;

  // US Hardcover (Case Laminate) printing cost (min 75 pp; 60% royalty)
  const hcPages = Math.max(75, pages);
  const hcCost =
    opts.paperType === 'premium_color'
      ? opts.isLargeTrim ? 6.8 + hcPages * 0.08 : 6.0 + hcPages * 0.065
      : opts.isLargeTrim ? 6.8 + hcPages * 0.017 : 5.65 + hcPages * 0.012;
  const hcRate = 0.6;
  const hcMinPrice = hcCost / hcRate;
  const hcNet = opts.hardcoverPrice * hcRate - hcCost;
  const hcMargin = opts.hardcoverPrice > 0 ? (hcNet / opts.hardcoverPrice) * 100 : 0;

  // Kindle eBook (70% plan valid $2.99–$9.99 with $0.15/MB delivery fee; 35% plan always valid >= $0.99)
  const deliveryFee = Math.max(0, opts.ebookSizeMb) * 0.15;
  const ebook70Eligible = opts.ebookPrice >= 2.99 && opts.ebookPrice <= 9.99;
  const ebook70Net = ebook70Eligible ? Math.max(0, (opts.ebookPrice - deliveryFee) * 0.7) : 0;
  const ebook35Net = opts.ebookPrice >= 0.99 ? Math.max(0, opts.ebookPrice * 0.35) : 0;
  const recommendedEbookPlan: '70%' | '35%' = ebook70Eligible && ebook70Net >= ebook35Net ? '70%' : '35%';
  const bestEbookNetRoyalty = Math.max(ebook70Net, ebook35Net);

  return {
    paperbackPrintCost: pbCost,
    paperbackRoyaltyRate: pbRate,
    paperbackMinPrice: pbMinPrice,
    paperbackNetRoyalty: pbNet,
    paperbackMarginPct: pbMargin,
    hardcoverPrintCost: hcCost,
    hardcoverRoyaltyRate: hcRate,
    hardcoverMinPrice: hcMinPrice,
    hardcoverNetRoyalty: hcNet,
    hardcoverMarginPct: hcMargin,
    ebook70DeliveryFee: deliveryFee,
    ebook70Eligible,
    ebook70NetRoyalty: ebook70Net,
    ebook35NetRoyalty: ebook35Net,
    recommendedEbookPlan,
    bestEbookNetRoyalty,
  };
}

export function deriveIsLargeTrim(config: BookConfig): boolean {
  if (config.trimId === 'custom') {
    return config.customTrimWidth > 6.12 || config.customTrimHeight > 9;
  }
  const match = config.trimId.match(/^([\d.]+)x([\d.]+)$/);
  if (!match) return true;
  const w = Number(match[1]);
  const h = Number(match[2]);
  return w > 6.12 || h > 9;
}

/**
 * 100% free, zero-API-key live catalog lookup via Open Library (CORS-enabled public JSON API).
 * Shows real published title counts, recent launch velocity, recurring reader subjects, and sample titles.
 */
export async function fetchPublicCatalogResearch(
  query: string
): Promise<PublicCatalogResearchResult> {
  const clean = query.trim();
  if (!clean) {
    throw new Error('Enter a topic or keyword to search.');
  }
  const fields = [
    'key',
    'title',
    'author_name',
    'first_publish_year',
    'edition_count',
    'number_of_pages_median',
    'ratings_average',
    'ratings_count',
    'cover_i',
    'subject',
    'publisher',
    'language',
    'isbn',
  ].join(',');
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(clean)}&limit=24&fields=${fields}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Open Library returned status ${res.status}. Try again in a moment.`);
  }
  const data = (await res.json()) as {
    numFound?: number;
    docs?: Array<{
      key?: string;
      title?: string;
      author_name?: string[];
      first_publish_year?: number;
      edition_count?: number;
      number_of_pages_median?: number;
      ratings_average?: number;
      ratings_count?: number;
      cover_i?: number;
      subject?: string[];
      publisher?: string[];
      language?: string[];
      isbn?: string[];
    }>;
  };

  const docs = Array.isArray(data.docs) ? data.docs : [];
  const currentYear = new Date().getFullYear();
  let recentCount = 0;
  let totalEditions = 0;
  const subjectCounts = new Map<string, number>();

  const samples: OpenLibraryBookSample[] = docs.slice(0, 12).map((d) => {
    const yr = typeof d.first_publish_year === 'number' ? d.first_publish_year : undefined;
    if (yr && yr >= currentYear - 3) recentCount++;
    const eds = typeof d.edition_count === 'number' ? d.edition_count : 1;
    totalEditions += eds;
    const subjects = Array.isArray(d.subject) ? d.subject.slice(0, 12) : [];
    for (const raw of subjects.slice(0, 6)) {
      const tag = raw.trim().toLowerCase();
      if (tag.length < 3 || tag.length > 34) continue;
      subjectCounts.set(tag, (subjectCounts.get(tag) ?? 0) + 1);
    }
    const title = d.title || 'Untitled';
    const authors = Array.isArray(d.author_name) && d.author_name.length > 0 ? d.author_name.slice(0, 4) : ['Unknown author'];
    const author = authors[0];
    const key = typeof d.key === 'string' ? d.key : undefined;
    const openLibraryUrl = key
      ? `https://openlibrary.org${key}`
      : `https://openlibrary.org/search?q=${encodeURIComponent(`${title} ${author}`)}`;
    const amazonSearchUrl = `https://www.amazon.com/s?k=${encodeURIComponent(`${title} ${author === 'Unknown author' ? '' : author}`.trim())}&i=stripbooks`;
    return {
      key,
      title,
      author,
      authors,
      firstPublishYear: yr,
      editionCount: eds,
      numberOfPagesMedian: typeof d.number_of_pages_median === 'number' ? d.number_of_pages_median : undefined,
      ratingsAverage: typeof d.ratings_average === 'number' ? d.ratings_average : undefined,
      ratingsCount: typeof d.ratings_count === 'number' ? d.ratings_count : undefined,
      coverId: typeof d.cover_i === 'number' ? d.cover_i : undefined,
      publishers: Array.isArray(d.publisher) ? d.publisher.slice(0, 4) : [],
      languages: Array.isArray(d.language) ? d.language.slice(0, 4) : [],
      isbn: Array.isArray(d.isbn) && d.isbn[0] ? d.isbn[0] : undefined,
      subjects,
      openLibraryUrl,
      amazonSearchUrl,
    };
  });

  const numFound = typeof data.numFound === 'number' ? data.numFound : docs.length;
  const topSubjects = Array.from(subjectCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }));

  const competitionSignal: PublicCatalogResearchResult['competitionSignal'] =
    numFound < 250 ? 'Low Saturation' : numFound < 1800 ? 'Moderate' : 'Crowded';

  return {
    query: clean,
    fetchedAt: Date.now(),
    numFound,
    recentCount,
    avgEditions: docs.length > 0 ? totalEditions / Math.min(docs.length, 12) : 0,
    competitionSignal,
    topSubjects,
    samples,
  };
}

/**
 * Fetches full live work metadata (description, first sentence, complete subjects, links)
 * from Open Library when a user clicks on any author's book title.
 */
export async function fetchOpenLibraryWorkDetails(
  workKey: string
): Promise<OpenLibraryWorkDetails> {
  const safeKey = workKey.startsWith('/') ? workKey : `/${workKey}`;
  const res = await fetch(`https://openlibrary.org${safeKey}.json`, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Could not load full book details (status ${res.status}).`);
  }
  const json = (await res.json()) as {
    description?: string | { value?: string };
    first_sentence?: string | { value?: string };
    subjects?: string[];
    links?: Array<{ title?: string; url?: string }>;
  };

  const extractText = (field?: string | { value?: string }) => {
    if (!field) return undefined;
    const raw = typeof field === 'string' ? field : field.value;
    if (!raw) return undefined;
    return raw.trim() || undefined;
  };

  const links = Array.isArray(json.links)
    ? json.links
        .filter((l): l is { title?: string; url: string } => typeof l?.url === 'string' && /^https?:\/\//i.test(l.url))
        .slice(0, 4)
        .map((l) => ({ title: l.title?.trim() || 'External link', url: l.url }))
    : [];

  return {
    description: extractText(json.description),
    firstSentence: extractText(json.first_sentence),
    subjects: Array.isArray(json.subjects) ? json.subjects.slice(0, 18) : [],
    links,
  };
}
