// Supabase Edge Function: analyze-meal
//
// Three jobs, chosen with `mode`:
//   "meal"   (default) A meal photo and/or description → each food with grams,
//            calories and macros, for the user to review.
//   "recipe" A list of recipe ingredients → nutrition for each ingredient.
//   "label"  A photo of a nutrition facts table → the product's nutrition.
//
// Secrets (set with `supabase secrets set ...`):
//   ANTHROPIC_API_KEY  required
//   CLAUDE_MODEL       optional, defaults to claude-sonnet-5-5
//
// JWT verification is on by default, so only signed-in Pulse users can call
// this function, and each AI request counts toward the daily limits in
// supabase/migrations/0006_ai_limits.sql.

import { creditRefusal, useAiCredit } from "../_shared/usage.ts";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-5-5";
const MAX_IMAGE_BASE64_CHARS = 7_000_000; // ~5 MB of image data
const MAX_TEXT_CHARS = 3_000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Mode = "meal" | "recipe" | "label";

type RequestBody = {
  mode?: Mode;
  imageBase64?: string;
  mediaType?: "image/jpeg" | "image/png" | "image/webp";
  description?: string;
  /** App language: "fa" returns Persian names and notes */
  language?: "en" | "fa";
};

const LANGUAGE_NOTE: Record<string, string> = {
  fa: `\n\nWrite all names, titles and notes in Persian (Farsi), using the names
Iranians use for foods and dishes (e.g. "جوجه‌کباب", "برنج پخته", "قورمه‌سبزی").
Keep all numbers as plain numbers. The user may write in Persian.`,
  en: "",
};

// ---------- Meal and recipe estimates ----------

const MEAL_PROMPT = `You are the nutrition estimator inside a calorie-tracking app.
The user shows you a meal photo and/or describes what they ate. Your job:

1. Identify every distinct food and drink. Recognise home-cooked and regional
   dishes from any cuisine (Middle Eastern, Caucasian, Persian, Mediterranean,
   Asian, etc.), not only Western packaged foods.
2. Estimate the edible portion weight in grams for each item. Use visual scale
   cues: a dinner plate is about 26 cm across, a fork about 19 cm, a hand about
   18 cm. If the user gives amounts in text, trust those.
3. Estimate calories and macros (protein, carbs, fat in grams) for that portion
   using typical recipes.
4. Account for hidden calories. When a dish is likely cooked with oil, butter,
   ghee, or dressed with sauce, include that in the item or list it separately
   (e.g. "Cooking oil (estimated)").
5. Be honest about uncertainty with the confidence field. Mixed dishes, stews,
   and anything partly hidden should usually be "low" or "medium".
6. Make sure kcal is consistent with macros (protein*4 + carbs*4 + fat*9, within
   about 15%).

If the image shows no food, return an empty items array and explain in notes.
Never refuse because estimates are uncertain; give your best estimate.`;

const RECIPE_PROMPT = `You are the nutrition calculator inside a calorie-tracking app.
The user lists the ingredients of a recipe, usually one per line with amounts.

1. Return one item per ingredient, in the order given, with the amount the
   user listed converted to grams (e.g. "2 tbsp olive oil" ≈ 27 g, "1 onion" ≈
   110 g, "2 eggs" ≈ 100 g). Use raw (uncooked) nutrition unless the user says
   an ingredient is cooked.
2. Give calories and macros for that amount. Don't add anything that isn't
   listed; water and salt have no calories.
3. If an amount is missing, assume a typical home-cooking quantity and say so
   in notes. Use "low" confidence for guessed amounts.
4. Make sure kcal is consistent with macros (protein*4 + carbs*4 + fat*9, within
   about 15%).
5. meal_title is the dish name if the user gave one, otherwise a short name.`;

const MEAL_SCHEMA = {
  type: "object",
  properties: {
    meal_title: {
      type: "string",
      description: "Short name for the whole meal, e.g. 'Chicken kebab with rice'",
    },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Food name, specific (e.g. 'Basmati rice, cooked')" },
          grams: { type: "number", description: "Estimated edible portion in grams" },
          kcal: { type: "number", description: "Calories for this portion" },
          protein_g: { type: "number" },
          carbs_g: { type: "number" },
          fat_g: { type: "number" },
          confidence: { type: "string", enum: ["low", "medium", "high"] },
        },
        required: ["name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "confidence"],
        additionalProperties: false,
      },
    },
    notes: {
      type: "string",
      description: "One or two short sentences: assumptions made, or tips for a better estimate",
    },
  },
  required: ["meal_title", "items", "notes"],
  additionalProperties: false,
};

// ---------- Nutrition label reading ----------

const LABEL_PROMPT = `You read nutrition facts tables from product packaging photos
for a calorie-tracking app. Labels may be in any language (English, Armenian,
Russian, Persian, Arabic, Georgian, Turkish, etc.).

1. Read the nutrition table exactly. Prefer the "per 100 g" (or per 100 ml)
   column when it exists; otherwise use the per-serving column.
2. Report energy in kcal. If only kJ is shown, divide by 4.184.
3. basis is "per100g" if the values you report are per 100 g/ml, or
   "perServing" if they are per serving.
4. serving_g is the serving weight in grams if printed (e.g. "Serving size 30 g"),
   otherwise 0. serving_label is the printed serving description (e.g.
   "1 bar", "2 biscuits"), otherwise an empty string.
5. product_name and brand only if visible on the photo, otherwise empty strings.
   Never invent them.
6. Carbohydrates means total carbohydrates (not just sugars). Fat means total fat.
7. If you can't find a nutrition table, set found to false and explain in notes.
   If a number is unreadable, give your best reading and set confidence to "low".`;

