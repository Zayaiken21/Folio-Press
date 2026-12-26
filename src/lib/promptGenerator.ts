import type { BookConfig, KdpMetrics } from './kdpSpecs';
import type { ActivityType } from './bookModel';

export const PROMPT_HISTORY_STORAGE_KEY = 'foliopress_prompt_history_v1';

export type PromptThemeId =
  | 'mixed_all'
  | 'woodland'
  | 'space'
  | 'ocean'
  | 'dinosaurs'
  | 'farm'
  | 'castles'
  | 'vehicles'
  | 'pets'
  | 'garden'
  | 'safari'
  | 'arctic'
  | 'sweet_treats';

export type ArtStyleId = 'bold_kids' | 'kawaii_cozy' | 'storybook_ink' | 'toddler_simple';

export type AgeBandId = '3-5' | '4-7' | '6-9' | 'all';

export interface PromptThemeMeta {
  id: PromptThemeId;
  label: string;
  subjects: string[];
  settings: string[];
}

export interface GeneratedPromptPage {
  index: number; // 1-based interior slot
  role: 'front_cover' | 'back_cover' | 'interior';
  activityType: ActivityType | 'cover';
  badgeLabel: string;
  title: string;
  caption: string;
  themeLabel: string;
  subject: string;
  isTearOut: boolean;
  prompt: string;
}

export interface PromptPackRecord {
  id: string;
  createdAt: number;
  bookTitle: string;
  themeId: PromptThemeId;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  pageCount: number;
  usedTitles: string[];
  usedSubjects: string[];
}

export interface PromptPackResult {
  id: string;
  seed: number;
  createdAt: number;
  bookTitle: string;
  themeId: PromptThemeId;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  interiorCount: number;
  repeatedFromLastBook: number;
  coverFront: GeneratedPromptPage;
  coverBack: GeneratedPromptPage;
  pages: GeneratedPromptPage[];
  masterPrompt: string;
}

export const ART_STYLES: Record<ArtStyleId, { label: string; promptRule: string }> = {
  bold_kids: {
    label: 'Bold Thick Lines',
    promptRule: 'Bold clean monoline black outlines (3–5px weight), crisp pure #FFFFFF background, zero gray shading, zero gradients, generous open white shapes built for crayons and chunky markers.',
  },
  kawaii_cozy: {
    label: 'Kawaii & Cozy',
    promptRule: 'Cute rounded kawaii line art with smiling expressive faces, clean consistent black ink outlines on pure #FFFFFF white paper, zero shading, zero hatching, cozy playful details easy to color.',
  },
  storybook_ink: {
    label: 'Storybook Ink',
    promptRule: 'Charming classic children’s book black-and-white ink illustration with clear foreground/background separation, pure white background, no cross-hatching clutter, printable at 300 DPI.',
  },
  toddler_simple: {
    label: 'Simple Toddler Shapes',
    promptRule: 'Ultra-simple big chunky black outlines with minimal tiny details, huge easy-to-color areas for little hands, pure #FFFFFF white background, zero grayscale.',
  },
};

export const AGE_BANDS: Record<AgeBandId, string> = {
  '3-5': 'Ages 3–5 (Preschool / Early Scissor & Crayon)',
  '4-7': 'Ages 4–7 (Kindergarten – Grade 2)',
  '6-9': 'Ages 6–9 (Detailed Cut & Craft Builders)',
  all: 'All Ages (Family Activity Mix)',
};

