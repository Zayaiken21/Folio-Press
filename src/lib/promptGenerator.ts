import type { BookConfig, KdpMetrics } from './kdpSpecs';
import type { ActivityType } from './bookModel';
import {
  ANGEL_PROMPT_ENTRIES,
  FAITH_PROMPT_ENTRIES,
  HOLY_NATURE_ENTRIES,
  type FaithPromptEntry,
} from './faithPrompts';
import {
  composeLearningPrompt,
  formatCombinationCount,
  getLearningCombinationCount,
  type LearningDifficulty,
} from './learningPrompts';

export const PROMPT_HISTORY_STORAGE_KEY = 'foliopress_prompt_history_v2';

export type PromptThemeId =
  | 'jesus_faith'
  | 'angels_heaven'
  | 'holy_nature'
  | 'event_planner'
  | 'journals_devotional'
  | 'business_goals'
  | 'health_wellness'
  | 'recipes_home'
  | 'kids_learning'
  | 'mixed_all'
  | 'woodland'
  | 'space'
  | 'ocean'
  | 'dinosaurs'
  | 'farm'
  | 'vehicles'
  | 'pets'
  | 'garden'
  | 'safari'
  | 'arctic'
  | 'sweet_treats';

export type PromptBookMode =
  | 'activity_cutout'
  | 'kids_story'
  | 'regular_story'
  | 'event_planner'
  | 'kids_learning_book'
  | 'adult_learning_book';

export type ArtStyleId = 'bold_kids' | 'kawaii_cozy' | 'storybook_ink' | 'toddler_simple' | 'minimal_planner';

export type AgeBandId = '3-5' | '4-7' | '6-9' | 'adults' | 'all';

export interface PromptThemeMeta {
  id: PromptThemeId;
  label: string;
  group: 'Faith & Planners' | 'Illustrated & Kids' | 'Lifestyle & Niches';
  subjects: string[];
  settings: string[];
  /** Optional 1:1 Bible verses aligned with subjects (used for Jesus, Angels & Holy Nature). */
  verses?: Array<{ ref: string; theme: string }>;
  /** Optional authentic emotion cues aligned 1:1 with subjects. */
  emotions?: string[];
  /** Optional hand-drawn composition cues aligned 1:1 with subjects. */
  compositions?: string[];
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
  verseRef?: string;
  verseTheme?: string;
  isTearOut: boolean;
  prompt: string;
}

export interface PromptPackRecord {
  id: string;
  createdAt: number;
  bookTitle: string;
  themeId: PromptThemeId;
  bookMode: PromptBookMode;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  pageCount: number;
  usedTitles: string[];
  usedSubjects: string[];
  usedVerses: string[];
}

export interface PromptPackResult {
  id: string;
  seed: number;
  createdAt: number;
  bookTitle: string;
  themeId: PromptThemeId;
  bookMode: PromptBookMode;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  interiorCount: number;
  repeatedFromLastBook: number;
  uniqueVerseCount: number;
  learningUniverseCount?: number;
  coverFront: GeneratedPromptPage;
  coverBack: GeneratedPromptPage;
  pages: GeneratedPromptPage[];
  masterPrompt: string;
}

export const PROMPT_BOOK_MODES: Record<PromptBookMode, { label: string; shortLabel: string; summary: string }> = {
  activity_cutout: {
    label: 'Coloring, Cutout & Activity Books',
    shortLabel: 'Color & Cutout',
    summary: 'Exact 0–100% mix of Cutout, Coloring, Cut & Color, and Puzzle pages.',
  },
  kids_story: {
    label: 'Kids Illustrated Story Books',
    shortLabel: 'Kids Story',
    summary: 'Paired page-by-page story text prompts + matching full-bleed illustration prompts.',
  },
  regular_story: {
    label: 'Regular Story & Devotional Books',
    shortLabel: 'Story / Devotional',
    summary: 'Unique chapter outlines, reflections, story hooks, and Scripture references.',
  },
  event_planner: {
    label: 'Event Planner & Organizer Books',
    shortLabel: 'Event Planner',
    summary: 'Structured printable planner spreads: timelines, budgets, guest lists & checklists.',
  },
  kids_learning_book: {
    label: 'Kids Learning Books (Beginner → Advanced)',
    shortLabel: 'Kids Learning',
    summary: 'Shapes, colors, counting, math, phonics, science, coding & logic across 100M+ combinations.',
  },
  adult_learning_book: {
    label: 'Adult Learning Books (Beginner → Advanced)',
    shortLabel: 'Adult Learning',
    summary: 'Life math, finance, writing, data, calculus, stats & systems thinking across 100M+ combinations.',
  },
};

export const ART_STYLES: Record<ArtStyleId, { label: string; promptRule: string }> = {
  bold_kids: {
    label: 'Bold Hand-Inked Lines',
    promptRule: 'Authentic human-drawn bold monoline black ink outlines (3–5px weight, slight natural brush warmth like a real children’s book illustrator), crisp pure #FFFFFF background, zero gray shading, zero gradients, generous open white shapes built for crayons and chunky markers. NO glossy AI CGI look, NO uncanny faces, NO warped hands.',
  },
  kawaii_cozy: {
    label: 'Cozy Hand-Drawn Line Art',
    promptRule: 'Warm endearing hand-drawn cozy line art with gentle human warmth and believable expressive smiles, clean consistent black ink outlines on pure #FFFFFF white paper, zero shading, zero plastic polish, zero hatching clutter, spacious shapes relaxing to color.',
  },
  storybook_ink: {
    label: 'Classic Editorial Storybook Ink',
    promptRule: 'Timeless hand-inked classic storybook black-and-white illustration inspired by heirloom pen-and-ink book artists (clear foreground/midground/background depth, natural proportions, authentic clothing folds, genuine human emotion), pure white paper, minimal clean shading, crisp 300 DPI.',
  },
  toddler_simple: {
    label: 'Simple Toddler Big Shapes',
    promptRule: 'Ultra-simple chunky hand-drawn black outlines with minimal tiny clutter, huge forgiving open areas for little hands and chunky crayons, warm friendly silhouettes, pure #FFFFFF white background, zero grayscale.',
  },
  minimal_planner: {
    label: 'Clean Editorial Planner',
    promptRule: 'Crisp black-and-white minimalist printable layout crafted like a boutique stationer on pure #FFFFFF paper: fine 0.75pt hairline tables, clean square checkboxes, generous 0.30in handwriting row spacing, calm timeless typography, zero heavy black blocks, zero clipart clutter.',
  },
};

export const AGE_BANDS: Record<AgeBandId, string> = {
  '3-5': 'Ages 3–5 (Preschool / Early Learner)',
  '4-7': 'Ages 4–7 (Kindergarten – Grade 2)',
  '6-9': 'Ages 6–9 (Elementary Readers & Builders)',
  adults: 'Teens & Adults (Planners, Devotionals & Story Books)',
  all: 'All Ages (Family-Friendly)',
};

const faithMetaFromEntries = (entries: FaithPromptEntry[]) => ({
  subjects: entries.map((e) => e.subject),
  settings: entries.map((e) => e.setting),
  verses: entries.map((e) => ({ ref: e.verseRef, theme: e.verseTheme })),
  emotions: entries.map((e) => e.emotion),
  compositions: entries.map((e) => e.compositionHint),
});

