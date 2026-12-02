import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  LOWES_REDDING_STORE,
  type LowesPriceBasis,
  type LowesPriceLookupItemInput,
  type LowesPriceResult,
  type LowesPriceSource,
  type LowesPricingApiError,
  type LowesPricingApiResponse,
} from './src/lib/lowesCatalog';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_ITEMS_PER_BATCH = 12;
const DEFAULT_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];

const PRICE_DISCLAIMER =
  "AI price lookups are grounded Google Search estimates from Lowe's public web listings and may reflect regional or online pricing rather than exact Store #1926 counter quotes. Confirm final material pricing with Lowe's Redding Store #1926 Pro Desk before purchasing.";

interface CacheEntry {
  expiresAt: number;
  result: LowesPriceResult;
}

const priceCache = new Map<string, CacheEntry>();

function getCacheKey(item: LowesPriceLookupItemInput): string {
  return `${item.id}::${(item.itemNumber || '').trim().toLowerCase()}::${item.searchQuery.trim().toLowerCase()}::${item.uom.trim().toUpperCase()}`;
}

function getModelCandidates(): string[] {
  const configured = process.env.GEMINI_PRICING_MODEL?.trim();
  if (!configured) {
    return DEFAULT_MODELS;
  }
  return Array.from(new Set([configured, ...DEFAULT_MODELS]));
}

function parseLookupItems(body: unknown): { items: LowesPriceLookupItemInput[]; forceRefresh: boolean } | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const record = body as Record<string, unknown>;
  if (!Array.isArray(record.items) || record.items.length === 0 || record.items.length > MAX_ITEMS_PER_BATCH) {
    return null;
  }

  const parsed: LowesPriceLookupItemInput[] = [];
  for (const raw of record.items) {
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    const item = raw as Record<string, unknown>;
    if (
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      typeof item.uom !== 'string' ||
      !item.uom.trim() ||
      typeof item.searchQuery !== 'string' ||
      !item.searchQuery.trim()
    ) {
      return null;
    }
    parsed.push({
      id: item.id.trim(),
      name: item.name.trim(),
      spec: typeof item.spec === 'string' ? item.spec.trim() : '',
      uom: item.uom.trim().toUpperCase(),
      searchQuery: item.searchQuery.trim(),
      itemNumber:
        typeof item.itemNumber === 'string' && item.itemNumber.trim()
          ? item.itemNumber.trim().slice(0, 64)
          : undefined,
      currentPrice: typeof item.currentPrice === 'number' && Number.isFinite(item.currentPrice) ? item.currentPrice : undefined,
    });
  }

  return {
    items: parsed,
    forceRefresh: Boolean(record.forceRefresh),
  };
}

function sanitizePrice(rawPrice: unknown): number | null {
  if (typeof rawPrice !== 'number' || !Number.isFinite(rawPrice)) {
    return null;
  }
  if (rawPrice <= 0 || rawPrice >= 10000) {
    return null;
  }
  return Math.round(rawPrice * 100) / 100;
}

function sanitizeLowesUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://www.lowes.com/')) {
    return null;
  }
  return trimmed;
}

function sanitizeBasis(rawBasis: unknown, unitPrice: number | null): LowesPriceBasis {
  if (unitPrice === null) {
    return 'not_found';
  }
  if (
    rawBasis === 'store_redding_1926' ||
    rawBasis === 'lowes_online_estimate' ||
    rawBasis === 'regional_retail_estimate'
  ) {
    return rawBasis;
  }
  return 'lowes_online_estimate';
}