export const PROMPT_THEMES: PromptThemeMeta[] = [
  {
    id: 'woodland',
    label: 'Woodland & Forest',
    subjects: [
      'Red Fox with Fluffy Tail', 'Sleepy Brown Bear', 'Wise Barn Owl', 'Acorn-Collecting Squirrel',
      'Spotted Fawn', 'Tiny Hedgehog', 'Clever Raccoon', 'Mossy Toadstool Cottage',
      'Tree Hollow Door', 'Camping Lantern & Pinecones', 'Woodland Chipmunk', 'Curious Badger',
      'Hollow Log Bridge', 'Forest Songbird Nest', 'Maple Leaf Crown', 'Beaver Dam Builders',
      'Skunk with Daisy Bouquet', 'Froggy Pond Pad', 'Deer Antler Wreath', 'Snail Shell Backpack',
    ],
    settings: ['pine forest clearing', 'mossy creek bank', 'autumn leaf trail', 'cozy treehouse porch', 'sunlit fern meadow'],
  },
  {
    id: 'space',
    label: 'Space & Rockets',
    subjects: [
      'Blast-Off Rocket Ship', 'Smiling Astronaut Explorer', 'Ringed Planet Saturn', 'Friendly Alien Buddy',
      'Moon Rover Buggy', 'Starry Telescope', 'Comet with Swirling Tail', 'Space Station Pod',
      'Crescent Moon Hammock', 'Shooting Star Garland', 'UFO Flying Saucer', 'Solar System Mobile',
      'Asteroid Belt Jumper', 'Jetpack Kid Flyer', 'Alien Pet Blob', 'Galaxy Helmet Mask',
      'Satellite Dish Beacon', 'Meteor Shower Window', 'Rocket Launchpad Tower', 'Stargazer Compass',
    ],
    settings: ['starry outer space', 'bumpy moon crater', 'swirling nebula sky', 'orbital dock deck', 'rainbow planet horizon'],
  },
  {
    id: 'ocean',
    label: 'Ocean & Sea Life',
    subjects: [
      'Cheerful Sea Turtle', 'Bubbly Baby Octopus', 'Coral Reef Seahorse', 'Jumping Dolphin',
      'Sunken Treasure Chest', 'Friendly Hammerhead Shark', 'Pufferfish Blowing Bubbles', 'Starfish Trio',
      'Playful Narwhal', 'Giant Blue Whale', 'Clownfish Anemone Home', 'Lighthouse on the Cliff',
      'Sandcastle Harbor', 'Sailboat on Waves', 'Jellyfish Parade', 'Hermit Crab Shell Swap',
      'Stingray Glider', 'Submarine Porthole', 'Conch Shell Horn', 'Scuba Diver Explorer',
    ],
    settings: ['sunny coral reef', 'sandy beach cove', 'deep kelp forest', 'gentle ocean waves', 'tide pool rocks'],
  },
  {
    id: 'dinosaurs',
    label: 'Dinosaurs & Prehistoric',
    subjects: [
      'Happy T-Rex Hatchling', 'Long-Neck Brontosaurus', 'Triceratops Horn Shield', 'Stegosaurus Ridge Back',
      'Flying Pterodactyl', 'Ankylosaurus Tail Club', 'Dino Footprint Trail', 'Volcano Island',
      'Cracked Dino Egg', 'Fossil Bone Dig', 'Baby Velociraptor', 'Prehistoric Fern Jungle',
      'Plesiosaur Lagoon Swimmer', 'Dino Nest Trio', 'Amber Gem Magnifier', 'Diplodocus Leaf Muncher',
      'Sabertooth Cub', 'Woolly Mammoth Friend', 'Brachiosaurus Cloud Reach', 'Dino Explorer Hat',
    ],
    settings: ['prehistoric fern valley', 'bubbling volcano ridge', 'ancient palm lagoon', 'rocky fossil canyon', 'giant mushroom grove'],
  },
  {
    id: 'farm',
    label: 'Farm & Country',
    subjects: [
      'Red Barn & Silo', 'Spotty Dairy Cow', 'Fluffy Little Lamb', 'Muddy Happy Piglet',
      'Chugging Farm Tractor', 'Clucking Hen & Chicks', 'Friendly Scarecrow', 'Galloping Pony',
      'Sunflower Windmill', 'Apple Orchard Basket', 'Duck Pond Family', 'Goat on Hay Bale',
      'Wheelbarrow of Pumpkins', 'Rooster Weathervane', 'Berry Jam Stand', 'Honeybee Hive Box',
      'Sheepdog Herder', 'Cornfield Maze Path', 'Milk Jug & Fence', 'Country Picnic Quilt',
    ],
    settings: ['sunny barnyard', 'rolling clover pasture', 'apple orchard lane', 'golden wheat field', 'rustic split-rail fence'],
  },
  {
    id: 'castles',
    label: 'Castles & Magic',
    subjects: [
      'Storybook Stone Castle', 'Gentle Sleepy Dragon', 'Golden Adventure Crown', 'Wishing Well Courtyard',
      'Unicorn Rainbow Meadow', 'Knight’s Cardboard Shield', 'Wizard Hat & Stars', 'Fairy Garden Door',
      'Royal Carriage Wagon', 'Magic Potion Bottles', 'Drawbridge Moat Gate', 'Crystal Wand Sparkle',
      'Pegasus Cloud Flyer', 'Princess Tower Window', 'Treasure Map Scroll', 'Friendly Phoenix Bird',
      'Enchanted Key Ring', 'Flag Pennant Banner', 'Spellbook Reading Stand', 'Elf Boot Cottage',
    ],
    settings: ['misty hilltop castle', 'sparkling fairy glade', 'royal flag courtyard', 'starlit tower balcony', 'crystal bridge river'],
  },
  {
    id: 'vehicles',
    label: 'Vehicles & Builders',
    subjects: [
      'Big Red Fire Truck', 'Excavator Digger Arm', 'Monster Truck Tire', 'Yellow School Bus',
      'Cement Mixer Drum', 'Steam Train Engine', 'Rescue Helicopter', 'City Dump Truck',
      'Hot Air Balloon', 'Speedy Race Car', 'Tugboat Harbor Pull', 'Bulldozer Scoop',
      'Postal Delivery Van', 'Ice Cream Truck', 'Crane Tower Hook', 'Bicycle with Basket',
      'Cargo Airplane', 'Tow Truck Hook', 'Scooter Skate Ramp', 'Traffic Light Crossing',
    ],
    settings: ['busy construction site', 'winding mountain road', 'sunny town crosswalk', 'airport runway strip', 'train bridge trestle'],
  },
  {
    id: 'pets',
    label: 'Pets & Cozy Animals',
    subjects: [
      'Playful Puppy with Ball', 'Yarn-Tangled Kitten', 'Floppy-Eared Bunny', 'Hamster Exercise Wheel',
      'Goldfish Bowl Castle', 'Cheeky Parakeet Swing', 'Guinea Pig Veggie Bowl', 'Sleeping Cat on Pillow',
      'Doghouse Name Sign', 'Turtle Terrarium', 'Puppy Pawprint Path', 'Kitten Teacup Nap',
      'Bunny Carrot Patch', 'Collar Bell & Tag', 'Birdcage Perch Toy', 'Pet Grooming Brush',
      'Chinchilla Dust Bath', 'Corgi Short-Leg Parade', 'Tabby Window Sill', 'Puppy Rain Boots',
    ],
    settings: ['cozy living room rug', 'sunny fenced backyard', 'window sill cushion', 'neighborhood park path', 'warm porch blanket'],
  },
  {
    id: 'garden',
    label: 'Garden & Bugs',
    subjects: [
      'Ladybug on Daisy Leaf', 'Swirling Monarch Butterfly', 'Fuzzy Bumblebee Bloom', 'Watering Can Shower',
      'Smiling Garden Gnome', 'Dragonfly Over Reeds', 'Terracotta Pot Row', 'Caterpillar Inchworm',
      'Sunflower Tall Stalk', 'Birdhouse Painted Roof', 'Spiderweb Dewdrops', 'Wheelbarrow Flowerbed',
      'Grasshopper Leap', 'Tulip Bulb Row', 'Acorn Fairy Bell', 'Beetle Shiny Shell',
      'Seed Packet Trio', 'Garden Boots & Trowel', 'Firefly Jar Night', 'Clover Lucky Patch',
    ],
    settings: ['blooming backyard garden', 'sunlit greenhouse bench', 'wildflower meadow edge', 'stone garden path', 'wooden picket fence'],
  },
  {
    id: 'safari',
    label: 'Safari & Jungle',
    subjects: [
      'Tall Giraffe Canopy', 'Baby Elephant Splash', 'Striped Zebra Foal', 'Sleepy Lion Mane',
      'Swinging Jungle Monkey', 'Toucan Tropical Beak', 'Spotted Cheetah Sprint', 'Hippo River Bubble',
      'Friendly Sloth Branch', 'Jungle Vine Treehouse', 'Chameleon Leaf Curl', 'Rhino Horn Shield',
      'Parrot Feather Perch', 'Crocodile Stepping Stones', 'Meerkat Lookout Post', 'Koala Eucalyptus Nap',
      'Panda Bamboo Snack', 'Safari Jeep Binoculars', 'Tiger Stripes Hideout', 'Ostrich Tall Feather',
    ],
    settings: ['sunny savanna grass', 'lush rainforest vines', 'watering hole bank', 'acacia tree shade', 'bamboo grove trail'],
  },
  {
    id: 'arctic',
    label: 'Arctic & Snow',
    subjects: [
      'Waddling Penguin Trio', 'Polar Bear Snowball', 'Snowy Owl Flight', 'Igloo Entrance Arch',
      'Reindeer Antler Bell', 'Baby Harp Seal', 'Walrus Tusk Smile', 'Arctic Fox Fluff',
      'Snowflake Paper Cut', 'Sled Dog Team', 'Mitten & Scarf Set', 'Hot Cocoa Mug',
      'Pine Tree Snow Cap', 'Ice Skate Lace-Up', 'Snowman Carrot Nose', 'Ski Lift Gondola',
      'Narwhal Ice Floe', 'Mountain Cabin Smoke', 'Woolly Beanie Hat', 'Puffin Cliff Diver',
    ],
    settings: ['sparkling ice floe', 'snowy evergreen ridge', 'cozy winter cabin yard', 'frozen pond rink', 'aurora night sky'],
  },
  {
    id: 'sweet_treats',
    label: 'Sweet Treats & Kitchen',
    subjects: [
      'Sprinkle Cupcake Stand', 'Stacked Pancake Tower', 'Iced Donut Trio', 'Smiling Ice Cream Cone',
      'Teapot & Matching Cup', 'Strawberry Pie Slice', 'Cookie Jar Treats', 'Pretzel Twist Knot',
      'Lemonade Pitcher Stand', 'Sushi Roll Bento Box', 'Pizza Slice Toppings', 'Taco Tuesday Platter',
      'Macaron Tower Stack', 'Gingerbread House', 'Popcorn Movie Bucket', 'Fruit Smoothie Jar',
      'Waffle Heart Grid', 'Chef Hat & Whisk', 'Picnic Basket Checkers', 'Muffin Tin Bakery',
    ],
    settings: ['sunny bakery counter', 'striped cafe awning', 'checkered picnic blanket', 'cozy kitchen island', 'ice cream cart stand'],
  },
];

