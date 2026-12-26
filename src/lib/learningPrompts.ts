/**
 * Combinatorial Learning Prompt Universe (100,000,000+ Unique Combinations)
 *
 * Covers both Kids Learning and Adult Learning across Beginner, Intermediate,
 * and Advanced tiers (shapes, numbers, math, phonics, reading, science, logic,
 * coding, life skills, finance, engineering, statistics, writing, and more).
 *
 * Every combination is computed deterministically from orthogonal dimensions
 * so authors can generate fresh, non-repeating KDP workbook/learning prompts
 * indefinitely without storing 100M literal strings in memory.
 *
 * Strictly wholesome: zero magic motifs and zero holiday themes.
 */

export type LearningAudience = 'kids' | 'adults' | 'everyone';
export type LearningDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'all';

export interface LearningTopicEntry {
  audience: 'kids' | 'adults';
  level: 'beginner' | 'intermediate' | 'advanced';
  domain: string;
  topic: string;
}

export const LEARNING_DIFFICULTIES: Record<
  LearningDifficulty,
  { label: string; shortLabel: string; description: string }
> = {
  all: {
    label: 'All Levels (Beginner → Advanced)',
    shortLabel: 'All Levels',
    description: 'Progressive blend across Beginner foundations, Intermediate mastery, and Advanced challenges.',
  },
  beginner: {
    label: 'Beginner Foundations',
    shortLabel: 'Beginner',
    description: 'Clear first steps: shapes, colors, counting, tracing, basics, and confidence-building drills.',
  },
  intermediate: {
    label: 'Intermediate Mastery',
    shortLabel: 'Intermediate',
    description: 'Applied skills: fractions, reading comprehension, science, budgeting, writing, and structured practice.',
  },
  advanced: {
    label: 'Advanced Deep Dive',
    shortLabel: 'Advanced',
    description: 'High-rigor problems: pre-algebra, coding logic, calculus, statistics, systems thinking, and case studies.',
  },
};

