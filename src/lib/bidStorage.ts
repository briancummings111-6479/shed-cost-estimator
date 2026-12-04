import { isLowesProSupplyUrl, type ItemSubstitution } from './itemSubstitutions';

export type { ItemSubstitution };

export type ShedWidth = 8 | 10 | 12;
export type ShedLength = 8 | 10 | 12 | 14 | 16 | 20;
export type WallHeight = 7 | 8;
export type BuildModel = 'Shop-Built (Delivered via Trailer)' | 'On-Site (Stick-Built on Property)';
export type FoundationType = 'Wood Floor on Skids' | 'Wood Floor on Pier Blocks' | 'Concrete Slab (No Wooden Floor)';
export type JoistSpacing = 12 | 16;
export type StudSpacing = 16 | 24;
export type SidingType = 'LP SmartSide Panel (4x8)' | 'T1-11 Plywood (4x8)' | 'OSB + Housewrap + Lap Siding';
export type DoorType = 'Single 36" Pre-Hung Door' | '60" Shop-Built Double Doors' | '72" Shop-Built Double Doors';
export type WindowCount = 0 | 1 | 2 | 3 | 4;
export type InteriorFinish = 'Open Studs (None)' | '1/2" Plywood / OSB' | '1/2" Drywall';
export type RoofStyle = 'Gable' | 'Lean-To (Single Slope)';
export type RoofPitch = 3 | 4 | 6;
export type Overhang = 6 | 12;
export type RoofingMaterial = 'Architectural Shingles' | '3-Tab Shingles' | 'Corrugated Metal Panels';
export type Ventilation = 'Gable Louvers (Pair)' | 'Ridge Vent' | 'None';

export type PriceSourceTag = 'baseline' | 'manual' | 'ai_estimate' | 'ai_redding' | 'ai_market';
export type MaterialUom = 'EA' | 'SHT' | 'BDL' | 'ROLL' | 'LBS' | 'TUB' | 'GL';

export interface AdditionalSupplierItem {
  id: string;
  name: string;
  sku: string;
  description: string;
  quantity: number;
  uom: MaterialUom;
  unitPrice: number;
  customUrl?: string;
}

export interface JobInfo {
  projectId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  siteAddress: string;
  siteCity: string;
  siteState: string;
  siteZip: string;
  estimatorName: string;
  instructorName: string;
  supplierName: string;
  salesDeskRep: string;
  quoteDate: string;
  notes: string;
}

export interface ShedConfig {
  width: ShedWidth;
  length: ShedLength;
  wallHeight: WallHeight;
  buildModel: BuildModel;
  foundationType: FoundationType;
  joistSpacing: JoistSpacing;
  studSpacing: StudSpacing;
  sidingType: SidingType;
  doorType: DoorType;
  windowCount: WindowCount;
  interiorFinish: InteriorFinish;
  roofStyle: RoofStyle;
  roofPitch: RoofPitch;
  overhang: Overhang;
  roofingMaterial: RoofingMaterial;
  ventilation: Ventilation;
  primerCaulkPackage: boolean;
  wasteFactor: number;
  salesTaxRate: number;
  deliveryFee: number;
  profitMargin: number;
}

export interface SavedBidPayload {
  schemaVersion: 1;
  saveId: string;
  savedAt: string;
  label: string;
  jobInfo: JobInfo;
  config: ShedConfig;
  unitPrices: Record<string, number>;
  priceSources: Record<string, PriceSourceTag>;
  lowesItemNumbers?: Record<string, string>;
  itemSubstitutions?: Record<string, ItemSubstitution>;
  additionalItems: AdditionalSupplierItem[];
  additionalItemsNotes: string;
}

export const WORKING_DRAFT_STORAGE_KEY = 'chyba_shed_working_draft_v1';
export const SAVED_BIDS_STORAGE_KEY = 'chyba_shed_saved_bids_v1';
export const SHARE_CODE_PREFIX = 'CHYBA1:';

