import type { ByTarget, Product, Target } from "../types/index.ts";
import { TARGETS } from "../types/index.ts";

/** Words that look like milk but aren't, such as "cocoa butter" and "oat milk". */
const NOT_MILK = /\b(peanut|almond|cashew|nut|cocoa|cacao|shea|apple|seed|sunflower|soy|mango|kokum)\s+butters?\b|\b(coconut|almond|oat|soy|soya|rice|cashew|hemp|pea)\s*(milk|cream)\b|\bcream of (tartar|coconut|wheat)\b|\bbutter(nut|fly| beans?)\b|\bmilk thistle\b/g;
const FREE_FROM = /\b(peanut|milk|dairy|wheat|gluten|lactose)[- ]free\b|\b(no|without|free (of|from)) (added )?(peanuts?|milk|dairy|wheat|gluten|lactose)\b|\bnon-?dairy\b/g;
const WARNING = /\b(may (also )?contain|traces? of|(made|produced|processed|packaged|packed|manufactured) (in|on) (a |an |the |shared )?(facility|factory|equipment|line))/;
const FIND: ByTarget<RegExp> = {
  peanut: /\b(peanuts?|groundnuts?|arachis)\b/,
  milk: /\b(milk|buttermilk|cream|butter|butterfat|cheeses?|whey|caseins?|caseinates?|lactose|yogh?urt|ghee|curds?)\b/,
  wheat: /\b(wheat|wheatgerm|semolina|durum|farina|farro|spelt|bulgur|couscous|seitan|graham flour)\b/,
};
const TAG: ByTarget<string> = { peanut: "en:peanuts", milk: "en:milk", wheat: "en:wheat" };
export const byTarget = <T>(f: (t: Target) => T): ByTarget<T> => ({ peanut: f("peanut"), milk: f("milk"), wheat: f("wheat") });

const clean = (t: string) => t
  .replace(NOT_MILK, m => (/peanut/.test(m) ? " peanut " : /cream of wheat/.test(m) ? " wheat " : " "))
  .replace(FREE_FROM, " ");

/** Reads an ingredient list. "Contains" and "may contain" are kept apart. */
export function readIngredients(textIn: string, allergenTags: string[] = [], traceTags: string[] = []) {
  const text = textIn.toLowerCase().replace(/[_*]/g, "");
  const cut = text.search(WARNING);
  const main = clean(cut < 0 ? text : text.slice(0, cut)), warn = cut < 0 ? "" : clean(text.slice(cut));
  const contains = byTarget(t => allergenTags.includes(TAG[t]) || FIND[t].test(main));
  const mayContain = byTarget(t => !contains[t] && (traceTags.includes(TAG[t]) || FIND[t].test(warn)));
  return { contains, mayContain, glutenListed: !contains.wheat && allergenTags.includes("en:gluten") };
}

const pretty = (tag: string) => tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
const text = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function toProduct(code: string, p: Record<string, unknown>): Product {
  const ingredientsText = (text(p.ingredients_text_en) || text(p.ingredients_text)).slice(0, 4000);
  const allergens = list(p.allergens_tags), traces = list(p.traces_tags), image = text(p.image_front_small_url);
  return {
    source: "Open Food Facts", url: `https://world.openfoodfacts.org/product/${code}`, at: new Date().toISOString(), code,
    name: text(p.product_name_en) || text(p.product_name) || "Unnamed product", brand: text(p.brands).split(",")[0]!.trim(),
    image: /^https:\/\/images\.openfoodfacts\.org\//.test(image) ? image : undefined,
    ingredientsText, allergens: allergens.map(pretty), traces: traces.map(pretty),
    ...readIngredients(ingredientsText, allergens, traces), hasIngredientList: ingredientsText.length > 0 || allergens.length > 0,
  };
}
export const listTargets = (o?: Partial<ByTarget<boolean>>) => TARGETS.filter(t => o?.[t]);