interface ActivityBlueprint {
  activityType: ActivityType;
  badgeLabel: string;
  isTearOut: boolean;
  titlePrefixes: string[];
  formatCaption: (subject: string) => string;
  formatInstruction: (subject: string, setting: string, ageLabel: string, sizeLabel: string, styleRule: string) => string;
}

const ACTIVITY_BLUEPRINTS: ActivityBlueprint[] = [
  {
    activityType: 'cutout',
    badgeLabel: 'CUTOUT',
    isTearOut: true,
    titlePrefixes: ['Cut-Out Standee:', 'Paper Puppet:', 'Cut & Assemble:', 'Snip-Out Card:', 'Pop-Up Craft:'],
    formatCaption: (s) => `Color your ${s.toLowerCase()}, then carefully cut out the pieces.`,
    formatInstruction: (subject, setting, ageLabel, sizeLabel, styleRule) =>
      `CREATE A PRINTABLE KIDS CUTOUT CRAFT SHEET — "${subject}". Composition: isolated centered cutout elements of ${subject} with clean outer contour borders (small tabs or dashed craft-outline guides INSIDE the art area only—DO NOT draw a page-edge scissor/perforation border because FolioPress adds the spine cut line). Include 1 main figure + 2–3 matching mini props (${setting} accents). Exact target canvas: ${sizeLabel}, 300 DPI. Audience: ${ageLabel}. Style: ${styleRule} No text overlays, no watermarks, no grey boxes.`,
  },
  {
    activityType: 'coloring',
    badgeLabel: 'COLORING',
    isTearOut: false,
    titlePrefixes: ['Full Coloring Scene:', 'Color & Imagine:', 'Cozy Coloring:', 'Big Scene to Color:', 'Creative Coloring:'],
    formatCaption: (s) => `Fill in ${s.toLowerCase()} using your favorite crayons or markers.`,
    formatInstruction: (subject, setting, ageLabel, sizeLabel, styleRule) =>
      `CREATE A FULL-PAGE BLACK & WHITE KIDS COLORING SHEET — "${subject}". Composition: rich friendly illustration of ${subject} set inside a ${setting} with a clean rounded inner ink border framing the artwork inside the margins. Lots of open white coloring spaces (sky, foreground, fun background details). DO NOT draw any scissor or cut lines. Exact target canvas: ${sizeLabel}, 300 DPI. Audience: ${ageLabel}. Style: ${styleRule} No text overlays, no shadows, no watermarks.`,
  },
  {
    activityType: 'cutout_and_color',
    badgeLabel: 'CUT & COLOR',
    isTearOut: true,
    titlePrefixes: ['Color & Cut Mask:', 'Color & Cut Badge:', 'Build-Your-Own:', 'Color, Cut & Play:', 'Double-Fun Craft:'],
    formatCaption: (s) => `First color ${s.toLowerCase()}, then cut around the craft outline to play!`,
    formatInstruction: (subject, setting, ageLabel, sizeLabel, styleRule) =>
      `CREATE A COLOR-AND-CUT ACTIVITY SHEET — "${subject}". Composition: big bold drawable ${subject} designed to be colored first and then cut out as a playable prop/mask/standee (include clearly separated shapes with wide white breathing room and matching decorative mini stickers/badges from ${setting}). DO NOT draw a page-edge vertical perforation line. Exact target canvas: ${sizeLabel}, 300 DPI. Audience: ${ageLabel}. Style: ${styleRule} Zero grey shading, pure white background.`,
  },
  {
    activityType: 'activity',
    badgeLabel: 'ACTIVITY',
    isTearOut: false,
    titlePrefixes: ['Find & Color:', 'Trace & Color:', 'Spot & Match:', 'Maze & Color:', 'Count & Color:'],
    formatCaption: (s) => `Complete the puzzle challenge, then color ${s.toLowerCase()}!`,
    formatInstruction: (subject, setting, ageLabel, sizeLabel, styleRule) =>
      `CREATE A BLACK & WHITE KIDS ACTIVITY + COLORING PAGE — "${subject}". Composition: combine a kid-friendly visual puzzle (simple winding path maze, 1–15 connect-the-dots, or hidden-objects count strip) featuring ${subject} inside a ${setting}, with fun coloring elements around it. Exact target canvas: ${sizeLabel}, 300 DPI. Audience: ${ageLabel}. Style: ${styleRule} No grey fills, no answer key on the page, crisp black lines on pure #FFFFFF.`,
  },
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function loadPromptHistory(): PromptPackRecord[] {
  try {
    const raw = localStorage.getItem(PROMPT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PromptPackRecord[]) : [];
  } catch {
    return [];
  }
}

export function savePromptHistory(history: PromptPackRecord[]): void {
  try {
    localStorage.setItem(PROMPT_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 30)));
  } catch {
    // ignore storage limits
  }
}