export const PROMPT_THEMES: PromptThemeMeta[] = [
  {
    id: 'jesus_faith',
    label: 'Jesus, Angels & Holy Nature (180 Unique + Verses)',
    group: 'Faith & Planners',
    ...faithMetaFromEntries(FAITH_PROMPT_ENTRIES),
  },
  {
    id: 'angels_heaven',
    label: 'Angels & Heavenly Guardians (40 Unique + Verses)',
    group: 'Faith & Planners',
    ...faithMetaFromEntries(ANGEL_PROMPT_ENTRIES),
  },
  {
    id: 'holy_nature',
    label: 'Holy Nature & God’s Creation (50 Unique + Verses)',
    group: 'Faith & Planners',
    ...faithMetaFromEntries(HOLY_NATURE_ENTRIES),
  },
  {
    id: 'event_planner',
    label: 'Event Planners & Celebrations',
    group: 'Faith & Planners',
    subjects: [
      'Master Event Vision Board', '12-Month Countdown Timeline', 'Event Budget Summary Sheet', 'Vendor Contact Directory',
      'Guest List & RSVP Tracker', 'Seating Chart Grid Layout', 'Venue Walkthrough Checklist', 'Catering & Menu Planner',
      'Dietary & Allergy Tracker', 'Decor & Color Palette Sheet', 'Floral Arrangement Worksheet', 'Invitation Mailing Tracker',
      'Gift & Thank-You Card Log', 'Day-Of Minute-by-Minute Schedule', 'Event Emergency Kit Checklist', 'Music & Playlist Cue Sheet',
      'Photography Shot List Planner', 'Sound, Lighting & AV Checklist', 'Volunteer Role Assignments', 'Setup & Teardown Team Plan',
      'Kids Corner Activity Plan', 'Welcome Table & Signage Map', 'Party Favor & Goodie Bag Tracker', 'Contract & Deposit Payment Log',
      'Transportation & Parking Plan', 'Out-of-Town Guest Hotel Block', 'Rehearsal Dinner Planner', 'After-Party Cleanup Checklist',
      'Church Service Order Sheet', 'Potluck Dish Sign-Up Sheet', 'Baby Shower Game Planner', 'Wedding Ceremony Flow Sheet',
      'Milestone Celebration Sheet', 'Anniversary Toast & Tribute Notes', 'Graduation Celebration Planner', 'Family Gathering Prep Matrix',
      'Conference Breakout Schedule', 'Retreat Packing & Cabin Roster', 'Community Fundraiser Goal Sheet', 'Post-Event Debrief & Lessons',
    ],
    settings: ['clean ruled planner spread', 'crisp two-column organizer layout', 'minimal grid checklist page', 'spacious printable worksheet frame'],
  },
  {
    id: 'journals_devotional',
    label: 'Prayer Journals & Devotionals',
    group: 'Faith & Planners',
    subjects: [
      'Morning Gratitude Reflection', 'Daily Prayer Request List', 'Answered Prayers Celebration', 'Sermon Notes & Takeaways',
      'Scripture SOAP Study Spread', 'Evening Peace Check-In', 'Weekly Spiritual Reset Page', 'Forgiveness & Grace Reflection',
      'Serving Others Action Plan', 'Family Blessing Prompts', 'Fast & Prayer Focus Tracker', 'Praise Report Logbook',
      'Small Group Discussion Notes', 'Memory Verse Practice Sheet', 'Quiet Time Habit Grid', 'Year-End Testimony Summary',
      'Encouragement Letter Draft', 'Hope During Hard Days Page', 'Patience & Kindness Reflection', 'Generosity & Giving Planner',
      'Sunday Worship Preparation', 'Peace Over Worry Worksheet', 'Faith Goals Quarterly Review', 'Hospitality & Fellowship Ideas',
    ],
    settings: ['calm minimalist journal layout', 'botanical hairline lined page', 'clean devotional note spread'],
  },
  {
    id: 'business_goals',
    label: 'Business, Finance & Goals',
    group: 'Lifestyle & Niches',
    subjects: [
      'Quarterly 90-Day Goal Map', 'Monthly Income & Expense Ledger', 'Debt Payoff Snowball Tracker', 'Savings Milestone Jar Chart',
      'Bill Payment Due-Date Calendar', 'Side-Hustle Launch Checklist', 'Weekly Time-Blocking Grid', 'Daily Top-3 Priorities Sheet',
      'Client Project Pipeline Log', 'Content Publishing Calendar', 'Amazon KDP Book Launch Tracker', 'Keyword & Niche Research Sheet',
      'Product Pricing & Margin Worksheet', 'Meeting Notes & Action Items', 'Annual Vision & Mission Page', 'Emergency Fund Progress Bar',
      'Subscription Audit Checklist', 'Tax Deduction Receipt Log', 'Networking Follow-Up Tracker', 'Habit Streak 31-Day Grid',
    ],
    settings: ['executive clean grid layout', 'structured ledger table spread', 'minimal productivity page'],
  },
  {
    id: 'health_wellness',
    label: 'Health, Fitness & Wellness',
    group: 'Lifestyle & Niches',
    subjects: [
      'Weekly Meal Prep Planner', 'Daily Water & Hydration Tracker', 'Workout Split & Reps Log', '30-Day Walking Challenge Grid',
      'Sleep Quality & Bedtime Log', 'Energy & Mood Daily Check', 'Grocery Store Aisle Checklist', 'Stretching & Mobility Routine',
      'Healthy Snack Swap Ideas', 'Doctor & Checkup Notes Sheet', 'Blood Pressure & Vitals Log', 'Self-Care Reset Menu',
      'Vitamin & Supplement Tracker', 'Screen-Free Evening Log', 'Family Active Weekend Ideas', 'Running Pace & Distance Log',
      'Mindful Breathing Pause Sheet', 'Weekly Progress Reflection', 'Rest Day Recovery Notes', 'Annual Wellness Bucket List',
    ],
    settings: ['airy wellness planner page', 'soft rounded tracking sheet', 'clean checklist journal spread'],
  },
  {
    id: 'recipes_home',
    label: 'Recipes, Family & Home',
    group: 'Lifestyle & Niches',
    subjects: [
      'Family Favorite Recipe Card', 'Weekend Baking Prep List', 'Weekly Pantry Inventory Sheet', 'Freezer Meal Batch Tracker',
      'Spice & Seasoning Guide Page', 'Kitchen Deep-Clean Checklist', 'Weekly Chore Rotation Chart', 'Seasonal Home Maintenance Log',
      'Garden Planting Calendar', 'Kids Chore & Allowance Chart', 'Family Road Trip Packing List', 'Emergency Contact Directory',
      'Gift Ideas Year-Round List', 'Moving House Room Checklist', 'Declutter 30-Day Challenge', 'Pet Care & Vet Log Sheet',
      'Family Movie & Game Night Log', 'School Year Routine Planner', 'Laundry & Linen Schedule', 'Cozy Sunday Reset Checklist',
    ],
    settings: ['warm kitchen notebook layout', 'clean household binder page', 'minimal family organizer grid'],
  },
  {
    id: 'kids_learning',
    label: 'Kids Learning & Homeschool',
    group: 'Illustrated & Kids',
    subjects: [
      'Alphabet Letter A–Z Tracing', 'Numbers 1–20 Counting Path', 'Basic Shapes Sorting Mat', 'Color Mixing Rainbow Sheet',
      'Days of the Week Wheel', 'Months & Seasons Wheel', 'Simple Phonics Word Match', 'Left & Right Hand Tracing',
      'Weather Chart Daily Spinner', 'Clock Face Telling Time', 'Coin Value Counting Practice', 'Pre-Writing Zigzag Lines',
      'Name Writing Practice Lines', 'Sight Words Flashcard Cutouts', 'Animal Tracks Matching Sheet', 'Opposites Pair Puzzle',
      'Five Senses Discovery Chart', 'Kindness Deeds Bingo Card', 'Reading Log Star Chart', 'Science Observation Journal',
    ],
    settings: ['bright friendly workbook grid', 'wide primary handwriting lines', 'simple educational activity page'],
  },
  {
    id: 'woodland',
    label: 'Woodland & Forest',
    group: 'Illustrated & Kids',
    subjects: [
      'Red Fox with Fluffy Tail', 'Sleepy Brown Bear', 'Wise Barn Owl', 'Acorn-Collecting Squirrel',
      'Spotted Fawn', 'Tiny Hedgehog', 'Clever Raccoon', 'Cozy Woodland Cottage',
      'Tree Hollow Door', 'Camping Lantern & Pinecones', 'Woodland Chipmunk', 'Curious Badger',
      'Hollow Log Bridge', 'Forest Songbird Nest', 'Maple Leaf Crown', 'Beaver Dam Builders',
      'Skunk with Daisy Bouquet', 'Froggy Pond Pad', 'Pinecone Forest Basket', 'Snail Shell Backpack',
    ],
    settings: ['pine forest clearing', 'mossy creek bank', 'autumn leaf trail', 'cozy treehouse porch', 'sunlit fern meadow'],
  },
  {
    id: 'space',
    label: 'Space & Rockets',
    group: 'Illustrated & Kids',
    subjects: [
      'Blast-Off Rocket Ship', 'Smiling Astronaut Explorer', 'Ringed Planet Saturn', 'Friendly Space Buddy',
      'Moon Rover Buggy', 'Starry Telescope', 'Comet with Swirling Tail', 'Space Station Pod',
      'Crescent Moon Hammock', 'Shooting Star Garland', 'Observation Dome Tower', 'Solar System Mobile',
      'Asteroid Belt Jumper', 'Jetpack Kid Flyer', 'Rover Sample Robot', 'Galaxy Helmet Mask',
      'Satellite Dish Beacon', 'Meteor Shower Window', 'Rocket Launchpad Tower', 'Stargazer Compass',
    ],
    settings: ['starry outer space', 'bumpy moon crater', 'swirling nebula sky', 'orbital dock deck', 'sunrise planet horizon'],
  },
  {
    id: 'ocean',
    label: 'Ocean & Sea Life',
    group: 'Illustrated & Kids',
    subjects: [
      'Cheerful Sea Turtle', 'Bubbly Baby Octopus', 'Coral Reef Seahorse', 'Jumping Dolphin',
      'Wooden Treasure Chest', 'Friendly Hammerhead Shark', 'Pufferfish Blowing Bubbles', 'Starfish Trio',
      'Playful Narwhal', 'Giant Blue Whale', 'Clownfish Anemone Home', 'Lighthouse on the Cliff',
      'Sandcastle Harbor', 'Sailboat on Waves', 'Jellyfish Parade', 'Hermit Crab Shell Swap',
      'Stingray Glider', 'Submarine Porthole', 'Conch Shell Horn', 'Scuba Diver Explorer',
    ],
    settings: ['sunny coral reef', 'sandy beach cove', 'deep kelp forest', 'gentle ocean waves', 'tide pool rocks'],
  },
  {
    id: 'dinosaurs',
    label: 'Dinosaurs & Prehistoric',
    group: 'Illustrated & Kids',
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
    group: 'Illustrated & Kids',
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
    id: 'vehicles',
    label: 'Vehicles & Builders',
    group: 'Illustrated & Kids',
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
    group: 'Illustrated & Kids',
    subjects: [
      'Playful Puppy with Ball', 'Yarn-Tangled Kitten', 'Floppy-Eared Bunny', 'Hamster Exercise Wheel',
      'Goldfish Bowl Harbor', 'Cheeky Parakeet Swing', 'Guinea Pig Veggie Bowl', 'Sleeping Cat on Pillow',
      'Doghouse Name Sign', 'Turtle Terrarium', 'Puppy Pawprint Path', 'Kitten Teacup Nap',
      'Bunny Carrot Patch', 'Collar Bell & Tag', 'Birdcage Perch Toy', 'Pet Grooming Brush',
      'Chinchilla Dust Bath', 'Corgi Short-Leg Parade', 'Tabby Window Sill', 'Puppy Rain Boots',
    ],
    settings: ['cozy living room rug', 'sunny fenced backyard', 'window sill cushion', 'neighborhood park path', 'warm porch blanket'],
  },
  {
    id: 'garden',
    label: 'Garden & Bugs',
    group: 'Illustrated & Kids',
    subjects: [
      'Ladybug on Daisy Leaf', 'Swirling Monarch Butterfly', 'Fuzzy Bumblebee Bloom', 'Watering Can Shower',
      'Smiling Garden Bench', 'Dragonfly Over Reeds', 'Terracotta Pot Row', 'Caterpillar Inchworm',
      'Sunflower Tall Stalk', 'Birdhouse Painted Roof', 'Spiderweb Dewdrops', 'Wheelbarrow Flowerbed',
      'Grasshopper Leap', 'Tulip Bulb Row', 'Acorn Bell Chime', 'Beetle Shiny Shell',
      'Seed Packet Trio', 'Garden Boots & Trowel', 'Firefly Jar Evening', 'Clover Lucky Patch',
    ],
    settings: ['blooming backyard garden', 'sunlit greenhouse bench', 'wildflower meadow edge', 'stone garden path', 'wooden picket fence'],
  },
  {
    id: 'safari',
    label: 'Safari & Jungle',
    group: 'Illustrated & Kids',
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
    group: 'Illustrated & Kids',
    subjects: [
      'Waddling Penguin Trio', 'Polar Bear Snowball', 'Snowy Owl Flight', 'Igloo Entrance Arch',
      'Caribou in Snowy Valley', 'Baby Harp Seal', 'Walrus Tusk Smile', 'Arctic Fox Fluff',
      'Snowflake Paper Cut', 'Sled Dog Team', 'Mitten & Scarf Set', 'Hot Cocoa Mug',
      'Pine Tree Snow Cap', 'Ice Skate Lace-Up', 'Snowman Carrot Nose', 'Ski Lift Gondola',
      'Narwhal Ice Floe', 'Mountain Cabin Smoke', 'Woolly Beanie Hat', 'Puffin Cliff Diver',
    ],
    settings: ['sparkling ice floe', 'snowy evergreen ridge', 'cozy winter cabin yard', 'frozen pond rink', 'aurora night sky'],
  },
  {
    id: 'sweet_treats',
    label: 'Sweet Treats & Kitchen',
    group: 'Illustrated & Kids',
    subjects: [
      'Sprinkle Cupcake Stand', 'Stacked Pancake Tower', 'Iced Donut Trio', 'Smiling Ice Cream Cone',
      'Teapot & Matching Cup', 'Strawberry Pie Slice', 'Cookie Jar Treats', 'Pretzel Twist Knot',
      'Lemonade Pitcher Stand', 'Sushi Roll Bento Box', 'Pizza Slice Toppings', 'Taco Tuesday Platter',
      'Macaron Tower Stack', 'Cinnamon Roll Bakery Tray', 'Popcorn Movie Bucket', 'Fruit Smoothie Jar',
      'Waffle Heart Grid', 'Chef Hat & Whisk', 'Picnic Basket Checkers', 'Muffin Tin Bakery',
    ],
    settings: ['sunny bakery counter', 'striped cafe awning', 'checkered picnic blanket', 'cozy kitchen island', 'ice cream cart stand'],
  },
];