function extractUniqueSources(steps: unknown): LowesPriceSource[] {
  if (!Array.isArray(steps)) {
    return [];
  }
  const seen = new Set<string>();
  const sources: LowesPriceSource[] = [];

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const stepRecord = step as Record<string, unknown>;
    if (stepRecord.type !== 'model_output' || !Array.isArray(stepRecord.content)) continue;

    for (const block of stepRecord.content) {
      if (!block || typeof block !== 'object') continue;
      const blockRecord = block as Record<string, unknown>;
      if (blockRecord.type !== 'text' || !Array.isArray(blockRecord.annotations)) continue;

      for (const ann of blockRecord.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const annRecord = ann as Record<string, unknown>;
        if (annRecord.type !== 'url_citation' || typeof annRecord.url !== 'string') continue;

        const url = annRecord.url.trim();
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const title =
          typeof annRecord.title === 'string' && annRecord.title.trim()
            ? annRecord.title.trim()
            : 'lowes.com';
        sources.push({ title, url });
      }
    }
  }

  return sources;
}

function parseJsonOutput(text: string | undefined): Array<Record<string, unknown>> {
  if (!text) {
    throw new Error('Model returned empty output text.');
  }
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as unknown;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as Record<string, unknown>).items)) {
    throw new Error('Model JSON did not contain an items array.');
  }
  return (parsed as { items: Array<Record<string, unknown>> }).items;
}

function buildLookupPrompt(items: LowesPriceLookupItemInput[]): string {
  const serialized = items.map((item) => ({
    id: item.id,
    name: item.name,
    spec: item.spec,
    uom: item.uom,
    ...(item.itemNumber ? { itemNumber: item.itemNumber } : {}),
    searchQuery: item.searchQuery,
  }));

  return [
    `Look up current Lowe's (lowes.com) retail unit prices for Lowe's Store #${LOWES_REDDING_STORE.storeNumber} (${LOWES_REDDING_STORE.address}).`,
    'For every item below, search lowes.com and return one entry matching its exact id:',
    JSON.stringify(serialized, null, 2),
  ].join('\n\n');
}

const PRICING_SYSTEM_INSTRUCTION = `You are a construction lumberyard estimator checking current retail material prices at Lowe's (lowes.com) for Store #${LOWES_REDDING_STORE.storeNumber} in Redding, CA (${LOWES_REDDING_STORE.zipCode}).
Rules:
1. Use Google Search concisely (at most 1-2 queries per item — do not loop trying to unlock interactive store widgets) to match the Lowe's product (matchedProduct, itemNumber, productUrl) and check for Redding Store #1926 or lowes.com online pricing. When an item includes a user-supplied itemNumber, prioritize searching lowes.com for that exact Lowe's Item # first to verify product title, URL, and current price.
2. Match the item's requested unit of measure (uom): EA (single board/piece/unit), SHT (single 4x8 sheet), BDL (single shingle bundle), ROLL, TUB, GL (1-gallon can).
3. If an item has uom="LBS" (bulk nails), find the box/pail weight and price, divide price by weight to return the per-pound unitPrice, and explain the box weight and box price in notes.
4. Set priceBasis="store_redding_1926" when Redding CA / Store #1926 pricing is directly observed; set priceBasis="lowes_online_estimate" when a grounded lowes.com online or shopping-feed price is observed.
5. When lowes.com gates commodity lumber/sheet prices behind its "Find My Store" picker, search current US / Northern California retail lumber or hardware pricing for the exact same size/grade, return that grounded price with priceBasis="regional_retail_estimate", note that lowes.com gated store pricing, and cite the benchmark source in notes.
6. Never invent or guess a lowes.com URL. Only populate productUrl with a full https://www.lowes.com/... URL that appeared in your search results; otherwise set productUrl to null.
7. Only set unitPrice to null and priceBasis to "not_found" if no grounded retail price is available at all.`;

const PRICING_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          unitPrice: { type: ['number', 'null'] },
          matchedProduct: { type: 'string' },
          itemNumber: { type: ['string', 'null'] },
          productUrl: { type: ['string', 'null'] },
          priceBasis: {
            type: 'string',
            enum: ['store_redding_1926', 'lowes_online_estimate', 'regional_retail_estimate', 'not_found'],
          },
          notes: { type: 'string' },
        },
        required: ['id', 'unitPrice', 'matchedProduct', 'itemNumber', 'productUrl', 'priceBasis', 'notes'],
      },
    },
  },
  required: ['items'],
};

function getErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as Record<string, unknown>;
  if (typeof record.status === 'number') return record.status;
  if (typeof record.statusCode === 'number') return record.statusCode;
  return undefined;
}

function getSafeErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message.slice(0, 300);
  }
  return 'Unexpected error calling Gemini pricing service.';
}

async function fetchGroundedPrices(items: LowesPriceLookupItemInput[]): Promise<{
  modelUsed: string;
  resultsMap: Map<string, LowesPriceResult>;
  sources: LowesPriceSource[];
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in environment.') as Error & { code?: string; status?: number };
    err.code = 'MISSING_API_KEY';
    err.status = 503;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = getModelCandidates();
  const prompt = buildLookupPrompt(items);

  let sawQuotaError = false;
  let lastStatus: number | undefined;
  let lastMessage = 'Gemini pricing lookup failed.';

  for (const model of models) {
    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: prompt,
          system_instruction: PRICING_SYSTEM_INSTRUCTION,
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PRICING_RESPONSE_SCHEMA,
          },
          store: false,
        },
        { maxRetries: 0 },
      );

      const sources = extractUniqueSources(interaction.steps);
      const rawItems = parseJsonOutput(interaction.output_text);
      const nowIso = new Date().toISOString();
      const resultsMap = new Map<string, LowesPriceResult>();

      const rawById = new Map<string, Record<string, unknown>>();
      for (const entry of rawItems) {
        if (typeof entry.id === 'string' && entry.id.trim()) {
          rawById.set(entry.id.trim(), entry);
        }
      }

      for (const reqItem of items) {
        const raw = rawById.get(reqItem.id);
        if (!raw) {
          resultsMap.set(reqItem.id, {
            id: reqItem.id,
            unitPrice: null,
            matchedProduct: reqItem.name,
            itemNumber: null,
            productUrl: null,
            priceBasis: 'not_found',
            notes: 'No matching entry returned by grounded search.',
            checkedAt: nowIso,
            cached: false,
            sources,
          });
          continue;
        }

        const unitPrice = sanitizePrice(raw.unitPrice);
        const productUrl = sanitizeLowesUrl(raw.productUrl);
        const priceBasis = sanitizeBasis(raw.priceBasis, unitPrice);
        const matchedProduct =
          typeof raw.matchedProduct === 'string' && raw.matchedProduct.trim()
            ? raw.matchedProduct.trim()
            : reqItem.name;
        const itemNumber =
          typeof raw.itemNumber === 'string' && raw.itemNumber.trim() ? raw.itemNumber.trim() : null;
        const notes = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : '';

        const result: LowesPriceResult = {
          id: reqItem.id,
          unitPrice,
          matchedProduct,
          itemNumber,
          productUrl,
          priceBasis,
          notes,
          checkedAt: nowIso,
          cached: false,
          sources,
        };
        resultsMap.set(reqItem.id, result);
        priceCache.set(getCacheKey(reqItem), {
          expiresAt: Date.now() + CACHE_TTL_MS,
          result,
        });
      }

      return { modelUsed: model, resultsMap, sources };
    } catch (err) {
      const status = getErrorStatus(err);
      lastStatus = status;
      lastMessage = getSafeErrorMessage(err);
      if (status === 429) {
        sawQuotaError = true;
        continue;
      }
      if (status === 503 || status === 404) {
        continue;
      }
      if (status === 401 || status === 403) {
        break;
      }
    }
  }

  if (sawQuotaError) {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT?.trim() || 'your Google Cloud project';
    const quotaErr = new Error(
      `Google Search grounding quota is exhausted or not enabled on Free Tier for ${projectId}. Enable Paid Tier billing in Google AI Studio (includes 5,000 free Search requests/month) or verify prices directly via the Lowe's Redding #1926 links.`,
    ) as Error & { code?: string; status?: number };
    quotaErr.code = 'SEARCH_GROUNDING_QUOTA_EXCEEDED';
    quotaErr.status = 429;
    throw quotaErr;
  }

  const upstreamErr = new Error(lastMessage) as Error & { code?: string; status?: number };
  upstreamErr.code = lastStatus === 503 || lastStatus === 404 ? 'MODEL_UNAVAILABLE' : 'UPSTREAM_ERROR';
  upstreamErr.status = lastStatus === 503 || lastStatus === 404 ? 503 : 502;
  throw upstreamErr;
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      store: LOWES_REDDING_STORE,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/lowes-pricing', async (req: Request, res: Response) => {
    const parsed = parseLookupItems(req.body);
    if (!parsed) {
      const payload: LowesPricingApiError = {
        error: `Request body must contain an items array of 1 to ${MAX_ITEMS_PER_BATCH} BOM items with id, name, uom, and searchQuery.`,
        code: 'INVALID_REQUEST',
      };
      res.status(400).json(payload);
      return;
    }

    const { items, forceRefresh } = parsed;
    const now = Date.now();
    const cachedMap = new Map<string, LowesPriceResult>();
    const uncachedItems: LowesPriceLookupItemInput[] = [];

    for (const item of items) {
      const key = getCacheKey(item);
      const cached = !forceRefresh ? priceCache.get(key) : undefined;
      if (cached && cached.expiresAt > now) {
        cachedMap.set(item.id, { ...cached.result, cached: true });
      } else {
        uncachedItems.push(item);
      }
    }

    if (uncachedItems.length === 0) {
      const results = items.map((item) => cachedMap.get(item.id)!);
      const sourceMap = new Map<string, LowesPriceSource>();
      for (const r of results) {
        for (const s of r.sources) {
          if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
        }
      }
      const response: LowesPricingApiResponse = {
        store: LOWES_REDDING_STORE,
        modelUsed: 'cache',
        grounded: true,
        checkedAt: new Date().toISOString(),
        results,
        sources: Array.from(sourceMap.values()),
        disclaimer: PRICE_DISCLAIMER,
      };
      res.json(response);
      return;
    }

    try {
      const { modelUsed, resultsMap, sources } = await fetchGroundedPrices(uncachedItems);
      const mergedResults = items.map((item) => resultsMap.get(item.id) || cachedMap.get(item.id)!);

      const sourceMap = new Map<string, LowesPriceSource>();
      for (const s of sources) {
        if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
      }
      for (const r of mergedResults) {
        for (const s of r.sources) {
          if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
        }
      }

      const response: LowesPricingApiResponse = {
        store: LOWES_REDDING_STORE,
        modelUsed,
        grounded: true,
        checkedAt: new Date().toISOString(),
        results: mergedResults,
        sources: Array.from(sourceMap.values()),
        disclaimer: PRICE_DISCLAIMER,
      };
      res.json(response);
    } catch (err) {
      const typedErr = err as Error & { code?: LowesPricingApiError['code']; status?: number };
      const status = typedErr.status || 502;
      const code: LowesPricingApiError['code'] = typedErr.code || 'UPSTREAM_ERROR';
      const payload: LowesPricingApiError = {
        error: typedErr.message || 'Failed to retrieve grounded Lowe\'s prices.',
        code,
        actionUrl: code === 'SEARCH_GROUNDING_QUOTA_EXCEEDED' ? 'https://aistudio.google.com/rate-limit' : undefined,
      };
      res.status(status).json(payload);
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(indexHtml);
    });
  }

  const host = process.env.HOST?.trim();
  const onListen = () => {
    console.log(`CHYBA Shed Estimator server listening on http://localhost:${port} (${isProd ? 'prod' : 'dev'})`);
  };
  if (host) {
    app.listen(port, host, onListen);
  } else {
    app.listen(port, onListen);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
