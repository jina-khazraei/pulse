import type { FoodItem } from './types';

// Open Food Facts is a free, open database of packaged foods.
// Their API asks for a User-Agent in the form "AppName/Version (contact)".
// Put your contact email in EXPO_PUBLIC_OFF_CONTACT in your .env file.
const contact = process.env.EXPO_PUBLIC_OFF_CONTACT;
const USER_AGENT = contact ? `Pulse/1.0 (${contact})` : 'Pulse/1.0';
const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };

const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity';

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function toFood(p: OffProduct): FoodItem | null {
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g']) kcal = num(n['energy_100g']) / 4.184; // kJ → kcal
  const name = (p.product_name || p.product_name_en || '').trim();
  if (!name || !kcal) return null;
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0];
  const servingG = num(p.serving_quantity);
  return {
    name,
    brand: brand?.trim() || null,
    barcode: p.code ?? null,
    kcal100: Math.round(kcal),
    protein100: num(n['proteins_100g']),
    carbs100: num(n['carbohydrates_100g']),
    fat100: num(n['fat_100g']),
    servingG: servingG || null,
    servingLabel: p.serving_size ?? null,
    source: 'openfoodfacts',
  };
}

/** Look up a packaged product by its barcode. Returns null if not found. */
export async function lookupBarcode(barcode: string): Promise<FoodItem | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const res = await fetch(url, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Food database error (${res.status})`);
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  return toFood({ code: barcode, ...data.product });
}

/**
 * Text search. Tries the newer Search-a-licious service first and falls back
 * to the classic search endpoint. Both are rate-limited (~10 searches/min),
 * so the search screen debounces typing.
 */
export async function searchFoods(query: string): Promise<FoodItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  try {
    const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=25&fields=${FIELDS}`;
    const res = await fetch(url, { headers });
    if (res.ok) {
      const data = await res.json();
      const hits: OffProduct[] = data.hits ?? data.products ?? [];
      const foods = hits.map(toFood).filter((f): f is FoodItem => f !== null);
      if (foods.length) return foods;
    }
  } catch {
    // fall through to the classic endpoint
  }

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
    `&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Food database error (${res.status})`);
  const data = await res.json();
  return ((data.products ?? []) as OffProduct[]).map(toFood).filter((f): f is FoodItem => f !== null);
}
