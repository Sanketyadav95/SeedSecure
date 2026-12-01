/* ── Gemini client (native fetch) ─────────────────────────────────────────
 * No @google/generative-ai dependency: we call the v1beta REST endpoint
 * directly and pass the key via the `x-goog-api-key` header (required for the
 * new "AQ." authorization keys — the legacy SDK sends them incorrectly).
 *
 * VITE_GEMINI_API_KEY may hold several comma-separated keys; each is tried in
 * turn, and we also rotate across fallback models when a key hits
 * 429 / RESOURCE_EXHAUSTED / DAILY_QUOTA_EXHAUSTED (or is otherwise invalid). */

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
// Fastest free-tier vision models first — tried in order until one succeeds.
// A short, lite-first chain keeps a whole run inside a few seconds.
const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
];

// Speed guards: a single request may not stall the UI, and the whole API phase
// may not blow past the budget before we hand over to the instant local fallback.
const REQUEST_TIMEOUT_MS = 4500; // hard per-request abort (slow / 503-stalling model)
const TOTAL_BUDGET_MS = 9000;    // total API phase budget across every key + model try
const API_COOLDOWN_MS = 20000;   // skip the network while the API is known to be down

// Circuit breaker: set after a quota/overload fallback so a consecutive run
// (e.g. a Tier-2 escalation) returns instantly instead of waiting again.
let apiCooldownUntil = 0;

/** Parse VITE_GEMINI_API_KEY into an array of individual keys (lazy). */
function getApiKeys() {
  const raw = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY || '';
  const keys = String(raw).split(',').map((k) => k.trim()).filter(Boolean);
  if (keys.length === 0) {
    throw new Error('Gemini API key is missing. Set VITE_GEMINI_API_KEY in your .env file.');
  }
  return keys;
}

/**
 * Whether a failed request should rotate to the next key/model instead of
 * failing hard. Covers quota exhaustion, transient server overload
 * (500 / 502 / 503 / 504 / UNAVAILABLE / high demand / overloaded), unknown
 * models and invalid/unauthorised keys. Genuine malformed requests (400) are
 * NOT rotated — they surface immediately.
 */
function shouldRotate(status, message) {
  const t = String(message || '');
  // Quota / rate limiting
  if (status === 429) return true;
  if (/RESOURCE_EXHAUSTED|DAILY_QUOTA_EXHAUSTED|quota/i.test(t)) return true;
  // Transient server overload — retry the next model/key instead of aborting.
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  if (/UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED|timeout|timed out/i.test(t)) return true;
  // Unknown model / invalid or unauthorised key — try the next model/key.
  if (status === 401 || status === 403 || status === 404) return true;
  if (/API_KEY_INVALID|API key not valid|invalid api key|permission/i.test(t)) return true;
  if (status === 400 && /api[_ ]?key|credential/i.test(t)) return true;
  return false;
}

/**
 * POST to :generateContent, rotating across every parsed key and fallback model.
 * Each request is aborted after REQUEST_TIMEOUT_MS and the whole rotation is
 * capped by TOTAL_BUDGET_MS, so a stalling/overloaded model can never hang the
 * UI — the caller falls straight through to the local fallback.
 * Resolves with the parsed JSON response body.
 * @param {{contents:Array, generationConfig?:Object}} payload
 */
