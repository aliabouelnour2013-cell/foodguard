/** The three ingredients FoodGuard looks for. */
export const TARGETS = ["peanut", "milk", "wheat"] as const;
export type Target = (typeof TARGETS)[number];
export type ByTarget<T> = Record<Target, T>;

export type Level = "high" | "medium" | "low";
export type Verdict = "likely" | "unlikely" | "unsure" | "untaught";

/* ---------- AI predictions ---------- */
export interface VisionResult {
  model: string;
  at: string;
  isFood: boolean;
  foods: { name: string; confidence: Level }[];
  ingredients: { name: string; confidence: Level; visible: boolean }[];
  targets: ByTarget<{ verdict: "likely" | "unlikely" | "unsure"; confidence: Level; why: string }>;
  note: string;
}
/** FoodGuard's own AI: compares with foods this user already saved. */
export interface MatchResult {
  at: string;
  kind: "photo" | "sensor";
  verdicts: ByTarget<Verdict>;
  /** How many of the closest foods contain it. Shows how strong the best guess is. Missing on old results. */
  votes?: ByTarget<number>;
  closest: string[];
  unfamiliar: boolean;
  known: number;
}

/* ---------- Food databases ---------- */
export interface Product {
  source: "Open Food Facts";
  url: string;
  at: string;
  code: string;
  name: string;
  brand: string;
  image?: string;
  ingredientsText: string;
  allergens: string[];
  traces: string[];
  contains: ByTarget<boolean>;
  mayContain: ByTarget<boolean>;
  glutenListed: boolean;
  hasIngredientList: boolean;
}
export interface NutritionFood {
  fdcId: number;
  name: string;
  brand?: string;
  type: string;
  serving?: string;
  ingredients?: string;
  /** per 100 g */
  nutrients: { name: string; amount: number; unit: string }[];
}
export interface NutritionResult { source: "USDA FoodData Central"; at: string; query: string; foods: NutritionFood[] }
export interface Recall { number: string; date: string; status: string; classification: string; firm: string; product: string; reason: string; codes?: string }
export interface RecallResult { source: "openFDA"; at: string; query: string; total: number; recalls: Recall[] }

/* ---------- Actual measurements ---------- */
export interface Scan { ir: number[]; dark: number[]; bias: number; clip: boolean[]; col?: number[]; colOff?: number; gain?: number; colFull?: boolean }
export interface LightReading { ir: number[]; col?: number[]; gain?: number; at: string; scans: number; leak: boolean }
export interface SmellReading { base: number[]; sample: number[]; tempC: number; humidity: number; at: string; warm: boolean }
export interface Measurement {
  device: string;
  light?: LightReading & { white: LightReading; empty: LightReading };
  smell?: SmellReading;
  /** Any other values the board sent, exactly as received. */
  other?: { key: string; value: number; unit?: string }[];
}

/* ---------- One experiment ---------- */
export type ExperimentKind = "test" | "teach" | "fresh" | "mold";
export interface Truth { contains?: Partial<ByTarget<boolean>>; moldSeen?: boolean }
export interface Experiment {
  id: string;
  createdAt: string;
  kind: ExperimentKind;
  food: string;
  category?: string;
  notes: string;
  /** small photo as a data URL, or a storage path once it is in the cloud */
  photo?: string;
  /** second photo: the prepared test sample */
  samplePhoto?: string;
  /** 512 numbers from the on-device AI, packed */
  photoVector?: string;
  vision?: VisionResult;
  photoMatch?: MatchResult;
  sensorMatch?: MatchResult;
  product?: Product;
  nutrition?: NutritionResult;
  recalls?: RecallResult;
  measured?: Measurement;
  daysOpen?: number;
  /** Typed in by the student after checking. Never filled in by the site. */
  truth: Truth;
}
export type Draft = Omit<Experiment, "id" | "createdAt">;

export interface ServiceStatus { vision: boolean; visionModel: string; usdaKey: boolean; fdaKey: boolean }