const COLORING_ANGLES: string[] = [
  'eye-level intimate storybook portrait',
  'wide sweeping panoramic landscape vista',
  'gentle low-angle looking slightly upward with awe',
  'calm three-quarter over-the-shoulder perspective',
  'elevated bird’s-eye courtyard overview',
  'close-up botanical foreground leading to open distance',
  'winding S-curve path guiding the eye from foreground to horizon',
  'symmetrical centered architectural framing',
  'relaxed diagonal shoreline or hillside sweep',
  'intimate circular medallion vignette in pure white space',
  'natural arch framing viewed through leaves or stone doorway',
  'split foreground-and-sky horizon leaving restful open clouds',
  'peaceful side-tracking narrative profile',
  'overhead flat-lay still-life arrangement with breathing room',
  'asymmetric right-balanced vignette with calming left whitespace',
  'classic vertical triptych flow uniting earth, heart, and sky',
];

const COLORING_FRAMES: string[] = [
  'clean rounded single-line inner border well inside page margins',
  'graceful arched chapel-window top frame with open clean sides',
  'delicate woven olive-leaf corner accents fading cleanly into white',
  'crisp vintage double-hairline editorial frame',
  'soft organic edge vignette fading naturally to pure #FFFFFF paper',
  'subtle botanical wildflower sprig anchors in lower corners only',
  'timeless scalloped heirloom bookplate border',
  'open borderless floating illustration centered cleanly on white',
  'simple thin ribbon-corner classic storybook border',
  'minimal architectural tick-mark frame with generous air',
  'gentle cloud-and-sunray scalloped upper border with straight base',
  'delicate ivy-vine side margins stopping cleanly above bottom reserve',
  'clean octagonal gallery vignette frame',
  'classic hand-ruled woodcut inset border',
  'soft curved meadow-hill base line enclosing open bright sky',
  'airy quarter-frame using two simple delicate L-shaped botanical corners',
];