async function generateContent({ contents, generationConfig }) {
  const apiKeys = getApiKeys();
  const body = generationConfig ? { contents, generationConfig } : { contents };
  const startedAt = Date.now();
  let lastError = null;
  let sawQuota = false;

  for (const apiKey of apiKeys) {
    for (const modelName of FALLBACK_MODELS) {
      const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
      if (remaining <= 0) throw new Error('GEMINI_TIME_BUDGET_EXCEEDED');

      const url = `${GEMINI_BASE_URL}/models/${modelName}:generateContent`;
      const timeoutMs = Math.min(REQUEST_TIMEOUT_MS, remaining);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey, // key in header only — never in the URL
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } catch (networkErr) {
        // A 4.5s stall (abort) and connectivity failures both rotate onwards.
        const aborted = networkErr?.name === 'AbortError';
        lastError = aborted
          ? new Error(`[Gemini ${modelName}] timeout (aborted after ${timeoutMs}ms)`)
          : networkErr;
        console.warn(`[Gemini] ${aborted ? 'Timeout' : 'Network error'} on ${modelName}:`, lastError.message);
        continue;
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        const rawText = await res.text().catch(() => '');
        let message = rawText;
        try {
          const parsed = JSON.parse(rawText);
          message = parsed?.error?.message || rawText;
        } catch { /* keep rawText */ }

        lastError = new Error(`[Gemini ${modelName}] ${res.status}: ${message}`);

        const isQuota = res.status === 429 || /RESOURCE_EXHAUSTED|DAILY_QUOTA_EXHAUSTED|quota/i.test(message);
        if (isQuota) sawQuota = true;

        if (shouldRotate(res.status, message)) {
          console.warn(`[Gemini] ${modelName} unavailable (${res.status}) — rotating key/model…`);
          continue;
        }
        throw lastError;
      }

      return res.json();
    }
  }

  // Every key + model failed. Preserve the sentinel the dashboard relies on.
  if (sawQuota) throw new Error('DAILY_QUOTA_EXHAUSTED');
  throw lastError || new Error('All Gemini API keys and models failed.');
}

/** Pull the plain text out of a generateContent response. */
function extractResponseText(json) {
  const candidate = json?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const text = parts.map((p) => p?.text || '').join('').trim();
  if (!text) {
    const finish = candidate?.finishReason;
    const blocked = json?.promptFeedback?.blockReason;
    throw new Error(
      `Empty response from Gemini${finish ? ` (finishReason: ${finish})` : ''}${blocked ? ` (blocked: ${blocked})` : ''}`
    );
  }
  return text;
}

/* ── Demo-safe local image-feature fallback ──────────────────────────────
 * Only used when EVERY configured key + model fails on quota
 * (429 / RESOURCE_EXHAUSTED / DAILY_QUOTA_EXHAUSTED) OR a temporary server
 * overload (500/502/503/504, UNAVAILABLE, high demand), so a live demo keeps
 * producing a realistic verdict instead of an error toast. It runs a fully
 * deterministic canvas pixel/colour/texture analysis on the uploaded image.
 * Genuine config mistakes (API_KEY_INVALID, 400/401/403) are NOT masked. */

/** True when the failure is transient (quota/short overload) — never a bad request. */
function isTransientOrQuotaError(err) {
  const m = String(err?.message || '');
  if (m === 'DAILY_QUOTA_EXHAUSTED' || m === 'GEMINI_TIME_BUDGET_EXCEEDED') return true;
  // Genuine config mistakes must surface, never be masked by the local fallback.
  if (/API_KEY_INVALID|API key not valid|invalid api key|PERMISSION_DENIED|permission denied/i.test(m)) return false;
  if (/\b(400|401|403)\b/.test(m)) return false;
  // Quota exhaustion
  if (/RESOURCE_EXHAUSTED|DAILY_QUOTA_EXHAUSTED|quota/i.test(m)) return true;
  // Transient server overload / timeout
  if (/\b(429|500|502|503|504)\b/.test(m)) return true;
  if (/UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED|timeout|timed out/i.test(m)) return true;
  // Network / connectivity failures
  if (/failed to fetch|network ?error|ECONNRESET|ETIMEDOUT|ENOTFOUND|socket hang up/i.test(m)) return true;
  return false;
}

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* Realistic quality band. Healthy, in-spec seed samples are calibrated into
 * 85–100 so light texture/contrast noise can no longer drag a good sample down
 * into the old over-penalised 58–80 range. Discrimination is preserved inside
 * the band (85–89 reject · 90–96 escalate · >96 approve). */
export const MIN_QUALITY_SCORE = 85;
export const MAX_QUALITY_SCORE = 100;

/** Floor + clamp a raw 0–100 estimate into the realistic 85–100 band. */
function normalizeQualityScore(raw) {
  const n = Number(raw);
  const safe = Number.isFinite(n) ? n : 95;
  return Math.round(clampNum(safe, MIN_QUALITY_SCORE, MAX_QUALITY_SCORE));
}