export function createDefaultJobInfo(): JobInfo {
  return {
    projectId: 'CHYBA-SHED-2026-01',
    customerName: 'Redding Community Project',
    customerPhone: '',
    customerEmail: '',
    siteAddress: '',
    siteCity: 'Redding',
    siteState: 'CA',
    siteZip: '96002',
    estimatorName: 'CHYBA Trades Student Crew',
    instructorName: 'Vocational Construction Lead',
    supplierName: "Lowe's Redding #1926 Pro Desk (1200 E Cypress Ave)",
    salesDeskRep: 'Contractor Desk Representative',
    quoteDate: new Date().toISOString().split('T')[0],
    notes: '',
  };
}

export function createDefaultShedConfig(): ShedConfig {
  return {
    width: 10,
    length: 12,
    wallHeight: 8,
    buildModel: 'Shop-Built (Delivered via Trailer)',
    foundationType: 'Wood Floor on Skids',
    joistSpacing: 16,
    studSpacing: 16,
    sidingType: 'LP SmartSide Panel (4x8)',
    doorType: '60" Shop-Built Double Doors',
    windowCount: 1,
    interiorFinish: 'Open Studs (None)',
    roofStyle: 'Gable',
    roofPitch: 4,
    overhang: 6,
    roofingMaterial: 'Architectural Shingles',
    ventilation: 'Gable Louvers (Pair)',
    primerCaulkPackage: true,
    wasteFactor: 10,
    salesTaxRate: 7.25,
    deliveryFee: 0,
    profitMargin: 25,
  };
}

export function formatSiteAddress(jobInfo: JobInfo): string {
  const street = jobInfo.siteAddress.trim();
  const city = jobInfo.siteCity.trim();
  const state = jobInfo.siteState.trim();
  const zip = jobInfo.siteZip.trim();
  const stateZip = [state, zip].filter(Boolean).join(' ');
  const cityStateZip = [city, stateZip].filter(Boolean).join(', ');
  return [street, cityStateZip].filter(Boolean).join(', ');
}