const COLORING_ACCENTS: string[] = [
  'two tiny songbirds resting nearby',
  'delicate morning wildflower buds along the edge',
  'gentle curved clouds sweeping across upper sky',
  'scattered smooth river pebbles and soft grass tufts',
  'a single butterfly fluttering near the corner',
  'quiet dappled leaf shapes resting along the path',
  'tiny sparkling dew droplets on nearby leaves',
  'soft wind-blown grass blades showing gentle movement',
  'simple woven basket or earthen vessel adding real life warmth',
  'drifting olive sprigs tucked gently into foreground',
  'subtle wooden fence rail receding softly into distance',
  'clear concentric ripples echoing across still water',
  'gentle drifting dandelion seeds suggesting calm breeze',
  'warm sunlight beam lines radiating naturally from one corner',
  'tiny cozy stepping stones guiding the eye inward',
  'folded linen cloth or heirloom journal resting cleanly on stone',
  'distant layered hills giving real depth without clutter',
  'hand-drawn wooden lantern adding quiet warmth',
  'small sprig of rosemary and wheat curving naturally',
  'delicate layered feathers or falling leaves drifting softly',
];

const COLORING_EMOTIONS: string[] = [
  'quiet peace that slows down a busy mind',
  'warm nostalgic belonging that feels like coming home',
  'gentle wonder celebrating small everyday beauty',
  'brave calm confidence stepping into a fresh morning',
  'tender gratitude for simple blessings and kindness',
  'playful joyful laughter connecting generations together',
  'deep comforting reassurance during heavy seasons',
  'hopeful fresh-start clarity replacing anxious noise',
  'affectionate warmth celebrating family and friendship',
  'grounding stillness inviting unhurried deep breathing',
  'uplifting encouragement reminding readers they are valued',
  'sincere reverence for beauty crafted with care',
  'curious lighthearted delight ready to discover something new',
  'soft restorative comfort at the end of a long day',
  'heartwarming compassion seeing others through kind eyes',
  'steadfast courage rooted in lasting hope',
];

const ACTIVITY_PUZZLE_VARIANTS: string[] = [
  'winding storybook path maze from start star to peaceful finish',
  '1–18 connect-the-dots reveal framing the main hero illustration',
  'gentle hidden-object count strip along the lower border (count 3, 4, 5)',
  'simple visual shadow-or-pair matching column beside the scene',
  'spot-5-differences twin mini vignette panels side by side',
  'follow-the-dotted-trail pre-writing trace curves weaving across scenery',
  'pattern-sequence border strip asking kids to finish the next 2 shapes',
  'simple word-path or letter-finder bubbles tucked cleanly around the frame',
  'count-and-tally nature checklist icon box beside the main drawing',
  'symmetrical finish-the-other-half mirror sketch grid',
];

const ANTI_AI_SLOP_LINE =
  'STRICTLY DO NOT INCLUDE: fake glossy AI/CGI sheen, plastic skin, neon glow halos, hyperreal lens blur, extra or warped fingers, distorted faces, uncanny symmetrical stares, muddy grayscale smudges, garbled AI lettering, watermarks, signatures, or page-edge scissor/perforation lines (FolioPress adds vector cut lines automatically only when required).';

const isFaithThemeId = (id: PromptThemeId) =>
  id === 'jesus_faith' || id === 'angels_heaven' || id === 'holy_nature';

interface ActivityBlueprint {
  activityType: ActivityType;
  badgeLabel: string;
  isTearOut: boolean;
  titlePrefixes: string[];
  formatCaption: (subject: string, verseRef?: string) => string;
  formatInstruction: (opts: {
    subject: string;
    setting: string;
    ageLabel: string;
    sizeLabel: string;
    styleRule: string;
    emotion: string;
    composition: string;
    borderFrame: string;
    accent: string;
    puzzleVariant: string;
    verse?: { ref: string; theme: string };
  }) => string;
}

const verseClause = (verse?: { ref: string; theme: string }) =>
  verse
    ? ` FAITH ANCHOR (UNIQUE — never repeat this verse on any other page): Root visual storytelling in ${verse.ref} ("${verse.theme}"). Keep lettering OUT of the illustration unless added separately inside FolioPress.`
    : '';