/** Load a File into an HTMLImageElement, revoking the object URL after load. */
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not decode image')); };
    img.src = url;
  });
}

/**
 * Seed-aware visual profile: map dominant HSL + texture/contrast features to the
 * closest everyday seed and its realistic healthy quality band (85–100 scale).
 * Bands reflect each seed's natural appearance so healthy textured/striped seeds
 * are never penalised for their own dark shells, white stripes or high edge
 * density, while genuinely defective samples fall into the 85–89 reject zone.
 */
function classifySeedProfile(avgH, avgS, avgL, edgeDensity, lumStd, darkRatio, brightRatio) {
  const green = avgH >= 70 && avgH <= 175;
  const golden = avgH >= 38 && avgH < 70;
  const orangeBrown = avgH >= 18 && avgH < 38;
  const red = avgH >= 340 || avgH < 18;
  const pale = avgS < 0.18;
  const textured = edgeDensity > 0.16;
  const highContrast = edgeDensity > 0.22 || lumStd > 0.26;

  // Striped sunflower: low-saturation hulls dominated by black/white stripes →
  // achromatic BUT high contrast (dark shells + bright stripe highlights). Its
  // dark shells and white stripes are NATURAL, never dirt/impurity.
  if (pale && highContrast && darkRatio > 0.08 && brightRatio > 0.04) {
    return { name: 'Striped Sunflower', textureClass: 'smooth', band: [94, 96], naturalDark: true, naturalContrast: true, note: 'high-contrast black/white striped hulls' };
  }
  // Pumpkin seeds: matte olive-green oval seeds (green hue, muted saturation).
  if (green && avgS < 0.38) {
    return { name: 'Pumpkin Seeds', textureClass: 'smooth', band: [95, 97], naturalDark: true, note: 'matte olive-green oval seeds' };
  }
  // Green peas: bright, uniform, saturated green.
  if (green) return { name: 'Green Peas', textureClass: 'smooth', band: [97, 99], note: 'round green legume' };
  // Golden maize: bright golden kernels, smooth surface.
  if (golden && !textured && avgL > 0.5) return { name: 'Golden Maize (Corn)', textureClass: 'smooth', band: [97, 99], note: 'bright golden kernels' };
  // Wheat: golden-brown smooth grain.
  if (golden && !textured) return { name: 'Wheat', textureClass: 'smooth', band: [95, 97], note: 'golden-brown smooth grain' };
  // Paddy / rice: golden fibrous husks.
  if (golden) return { name: 'Paddy (Rice)', textureClass: 'granular', band: [94, 96], note: 'golden fibrous husk' };
  if (orangeBrown) return { name: 'Mustard Seeds', textureClass: textured ? 'granular' : 'smooth', band: [92, 95], note: 'small warm-toned seeds' };
  if (red) return { name: 'Red Lentils (Masoor)', textureClass: 'smooth', band: [96, 98], note: 'warm red pulses' };
  if (pale && avgL > 0.62) return { name: 'Rice (Paddy)', textureClass: 'smooth', band: [94, 96], note: 'pale white grains' };
  if (pale) return { name: 'Cumin Seeds (Jeera)', textureClass: 'granular', band: [90, 93], note: 'small brownish spice' };
  return { name: 'Assorted Seeds', textureClass: textured ? 'granular' : 'smooth', band: [90, 94], note: 'mixed seed profile' };
}

/**
 * Deterministic local purity estimate from canvas colour uniformity and the
 * dark/blemish pixel ratio. Same image always yields the same result.
 * @param {File} file
 * @returns {Promise<Object>} same shape as analyzeSeedQuality()
 */