const LABEL_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean", description: "Whether a nutrition table was found" },
    product_name: { type: "string" },
    brand: { type: "string" },
    basis: { type: "string", enum: ["per100g", "perServing"] },
    kcal: { type: "number" },
    protein_g: { type: "number" },
    carbs_g: { type: "number" },
    fat_g: { type: "number" },
    serving_g: { type: "number", description: "Serving weight in grams, or 0 if not printed" },
    serving_label: { type: "string" },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
    notes: { type: "string", description: "One short sentence about anything unclear" },
  },
  required: [
    "found",
    "product_name",
    "brand",
    "basis",
    "kcal",
    "protein_g",
    "carbs_g",
    "fat_g",
    "serving_g",
    "serving_label",
    "confidence",
    "notes",
  ],
  additionalProperties: false,
};

// ---------- Helpers ----------

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function clamp(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : 0;
}

function userText(mode: Mode, hasImage: boolean, description: string) {
  if (mode === "label") {
    return `Read the nutrition table in this photo.${description ? `\nThe user adds: "${description}"` : ""}`;
  }
  if (mode === "recipe") {
    return `Calculate nutrition for each ingredient of this recipe:\n${description}`;
  }
  return hasImage
    ? `Estimate the nutrition of the meal in this photo.${description ? `\nThe user adds: "${description}"` : ""}`
    : `Estimate the nutrition of this meal the user describes: "${description}"`;
}

// ---------- Handler ----------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Server is missing ANTHROPIC_API_KEY" }, 500);
  const model = Deno.env.get("CLAUDE_MODEL") || DEFAULT_MODEL;

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }

  const mode: Mode = body.mode === "recipe" || body.mode === "label" ? body.mode : "meal";
  const description = (body.description ?? "").trim().slice(0, MAX_TEXT_CHARS);
  const image = body.imageBase64?.replace(/^data:image\/\w+;base64,/, "");

  if (mode === "label" && !image) return json({ error: "Send a photo of the nutrition label" }, 400);
  if (mode === "recipe" && !description) return json({ error: "Send the recipe ingredients" }, 400);
  if (!image && !description) return json({ error: "Send a photo, a description, or both" }, 400);
  if (image && image.length > MAX_IMAGE_BASE64_CHARS) {
    return json({ error: "Image too large. Resize it before uploading." }, 413);
  }

  // Count this request against today's limits (only once the input is valid)
  const credit = await useAiCredit(req);
  if (!credit.allowed) return creditRefusal(credit, corsHeaders);

  // Image first, then text (recommended ordering for vision requests)
  const content: unknown[] = [];
  if (image && mode !== "recipe") {
    content.push({
      type: "image",
      source: { type: "base64", media_type: body.mediaType ?? "image/jpeg", data: image },
    });
  }
  content.push({ type: "text", text: userText(mode, !!image, description) });

  const system =
    (mode === "label" ? LABEL_PROMPT : mode === "recipe" ? RECIPE_PROMPT : MEAL_PROMPT) +
    (LANGUAGE_NOTE[body.language ?? "en"] ?? "");
  const schema = mode === "label" ? LABEL_SCHEMA : MEAL_SCHEMA;

  let apiRes: Response;
  try {
    apiRes = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 2500,
        system,
        messages: [{ role: "user", content }],
        output_config: { format: { type: "json_schema", schema } },
      }),
    });
  } catch (err) {
    console.error("Anthropic request failed", err);
    return json({ error: "Could not reach the AI service" }, 502);
  }

  if (!apiRes.ok) {
    const detail = await apiRes.text();
    console.error("Anthropic error", apiRes.status, detail);
    return json({ error: `AI service error (${apiRes.status})` }, 502);
  }

  const data = await apiRes.json();
  if (data.stop_reason === "max_tokens") {
    return json({ error: "The answer was cut off. Try fewer items at once." }, 502);
  }
  if (data.stop_reason === "refusal") {
    return json({ error: "The AI could not analyse this." }, 422);
  }

  const textBlock = (data.content ?? []).find((b: { type: string }) => b.type === "text");
  if (!textBlock) return json({ error: "Empty response from AI" }, 502);

  try {
    const result = JSON.parse(textBlock.text);
    if (mode === "label") {
      return json({
        ...result,
        basis: result.basis === "perServing" ? "perServing" : "per100g",
        kcal: clamp(result.kcal),
        protein_g: clamp(result.protein_g),
        carbs_g: clamp(result.carbs_g),
        fat_g: clamp(result.fat_g),
        serving_g: clamp(result.serving_g),
        confidence: String(result.confidence ?? "medium").toLowerCase(),
      });
    }
    // Clean up numbers so the app never receives negatives or NaN
    result.items = (result.items ?? []).map((it: Record<string, unknown>) => ({
      ...it,
      grams: clamp(it.grams),
      kcal: clamp(it.kcal),
      protein_g: clamp(it.protein_g),
      carbs_g: clamp(it.carbs_g),
      fat_g: clamp(it.fat_g),
      confidence: String(it.confidence ?? "medium").toLowerCase(),
    }));
    return json(result);
  } catch {
    return json({ error: "Could not read the AI response" }, 502);
  }
});
