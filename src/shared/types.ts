export const CAUSES = ["wear", "damage", "maintenance"] as const;
export type Cause = (typeof CAUSES)[number];

export const CAUSE_NAME: Record<Cause, string> = {
  wear: "Normal wear",
  damage: "Damage",
  maintenance: "Maintenance",
};

/** The brief's own definitions. The AI and the person labelling both see these words. */
export const CAUSE_MEANS: Record<Cause, string> = {
  wear: "From everyday use or age.",
  damage: "Caused by the tenant beyond everyday use.",
  maintenance: "Something the landlord needs to fix.",
};

export const RATING_NAME: Record<number, string> = {
  5: "Excellent",
  4: "Good",
  3: "Fair",
  2: "Poor",
  1: "Unsafe",
};

/** How strongly each explanation is held. Always sums to 1. */
export type Belief = Record<Cause, number>;

export type Visit = {
  rating: number | null;
  note: string;
  photo: string | null;
};

export type Item = {
  id: string;
  room: string;
  name: string;
  age: string;
  moveIn: Visit;
  /** null until somebody has recorded this item at move-out. */
  moveOut: Visit | null;
};

/** What the two records say, worked out by plain code. No AI here. */
export type Change =
  | "waiting" // move-out not recorded yet
  | "same"
  | "better"
  | "worse"
  | "note-only" // same rating, but the move-out note describes something new
  | "cant-compare";

export type SourceName =
  | "move-in rating"
  | "move-in note"
  | "move-out rating"
  | "move-out note"
  | "age"
  | "photos"
  | "answer";

export type Evidence = {
  source: SourceName;
  /** Copied word for word from the source, and checked by code. */
  quote: string;
  point: string;
};

export type CauseCase = {
  cause: Cause;
  support: number; // 0 to 100, before the three are compared
  for: Evidence | null;
  against: Evidence | null;
};

export type Option = {
  text: string;
  /** How likely this answer would be if each cause were the true one. */
  likelihood: Belief;
};

export type Question = {
  text: string;
  why: string;
  options: Option[];
};

export type PhotoRead = {
  before: string;
  after: string;
  /** Does what the photos show fit the written note? */
  fitsNote: "yes" | "no" | "cannot tell";
  check: string;
};

export type Rejected = { cause: Cause; source: string; quote: string; reason: string };

export type Assessment = {
  /** Hash of the inputs. If they change, the assessment is out of date. */
  key: string;
  reason: string;
  prior: Belief;
  belief: Belief;
  cases: CauseCase[];
  question: Question | null;
  answered: string | null;
  photos: PhotoRead | null;
  /** Quotes the AI gave that are not in the record. Dropped, but kept here to show. */
  rejected: Rejected[];
  model: string;
};

export type Decision = {
  label: Cause;
  /** What the tool suggested at that moment, so a correction stays visible. */
  suggested: Cause | null;
  comment: string;
};

export type Inspection = {
  unit: string;
  movedIn: string;
  movedOut: string;
  items: Item[];
  assessments: Record<string, Assessment>;
  decisions: Record<string, Decision>;
};

/** Everything the screens need. The server sends it again whenever something changes. */
export type State = {
  inspection: Inspection | null;
  /** Items whose move-out line can be copied from the loaded file, for a quick demo. */
  onSheet: string[];
  /** Items the AI is looking at right now. */
  busy: string[];
  /** Items the AI could not look at, and why. */
  problems: Record<string, string>;
  /** False until there is an API key. The app then says so and suggests nothing. */
  ai: boolean;
};

/** One line of the test: what the tool said before anybody answered its question. */
export type TestCase = {
  id: string;
  /** The sample's own notes, the same facts in other words, or a photo with no note. */
  set: "sheet" | "reworded" | "photo";
  /** The item whose reference label applies. */
  of: string;
  name: string;
  shown: string;
  first: Cause;
  second: Cause;
  clear: boolean;
  question: string | null;
  quotes: number;
  thrownOut: number;
  /** What a keyword rule says about the same note. Null for photos, which it can't read. */
  rule: Cause | null;
};

export type Trap = { name: string; expect: string; got: string; passed: boolean };
export type TestRun = { ranAt: string; model: string; cases: TestCase[]; failed: { id: string; why: string }[]; traps: Trap[] };
export type PersonLabel = { label: Cause | "cant-compare" | "none"; also: Cause[]; why: string };
export type PersonLabels = Record<string, PersonLabel>;