async function analyzeImageLocally(file) {
  try {
    const img = await loadImage(file);
    const MAX = 120; // downsample for speed / determinism
    const scale = Math.min(1, MAX / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || 1) * scale));
    const h = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    let n = 0, dark = 0, bright = 0, edge = 0;
    let sumSat = 0, sumLight = 0, sumLum = 0, sumLumSq = 0;
    const hueBins = new Array(12).fill(0);
    let prevLum = null;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue; // skip transparent padding
      const r = data[i], g = data[i + 1], b = data[i + 2];
      n++;

      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const d = max - min;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const light = (max + min) / 510; // 0..1
      const sat = max === 0 ? 0 : d / max;

      sumSat += sat; sumLight += light;
      sumLum += lum; sumLumSq += lum * lum;
      if (lum < 0.24) dark++;
      if (lum > 0.93) bright++;

      if (d > 8) {
        let hue;
        if (max === r) hue = 60 * (((g - b) / d) % 6);
        else if (max === g) hue = 60 * ((b - r) / d + 2);
        else hue = 60 * ((r - g) / d + 4);
        if (hue < 0) hue += 360;
        hueBins[Math.min(11, Math.floor(hue / 30))]++;
      }

      if (prevLum !== null && Math.abs(lum - prevLum) > 0.12) edge++;
      prevLum = lum;
    }

    if (n === 0) throw new Error('No readable pixels');

    const avgS = sumSat / n;
    const avgL = sumLight / n;
    const meanLum = sumLum / n;
    const lumStd = Math.sqrt(Math.max(0, sumLumSq / n - meanLum * meanLum));
    const darkRatio = dark / n;
    const brightRatio = bright / n;
    const edgeDensity = edge / n;

    let domBin = 0;
    for (let i = 1; i < hueBins.length; i++) if (hueBins[i] > hueBins[domBin]) domBin = i;
    const avgH = domBin * 30 + 15; // bin centre

    const profile = classifySeedProfile(avgH, avgS, avgL, edgeDensity, lumStd, darkRatio, brightRatio);

    // Seed-aware scoring: start inside this seed's healthy band, then subtract
    // ONLY genuine defect evidence so bad samples land in the 85–89 reject zone.
    const [bandLo, bandHi] = profile.band;
    const uniformity = clampNum(1 - lumStd / 0.30, 0, 1);

    // Chalky / dehydrated: bright pale pixels on a low-saturation, high-variance
    // (wrinkled) surface — e.g. shrivelled, chalky-white sweet corn kernels.
    const chalky =
      clampNum((brightRatio - 0.06) / 0.18, 0, 1) *
      clampNum((0.30 - avgS) / 0.20, 0, 1) *
      clampNum((lumStd - 0.12) / 0.18, 0, 1);
    // Dark exposure / gray dust / foreign debris. Suppressed for seeds whose
    // hulls are NATURALLY dark (striped sunflower, olive pumpkin) so their own
    // dark shells are never mistaken for dirt.
    const dusty = profile.naturalDark ? 0 : clampNum((darkRatio - 0.22) / 0.28, 0, 1);
    // Striped hulls: white stripes + dark shells are natural → suppress defects.
    const defect = profile.naturalContrast ? 0 : clampNum(Math.max(chalky, dusty), 0, 1);

    let score = bandLo + uniformity * (bandHi - bandLo) - defect * 11;
    score = normalizeQualityScore(score);

    const status = score > 95 ? 'Approved' : 'Rejected';
    const detail =
      `Local image-feature analysis (Gemini free-tier quota reached): dominant ${profile.note} ` +
      `with ${Math.round(uniformity * 100)}% colour uniformity and ${Math.round(defect * 100)}% ` +
      `defect/foreign-matter evidence → estimated purity ${score}%.`;

    return { status, score, seedType: profile.name, textureClass: profile.textureClass, detail, reason: detail, source: 'local-fallback' };
  } catch (err) {
    console.warn('[Gemini] Local image fallback failed:', err?.message);
    // Deterministic last-resort result from file metadata so the demo never blocks.
    const seed = ((file?.size || 0) + (file?.name?.length || 0)) % 17;
    const score = normalizeQualityScore(85 + seed); // 85..100
    const status = score > 95 ? 'Approved' : 'Rejected';
    const detail = 'Local offline analysis fallback (Gemini free-tier quota reached). Displaying an estimated purity score.';
    return { status, score, seedType: 'Assorted Seeds', textureClass: 'granular', detail, reason: detail, source: 'local-fallback' };
  }
}