export function createSaveId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createAdditionalItemId(): string {
  const shortId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return `custom_${shortId}`;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asFiniteNumber(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

function normalizeOneOf<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function normalizeJobInfo(raw: unknown): JobInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const defaults = createDefaultJobInfo();
  return {
    projectId: asString(r.projectId, defaults.projectId),
    customerName: asString(r.customerName, defaults.customerName),
    customerPhone: asString(r.customerPhone, defaults.customerPhone),
    customerEmail: asString(r.customerEmail, defaults.customerEmail),
    siteAddress: asString(r.siteAddress, defaults.siteAddress),
    siteCity: asString(r.siteCity, defaults.siteCity),
    siteState: asString(r.siteState, defaults.siteState),
    siteZip: asString(r.siteZip, defaults.siteZip),
    estimatorName: asString(r.estimatorName, defaults.estimatorName),
    instructorName: asString(r.instructorName, defaults.instructorName),
    supplierName: asString(r.supplierName, defaults.supplierName),
    salesDeskRep: asString(r.salesDeskRep, defaults.salesDeskRep),
    quoteDate: asString(r.quoteDate, defaults.quoteDate),
    notes: asString(r.notes, defaults.notes),
  };
}

function normalizeShedConfig(raw: unknown): ShedConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const defaults = createDefaultShedConfig();
  return {
    width: normalizeOneOf(r.width, [8, 10, 12] as const, defaults.width),
    length: normalizeOneOf(r.length, [8, 10, 12, 14, 16, 20] as const, defaults.length),
    wallHeight: normalizeOneOf(r.wallHeight, [7, 8] as const, defaults.wallHeight),
    buildModel: normalizeOneOf(
      r.buildModel,
      ['Shop-Built (Delivered via Trailer)', 'On-Site (Stick-Built on Property)'] as const,
      defaults.buildModel,
    ),
    foundationType: normalizeOneOf(
      r.foundationType,
      ['Wood Floor on Skids', 'Wood Floor on Pier Blocks', 'Concrete Slab (No Wooden Floor)'] as const,
      defaults.foundationType,
    ),
    joistSpacing: normalizeOneOf(r.joistSpacing, [12, 16] as const, defaults.joistSpacing),
    studSpacing: normalizeOneOf(r.studSpacing, [16, 24] as const, defaults.studSpacing),
    sidingType: normalizeOneOf(
      r.sidingType,
      ['LP SmartSide Panel (4x8)', 'T1-11 Plywood (4x8)', 'OSB + Housewrap + Lap Siding'] as const,
      defaults.sidingType,
    ),
    doorType: normalizeOneOf(
      r.doorType,
      ['Single 36" Pre-Hung Door', '60" Shop-Built Double Doors', '72" Shop-Built Double Doors'] as const,
      defaults.doorType,
    ),
    windowCount: normalizeOneOf(r.windowCount, [0, 1, 2, 3, 4] as const, defaults.windowCount),
    interiorFinish: normalizeOneOf(
      r.interiorFinish,
      ['Open Studs (None)', '1/2" Plywood / OSB', '1/2" Drywall'] as const,
      defaults.interiorFinish,
    ),
    roofStyle: normalizeOneOf(r.roofStyle, ['Gable', 'Lean-To (Single Slope)'] as const, defaults.roofStyle),
    roofPitch: normalizeOneOf(r.roofPitch, [3, 4, 6] as const, defaults.roofPitch),
    overhang: normalizeOneOf(r.overhang, [6, 12] as const, defaults.overhang),
    roofingMaterial: normalizeOneOf(
      r.roofingMaterial,
      ['Architectural Shingles', '3-Tab Shingles', 'Corrugated Metal Panels'] as const,
      defaults.roofingMaterial,
    ),
    ventilation: normalizeOneOf(
      r.ventilation,
      ['Gable Louvers (Pair)', 'Ridge Vent', 'None'] as const,
      defaults.ventilation,
    ),
    primerCaulkPackage: typeof r.primerCaulkPackage === 'boolean' ? r.primerCaulkPackage : defaults.primerCaulkPackage,
    wasteFactor: asFiniteNumber(r.wasteFactor, defaults.wasteFactor, 0),
    salesTaxRate: asFiniteNumber(r.salesTaxRate, defaults.salesTaxRate, 0),
    deliveryFee: asFiniteNumber(r.deliveryFee, defaults.deliveryFee, 0),
    profitMargin: asFiniteNumber(r.profitMargin, defaults.profitMargin, 0),
  };
}

function normalizeUnitPrices(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      result[key] = val;
    }
  }
  return result;
}

function normalizePriceSources(raw: unknown): Record<string, PriceSourceTag> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const allowed: readonly PriceSourceTag[] = ['baseline', 'manual', 'ai_estimate', 'ai_redding', 'ai_market'];
  const result: Record<string, PriceSourceTag> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (allowed.includes(val as PriceSourceTag)) {
      result[key] = val as PriceSourceTag;
    }
  }
  return result;
}

function normalizeLowesItemNumbers(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 64);
      if (trimmed) {
        result[key] = trimmed;
      }
    }
  }
  return result;
}

const ALLOWED_UOMS: readonly MaterialUom[] = ['EA', 'SHT', 'BDL', 'ROLL', 'LBS', 'TUB', 'GL'];

function asOptionalPositiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