export function clearPromptHistory(): void {
  try {
    localStorage.removeItem(PROMPT_HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const ADJECTIVE_VARIATIONS = [
  'Sunny', 'Cozy', 'Cheerful', 'Happy', 'Playful', 'Brave', 'Tiny', 'Giant',
  'Sleepy', 'Busy', 'Sparkling', 'Gentle', 'Curious', 'Lucky', 'Jolly', 'Breezy',
  'Starry', 'Snuggly', 'Wiggly', 'Zippy', 'Wonder', 'Friendly', 'Merry', 'Bright',
  'Golden', 'Wild', 'Secret', 'Dreamy', 'Magic', 'Adventure', 'Picnic', 'Explorer',
];

const SUFFIX_VARIATIONS = [
  'Edition', 'Quest', 'Parade', 'Scene', 'Day', 'Trail', 'Kit', 'Adventure',
  'Studio', 'Story', 'Club', 'Pocket Set', 'Party', 'Morning', 'Journey', 'Corner',
];

/**
 * Generates a complete, uniquely titled 100+ page book prompt pack:
 * - Front Cover prompt + Back Cover prompt (first 2 pages)
 * - N interior pages mixing Cutout, Coloring, Cut & Color, and Activity pages
 * - Automatically skips titles & primary subject combinations used in the previous book(s)
 */
export function generateUniquePromptPack(opts: {
  bookTitle: string;
  themeId: PromptThemeId;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  interiorCount: number; // e.g., 104 (50–150+)
  mixWeights?: { cutout: number; coloring: number; cutAndColor: number; activity: number };
  config: BookConfig;
  metrics: KdpMetrics;
  history: PromptPackRecord[];
  seedOverride?: number;
}): PromptPackResult {
  const seed = opts.seedOverride ?? (Date.now() ^ Math.floor(Math.random() * 0x7fffffff));
  const rng = mulberry32(seed);
  const now = Date.now();
  const safeCount = Math.max(12, Math.min(180, Math.round(opts.interiorCount)));

  const lastBook = opts.history[0];
  const lastTitles = new Set((lastBook?.usedTitles ?? []).map((t) => t.toLowerCase()));
  const recentTitles = new Set(
    opts.history.slice(0, 5).flatMap((r) => r.usedTitles.map((t) => t.toLowerCase()))
  );
  const recentSubjects = new Set(
    opts.history.slice(0, 2).flatMap((r) => r.usedSubjects.map((s) => s.toLowerCase()))
  );

  const selectedThemes =
    opts.themeId === 'mixed_all'
      ? PROMPT_THEMES
      : PROMPT_THEMES.filter((t) => t.id === opts.themeId);

  // Build EXACT weighted activity allocation using largest-remainder math so 0% ALWAYS produces 0 pages!
  const w = opts.mixWeights ?? { cutout: 30, coloring: 30, cutAndColor: 25, activity: 15 };
  const weightEntries: Array<{ bp: ActivityBlueprint; weight: number }> = [
    { bp: ACTIVITY_BLUEPRINTS[0], weight: Math.max(0, Number(w.cutout) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[1], weight: Math.max(0, Number(w.coloring) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[2], weight: Math.max(0, Number(w.cutAndColor) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[3], weight: Math.max(0, Number(w.activity) || 0) },
  ];
  const totalWeight = weightEntries.reduce((sum, item) => sum + item.weight, 0);
  // If every slider is somehow set to 0, default cleanly to Cut & Color (never force regular cutouts).
  const activeEntries =
    totalWeight > 0
      ? weightEntries.filter((item) => item.weight > 0)
      : [{ bp: ACTIVITY_BLUEPRINTS[2], weight: 100 }];
  const activeTotalWeight = activeEntries.reduce((sum, item) => sum + item.weight, 0);

  // Exact largest-remainder counts summing strictly to safeCount
  const quotas = activeEntries.map((item, idx) => {
    const exact = (item.weight / activeTotalWeight) * safeCount;
    const base = Math.floor(exact);
    return { idx, bp: item.bp, count: base, remainder: exact - base };
  });
  let leftover = safeCount - quotas.reduce((sum, q) => sum + q.count, 0);
  const byRemainder = [...quotas].sort((a, b) => b.remainder - a.remainder);
  for (let r = 0; r < leftover; r++) {
    byRemainder[r % byRemainder.length].count += 1;
  }

  // Smoothly interleave categories across the whole book so mixed types stay evenly paced
  const remainingByBp = quotas.map((q) => ({ bp: q.bp, target: q.count, used: 0 }));
  const pageBlueprints: ActivityBlueprint[] = [];
  for (let i = 0; i < safeCount; i++) {
    let bestIdx = 0;
    let bestLag = -Infinity;
    for (let j = 0; j < remainingByBp.length; j++) {
      const entry = remainingByBp[j];
      if (entry.used >= entry.target) continue;
      const expectedSoFar = ((i + 1) / safeCount) * entry.target;
      const lag = expectedSoFar - entry.used;
      if (lag > bestLag) {
        bestLag = lag;
        bestIdx = j;
      }
    }
    remainingByBp[bestIdx].used += 1;
    pageBlueprints.push(remainingByBp[bestIdx].bp);
  }

  // Gather candidate (theme, subject) pairs, prioritizing ones NOT used in the previous 1–2 books
  const freshPairs: Array<{ theme: PromptThemeMeta; subject: string }> = [];
  const fallbackPairs: Array<{ theme: PromptThemeMeta; subject: string }> = [];

  for (const theme of selectedThemes) {
    for (const subject of theme.subjects) {
      if (recentSubjects.has(`${theme.id}:${subject}`.toLowerCase())) {
        fallbackPairs.push({ theme, subject });
      } else {
        freshPairs.push({ theme, subject });
      }
    }
  }

  const orderedFresh = shuffle(freshPairs, rng);
  const orderedFallback = shuffle(fallbackPairs, rng);
  const baseCandidates = [...orderedFresh, ...orderedFallback];

  // Expand pool uniquely with adjectives & suffixes when generating 100–180 pages
  const styleRule = ART_STYLES[opts.artStyle].promptRule;
  const ageLabel = AGE_BANDS[opts.ageBand];
  const cutoutW = opts.config.formatType === 'kids_cutout' ? opts.metrics.tearOutFrameWidth : opts.metrics.safeWidth;
  const cutoutH = opts.config.formatType === 'kids_cutout' ? opts.metrics.tearOutFrameHeight : opts.metrics.safeHeight;
  const sizeLabel = `${cutoutW.toFixed(2)}" × ${cutoutH.toFixed(2)}" inside ${opts.metrics.trimWidth}×${opts.metrics.trimHeight}" KDP page`;

  const usedThisBookTitles = new Set<string>();
  const usedThisBookSubjects: string[] = [];
  let repeatedFromLastBook = 0;

  const pages: GeneratedPromptPage[] = [];
  const adjs = shuffle(ADJECTIVE_VARIATIONS, rng);
  const sufs = shuffle(SUFFIX_VARIATIONS, rng);

  for (let i = 0; i < safeCount; i++) {
    const bp = pageBlueprints[i];
    const basePair = baseCandidates[i % baseCandidates.length];
    const passRound = Math.floor(i / baseCandidates.length);
    const setting = basePair.theme.settings[Math.floor(rng() * basePair.theme.settings.length)];

    // Guarantee a distinct title not seen in this book AND avoiding the previous book's titles
    let candidateTitle = '';
    let attempt = 0;
    while (attempt < 40) {
      const prefix = bp.titlePrefixes[(i + attempt) % bp.titlePrefixes.length];
      const useAdj = passRound > 0 || attempt > 0;
      const adj = adjs[(i * 3 + attempt) % adjs.length];
      const suf = sufs[(i * 5 + attempt + passRound) % sufs.length];
      const rawSubject = useAdj
        ? `${adj} ${basePair.subject}${attempt > 2 ? ` ${suf}` : ''}`
        : basePair.subject;
      const proposed = `${prefix} ${rawSubject}`;
      const key = proposed.toLowerCase();
      if (!usedThisBookTitles.has(key) && (!recentTitles.has(key) || attempt > 24)) {
        candidateTitle = proposed;
        break;
      }
      attempt++;
    }
    if (!candidateTitle) {
      candidateTitle = `${bp.titlePrefixes[0]} ${adjs[i % adjs.length]} ${basePair.subject} #${i + 1}`;
    }

    if (lastTitles.has(candidateTitle.toLowerCase())) {
      repeatedFromLastBook++;
    }
    usedThisBookTitles.add(candidateTitle.toLowerCase());
    usedThisBookSubjects.push(`${basePair.theme.id}:${basePair.subject}`);

    const cleanSubject = candidateTitle.replace(/^[^:]+:\s*/, '');
    pages.push({
      index: i + 1,
      role: 'interior',
      activityType: bp.activityType,
      badgeLabel: bp.badgeLabel,
      title: candidateTitle,
      caption: bp.formatCaption(cleanSubject),
      themeLabel: basePair.theme.label,
      subject: basePair.subject,
      isTearOut: bp.isTearOut,
      prompt: bp.formatInstruction(cleanSubject, setting, ageLabel, sizeLabel, styleRule),
    });
  }

  const coverThemeLabel =
    opts.themeId === 'mixed_all'
      ? 'Mixed Adventure Worlds (Woodland, Space, Ocean, Dinosaurs, Farm, Castles & more)'
      : selectedThemes[0]?.label ?? 'Kids Activity World';
  const coverTitle = opts.bookTitle.trim() || opts.config.title || 'My Cutout & Coloring Book';
  const coverWrapW = opts.metrics.coverWrapWidth.toFixed(3);
  const coverWrapH = opts.metrics.coverWrapHeight.toFixed(3);

  const activeCountsSummary = remainingByBp
    .filter((entry) => entry.target > 0)
    .map((entry) => {
      const label =
        entry.bp.activityType === 'cutout'
          ? 'Cutout'
          : entry.bp.activityType === 'coloring'
          ? 'Coloring'
          : entry.bp.activityType === 'cutout_and_color'
          ? 'Cut & Color'
          : 'Activity';
      return `${entry.target} ${label}`;
    })
    .join(' · ');

  const hasRegularCutouts = remainingByBp.some(
    (entry) => entry.bp.activityType === 'cutout' && entry.target > 0
  );
  const hasCutAndColor = remainingByBp.some(
    (entry) => entry.bp.activityType === 'cutout_and_color' && entry.target > 0
  );
  const hasColoring = remainingByBp.some(
    (entry) => entry.bp.activityType === 'coloring' && entry.target > 0
  );
  const hasActivities = remainingByBp.some(
    (entry) => entry.bp.activityType === 'activity' && entry.target > 0
  );

  const coverElements: string[] = [];
  if (hasRegularCutouts) coverElements.push('cheerful paper cutout crafts');
  if (hasCutAndColor) coverElements.push('playful color-and-cut badges, masks, and craft standees');
  if (hasColoring) coverElements.push('vibrant crayons and fun coloring icons');
  if (hasActivities) coverElements.push('playful puzzle stars, mazes, and tracing icons');
  if (hasRegularCutouts || hasCutAndColor) coverElements.push('kid-safe craft scissors sparkles');
  const coverElementsText = coverElements.join(', ') || 'joyful kids book art elements';

  const coverFront: GeneratedPromptPage = {
    index: 0,
    role: 'front_cover',
    activityType: 'cover',
    badgeLabel: 'FRONT COVER',
    title: `${coverTitle} — Front Cover`,
    caption: 'Placed as Page 1 of your project (Cover Wrap Front panel — full bleed, NO cut line).',
    themeLabel: coverThemeLabel,
    subject: 'Vibrant Front Cover Artwork',
    isTearOut: false,
    prompt: `CREATE A FULL-COLOR AMAZON KDP FRONT COVER ILLUSTRATION for "${coverTitle}" (${coverThemeLabel}). Audience: ${ageLabel}. Show ${coverElementsText}, and 4–5 smiling hero characters framed in a joyful composition with generous clean upper breathing space for the book title. Full-bleed panel size: ${(opts.metrics.trimWidth + opts.metrics.coverBleedOrWrap).toFixed(3)}" × ${coverWrapH}" at 300 DPI. NO text baked in, NO barcode, NO cut lines, NO watermark.`,
  };

  const coverBack: GeneratedPromptPage = {
    index: 0,
    role: 'back_cover',
    activityType: 'cover',
    badgeLabel: 'BACK COVER',
    title: `${coverTitle} — Back Cover`,
    caption: 'Placed as Page 2 of your project (Cover Wrap Back panel — fixed 2.0×1.2" barcode space).',
    themeLabel: coverThemeLabel,
    subject: 'Coordinating Back Cover Artwork',
    isTearOut: false,
    prompt: `CREATE A MATCHING FULL-COLOR AMAZON KDP BACK COVER BACKGROUND for "${coverTitle}" (${coverThemeLabel}). Show a clean coordinating pattern with 3–4 mini black-and-white/colored preview badges floating in the upper-middle area and keep the lower-right corner (2.0" × 1.2", 0.25" from edges) calm/uncluttered for Amazon KDP's ISBN barcode. Full-bleed panel size: ${(opts.metrics.trimWidth + opts.metrics.coverBleedOrWrap).toFixed(3)}" × ${coverWrapH}" (Full wrap: ${coverWrapW}" × ${coverWrapH}"). NO text, NO barcode drawn, NO cut lines.`,
  };

  const masterLines: string[] = [
    `# MASTER BOOK GENERATION PROMPT — ${coverTitle.toUpperCase()}`,
    `Book Format: Amazon KDP ${opts.config.binding.toUpperCase()} · ${opts.metrics.trimWidth}×${opts.metrics.trimHeight}" (${opts.config.hasBleed ? 'Bleed ON' : 'No Bleed'})`,
    `Interior Safe/Cutout Target: ${sizeLabel} · 300 DPI`,
    `Cover Wrap Target: ${coverWrapW}" × ${coverWrapH}" (Spine: ${opts.metrics.spineWidth.toFixed(3)}")`,
    `Total Plan: Front Cover + Back Cover + ${safeCount} Unique Interior Pages (${activeCountsSummary})`,
    `Age Range: ${ageLabel}`,
    `Art Style: ${ART_STYLES[opts.artStyle].label}`,
    `Uniqueness Seed: ${seed} · Repeats vs. Previous Book: ${repeatedFromLastBook}`,
    ``,
    `## IMPORTANT FORMATTING RULES (APPLY TO EVERY IMAGE)`,
    `- Generate Front Cover & Back Cover in full vibrant color (NO baked-in text, NO barcode).`,
    `- Generate ALL ${safeCount} interior pages in crisp BLACK & WHITE line art on pure #FFFFFF white background.`,
    `- Keep important art centered with generous breathing room inside ${sizeLabel}.`,
    `- DO NOT draw vertical page-edge scissor/perforation lines (FolioPress adds vector cut lines ONLY on FRONT cutout pages automatically).`,
    hasRegularCutouts
      ? `- Follow each page's exact activity label (${activeCountsSummary}).`
      : `- ZERO regular cutout-only pages requested — strictly follow each page's exact activity label (${activeCountsSummary}).`,
    `- Every title and subject must be distinct — zero duplicate scenes.`,
    ``,
    `## COVER PAGES (FIRST 2 PAGES)`,
    `[FRONT COVER] ${coverFront.title}`,
    coverFront.prompt,
    ``,
    `[BACK COVER] ${coverBack.title}`,
    coverBack.prompt,
    ``,
    `## INTERIOR PAGES (${safeCount} UNIQUE PAGES — ${activeCountsSummary.toUpperCase()})`,
  ];

  for (const p of pages) {
    masterLines.push(``, `[Page ${p.index} · ${p.badgeLabel} · ${p.themeLabel}] ${p.title}`);
    masterLines.push(`Caption: ${p.caption}`);
    masterLines.push(`Prompt: ${p.prompt}`);
  }

  return {
    id: `pack-${now}-${seed.toString(36).slice(0, 5)}`,
    seed,
    createdAt: now,
    bookTitle: coverTitle,
    themeId: opts.themeId,
    artStyle: opts.artStyle,
    ageBand: opts.ageBand,
    interiorCount: safeCount,
    repeatedFromLastBook,
    coverFront,
    coverBack,
    pages,
    masterPrompt: masterLines.join('\n'),
  };
}

export function buildBatchPromptText(pack: PromptPackResult, startIdx: number, endIdx: number): string {
  const slice = pack.pages.slice(startIdx, endIdx);
  const lines = [
    `# ${pack.bookTitle.toUpperCase()} — BATCH: PAGES ${startIdx + 1}–${Math.min(endIdx, pack.pages.length)} OF ${pack.pages.length}`,
    `Style: ${ART_STYLES[pack.artStyle].label} · Pure #FFFFFF white background · No baked-in text or page-edge cut lines · 300 DPI`,
    ``,
  ];
  for (const p of slice) {
    lines.push(`[Page ${p.index} · ${p.badgeLabel} · ${p.themeLabel}] ${p.title}`);
    lines.push(`Prompt: ${p.prompt}`, ``);
  }
  return lines.join('\n');
}

export function buildTitlesListText(pack: PromptPackResult): string {
  return [
    `[FRONT COVER] ${pack.coverFront.title}`,
    `[BACK COVER] ${pack.coverBack.title}`,
    ...pack.pages.map((p) => `${String(p.index).padStart(3, '0')}. [${p.badgeLabel}] ${p.title}`),
  ].join('\n');
}