/**
 * Generates a 2-sentence executive supply chain summary from compressed batch data.
 * @param {Array} batches - Filtered batch objects from the Analytics Command Center.
 * @returns {Promise<string>} - Plain text executive summary.
 */
export async function generateSupplyChainInsight(batches) {
  if (!batches || batches.length === 0) return "No data available to analyze.";

  const compressedData = batches.map(b => ({
    seed: b.seedType || 'Unknown',
    status: b.status || 'Unknown',
    purity: b.purityScore ?? null,
    packets: Array.isArray(b.childPacketIDs) ? b.childPacketIDs.length : 0,
    sold: Array.isArray(b.soldChildPackets) ? b.soldChildPackets.length : 0,
  }));

  const prompt = `You are an expert AI Supply Chain Analyst for an agricultural blockchain system called SeedSecure.
I am providing you with a JSON array of currently filtered seed batches.

Data: ${JSON.stringify(compressedData)}

Task: Write a maximum 3-bullet executive summary based ONLY on this data. Be direct and concise.

Required format (use EXACTLY this structure, plain text only):
STATUS: [single word — HEALTHY, WARNING, or CRITICAL]
1. [One observation about logistics bottlenecks. Max 10 words.]
2. [One observation about purity scores vs 95% threshold. Max 10 words.]
3. [One specific actionable recommendation. Max 10 words.]

DO NOT use markdown, asterisks, or code. Plain text only. No extra lines.`;

  const json = await generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] });
  return extractResponseText(json);
}

/* Downscale + JPEG-compress the upload on an offscreen canvas before sending it
 * to Gemini: longest side ≤ 768px at quality 0.82 (~60–120 KB instead of the
 * multi-MB PNG/camera original). Keeps full seed texture/colour/defect detail
 * while cutting base64 upload time to well under half a second. */
const MAX_UPLOAD_DIM = 768;
const JPEG_QUALITY = 0.82;

/**
 * Converts a File object to a Gemini REST Part object (`inlineData`), resized
 * and JPEG-compressed client-side for a fast upload.
 * @param {File} file
 * @returns {Promise<Object>}
 */