export function normalizeItemSubstitutions(raw: unknown): Record<string, ItemSubstitution> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, ItemSubstitution> = {};
  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const r = entry as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name) continue;
    const targetItemId =
      typeof r.targetItemId === 'string' && r.targetItemId.trim() ? r.targetItemId.trim() : key;
    if (!targetItemId) continue;

    const rawUrl = typeof r.productUrl === 'string' ? r.productUrl.trim() : '';
    const productUrl = /^https?:\/\//i.test(rawUrl) && !isLowesProSupplyUrl(rawUrl) ? rawUrl : undefined;
    const rawItemNumber = typeof r.itemNumber === 'string' ? r.itemNumber.trim().slice(0, 64) : '';
    const itemNumber = rawItemNumber || undefined;

    const lengthFt = asOptionalPositiveNumber(r.lengthFt);
    const coverageSqFt = asOptionalPositiveNumber(r.coverageSqFt);
    const weightLbs = asOptionalPositiveNumber(r.weightLbs);
    const rawPack = asOptionalPositiveNumber(r.packCount);
    const packCount = rawPack !== undefined ? Math.max(1, Math.round(rawPack)) : undefined;
    const quantityMode: 'auto' | 'manual' = r.quantityMode === 'manual' ? 'manual' : 'auto';
    const manualQuantity =
      typeof r.manualQuantity === 'number' && Number.isFinite(r.manualQuantity) && r.manualQuantity >= 0
        ? Math.round(r.manualQuantity)
        : undefined;
    const substitutedAt =
      typeof r.substitutedAt === 'string' && r.substitutedAt.trim() ? r.substitutedAt.trim() : undefined;

    result[targetItemId] = {
      targetItemId,
      name,
      spec: asString(r.spec, '').trim(),
      uom: normalizeOneOf(r.uom, ALLOWED_UOMS, 'EA'),
      quantityMode,
      ...(productUrl ? { productUrl } : {}),
      ...(itemNumber ? { itemNumber } : {}),
      ...(lengthFt !== undefined ? { lengthFt } : {}),
      ...(coverageSqFt !== undefined ? { coverageSqFt } : {}),
      ...(weightLbs !== undefined ? { weightLbs } : {}),
      ...(packCount !== undefined ? { packCount } : {}),
      ...(manualQuantity !== undefined ? { manualQuantity } : {}),
      ...(substitutedAt ? { substitutedAt } : {}),
    };
  }
  return result;
}

function normalizeAdditionalItems(raw: unknown): AdditionalSupplierItem[] {
  if (!Array.isArray(raw)) return [];
  const items: AdditionalSupplierItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const r = entry as Record<string, unknown>;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : createAdditionalItemId();
    const rawUrl = typeof r.customUrl === 'string' ? r.customUrl.trim() : '';
    const customUrl = /^https?:\/\//i.test(rawUrl) && !isLowesProSupplyUrl(rawUrl) ? rawUrl : undefined;
    items.push({
      id,
      name: asString(r.name, ''),
      sku: asString(r.sku, ''),
      description: asString(r.description, ''),
      quantity: asFiniteNumber(r.quantity, 1, 0),
      uom: normalizeOneOf(r.uom, ALLOWED_UOMS, 'EA'),
      unitPrice: asFiniteNumber(r.unitPrice, 0, 0),
      ...(customUrl ? { customUrl } : {}),
    });
  }
  return items;
}

function normalizeBidPayload(raw: unknown): SavedBidPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const jobInfo = normalizeJobInfo(r.jobInfo);
  const config = normalizeShedConfig(r.config);
  const unitPrices = normalizeUnitPrices(r.unitPrices);
  if (!jobInfo || !config || !unitPrices) return null;

  const fallbackLabel = `${jobInfo.projectId || 'Bid'} — ${jobInfo.customerName || 'Untitled'}`;
  return {
    schemaVersion: 1,
    saveId: typeof r.saveId === 'string' && r.saveId.trim() ? r.saveId.trim() : createSaveId(),
    savedAt: typeof r.savedAt === 'string' && r.savedAt.trim() ? r.savedAt.trim() : new Date().toISOString(),
    label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : fallbackLabel,
    jobInfo,
    config,
    unitPrices,
    priceSources: normalizePriceSources(r.priceSources),
    lowesItemNumbers: normalizeLowesItemNumbers(r.lowesItemNumbers),
    itemSubstitutions: normalizeItemSubstitutions(r.itemSubstitutions),
    additionalItems: normalizeAdditionalItems(r.additionalItems),
    additionalItemsNotes: asString(r.additionalItemsNotes, ''),
  };
}