const ACTIVITY_BLUEPRINTS: ActivityBlueprint[] = [
  {
    activityType: 'cutout',
    badgeLabel: 'CUTOUT',
    isTearOut: true,
    titlePrefixes: ['Cut-Out Standee:', 'Paper Puppet:', 'Cut & Assemble:', 'Snip-Out Card:', 'Pop-Up Craft:'],
    formatCaption: (s, v) =>
      v ? `${v} — Color your ${s.toLowerCase()}, then carefully cut out the pieces.` : `Color your ${s.toLowerCase()}, then carefully cut out the pieces.`,
    formatInstruction: ({ subject, setting, ageLabel, sizeLabel, styleRule, emotion, composition, accent, verse }) =>
      `GOAL: Create 1 completely unique printable black-and-white CUTOUT CRAFT SHEET titled "${subject}". SUBJECT & SETTING: Isolated centered cutout pieces of ${subject} plus 2–3 matching companion props from ${setting}, adding ${accent}. EMOTION & READER CONNECTION: Evoke ${emotion} so kids and families feel genuine warmth holding the finished craft. UNIQUE COMPOSITION (no repeats): Use ${composition}; clear bold outer cutting contours and optional fold-tab base strictly INSIDE the art area (wide white spacing between pieces).${verseClause(verse)} ART & CRAFT STANDARD: Human-illustrated print quality. ${styleRule} KDP PRINT SPECS: Target ${sizeLabel}, 300 DPI, pure #FFFFFF background, Audience: ${ageLabel}. Keep bottom 0.34" completely clear. ${ANTI_AI_SLOP_LINE}`,
  },
  {
    activityType: 'coloring',
    badgeLabel: 'COLORING',
    isTearOut: false,
    titlePrefixes: ['Full Coloring Scene:', 'Color & Reflect:', 'Peaceful Coloring:', 'Big Scene to Color:', 'Creative Coloring:'],
    formatCaption: (s, v) =>
      v ? `${v} — Fill in ${s.toLowerCase()} with your favorite colors.` : `Fill in ${s.toLowerCase()} using your favorite crayons or markers.`,
    formatInstruction: ({ subject, setting, ageLabel, sizeLabel, styleRule, emotion, composition, borderFrame, accent, verse }) =>
      `GOAL: Create 1 completely unique, never-repeated FULL-PAGE BLACK & WHITE COLORING PAGE titled "${subject}". SUBJECT & SETTING: Authentic hand-drawn illustration of ${subject} set naturally inside ${setting}, enriched with ${accent}. EMOTION & READER CONNECTION: Capture real human warmth and ${emotion} so the reader feels connected and relaxed on every stroke. UNIQUE COMPOSITION & BORDER (guaranteed distinct from every other page in this book): Frame using ${composition}, enclosed by ${borderFrame}. Leave abundant open white coloring areas across sky, foreground, and focal details so crayons, colored pencils, and alcohol markers glide cleanly.${verseClause(verse)} ART & CRAFT STANDARD: Authentic human artist feel — believable anatomy, gentle natural fabric folds, crisp varying line weights. ${styleRule} KDP PRINT SPECS: Target ${sizeLabel}, 300 DPI, pure #FFFFFF background, Audience: ${ageLabel}. Keep bottom 0.34" completely clear. ${ANTI_AI_SLOP_LINE} Do NOT draw scissor or cut lines.`,
  },
  {
    activityType: 'cutout_and_color',
    badgeLabel: 'CUT & COLOR',
    isTearOut: true,
    titlePrefixes: ['Color & Cut Badge:', 'Color & Cut Craft:', 'Color, Cut & Share:', 'Build & Color:', 'Double-Joy Craft:'],
    formatCaption: (s, v) =>
      v ? `${v} — Color ${s.toLowerCase()} first, then cut around the craft outline!` : `First color ${s.toLowerCase()}, then cut around the craft outline to play!`,
    formatInstruction: ({ subject, setting, ageLabel, sizeLabel, styleRule, emotion, composition, accent, verse }) =>
      `GOAL: Create 1 completely unique COLOR-AND-CUT ACTIVITY SHEET titled "${subject}". SUBJECT & SETTING: Bold joyful drawable ${subject} built to be colored first and then trimmed into a keepsake card/standee/badge, paired with mini emblems from ${setting} and ${accent}. EMOTION & READER CONNECTION: Evoke ${emotion} — high-converting giftable keepsake energy that parents love framing or sharing. UNIQUE COMPOSITION (no repeats): Arrange using ${composition}, with clearly separated shapes and generous white breathing room between each cutout piece.${verseClause(verse)} ART & CRAFT STANDARD: Hand-inked human warmth. ${styleRule} KDP PRINT SPECS: Target ${sizeLabel}, 300 DPI, pure #FFFFFF background, Audience: ${ageLabel}. Keep bottom 0.34" completely clear. ${ANTI_AI_SLOP_LINE}`,
  },
  {
    activityType: 'activity',
    badgeLabel: 'ACTIVITY',
    isTearOut: false,
    titlePrefixes: ['Find & Color:', 'Trace & Color:', 'Spot & Match:', 'Maze & Color:', 'Count & Color:'],
    formatCaption: (s, v) =>
      v ? `${v} — Complete the challenge, then color ${s.toLowerCase()}!` : `Complete the puzzle challenge, then color ${s.toLowerCase()}!`,
    formatInstruction: ({ subject, setting, ageLabel, sizeLabel, styleRule, emotion, composition, borderFrame, accent, puzzleVariant, verse }) =>
      `GOAL: Create 1 completely unique BLACK & WHITE ACTIVITY + COLORING PAGE titled "${subject}". PUZZLE MECHANIC: Build a clear, solvable ${puzzleVariant}. SUBJECT & SETTING: Feature ${subject} naturally inside ${setting} with ${accent}. EMOTION & READER CONNECTION: Evoke ${emotion} so kids feel proud, calm, and rewarded finishing it. UNIQUE COMPOSITION: Lay out with ${composition} inside ${borderFrame}, ensuring crystal-clear readable spacing for pencils.${verseClause(verse)} ART & CRAFT STANDARD: Hand-drawn educational workbook clarity. ${styleRule} KDP PRINT SPECS: Target ${sizeLabel}, 300 DPI, pure #FFFFFF background, Audience: ${ageLabel}. Do NOT include an answer key on the page. Keep bottom 0.34" completely clear. ${ANTI_AI_SLOP_LINE}`,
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
  'Sunny', 'Cozy', 'Cheerful', 'Happy', 'Playful', 'Brave', 'Tiny', 'Joyful',
  'Peaceful', 'Busy', 'Radiant', 'Gentle', 'Curious', 'Blessed', 'Jolly', 'Breezy',
  'Starry', 'Snuggly', 'Faithful', 'Hopeful', 'Wonder', 'Friendly', 'Merry', 'Bright',
  'Golden', 'Grateful', 'Quiet', 'Dreamy', 'Loving', 'Adventure', 'Picnic', 'Explorer',
];

const SUFFIX_VARIATIONS = [
  'Edition', 'Journey', 'Parade', 'Scene', 'Morning', 'Trail', 'Kit', 'Reflection',
  'Studio', 'Story', 'Spread', 'Set', 'Gathering', 'Path', 'Blessing', 'Corner',
];

/**
 * Generates a unique, niche-tailored book prompt pack:
 * - Zero magic themes anywhere (pure faith, family, planners, education, kids & lifestyle)
 * - 100 completely unique Jesus & Holy Faith prompts paired with 100 UNIQUE Bible verses
 * - Exact 0–100% activity mix honoring 0% strictly
 * - Supports Coloring/Cutouts, Kids Story Books, Regular/Devotional Books, and Event Planners
 */
export function generateUniquePromptPack(opts: {
  bookTitle: string;
  themeId: PromptThemeId;
  bookMode?: PromptBookMode;
  learningDifficulty?: LearningDifficulty;
  artStyle: ArtStyleId;
  ageBand: AgeBandId;
  interiorCount: number;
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
  const bookMode: PromptBookMode = opts.bookMode ?? (
    opts.themeId === 'event_planner'
      ? 'event_planner'
      : opts.config.formatType === 'kids_story'
      ? 'kids_story'
      : opts.config.formatType === 'regular'
      ? 'regular_story'
      : 'activity_cutout'
  );

  const lastBook = opts.history[0];
  const lastTitles = new Set((lastBook?.usedTitles ?? []).map((t) => t.toLowerCase()));
  const recentTitles = new Set(
    opts.history.slice(0, 5).flatMap((r) => r.usedTitles.map((t) => t.toLowerCase()))
  );
  const recentSubjects = new Set(
    opts.history.slice(0, 2).flatMap((r) => r.usedSubjects.map((s) => s.toLowerCase()))
  );
  const recentVerses = new Set(
    opts.history.slice(0, 2).flatMap((r) => (r.usedVerses ?? []).map((v) => v.toLowerCase()))
  );

  const selectedThemes =
    opts.themeId === 'mixed_all'
      ? PROMPT_THEMES
      : PROMPT_THEMES.filter((t) => t.id === opts.themeId);

  // Build EXACT weighted activity allocation for activity_cutout mode (0% strictly = 0 pages!)
  const w = opts.mixWeights ?? { cutout: 0, coloring: 35, cutAndColor: 50, activity: 15 };
  const weightEntries: Array<{ bp: ActivityBlueprint; weight: number }> = [
    { bp: ACTIVITY_BLUEPRINTS[0], weight: Math.max(0, Number(w.cutout) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[1], weight: Math.max(0, Number(w.coloring) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[2], weight: Math.max(0, Number(w.cutAndColor) || 0) },
    { bp: ACTIVITY_BLUEPRINTS[3], weight: Math.max(0, Number(w.activity) || 0) },
  ];
  const totalWeight = weightEntries.reduce((sum, item) => sum + item.weight, 0);
  const activeEntries =
    totalWeight > 0
      ? weightEntries.filter((item) => item.weight > 0)
      : [{ bp: ACTIVITY_BLUEPRINTS[2], weight: 100 }];
  const activeTotalWeight = activeEntries.reduce((sum, item) => sum + item.weight, 0);

  const quotas = activeEntries.map((item, idx) => {
    const exact = (item.weight / activeTotalWeight) * safeCount;
    const base = Math.floor(exact);
    return { idx, bp: item.bp, count: base, remainder: exact - base };
  });
  const leftover = safeCount - quotas.reduce((sum, q) => sum + q.count, 0);
  const byRemainder = [...quotas].sort((a, b) => b.remainder - a.remainder);
  for (let r = 0; r < leftover; r++) {
    byRemainder[r % byRemainder.length].count += 1;
  }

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

  // Gather candidate (theme, subject, setting, verse, emotion, composition) entries — keeping Faith verses strictly unique!
  interface CandidateItem {
    theme: PromptThemeMeta;
    subject: string;
    setting: string;
    verse?: { ref: string; theme: string };
    emotion?: string;
    composition?: string;
  }
  const freshPairs: CandidateItem[] = [];
  const fallbackPairs: CandidateItem[] = [];

  for (const theme of selectedThemes) {
    for (let idx = 0; idx < theme.subjects.length; idx++) {
      const subject = theme.subjects[idx];
      const setting = theme.settings[idx % theme.settings.length];
      const verse = theme.verses?.[idx];
      const emotion = theme.emotions?.[idx];
      const composition = theme.compositions?.[idx];
      const seenSubj = recentSubjects.has(`${theme.id}:${subject}`.toLowerCase());
      const seenVerse = verse ? recentVerses.has(verse.ref.toLowerCase()) : false;
      if (seenSubj || seenVerse) {
        fallbackPairs.push({ theme, subject, setting, verse, emotion, composition });
      } else {
        freshPairs.push({ theme, subject, setting, verse, emotion, composition });
      }
    }
  }

  const orderedCandidates = [...shuffle(freshPairs, rng), ...shuffle(fallbackPairs, rng)];

  // Separate deck of ALL 180 unique Bible verses so zero Bible verses repeat within the first 180 pages!
  const unusedFaithVerses = shuffle(
    FAITH_PROMPT_ENTRIES.map((e) => ({ ref: e.verseRef, theme: e.verseTheme })),
    rng
  );
  const usedVerseRefs = new Set<string>();
  const claimUniqueVerse = (preferred?: { ref: string; theme: string }) => {
    if (preferred && !usedVerseRefs.has(preferred.ref.toLowerCase())) {
      usedVerseRefs.add(preferred.ref.toLowerCase());
      return preferred;
    }
    const next = unusedFaithVerses.find((v) => !usedVerseRefs.has(v.ref.toLowerCase()));
    if (next) {
      usedVerseRefs.add(next.ref.toLowerCase());
      return next;
    }
    return undefined;
  };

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
  const anglesDeck = shuffle(COLORING_ANGLES, rng);
  const framesDeck = shuffle(COLORING_FRAMES, rng);
  const accentsDeck = shuffle(COLORING_ACCENTS, rng);
  const emotionsDeck = shuffle(COLORING_EMOTIONS, rng);
  const puzzleDeck = shuffle(ACTIVITY_PUZZLE_VARIANTS, rng);
  const usedVisualSignatures = new Set<string>();

  const learningDifficulty: LearningDifficulty = opts.learningDifficulty ?? 'all';
  const isLearningMode =
    bookMode === 'kids_learning_book' || bookMode === 'adult_learning_book';
  const learningAudience = bookMode === 'adult_learning_book' ? 'adults' : 'kids';
  const learningUniverseCount = isLearningMode
    ? getLearningCombinationCount(learningAudience, learningDifficulty)
    : undefined;

  for (let i = 0; i < safeCount; i++) {
    if (isLearningMode) {
      let composed = composeLearningPrompt({
        seed,
        pageIndex: i,
        audience: learningAudience,
        difficulty: learningDifficulty,
        sizeLabel,
        trimLabel: `${opts.metrics.trimWidth}×${opts.metrics.trimHeight}"`,
      });
      let retry = 1;
      while (usedThisBookTitles.has(composed.title.toLowerCase()) && retry < 12) {
        composed = composeLearningPrompt({
          seed: seed + retry * 9973,
          pageIndex: i,
          audience: learningAudience,
          difficulty: learningDifficulty,
          sizeLabel,
          trimLabel: `${opts.metrics.trimWidth}×${opts.metrics.trimHeight}"`,
        });
        retry++;
      }
      if (usedThisBookTitles.has(composed.title.toLowerCase())) {
        composed = { ...composed, title: `${composed.title} (#${i + 1})` };
      }
      if (lastTitles.has(composed.title.toLowerCase())) repeatedFromLastBook++;
      usedThisBookTitles.add(composed.title.toLowerCase());
      usedThisBookSubjects.push(`learn:${composed.comboId}`);
      pages.push({
        index: i + 1,
        role: 'interior',
        activityType: 'activity',
        badgeLabel: composed.badgeLabel,
        title: composed.title,
        caption: composed.caption,
        themeLabel: composed.domain,
        subject: composed.title,
        isTearOut: false,
        prompt: composed.prompt,
      });
      continue;
    }

    const basePair = orderedCandidates[i % orderedCandidates.length];
    const passRound = Math.floor(i / orderedCandidates.length);
    const shouldAttachVerse =
      isFaithThemeId(opts.themeId) ||
      isFaithThemeId(basePair.theme.id) ||
      basePair.theme.id === 'journals_devotional';
    const verse = bookMode !== 'kids_story' && shouldAttachVerse ? claimUniqueVerse(basePair.verse) : undefined;

    // Guaranteed unique visual signature (angle + border + micro-accent + emotion) per page
    const pickUniqueVisual = (
      pageIdx: number,
      preferComp?: string,
      preferEmotion?: string,
      skipDedupe = false
    ) => {
      let attemptIdx = 0;
      let angle = preferComp && passRound === 0 ? preferComp : anglesDeck[(pageIdx + passRound) % anglesDeck.length];
      let borderFrame = framesDeck[(pageIdx * 3 + passRound) % framesDeck.length];
      let accent = accentsDeck[(pageIdx * 5 + passRound) % accentsDeck.length];
      if (!skipDedupe) {
        while (attemptIdx < 200) {
          const sig = `${angle}|${borderFrame}|${accent}`.toLowerCase();
          if (!usedVisualSignatures.has(sig)) {
            usedVisualSignatures.add(sig);
            break;
          }
          attemptIdx++;
          angle = anglesDeck[(pageIdx + attemptIdx + passRound) % anglesDeck.length];
          borderFrame = framesDeck[(pageIdx * 3 + Math.floor(attemptIdx / 3) + attemptIdx * 2) % framesDeck.length];
          accent = accentsDeck[(pageIdx * 5 + attemptIdx * 3 + Math.floor(attemptIdx / 5)) % accentsDeck.length];
        }
      }
      const emotion = preferEmotion ?? emotionsDeck[(pageIdx + passRound) % emotionsDeck.length];
      const puzzleVariant = puzzleDeck[(pageIdx + passRound) % puzzleDeck.length];
      return { angle, borderFrame, accent, emotion, puzzleVariant };
    };

    if (bookMode === 'kids_story') {
      const isIllustrationPage = i % 2 === 1;
      const spreadNum = Math.floor(i / 2) + 1;
      const storyPair = orderedCandidates[Math.floor(i / 2) % orderedCandidates.length];
      const spreadFaith = isFaithThemeId(opts.themeId) || isFaithThemeId(storyPair.theme.id);
      const storyVerse = spreadFaith
        ? isIllustrationPage
          ? pages[pages.length - 1]?.verseRef
            ? { ref: pages[pages.length - 1].verseRef!, theme: pages[pages.length - 1].verseTheme ?? '' }
            : undefined
          : claimUniqueVerse(storyPair.verse)
        : undefined;
      const vis = pickUniqueVisual(spreadNum - 1, storyPair.composition, storyPair.emotion, isIllustrationPage);
      const title = isIllustrationPage
        ? `Spread ${spreadNum} Picture: ${storyPair.subject}`
        : `Spread ${spreadNum} Story: ${storyPair.subject}`;
      if (lastTitles.has(title.toLowerCase())) repeatedFromLastBook++;
      usedThisBookTitles.add(title.toLowerCase());
      usedThisBookSubjects.push(`${storyPair.theme.id}:${storyPair.subject}`);

      pages.push({
        index: i + 1,
        role: 'interior',
        activityType: 'story',
        badgeLabel: isIllustrationPage ? 'ILLUSTRATION' : 'STORY TEXT',
        title,
        caption: storyVerse ? `${storyVerse.ref} — Paired Kids Story Spread ${spreadNum}` : `Paired Kids Story Spread ${spreadNum}`,
        themeLabel: storyPair.theme.label,
        subject: storyPair.subject,
        verseRef: isIllustrationPage ? undefined : storyVerse?.ref,
        verseTheme: isIllustrationPage ? undefined : storyVerse?.theme,
        isTearOut: false,
        prompt: isIllustrationPage
          ? `GOAL: Paint 1 FULL-BLEED CHILDREN'S STORYBOOK ILLUSTRATION for Spread ${spreadNum} — "${storyPair.subject}". SUBJECT & SETTING: Set in ${storyPair.setting}, including ${vis.accent}. EMOTION & READER CONNECTION: Radiate genuine human warmth and ${vis.emotion} so families feel deeply moved reading aloud at bedtime. UNIQUE COMPOSITION: ${vis.angle}; harmonious natural focal hierarchy matching facing story text. ART & CRAFT STANDARD: Authentic hand-painted watercolor/gouache-and-ink storybook art inspired by beloved heirloom picture books — visible gentle brush texture, warm natural skin tones, believable hands and expressive eyes, soft layered daylight. KDP PRINT SPECS: Full-bleed ${opts.metrics.trimWidth}×${opts.metrics.trimHeight}" at 300 DPI. Audience: ${ageLabel}. Keep calm quiet space above bottom 0.34" for page numbers. ${ANTI_AI_SLOP_LINE} NO baked-in text.`
          : `GOAL: Write 1 HEARTWARMING, READ-ALOUD CHILDREN'S STORY PAGE (2–4 rhythmic, poetic sentences) for Spread ${spreadNum} featuring "${storyPair.subject}" in ${storyPair.setting}. EMOTIONAL HEART: Make the child feel ${vis.emotion} using concrete sensory language (sounds, warmth, kindness, small honest gestures) — zero robotic filler or preachy clichés.${storyVerse ? ` UNIQUE BIBLE VERSE ANCHOR (do NOT reuse on other spreads): Gently weave the truth of ${storyVerse.ref} ("${storyVerse.theme}").` : ''} AUDIENCE: ${ageLabel}. FORMAT: Leave clean calm whitespace suitable for pairing with its facing-page illustration. Keep text comfortably above bottom 0.34".`,
      });
      continue;
    }

    if (bookMode === 'regular_story') {
      const vis = pickUniqueVisual(i, basePair.composition, basePair.emotion);
      const chTitle = `Chapter ${i + 1}: ${basePair.subject}`;
      if (lastTitles.has(chTitle.toLowerCase())) repeatedFromLastBook++;
      usedThisBookTitles.add(chTitle.toLowerCase());
      usedThisBookSubjects.push(`${basePair.theme.id}:${basePair.subject}`);
      pages.push({
        index: i + 1,
        role: 'interior',
        activityType: 'story',
        badgeLabel: verse ? 'DEVOTIONAL' : 'CHAPTER',
        title: chTitle,
        caption: verse ? `${verse.ref} — ${verse.theme}` : `${basePair.theme.label} · Chapter Blueprint`,
        themeLabel: basePair.theme.label,
        subject: basePair.subject,
        verseRef: verse?.ref,
        verseTheme: verse?.theme,
        isTearOut: false,
        prompt: `GOAL: Write Chapter / Devotional Entry ${i + 1} titled "${basePair.subject}" (Setting/Imagery: ${basePair.setting}).${verse ? ` UNIQUE BIBLE VERSE (strictly used ONLY on this page): ${verse.ref} — "${verse.theme}".` : ''} EMOTIONAL CORE: Write with authentic lived-in human honesty expressing ${vis.emotion} — speak like a compassionate trusted friend, never stiff, generic, or AI-robotic. CLEAR STRUCTURE: (1) Vivid 1-paragraph opening real-life story hook, (2) 3–4 deeply encouraging reflective paragraphs grounded in real human experience, (3) 2 thoughtful personal journaling questions with breathing room, (4) Brief heartfelt closing prayer or step of hope. KDP PRINT SPECS: Format cleanly for ${opts.metrics.trimWidth}×${opts.metrics.trimHeight}" above the bottom 0.34" page-number reserve. Audience: ${ageLabel}. ZERO reused verses, ZERO clichés, ZERO hollow fluff.`,
      });
      continue;
    }

    if (bookMode === 'event_planner') {
      const epTitle = `${basePair.subject}${passRound > 0 ? ` — ${sufs[(i + passRound) % sufs.length]}` : ''}`;
      if (lastTitles.has(epTitle.toLowerCase())) repeatedFromLastBook++;
      usedThisBookTitles.add(epTitle.toLowerCase());
      usedThisBookSubjects.push(`${basePair.theme.id}:${basePair.subject}`);
      pages.push({
        index: i + 1,
        role: 'interior',
        activityType: 'activity',
        badgeLabel: 'PLANNER',
        title: epTitle,
        caption: verse ? `${verse.ref} · Printable Organizer Spread` : 'Printable Event / Organizer Spread (clean KDP safe margins)',
        themeLabel: basePair.theme.label,
        subject: basePair.subject,
        verseRef: verse?.ref,
        verseTheme: verse?.theme,
        isTearOut: false,
        prompt: `GOAL: Design 1 boutique PRINTABLE KDP EVENT PLANNER / ORGANIZER PAGE titled "${epTitle}".${verse ? ` Quiet bottom inspiration above reserve: ${verse.ref}.` : ''} HUMAN CONNECTION: Help busy hosts feel calm, organized, and truly present with the people they love (zero overwhelm). CLEAR LAYOUT: Crisp 0.75pt hairline tables, clean square checkboxes, date/time boxes, budget/notes columns, generous 0.30" handwriting row height, and calm refined header space. ART & CRAFT STANDARD: ${styleRule} KDP PRINT SPECS: Keep ALL lines strictly inside ${sizeLabel} and at least 0.34" above the page number. Pure #FFFFFF background, 300 DPI. ${ANTI_AI_SLOP_LINE}`,
      });
      continue;
    }

    // Default: activity_cutout (exact 0–100% mix honoring 0% strictly + 100% unique visual signature per page!)
    const bp = pageBlueprints[i];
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

    if (lastTitles.has(candidateTitle.toLowerCase())) repeatedFromLastBook++;
    usedThisBookTitles.add(candidateTitle.toLowerCase());
    usedThisBookSubjects.push(`${basePair.theme.id}:${basePair.subject}`);

    const cleanSubject = candidateTitle.replace(/^[^:]+:\s*/, '');
    const vis = pickUniqueVisual(i, basePair.composition, basePair.emotion);
    pages.push({
      index: i + 1,
      role: 'interior',
      activityType: bp.activityType,
      badgeLabel: bp.badgeLabel,
      title: candidateTitle,
      caption: bp.formatCaption(cleanSubject, verse?.ref),
      themeLabel: basePair.theme.label,
      subject: basePair.subject,
      verseRef: verse?.ref,
      verseTheme: verse?.theme,
      isTearOut: bp.isTearOut,
      prompt: bp.formatInstruction({
        subject: cleanSubject,
        setting: basePair.setting,
        ageLabel,
        sizeLabel,
        styleRule,
        emotion: vis.emotion,
        composition: vis.angle,
        borderFrame: vis.borderFrame,
        accent: vis.accent,
        puzzleVariant: vis.puzzleVariant,
        verse,
      }),
    });
  }

  const coverThemeLabel =
    opts.themeId === 'mixed_all'
      ? 'Mixed Inspiring Worlds (Faith, Planners, Animals, Space, Ocean & More)'
      : selectedThemes[0]?.label ?? 'Book Niche';
  const coverTitle = opts.bookTitle.trim() || opts.config.title || 'My Published Book';
  const coverWrapW = opts.metrics.coverWrapWidth.toFixed(3);
  const coverWrapH = opts.metrics.coverWrapHeight.toFixed(3);

  const countByLabel = new Map<string, number>();
  for (const p of pages) {
    countByLabel.set(p.badgeLabel, (countByLabel.get(p.badgeLabel) ?? 0) + 1);
  }
  const activeCountsSummary = Array.from(countByLabel.entries())
    .map(([label, n]) => `${n} ${label}`)
    .join(' · ');

  const hasRegularCutouts = pages.some((p) => p.activityType === 'cutout');
  const hasCutAndColor = pages.some((p) => p.activityType === 'cutout_and_color');
  const hasColoring = pages.some((p) => p.activityType === 'coloring');
  const hasActivities = pages.some((p) => p.activityType === 'activity');

  const coverElements: string[] = [];
  if (opts.themeId === 'angels_heaven' && !isLearningMode) {
    coverElements.push('graceful heirloom-painted guardian angels with natural soft feathers, warm gentle sunrise clouds, blooming olive sprigs, and reverent golden-hour stillness');
  } else if (opts.themeId === 'holy_nature' && !isLearningMode) {
    coverElements.push('peaceful sunlit mountain river, ancient cedar branches, delicate white lilies in morning dew, soaring dove, and calm hand-painted creation majesty');
  } else if (opts.themeId === 'jesus_faith' && !isLearningMode) {
    coverElements.push('warm authentic storybook-painted scene of natural olive branches, calm golden morning light, peaceful white dove, wildflowers, and welcoming heirloom warmth');
  } else if (bookMode === 'event_planner') {
    coverElements.push('elegant minimalist floral framing, fine linen ribbon accents, clean modern editorial geometry, and refined boutique stationer styling');
  } else if (bookMode === 'kids_learning_book') {
    coverElements.push('charming hand-painted colorful shapes, friendly numbers and alphabet blocks, crisp pencils, globes, magnifying glasses, and joyful learning motifs');
  } else if (bookMode === 'adult_learning_book') {
    coverElements.push('sleek modern editorial geometry, crisp study notebooks, architectural grids, subtle botanical ink lines, and clean executive workbook elegance');
  } else {
    if (hasRegularCutouts) coverElements.push('cheerful hand-cut paper crafts');
    if (hasCutAndColor) coverElements.push('playful color-and-cut keepsake badges and craft standees');
    if (hasColoring) coverElements.push('vibrant wooden crayons and welcoming coloring art');
    if (hasActivities) coverElements.push('playful puzzle paths and tracing motifs');
    if (hasRegularCutouts || hasCutAndColor) coverElements.push('kid-safe craft scissors icon');
    if (coverElements.length === 0) coverElements.push('joyful welcoming hand-painted story artwork tailored to the theme');
  }
  const coverElementsText = coverElements.join(', ');

  const coverFront: GeneratedPromptPage = {
    index: 0,
    role: 'front_cover',
    activityType: 'cover',
    badgeLabel: 'FRONT COVER',
    title: `${coverTitle} — Front Cover`,
    caption: 'Placed as the Front panel of your KDP Cover Wrap (full bleed, NO cut line).',
    themeLabel: coverThemeLabel,
    subject: 'Vibrant Front Cover Artwork',
    isTearOut: false,
    prompt: `GOAL: Paint 1 bestselling, human-crafted AMAZON KDP FRONT COVER ILLUSTRATION for "${coverTitle}" (${coverThemeLabel}). Mode: ${PROMPT_BOOK_MODES[bookMode].label}. Audience: ${ageLabel}. SCENE & EMOTION: Show ${coverElementsText} evoking immediate trust, warmth, and gift-worthy shelf appeal. ART & CRAFT STANDARD: Authentic traditional hand-painted editorial illustration (subtle paper grain, rich natural harmonious palette, believable human warmth and proportions — zero plastic AI look). LAYOUT: Clean balanced composition with generous quiet upper third space for title placement. Full-bleed panel size: ${(opts.metrics.trimWidth + opts.metrics.coverBleedOrWrap).toFixed(3)}" × ${coverWrapH}" at 300 DPI. ${ANTI_AI_SLOP_LINE} NO text baked in, NO barcode.`,
  };

  const coverBack: GeneratedPromptPage = {
    index: 0,
    role: 'back_cover',
    activityType: 'cover',
    badgeLabel: 'BACK COVER',
    title: `${coverTitle} — Back Cover`,
    caption: 'Placed as the Back panel of your KDP Cover Wrap (exact 2.0×1.2" barcode space).',
    themeLabel: coverThemeLabel,
    subject: 'Coordinating Back Cover Artwork',
    isTearOut: false,
    prompt: `GOAL: Paint 1 matching full-color AMAZON KDP BACK COVER BACKGROUND for "${coverTitle}" (${coverThemeLabel}). ART & CRAFT STANDARD: Seamless authentic hand-painted editorial texture matching the front cover palette and calm warmth. KDP BARCODE RESERVE: Keep lower-right corner (2.0" × 1.2", 0.25" from spine/hinge & bottom edge) completely calm and uncluttered for Amazon KDP's ISBN barcode. Full-bleed panel size: ${(opts.metrics.trimWidth + opts.metrics.coverBleedOrWrap).toFixed(3)}" × ${coverWrapH}" (Full wrap: ${coverWrapW}" × ${coverWrapH}"). ${ANTI_AI_SLOP_LINE} NO text baked in, NO barcode drawn.`,
  };

  const uniqueVerseCount = usedVerseRefs.size;
  const masterLines: string[] = [
    `# MASTER BOOK GENERATION PROMPT — ${coverTitle.toUpperCase()}`,
    `Mode: ${PROMPT_BOOK_MODES[bookMode].label}`,
    `Book Format: Amazon KDP ${opts.config.binding.toUpperCase()} · ${opts.metrics.trimWidth}×${opts.metrics.trimHeight}" (${opts.config.hasBleed ? 'Bleed ON' : 'No Bleed'})`,
    `Interior Safe/Cutout Target: ${sizeLabel} · 300 DPI`,
    `Cover Wrap Target: ${coverWrapW}" × ${coverWrapH}" (Spine: ${opts.metrics.spineWidth.toFixed(3)}")`,
    `Total Plan: Front Cover + Back Cover + ${safeCount} Unique Interior Pages (${activeCountsSummary})`,
    uniqueVerseCount > 0
      ? `Unique Bible Verses Assigned: ${uniqueVerseCount} (ZERO duplicates inside this pack)`
      : learningUniverseCount
      ? `Learning Universe Pool: ${formatCombinationCount(learningUniverseCount)} unique combinations`
      : `Theme: ${coverThemeLabel}`,
    `Age Range: ${ageLabel}`,
    `Art Style: ${ART_STYLES[opts.artStyle].label}`,
    `Uniqueness Seed: ${seed} · Repeats vs. Previous Book: ${repeatedFromLastBook}`,
    ``,
    `## IMPORTANT FORMATTING & ANTI-AI-SLOP RULES (APPLY TO EVERY PAGE)`,
    `- Keep ALL text, artwork, captions, and planner lines strictly above the bottom 0.34" page-number reserve.`,
    `- Authentic human-crafted art & genuine human emotion ONLY — zero glossy plastic CGI, zero uncanny faces/warped hands, zero magic/holiday motifs.`,
    `- Every coloring page uses a UNIQUE camera angle, border frame, and micro-detail accent — no two pages may ever look the same.`,
    `- Generate Front Cover & Back Cover in full rich traditional-art color (NO baked-in text, NO barcode).`,
    bookMode === 'activity_cutout' && !hasRegularCutouts
      ? `- ZERO regular cutout-only pages requested — strictly follow each page's exact activity label (${activeCountsSummary}).`
      : `- Strictly follow each page's exact label (${activeCountsSummary}).`,
    `- DO NOT draw vertical page-edge scissor/perforation lines (FolioPress adds vector cut lines automatically ONLY where needed).`,
    `- Every title, scene, visual framing, and Bible verse (when included) must be completely unique.`,
    ``,
    `## COVER PAGES`,
    `[FRONT COVER] ${coverFront.title}`,
    coverFront.prompt,
    ``,
    `[BACK COVER] ${coverBack.title}`,
    coverBack.prompt,
    ``,
    `## INTERIOR PAGES (${safeCount} UNIQUE PAGES — ${activeCountsSummary})`,
  ];

  for (const p of pages) {
    masterLines.push(``, `[Page ${p.index} · ${p.badgeLabel} · ${p.themeLabel}${p.verseRef ? ` · ${p.verseRef}` : ''}] ${p.title}`);
    masterLines.push(`Caption: ${p.caption}`);
    masterLines.push(`Prompt: ${p.prompt}`);
  }

  return {
    id: `pack-${now}-${seed.toString(36).slice(0, 5)}`,
    seed,
    createdAt: now,
    bookTitle: coverTitle,
    themeId: opts.themeId,
    bookMode,
    artStyle: opts.artStyle,
    ageBand: opts.ageBand,
    interiorCount: safeCount,
    repeatedFromLastBook,
    uniqueVerseCount,
    learningUniverseCount,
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
    `Mode: ${PROMPT_BOOK_MODES[pack.bookMode].label} · Style: ${ART_STYLES[pack.artStyle].label} · 300 DPI`,
    ``,
  ];
  for (const p of slice) {
    lines.push(`[Page ${p.index} · ${p.badgeLabel}${p.verseRef ? ` · ${p.verseRef}` : ''}] ${p.title}`);
    lines.push(`Prompt: ${p.prompt}`, ``);
  }
  return lines.join('\n');
}

export function buildTitlesListText(pack: PromptPackResult): string {
  return [
    `[FRONT COVER] ${pack.coverFront.title}`,
    `[BACK COVER] ${pack.coverBack.title}`,
    ...pack.pages.map(
      (p) => `${String(p.index).padStart(3, '0')}. [${p.badgeLabel}] ${p.title}${p.verseRef ? ` (${p.verseRef})` : ''}`
    ),
  ].join('\n');
}