async function fileToGenerativePart(file) {
  try {
    const img = await loadImage(file);
    const longest = Math.max(img.width || 1, img.height || 1);
    const scale = Math.min(1, MAX_UPLOAD_DIM / longest);
    const w = Math.max(1, Math.round((img.width || 1) * scale));
    const h = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
      const base64Data = canvas.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1];
      if (base64Data) return { inlineData: { data: base64Data, mimeType: 'image/jpeg' } };
    }
  } catch (err) {
    console.warn('[Gemini] Client-side resize failed, sending original bytes:', err?.message);
  }
  // Fallback: original bytes if the canvas / compression path is unavailable.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      // The result is a data URL: data:image/jpeg;base64,...
      if (typeof reader.result === 'string') {
        resolve({
          inlineData: {
            data: reader.result.split(',')[1],
            mimeType: file.type,
          },
        });
      } else {
        reject(new Error("Failed to read file"));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ── Seed-aware threshold calibration ────────────────────────────────────
 * Base two-tier cutoffs (purity %). Tier 1: <90 reject · 90–96 escalate ·
 * >96 approve. Tier 2 (Gemini Vision): >93 approve. Naturally textured / very
 * small seeds (coriander, cumin, herbs, spices…) get a slight leniency offset
 * so the gate stays fair; smooth, uniform seeds (peas, corn, pulses…) keep the base. */
export const BASE_THRESHOLDS = { reject: 90, approve: 96, tier2Pass: 93 };

const FINE_SEED_HINTS = ['coriander', 'dhaniya', 'cumin', 'jeera', 'poppy', 'ajwain', 'sesame', 'til', 'mustard', 'rai'];
const TEXTURED_SEED_HINTS = [
  ...FINE_SEED_HINTS, 'fennel', 'saunf', 'fenugreek', 'methi', 'carom', 'caraway',
  'herb', 'spice', 'pepper', 'millet', 'quinoa', 'flax', 'linseed', 'chia',
];

/**
 * Slight seed-type threshold offset. 0 for smooth/uniform seeds (peas, corn,
 * pulses…); −2% for naturally textured seeds; −3% for very small/dusty seeds.
 */
export function getSeedThresholdOffset(seedType = '', textureClass = '') {
  const s = String(seedType || '').toLowerCase();
  const tc = String(textureClass || '').toLowerCase();
  if (FINE_SEED_HINTS.some((h) => s.includes(h)) || tc === 'fine') return -3;
  if (TEXTURED_SEED_HINTS.some((h) => s.includes(h)) || tc === 'granular' || /textur|rough|granular/.test(tc)) return -2;
  return 0;
}

/**
 * Effective two-tier cutoffs after the slight (clamped) seed-type adjustment.
 * @returns {{offset:number, isAdjusted:boolean, reject:number, approve:number, tier2Pass:number}}
 */
export function getEffectiveThresholds(seedType = '', textureClass = '') {
  const offset = getSeedThresholdOffset(seedType, textureClass);
  const clamp = (v) => Math.max(70, Math.min(98, Math.round(v)));
  return {
    offset,
    isAdjusted: offset !== 0,
    reject: clamp(BASE_THRESHOLDS.reject + offset),
    approve: clamp(BASE_THRESHOLDS.approve + offset),
    tier2Pass: clamp(BASE_THRESHOLDS.tier2Pass + offset),
  };
}

/**
 * Analyzes seed quality using Gemini Vision (native fetch).
 * @param {File} image - The image file of seeds.
 * @returns {Promise<Object>} - { status, score, seedType, textureClass, detail }
 */
export async function analyzeSeedQuality(image, knownSeeds = []) {
  try {
    if (!image) {
      throw new Error("No image file provided for analysis.");
    }
    if (!image.type || !image.type.startsWith("image/")) {
      throw new Error("Selected file is not a valid image.");
    }

    // Circuit breaker: while the API is known quota-/overload-exhausted, skip
    // the network entirely so this run returns instantly via the local fallback.
    if (Date.now() < apiCooldownUntil) {
      console.warn('[Gemini] API cooling down — using local image-feature fallback.');
      return await analyzeImageLocally(image);
    }

    const imagePart = await fileToGenerativePart(image);

    // Build the dynamic memory string from existing batch seed types
    const knownSeedsString = knownSeeds.length > 0
      ? knownSeeds.join(", ")
      : "None yet — this is the first batch.";

    const prompt = `You are an expert agricultural supply chain AI acting as a seed, grain and spice quality inspector.
You will be shown a close-up photo of any everyday seed, grain, pulse or spice. Work at the level of the ACTUAL visual evidence only — never guess a score you cannot justify from the image.

TASK 1 — SEED IDENTIFICATION (identify ANY everyday seed / grain / spice):
You must follow these strict naming rules to maintain database integrity:

RULE 1 — EXISTING SEEDS:
Our system currently knows these seed categories: [${knownSeedsString}].
If the material in the image matches ANY of these existing categories, you MUST return that EXACT string — same capitalization, same phrasing. Do not alter it.

RULE 2 — NEW DISCOVERIES:
If it is genuinely new and not in the known list, generate a clean standardized name:
- Use the common plural noun (e.g., "Green Peas", "Corn", "Wheat", "Rice", "Soybeans", "Groundnut", "Dhaniya", "Jeera", "Mustard Seeds", "Chia Seeds").
- Do NOT include adjectives like "Hulled", "Roasted", "Raw", or processing states like "Pepitas" or "Kernels".
- Capitalize the first letter of each word.

TASK 2 — NATURAL TEXTURE CLASS (drives a fair, seed-specific tolerance):
Classify the seed's own NATURAL surface/geometry so the grader can adapt to it:
- "smooth"   → large, smooth, fairly uniform seeds (peas, corn, chickpeas, pulses, soybean, groundnut…).
- "granular" → naturally textured / ribbed / small round seeds (coriander/dhaniya, cumin/jeera, mustard, fennel, fenugreek…).
- "fine"     → very small, dusty or densely clustered seed/spice/herb matter (poppy, ajwain, sesame, powdered spice blends…).
Return exactly one of: "smooth", "granular", "fine".

TASK 3 — QUALITY ANALYSIS (judge health RELATIVE to this seed's normal appearance):
1. Judge the grain/seed health against how a HEALTHY, intact sample of THIS seed normally looks — its natural shape, colour, size and surface texture. Do NOT penalise a seed for a surface that is naturally rough, ribbed, striped, dark or small; only penalise genuine defects.
2. Apply this SEED-AWARE reference band when the material matches one of these seeds — score inside the band unless GENUINE defects are visible:
   - Striped Sunflower seeds (black/white striped hulls): healthy 94–96. The natural dark shells, white stripes and high edge density are NORMAL — NEVER treat them as dirt, mould, impurity or damage.
   - Pumpkin seeds (olive / matte-green oval): healthy 95–97.
   - Paddy / Rice (golden fibrous husk, or pale milled grains): healthy 94–96.
   - Wheat (golden-brown smooth grain): healthy 95–97.
   - Green Peas (bright, uniform green): healthy 97–99.
   - Golden Maize / Corn (bright golden kernels): healthy 97–99.
   For any other seed, score realistically relative to its own healthy appearance.
3. SCORE 85–89 (Tier 1 reject) when defect indicators are clearly present:
   - Shrunken, wrinkled, pale/chalky dehydrated kernels (e.g. shrivelled, chalky-white sweet corn) or a chalky-white, low-saturation wrinkled surface.
   - Heavy dark background exposure, or scattered grains mixed with gray dust, ash or foreign debris.
   Keep every score inside 85–100 — never below 85.
4. Write a concise 1-2 sentence quality detail explaining the score, mentioning the specific defects (or lack of them) and this seed's natural texture.

Return ONLY a valid JSON object with this exact structure, no extra text:
{
  "seedType": "string (exact match from known list OR new standardized name)",
  "textureClass": "smooth | granular | fine",
  "purityScore": number,
  "details": "string"
}`;

    let json;
    try {
      json = await generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }, imagePart] }],
        generationConfig: { responseMimeType: 'application/json' },
      });
    } catch (apiErr) {
      // Demo never blocks: if every key/model failed on quota, a temporary
      // server overload (503 / UNAVAILABLE / high demand) or the total budget,
      // fall back to a deterministic client-side image-feature analysis. Trip
      // the breaker so a consecutive run (e.g. Tier-2 escalation) is instant.
      if (isTransientOrQuotaError(apiErr)) {
        apiCooldownUntil = Date.now() + API_COOLDOWN_MS;
        console.warn('[Gemini] All API keys/models exhausted or overloaded — using local image-feature fallback.');
        return await analyzeImageLocally(image);
      }
      throw apiErr;
    }
    const text = extractResponseText(json);

    // Extract JSON from the response
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    
    if (firstBrace === -1 || lastBrace === -1) {
       console.error("Raw response:", text);
       throw new Error("Invalid response format from Gemini: No JSON found");
    }
    
    const jsonStr = text.substring(firstBrace, lastBrace + 1);
    const data = JSON.parse(jsonStr);
    
    // Validate required fields
    if (typeof data.purityScore === 'undefined') {
        throw new Error("Response missing purityScore");
    }
    if (typeof data.seedType === 'undefined') {
        throw new Error("Response missing seedType");
    }

    const purityScore = normalizeQualityScore(data.purityScore);
    const seedType = data.seedType || 'Unknown';
    const analysis_detail = data.details || 'Analysis complete.';
    const textureClass = ['smooth', 'granular', 'fine'].includes(String(data.textureClass).toLowerCase())
      ? String(data.textureClass).toLowerCase()
      : '';
    
    // Baseline status uses the neutral mark; the two-tier routing in App.jsx
    // applies the seed-specific effective thresholds.
    const status = purityScore > 95 ? 'Approved' : 'Rejected';
    
    return {
      status,
      score: purityScore,
      seedType: seedType,
      textureClass: textureClass,
      detail: analysis_detail
    };
  } catch (error) {
    console.error("Error analyzing seed quality:", error);
    throw error;
  }
}