export function loadWorkingDraft(): SavedBidPayload | null {
  try {
    const raw = window.localStorage.getItem(WORKING_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBidPayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveWorkingDraft(payload: SavedBidPayload): void {
  try {
    window.localStorage.setItem(WORKING_DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function sortSavedBids(bids: SavedBidPayload[]): SavedBidPayload[] {
  return [...bids].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

export function listSavedBids(): SavedBidPayload[] {
  try {
    const raw = window.localStorage.getItem(SAVED_BIDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const normalized: SavedBidPayload[] = [];
    for (const item of parsed) {
      const valid = normalizeBidPayload(item);
      if (valid) normalized.push(valid);
    }
    return sortSavedBids(normalized);
  } catch {
    return [];
  }
}

export function upsertSavedBid(payload: SavedBidPayload): SavedBidPayload[] {
  const existing = listSavedBids().filter((b) => b.saveId !== payload.saveId);
  const updated = sortSavedBids([payload, ...existing]);
  try {
    window.localStorage.setItem(SAVED_BIDS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage write errors
  }
  return updated;
}

export function deleteSavedBid(saveId: string): SavedBidPayload[] {
  const updated = listSavedBids().filter((b) => b.saveId !== saveId);
  try {
    window.localStorage.setItem(SAVED_BIDS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage write errors
  }
  return updated;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(base64url: string): Uint8Array {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  if (pad === 2) base64 += '==';
  else if (pad === 3) base64 += '=';
  else if (pad === 1) throw new Error('Invalid base64url length');

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeBidToBase64Url(payload: SavedBidPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function encodeBidShareCode(payload: SavedBidPayload): string {
  return `${SHARE_CODE_PREFIX}${encodeBidToBase64Url(payload)}`;
}

export function buildBidShareUrl(payload: SavedBidPayload): string {
  const base64url = encodeBidToBase64Url(payload);
  return `${window.location.origin}${window.location.pathname}#bid=${base64url}`;
}

export function extractSharedBidFromLocation(): SavedBidPayload | null {
  try {
    let token: string | null = null;
    if (window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      token = hashParams.get('bid');
    }
    if (!token && window.location.search) {
      const queryParams = new URLSearchParams(window.location.search);
      token = queryParams.get('bid');
    }
    if (!token) return null;

    const decoded = decodeSharedBidInput(token);
    return decoded.ok ? decoded.payload : null;
  } catch {
    return null;
  }
}

export function decodeSharedBidInput(
  raw: string,
): { ok: true; payload: SavedBidPayload } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a CHYBA share link, CHYBA1 share code, or bid JSON first.' };
  }

  let candidate = trimmed;

  // Handle full URL containing #bid= or ?bid=
  if (/^https?:\/\//i.test(candidate) || candidate.includes('#bid=') || candidate.includes('?bid=')) {
    try {
      const parsedUrl = new URL(candidate, window.location.origin);
      const hashToken = parsedUrl.hash
        ? new URLSearchParams(parsedUrl.hash.replace(/^#/, '')).get('bid')
        : null;
      const queryToken = parsedUrl.searchParams.get('bid');
      if (hashToken) candidate = hashToken;
      else if (queryToken) candidate = queryToken;
    } catch {
      const match = candidate.match(/[?#]bid=([^&\s]+)/i);
      if (match?.[1]) {
        candidate = decodeURIComponent(match[1]);
      }
    }
  }

  // Handle raw JSON file text
  if (candidate.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      const normalized = normalizeBidPayload(parsed);
      if (!normalized) {
        return {
          ok: false,
          error: 'JSON does not contain valid CHYBA bid data (missing jobInfo, config, or unitPrices).',
        };
      }
      return { ok: true, payload: normalized };
    } catch {
      return { ok: false, error: 'Could not parse JSON bid file. Please check that the full text was copied.' };
    }
  }

  // Handle CHYBA1:<base64url> or raw base64url token
  if (candidate.startsWith(SHARE_CODE_PREFIX)) {
    candidate = candidate.slice(SHARE_CODE_PREFIX.length).trim();
  }

  try {
    const bytes = base64UrlToBytes(candidate);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    const normalized = normalizeBidPayload(parsed);
    if (!normalized) {
      return { ok: false, error: 'Decoded share data is missing required bid fields.' };
    }
    return { ok: true, payload: normalized };
  } catch {
    return {
      ok: false,
      error: 'Invalid or incomplete CHYBA share link/code. Please paste the complete link, CHYBA1 code, or JSON file.',
    };
  }
}