export const LEARNING_TOPICS: LearningTopicEntry[] = [
  // ---- KIDS: BEGINNER ----
  { audience: 'kids', level: 'beginner', domain: 'Shapes & Geometry', topic: 'Circle, Square & Triangle Matching' },
  { audience: 'kids', level: 'beginner', domain: 'Shapes & Geometry', topic: 'Oval, Rectangle & Diamond Tracing' },
  { audience: 'kids', level: 'beginner', domain: 'Shapes & Geometry', topic: 'Pentagon, Hexagon & Star Recognition' },
  { audience: 'kids', level: 'beginner', domain: 'Shapes & Geometry', topic: '3D Shapes: Cube, Sphere & Cone Hunt' },
  { audience: 'kids', level: 'beginner', domain: 'Shapes & Geometry', topic: 'Big vs Small Size Sorting' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'Counting Objects from 1 to 10' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'Numbers 1 to 20 Tracing Path' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'Number Dots & Ten-Frame Matching' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'Missing Number Stepping Stones' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'More, Less & Equal Comparisons' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'Simple Picture Addition Within 5' },
  { audience: 'kids', level: 'beginner', domain: 'Early Math', topic: 'AB & AAB Repeating Pattern Strips' },
  { audience: 'kids', level: 'beginner', domain: 'Colors & Visuals', topic: 'Primary Colors Red, Yellow & Blue' },
  { audience: 'kids', level: 'beginner', domain: 'Colors & Visuals', topic: 'Color Mixing Discovery Chart' },
  { audience: 'kids', level: 'beginner', domain: 'Colors & Visuals', topic: 'Matching Shadows & Silhouettes' },
  { audience: 'kids', level: 'beginner', domain: 'Alphabet & Phonics', topic: 'Uppercase & Lowercase Letter Pairs' },
  { audience: 'kids', level: 'beginner', domain: 'Alphabet & Phonics', topic: 'Beginning Letter Sound Circles' },
  { audience: 'kids', level: 'beginner', domain: 'Alphabet & Phonics', topic: 'Short Vowel CVC Word Builders' },
  { audience: 'kids', level: 'beginner', domain: 'Alphabet & Phonics', topic: 'Rhyming Picture Pairs Line Match' },
  { audience: 'kids', level: 'beginner', domain: 'Alphabet & Phonics', topic: 'Pre-Writing Zigzag & Wave Tracing' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Left & Right Hand Direction Practice' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Days of the Week Ordering Wheel' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Weather Observations & Clothing Match' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Five Senses Sorting Discovery' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Morning & Bedtime Sequence Steps' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Coin Names: Penny, Nickel, Dime, Quarter' },
  { audience: 'kids', level: 'beginner', domain: 'Everyday Life', topic: 'Analog Clock Hour-Hand Introduction' },
  { audience: 'kids', level: 'beginner', domain: 'Science & Nature', topic: 'Living vs Non-Living Things Sort' },
  { audience: 'kids', level: 'beginner', domain: 'Science & Nature', topic: 'Plant Parts: Root, Stem, Leaf & Flower' },
  { audience: 'kids', level: 'beginner', domain: 'Science & Nature', topic: 'Animal Habitats: Forest, Ocean & Farm' },

  // ---- KIDS: INTERMEDIATE ----
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Two-Digit Addition with Regrouping' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Subtraction Borrowing Step Ladder' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Times Tables Visual Array Builder' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Division Equal Groups Sharing Grid' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Fractions on Number Lines & Pies' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Decimals & Money Word Problems' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Perimeter & Area Grid Blueprints' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Symmetry Lines & Mirror Drawing' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Telling Time to the Nearest 5 Minutes' },
  { audience: 'kids', level: 'intermediate', domain: 'Math Mastery', topic: 'Reading Bar Graphs & Pictographs' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Main Idea & Supporting Details Map' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Context Clues Vocabulary Detective' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Parts of Speech Color-Code Sort' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Punctuation & Sentence Fix-It Clinic' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Cause & Effect Story Flow Chart' },
  { audience: 'kids', level: 'intermediate', domain: 'Reading & Writing', topic: 'Paragraph Sandwich Writing Planner' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'Water Cycle Stages Diagram & Labels' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'Food Chains & Producers vs Consumers' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'States of Matter: Solid, Liquid, Gas' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'Simple Machines: Lever, Pulley & Ramp' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'Solar System Orbit Order & Facts' },
  { audience: 'kids', level: 'intermediate', domain: 'Science & Logic', topic: 'Venn Diagram Compare & Contrast' },
  { audience: 'kids', level: 'intermediate', domain: 'Geography & History', topic: 'Compass Rose & Map Grid Coordinates' },
  { audience: 'kids', level: 'intermediate', domain: 'Geography & History', topic: 'Continents, Oceans & Landforms Map' },
  { audience: 'kids', level: 'intermediate', domain: 'Character & Faith', topic: 'Kindness & Responsibility Choices Grid' },

  // ---- KIDS: ADVANCED ----
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Order of Operations PEMDAS Challenges' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Solving One-Step & Two-Step Equations' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Ratios, Proportions & Unit Rates' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Percentages, Discounts & Savings Math' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Angles, Triangles & Protractor Practice' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Volume & Surface Area of 3D Prisms' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Coordinate Plane Quadrant Plotting' },
  { audience: 'kids', level: 'advanced', domain: 'Pre-Algebra & Geometry', topic: 'Mean, Median, Mode & Range Analysis' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Algorithm Flowchart Step Sequencing' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'If-Else Conditional Logic Puzzles' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Loop Counting & Pattern Compression' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Binary Numbers 0–31 Decoder Grid' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Scientific Method Hypothesis Lab Sheet' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Electric Circuits & Conductors Quiz' },
  { audience: 'kids', level: 'advanced', domain: 'STEM & Coding Logic', topic: 'Bridge Engineering Load-Balance Sketch' },
  { audience: 'kids', level: 'advanced', domain: 'Critical Thinking', topic: 'Deductive Logic Matrix Clue Grid' },
  { audience: 'kids', level: 'advanced', domain: 'Critical Thinking', topic: 'Fact vs Opinion Evidence Evaluator' },
  { audience: 'kids', level: 'advanced', domain: 'Critical Thinking', topic: 'Persuasive Essay Claim & Counterclaim' },
  { audience: 'kids', level: 'advanced', domain: 'Critical Thinking', topic: 'Primary Source History Analysis Sheet' },
  { audience: 'kids', level: 'advanced', domain: 'Critical Thinking', topic: 'Kids Entrepreneur Budget & Profit Plan' },

  // ---- ADULTS: BEGINNER ----
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Monthly Household Budget Basics' },
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Percentages for Tips, Tax & Sales' },
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Tracking Fixed vs Variable Expenses' },
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Emergency Fund Starter Step Plan' },
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Unit Pricing at the Grocery Store' },
  { audience: 'adults', level: 'beginner', domain: 'Everyday Math & Finance', topic: 'Reading a Pay Stub & Deductions' },
  { audience: 'adults', level: 'beginner', domain: 'Practical Literacy', topic: 'Clear Email & Message Writing Drill' },
  { audience: 'adults', level: 'beginner', domain: 'Practical Literacy', topic: 'Grammar Essentials: Commas & Verbs' },
  { audience: 'adults', level: 'beginner', domain: 'Practical Literacy', topic: 'Reading Comprehension Summary Sheet' },
  { audience: 'adults', level: 'beginner', domain: 'Practical Literacy', topic: 'Vocabulary Building Through Context' },
  { audience: 'adults', level: 'beginner', domain: 'Life & Digital Skills', topic: 'Weekly Time-Blocking & Priority Reset' },
  { audience: 'adults', level: 'beginner', domain: 'Life & Digital Skills', topic: 'Kitchen Measurement & Conversion Chart' },
  { audience: 'adults', level: 'beginner', domain: 'Life & Digital Skills', topic: 'Password Hygiene & Online Safety Check' },
  { audience: 'adults', level: 'beginner', domain: 'Life & Digital Skills', topic: 'Basic Spreadsheet Rows & SUM Formulas' },
  { audience: 'adults', level: 'beginner', domain: 'Life & Digital Skills', topic: 'Goal Setting with Simple Daily Habits' },
  { audience: 'adults', level: 'beginner', domain: 'Study & Language', topic: 'Active Recall Flashcard Builder Sheet' },
  { audience: 'adults', level: 'beginner', domain: 'Study & Language', topic: 'Spanish Everyday Greetings & Phrases' },
  { audience: 'adults', level: 'beginner', domain: 'Study & Language', topic: 'French Essential Travel Vocabulary' },
  { audience: 'adults', level: 'beginner', domain: 'Study & Language', topic: 'Note-Taking with Cornell Page Layout' },
  { audience: 'adults', level: 'beginner', domain: 'Personal Growth', topic: 'Active Listening & Clear Boundaries' },

  // ---- ADULTS: INTERMEDIATE ----
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Compound Interest & Retirement Math' },
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Break-Even & Profit Margin Analysis' },
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Debt Snowball vs Avalanche Planner' },
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Small Business Cash Flow Forecast' },
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Pricing Strategy & Value Ladder Grid' },
  { audience: 'adults', level: 'intermediate', domain: 'Business & Finance', topic: 'Negotiation Prep & BATNA Worksheet' },
  { audience: 'adults', level: 'intermediate', domain: 'Data & Technical Skills', topic: 'Spreadsheet Pivot Tables & Lookups' },
  { audience: 'adults', level: 'intermediate', domain: 'Data & Technical Skills', topic: 'SQL Query Basics: SELECT, WHERE, JOIN' },
  { audience: 'adults', level: 'intermediate', domain: 'Data & Technical Skills', topic: 'Reading Charts Without Being Misled' },
  { audience: 'adults', level: 'intermediate', domain: 'Data & Technical Skills', topic: 'Project Milestone & Risk Register Grid' },
  { audience: 'adults', level: 'intermediate', domain: 'Writing & Speaking', topic: 'Persuasive Story Arc & Hook Blueprint' },
  { audience: 'adults', level: 'intermediate', domain: 'Writing & Speaking', topic: 'Copywriting Headline & Benefit Matrix' },
  { audience: 'adults', level: 'intermediate', domain: 'Writing & Speaking', topic: 'Public Speaking Outline & Timing Sheet' },
  { audience: 'adults', level: 'intermediate', domain: 'Writing & Speaking', topic: 'Editing for Clarity & Active Voice' },
  { audience: 'adults', level: 'intermediate', domain: 'Science & Health', topic: 'Reading Nutrition Labels & Macros' },
  { audience: 'adults', level: 'intermediate', domain: 'Science & Health', topic: 'Sleep Hygiene & Energy Audit Tracker' },
  { audience: 'adults', level: 'intermediate', domain: 'Science & Health', topic: 'Evidence-Based Habit Loop Redesign' },
  { audience: 'adults', level: 'intermediate', domain: 'Faith & Humanities', topic: 'Inductive Bible Study Observation Sheet' },
  { audience: 'adults', level: 'intermediate', domain: 'Faith & Humanities', topic: 'World History Cause & Effect Timeline' },
  { audience: 'adults', level: 'intermediate', domain: 'Leadership', topic: 'Delegation & Team Feedback Framework' },

  // ---- ADULTS: ADVANCED ----
  { audience: 'adults', level: 'advanced', domain: 'Higher Math & Statistics', topic: 'Derivatives & Rate-of-Change Intuition' },
  { audience: 'adults', level: 'advanced', domain: 'Higher Math & Statistics', topic: 'Linear Algebra Vectors & Matrices Map' },
  { audience: 'adults', level: 'advanced', domain: 'Higher Math & Statistics', topic: 'Bayesian Reasoning & Base-Rate Drills' },
  { audience: 'adults', level: 'advanced', domain: 'Higher Math & Statistics', topic: 'Hypothesis Testing & P-Value Pitfalls' },
  { audience: 'adults', level: 'advanced', domain: 'Higher Math & Statistics', topic: 'Regression Models & Correlation Limits' },
  { audience: 'adults', level: 'advanced', domain: 'Systems & Engineering', topic: 'Feedback Loops & Systems Thinking Map' },
  { audience: 'adults', level: 'advanced', domain: 'Systems & Engineering', topic: 'Bottleneck Diagnosis & Queue Theory' },
  { audience: 'adults', level: 'advanced', domain: 'Systems & Engineering', topic: 'Software Architecture Tradeoff Matrix' },
  { audience: 'adults', level: 'advanced', domain: 'Systems & Engineering', topic: 'Algorithm Time & Space Complexity Grid' },
  { audience: 'adults', level: 'advanced', domain: 'Systems & Engineering', topic: 'Failure Mode & Reliability Analysis' },
  { audience: 'adults', level: 'advanced', domain: 'Economics & Strategy', topic: 'Microeconomics Supply, Demand & Elasticity' },
  { audience: 'adults', level: 'advanced', domain: 'Economics & Strategy', topic: 'Macroeconomic Cycles & Policy Signals' },
  { audience: 'adults', level: 'advanced', domain: 'Economics & Strategy', topic: 'Game Theory Payoff Matrix Scenarios' },
  { audience: 'adults', level: 'advanced', domain: 'Economics & Strategy', topic: 'Capital Allocation & DCF Valuation' },
  { audience: 'adults', level: 'advanced', domain: 'Economics & Strategy', topic: 'Competitive Moat & Market Positioning' },
  { audience: 'adults', level: 'advanced', domain: 'Logic & Research', topic: 'Formal Logic Syllogisms & Truth Tables' },
  { audience: 'adults', level: 'advanced', domain: 'Logic & Research', topic: 'Cognitive Bias & Decision Audit Sheet' },
  { audience: 'adults', level: 'advanced', domain: 'Logic & Research', topic: 'Academic Paper Synthesis Matrix' },
  { audience: 'adults', level: 'advanced', domain: 'Logic & Research', topic: 'First-Principles Problem Deconstruction' },
  { audience: 'adults', level: 'advanced', domain: 'Logic & Research', topic: 'Ethical Dilemma Multi-Lens Evaluation' },
];

export const LEARNING_MECHANICS: string[] = [
  'Visual Tracing & Guided Copy',
  'Step-by-Step Worked Example + Practice',
  'Spot-the-Mistake Error Clinic',
  'Match-and-Connect Column Puzzle',
  'Fill-in-the-Blank Progressive Ladder',
  'Compare & Contrast Two-Column Chart',
  'Draw-and-Label Blueprint Exercise',
  'Real-World Story Scenario Problem',
  'Timed 5-Minute Mastery Sprint',
  'Cut-and-Sort Classification Cards',
  'Teach-It-Back Summary Box',
  'Concept Map & Branching Tree',
  'True/False with Proof Line',
  'Multiple-Choice Reasoning Check',
  'Build-Your-Own Example Prompt',
  'Active Recall Self-Quiz Grid',
  'Spaced Review Checkpoint Sheet',
  'Visual Diagram Annotation Page',
  'Before & After Correction Drill',
  'Challenge Bonus Extension Corner',
  'Color-by-Rule Logic Key',
  'Checklist Verification Walkthrough',
  'Cornell Note + Key Question Margin',
  'Mini Case Study & Decision Log',
  'Hands-On Home/Desk Lab Activity',
  'Quick-Reference Cheat Sheet Poster',
  'Pattern Discovery Sequence Strip',
  'Peer or Family Discussion Prompts',
  'Error-Prevention Pre-Flight Card',
  'Mastery Tracker & Confidence Scale',
];

export const LEARNING_CONTEXTS: string[] = [
  'home kitchen & meal prep', 'local neighborhood market', 'school classroom & backpack',
  'sunny backyard garden', 'public library desk', 'community sports field',
  'family road trip map', 'woodshop & craft table', 'music practice room',
  'science lab notebook', 'farmstand & orchard', 'city bus & transit map',
  'ocean tidepool discovery', 'mountain hiking trail', 'night-sky observatory',
  'bakery counter math', 'hardware store builder kit', 'art studio palette',
  'small business storefront', 'nonprofit volunteer event', 'medical checkup basics',
  'airport travel timetable', 'rainy-day board game table', 'botanical greenhouse',
  'weather station logbook', 'recycling & eco-sorting center', 'workshop blueprint desk',
  'history museum exhibit', 'quiet morning study nook', 'church community fellowship',
];

export const LEARNING_SCAFFOLDS: string[] = [
  'ultra-clean large open areas with thick visual cues',
  'color-ready black-and-white line boxes with wide writing rows',
  'dotted starter hints fading into blank independent lines',
  'compact 3-tier ladder (Warm-Up → Core → Stretch Challenge)',
  'two-column layout pairing visual example on left and practice on right',
  'structured hairline grid with numbered step badges',
  'side-margin hint box plus bottom self-check rubric',
  'printable flashcard grid with clean interior spacing',
  'Cornell-style cue column, main note box, and 2-line takeaway footer',
  'big visual icon callouts with minimal reading clutter',
  'worked solution walkthrough followed by 4 independent drills',
  'clean scorecard header showing Date, Score, and Next Review Day',
  'split visual diagram frame plus blank labeling callout arrows',
  'progressive faded-scaffolding worksheet (We Do → You Do)',
  'minimalist editorial layout with generous whitespace for focus',
  'check-box reflection strip and mini goal tracker along the side',
];

export const LEARNING_TWISTS: string[] = [
  'include one subtle trick question to train careful reading',
  'pair an easy win question first to spark momentum',
  'end with a creative real-life challenge question',
  'include a compact mini answer key upside-down in the bottom corner above 0.34"',
  'encourage sketching a quick diagram beside the final answer',
  'add a "Check Your Work" inverse verification box',
  'include a 1-sentence fun real-world fact linking to the concept',
  'ask the learner to explain why one common wrong answer fails',
  'offer a bonus sibling/partner challenge prompt',
  'add a visual progress bar with 5 milestone stars or checkboxes',
  'compare two valid strategies side by side',
  'prompt the learner to invent 1 brand-new problem using their own life',
  'highlight 3 key vocabulary words in crisp outlined callout pills',
  'integrate gentle mental-math or estimation before exact solving',
  'include a calm 60-second review reflection line',
  'cross-link the skill to a practical everyday decision',
  'keep stroke weight extra bold for effortless pencil or crayon grip',
  'format numbers and tables in crisp tabular alignment',
  'place a visual reminder rule box at the top right corner',
  'structure difficulty smoothly from confidence-builder to mastery',
];

export const LEARNING_VISUAL_MODES: string[] = [
  'crisp black-and-white printable workbook line art on pure #FFFFFF',
  'clean bold outline shapes designed for coloring and tracing',
  'minimalist modern textbook vector diagram with zero clutter',
  'friendly rounded educational worksheet illustrations',
  'high-contrast architectural grid and technical sketch clarity',
  'soft kawaii educational icons with clear black ink lines',
  'editorial academic workbook typography with 0.75pt hairline rules',
  'accessible large-print high-readability layout (16pt+ equivalents)',
  'dot-grid & graph-paper hybrid technical learning canvas',
  'classic pen-and-ink botanical & science field-guide style',
  'geometric blueprint framing with crisp tick marks and scales',
  'clean two-zone visual comparison card layout',
];

export const LEARNING_PACING_MODES: string[] = [
  'Day-by-Day Micro Lesson (5–10 min)',
  'Deep Focus Mastery Lab (20–30 min)',
  'Weekend Review & Integration Sheet',
  'Quick Warm-Up Bell-Ringer Page',
  'Diagnostic Pre-Check Benchmark',
  'Unit Capstone Project Blueprint',
  'Targeted Weak-Spot Booster Drill',
  'Spiral Cumulative Recall Page',
  'Visual Anchor Reference Page',
  'Applied Real-World Transfer Task',
  'Guided Discovery Inquiry Sheet',
  'Confidence-Building Practice Set',
  'Fluency Speed & Accuracy Sheet',
  'Creative Synthesis Studio Page',
  'Error-Analysis Clinic Sheet',
  'Self-Paced Independent Study Page',
];

/** Exact mathematically verified count of distinct combinations across active dimensions. */
export function getLearningCombinationCount(
  audience: LearningAudience = 'everyone',
  difficulty: LearningDifficulty = 'all'
): number {
  const matchingTopics = filterLearningTopics(audience, difficulty).length;
  return (
    matchingTopics *
    LEARNING_MECHANICS.length *
    LEARNING_CONTEXTS.length *
    LEARNING_SCAFFOLDS.length *
    LEARNING_TWISTS.length *
    LEARNING_VISUAL_MODES.length *
    LEARNING_PACING_MODES.length
  );
}

/** Human-readable format for massive combination counts (e.g., 1,244,160,000+). */
export function formatCombinationCount(count: number): string {
  return count.toLocaleString('en-US');
}

export function filterLearningTopics(
  audience: LearningAudience,
  difficulty: LearningDifficulty
): LearningTopicEntry[] {
  const filtered = LEARNING_TOPICS.filter((t) => {
    const audienceOk = audience === 'everyone' || t.audience === audience;
    const levelOk = difficulty === 'all' || t.level === difficulty;
    return audienceOk && levelOk;
  });
  return filtered.length > 0 ? filtered : LEARNING_TOPICS;
}

/** Deterministic integer mixing (splitmix-style) mapping any seed + index to a unique combination tuple. */
function hashMix(n: number): number {
  let x = (n | 0) + 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

export interface ComposedLearningPrompt {
  title: string;
  caption: string;
  badgeLabel: string;
  domain: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  audience: 'kids' | 'adults';
  prompt: string;
  comboId: string;
}

/**
 * Generates a unique structured learning prompt directly from the 100M+
 * combinatorial universe using deterministic coordinate indexing.
 */
export function composeLearningPrompt(opts: {
  seed: number;
  pageIndex: number; // 0-based
  audience: LearningAudience;
  difficulty: LearningDifficulty;
  sizeLabel: string;
  trimLabel: string;
}): ComposedLearningPrompt {
  const topics = filterLearningTopics(opts.audience, opts.difficulty);
  const h1 = hashMix(opts.seed ^ Math.imul(opts.pageIndex + 1, 2654435761));
  const h2 = hashMix(h1 + 1013904223);
  const h3 = hashMix(h2 + 1664525);
  const h4 = hashMix(h3 + 2246822519);

  // Cycle evenly through topics before repeating any topic on long books
  const topicOffset = h1 % topics.length;
  const entry = topics[(opts.pageIndex + topicOffset) % topics.length];
  const mechanic = LEARNING_MECHANICS[(h1 >>> 5) % LEARNING_MECHANICS.length];
  const context = LEARNING_CONTEXTS[h2 % LEARNING_CONTEXTS.length];
  const scaffold = LEARNING_SCAFFOLDS[(h2 >>> 7) % LEARNING_SCAFFOLDS.length];
  const twist = LEARNING_TWISTS[h3 % LEARNING_TWISTS.length];
  const visual = LEARNING_VISUAL_MODES[(h3 >>> 8) % LEARNING_VISUAL_MODES.length];
  const pacing = LEARNING_PACING_MODES[h4 % LEARNING_PACING_MODES.length];

  const levelBadge = entry.level.toUpperCase();
  const audLabel = entry.audience === 'kids' ? 'Kids' : 'Adult';
  const title = `${entry.topic} — ${mechanic}`;
  const comboId = `${entry.audience[0].toUpperCase()}${entry.level[0].toUpperCase()}-${(h4 % 999999999).toString(36).toUpperCase().padStart(6, '0')}`;

  return {
    title,
    caption: `${audLabel} · ${entry.domain} · ${levelBadge} · ${pacing}`,
    badgeLabel: `${levelBadge} LEARN`,
    domain: entry.domain,
    level: entry.level,
    audience: entry.audience,
    comboId,
    prompt: `GOAL: Create 1 crystal-clear, human-crafted printable KDP ${audLabel.toUpperCase()} LEARNING PAGE (${levelBadge} — ${entry.domain}) titled "${entry.topic}". FORMAT: ${mechanic} (${pacing}). REAL-WORLD CONNECTION: Ground in ${context} so learners immediately feel why this skill matters in daily life. LAYOUT SCAFFOLD: ${scaffold}. VISUAL STYLE: ${visual} (authentic boutique workbook clarity — crisp natural spacing, zero cluttered fake clipart). INSTRUCTIONAL UPGRADE: ${twist}. KDP PRINT SPECS: Fit ALL content, lines, diagrams, and optional mini answer key strictly inside ${opts.sizeLabel} (${opts.trimLabel}), 300 DPI, pure #FFFFFF background, leaving at least 0.34" clear above bottom page number. STRICTLY DO NOT INCLUDE: watermarks, glossy AI CGI graphics, blurry tiny text, garbled lettering, magic motifs, or holiday themes. [Universe ID: ${comboId}]`,
  };
}
