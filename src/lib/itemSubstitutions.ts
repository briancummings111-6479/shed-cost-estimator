import type { MaterialUom } from './bidStorage';

export type TakeoffRequirement =
  | {
      kind: 'piece_length';
      pieceCount: number;
      pieceLengthFt: number;
      defaultLengthFt: number;
      allowSplice: boolean;
      pieceLabel: string;
    }
  | {
      kind: 'linear_run';
      totalLinearFt: number;
      defaultLengthFt: number;
      minQuantity?: number;
      preferSinglePiece?: boolean;
      runLabel: string;
    }
  | {
      kind: 'area';
      totalAreaSqFt: number;
      wasteRatio: number;
      defaultCoverageSqFt: number;
      extraUnits?: number;
      minQuantity?: number;
      areaLabel: string;
    }
  | {
      kind: 'weight';
      requiredLbs: number;
      defaultWeightLbs: number;
      weightLabel: string;
    }
  | {
      kind: 'count';
      requiredUnits: number;
      defaultPackCount: number;
      unitLabel: string;
    };

export interface ItemSubstitution {
  targetItemId: string;
  name: string;
  spec: string;
  productUrl?: string;
  itemNumber?: string;
  uom: MaterialUom;
  lengthFt?: number;
  coverageSqFt?: number;
  weightLbs?: number;
  packCount?: number;
  quantityMode: 'auto' | 'manual';
  manualQuantity?: number;
  substitutedAt?: string;
}

export interface ParsedProductDimensions {
  lengthFt?: number;
  lengthIn?: number;
  widthIn?: number;
  coverageSqFt?: number;
  weightLbs?: number;
  packCount?: number;
  volumeGal?: number;
  dimensionSummary?: string;
}

export interface ParsedLowesUrl {
  canonicalUrl: string;
  productId?: string;
  title: string;
  dimensions: ParsedProductDimensions;
  suggestedSpec: string;
}

export interface QuantityRecalcResult {
  quantity: number;
  explanation: string;
  warning?: string;
  isAuto: boolean;
}

const BINARY_FRACTION_DENOMS = new Set([2, 4, 8, 16, 32]);

const TRACKING_QUERY_PARAMS = new Set([
  'cm_mmc',
  'gclid',
  'gclsrc',
  'fbclid',
  'msclkid',
  'srsltid',
  'gad_source',
  'k_clickid',
  'kpid',
  'storeid',
  'aid',
  'lid',
  'ref',
]);

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function normalizeLowesUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (/^(?:www\.|m\.)?lowes\.com\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  if (!/^https?:\/\//i.test(candidate)) {
    return null;
  }

  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    if (host !== 'lowes.com' && host !== 'www.lowes.com' && host !== 'm.lowes.com') {
      return null;
    }

    url.protocol = 'https:';
    url.hostname = 'www.lowes.com';
    url.hash = '';

    if (/^\/(?:pd|configure)\//i.test(url.pathname)) {
      const cleanParams = new URLSearchParams();
      url.searchParams.forEach((value, key) => {
        const lowerKey = key.toLowerCase();
        if (lowerKey.startsWith('utm_') || lowerKey.startsWith('cm_') || TRACKING_QUERY_PARAMS.has(lowerKey)) {
          return;
        }
        cleanParams.set(key, value);
      });
      const qs = cleanParams.toString();
      return `https://www.lowes.com${url.pathname}${qs ? `?${qs}` : ''}`;
    }

    return url.toString();
  } catch {
    return null;
  }
}

export function isValidLowesUrl(raw: string): boolean {
  return normalizeLowesUrl(raw) !== null;
}

export function isLowesProductPageUrl(rawUrl: string): boolean {
  const normalized = normalizeLowesUrl(rawUrl);
  if (!normalized) return false;
  try {
    const pathname = new URL(normalized).pathname;
    return /^\/(?:pd|configure)\/[^/]+/i.test(pathname);
  } catch {
    return false;
  }
}

export function isLowesProSupplyUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/lowesprosupply\.com/i.test(trimmed)) return true;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host === 'lowesprosupply.com' || host.endsWith('.lowesprosupply.com');
  } catch {
    return false;
  }
}

function formatSlugUnit(unit: string): string {
  switch (unit.toLowerCase()) {
    case 'in':
      return 'in.';
    case 'ft':
      return 'ft.';
    case 'lb':
      return 'lb.';
    case 'lbs':
      return 'lbs.';
    case 'oz':
      return 'oz.';
    case 'gal':
      return 'gal.';
    case 'sq-ft':
      return 'sq. ft.';
    default:
      return unit;
  }
}

export function normalizeSlugText(slug: string): string {
  let decoded = slug.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw slug if malformed percent encoding
  }

  // Collapse Lowe's duplicate unit tokens (e.g. -in-in, -ft-ft)
  let text = decoded
    .replace(/-(in)(?:-in)+(?=-|$)/gi, '-in')
    .replace(/-(ft)(?:-ft)+(?=-|$)/gi, '-ft')
    .replace(/-(lbs?)(?:-\1)+(?=-|$)/gi, '-$1');

  // 3-part mixed fractions before units: e.g., 92-5-8-in -> 92-5/8 in.
  text = text.replace(
    /(?<=^|-)(\d+)-(\d+)-(\d+)-(in|ft|lbs?|oz|gal|sq-ft)(?=-|$)/gi,
    (full, p1: string, p2: string, p3: string, unit: string) => {
      const whole = Number(p1);
      const num = Number(p2);
      const den = Number(p3);
      if (BINARY_FRACTION_DENOMS.has(den) && num > 0 && num < den) {
        return `${whole}-${num}/${den} ${formatSlugUnit(unit)}`;
      }
      return full;
    },
  );

  // 2-part fractions vs decimals before units: e.g., 7-16-in -> 7/16 in., 3-46-in -> 3.46 in.
  text = text.replace(
    /(?<=^|-)(\d+)-(\d+)-(in|ft|lbs?|oz|gal|sq-ft)(?=-|$)/gi,
    (_full, p1: string, p2: string, unit: string) => {
      const n1 = Number(p1);
      const n2 = Number(p2);
      const unitFormatted = formatSlugUnit(unit);
      if (BINARY_FRACTION_DENOMS.has(n2) && n1 > 0 && n1 < n2) {
        return `${n1}/${n2} ${unitFormatted}`;
      }
      return `${p1}.${p2} ${unitFormatted}`;
    },
  );

  // Single integer before units: e.g., 192-in -> 192 in.
  text = text.replace(
    /(?<=^|-)(\d+)-(in|ft|lbs?|oz|gal|sq-ft)(?=-|$)/gi,
    (_full, n: string, unit: string) => `${n} ${formatSlugUnit(unit)}`,
  );

  // Replace hyphens with spaces while preserving mixed-fraction hyphens like 92-5/8
  text = text.replace(/(?<!\d)-|-(?!\d+\/)/g, ' ');

  // Restore standard trade hyphenated terms & clean spacing
  const tradeReplacements: Array<[RegExp, string]> = [
    [/\bpre primed\b/gi, 'Pre-Primed'],
    [/\bpressure treated\b/gi, 'Pressure-Treated'],
    [/\bground contact\b/gi, 'Ground-Contact'],
    [/\bheavy duty\b/gi, 'Heavy-Duty'],
    [/\b3 tab\b/gi, '3-Tab'],
    [/\bt1 11\b/gi, 'T1-11'],
    [/\bgrip rite\b/gi, 'Grip-Rite'],
    [/\b29 gauge\b/gi, '29-Gauge'],
    [/\bring shank\b/gi, 'Ring-Shank'],
    [/\bsingle hung\b/gi, 'Single-Hung'],
    [/\belectro galvanized\b/gi, 'Electro-Galvanized'],
    [/\b4 way\b/gi, '4-Way'],
    [/\bkiln dried\b/gi, 'Kiln-Dried'],
    [/\btongue and groove\b/gi, 'Tongue-and-Groove'],
    [/\b(\d+)\s+pack\b/gi, '$1-Pack'],
    [/\b(\d+)\s+count\b/gi, '$1-Count'],
    [/\bsq ft\b/gi, 'sq. ft.'],
    [/\s+x\s+/gi, ' x '],
  ];

  for (const [pattern, replacement] of tradeReplacements) {
    text = text.replace(pattern, replacement);
  }

  return text.replace(/\s+/g, ' ').trim();
}

function parseNumericFractionOrDecimal(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Mixed fraction: 92-5/8 or 92 5/8
  const mixedMatch = trimmed.match(/^(\d+)[-\s]+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den > 0) {
      return whole + num / den;
    }
    return null;
  }

  // Simple fraction: 7/16
  const fracMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den > 0) {
      return num / den;
    }
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isFeetUnit(unit: string): boolean {
  const lower = unit.toLowerCase();
  return lower.startsWith('ft') || lower === "'" || lower === '′' || lower === 'feet' || lower === 'foot';
}

interface DimTokenValue {
  rawText: string;
  inches: number;
  feet: number;
  explicitFeet: boolean;
}

function parseDimToken(numStr: string, unitStr: string): DimTokenValue | null {
  const val = parseNumericFractionOrDecimal(numStr);
  if (val === null || val <= 0) return null;
  const explicitFeet = isFeetUnit(unitStr);
  const inches = explicitFeet ? val * 12 : val;
  const feet = explicitFeet ? val : val / 12;
  return {
    rawText: `${numStr.trim()} ${explicitFeet ? 'ft' : 'in.'}`,
    inches,
    feet,
    explicitFeet,
  };
}

export function formatLengthFt(lengthFt: number): string {
  if (!Number.isFinite(lengthFt) || lengthFt <= 0) return '—';
  const totalInches = roundTo(lengthFt * 12, 3);
  const wholeFeet = Math.round(lengthFt);
  if (Math.abs(lengthFt - wholeFeet) < 0.01) {
    return `${wholeFeet}' (${Math.round(wholeFeet * 12)}")`;
  }

  // Check common eighth/sixteenth inch match (e.g. 92-5/8")
  const wholeIn = Math.floor(totalInches + 1e-6);
  const fracIn = totalInches - wholeIn;
  for (const den of [2, 4, 8, 16]) {
    const num = Math.round(fracIn * den);
    if (num > 0 && num < den && Math.abs(fracIn - num / den) < 0.02) {
      return `${wholeIn}-${num}/${den}" (${roundTo(lengthFt, 2)}')`;
    }
  }

  return `${roundTo(lengthFt, 2)}' (${roundTo(totalInches, 1)}")`;
}

export function parseDimensionsFromText(text: string): ParsedProductDimensions {
  const result: ParsedProductDimensions = {};
  const cleaned = text.trim();
  if (!cleaned) return result;

  const numPat = '(?:\\d+(?:-\\d+\\/\\d+|\\s+\\d+\\/\\d+|\\/\\d+|\\.\\d+)?)';
  const unitPat = '(?:in\\.?|inches?|["″]|ft\\.?|feet|foot|[\'′])';

  // Pattern A: 2- or 3-part explicit unit dimension groups, e.g. "3.46 in. x 192 in.", "2 in. x 4 in. x 16 ft.", "4 ft x 8 ft"
  // Also allows first token to inherit unit from second token, e.g. "4 x 8 ft"
  const groupRegex = new RegExp(
    `(${numPat})\\s*(${unitPat})?\\s*[x×]\\s*(${numPat})\\s*(${unitPat})(?:\\s*[x×]\\s*(${numPat})\\s*(${unitPat}))?`,
    'gi',
  );

  const summaryParts: string[] = [];
  let bestGroupScore = -1;

  for (const match of cleaned.matchAll(groupRegex)) {
    const n1 = match[1];
    const u1 = match[2] || match[4]; // inherit second token unit if first omitted (e.g., "4 x 8 ft")
    const n2 = match[3];
    const u2 = match[4];
    const n3 = match[5];
    const u3 = match[6];

    const tokens: DimTokenValue[] = [];
    const t1 = parseDimToken(n1, u1);
    const t2 = parseDimToken(n2, u2);
    if (t1) tokens.push(t1);
    if (t2) tokens.push(t2);
    if (n3 && u3) {
      const t3 = parseDimToken(n3, u3);
      if (t3) tokens.push(t3);
    }
    if (tokens.length < 2) continue;

    // Score groups by longest dimension so a primary board/sheet size wins over small fastener specs
    const sortedByIn = [...tokens].sort((a, b) => a.inches - b.inches);
    const maxToken = sortedByIn[sortedByIn.length - 1];
    const secondLargest = sortedByIn[sortedByIn.length - 2];

    // Treat as sheet/panel if at least two dimensions are >= 24 inches (2 ft)
    if (secondLargest.inches >= 24 && maxToken.inches >= 24) {
      const areaSqFt = roundTo(secondLargest.feet * maxToken.feet, 2);
      if (maxToken.inches > bestGroupScore) {
        bestGroupScore = maxToken.inches;
        result.coverageSqFt = areaSqFt;
        result.lengthFt = roundTo(maxToken.feet, 5);
        result.lengthIn = roundTo(maxToken.inches, 3);
        result.widthIn = roundTo(secondLargest.inches, 3);
        summaryParts.length = 0;
        summaryParts.push(`${roundTo(secondLargest.feet, 2)} ft × ${roundTo(maxToken.feet, 2)} ft (${areaSqFt} sq ft)`);
      }
    } else if (maxToken.inches >= 24 || maxToken.explicitFeet) {
      if (maxToken.inches > bestGroupScore) {
        bestGroupScore = maxToken.inches;
        result.lengthFt = roundTo(maxToken.feet, 5);
        result.lengthIn = roundTo(maxToken.inches, 3);
        // For 2D or 3D board dimensions, pick the face width (second largest when <= 24")
        if (secondLargest && secondLargest.inches < 24) {
          result.widthIn = roundTo(secondLargest.inches, 3);
        }
        summaryParts.length = 0;
        const widthDisplay = secondLargest.explicitFeet
          ? `${roundTo(secondLargest.feet, 2)} ft`
          : `${roundTo(secondLargest.inches, 3)} in.`;
        const lenDisplay = maxToken.explicitFeet
          ? `${roundTo(maxToken.feet, 2)} ft`
          : `${roundTo(maxToken.inches, 3)} in. (${formatLengthFt(maxToken.feet).split(' ')[0]})`;
        summaryParts.push(`${widthDisplay} × ${lenDisplay}`);
      }
    }
  }

  // Pattern B: Shorthand lumber like "1x4x16'" or "2x4x12 ft"
  if (result.lengthFt === undefined) {
    const shorthandRegex = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(ft\.?|'|in\.?|")(?=\s|$|[.,;)\-])/gi;
    for (const match of cleaned.matchAll(shorthandRegex)) {
      const n1 = Number(match[1]);
      const n2 = Number(match[2]);
      const n3 = Number(match[3]);
      const unit = match[4];
      if (!Number.isFinite(n3) || n3 <= 0) continue;

      if (isFeetUnit(unit)) {
        result.lengthFt = roundTo(n3, 5);
        result.lengthIn = roundTo(n3 * 12, 3);
        if (Number.isFinite(n2) && n2 > 0) {
          result.widthIn = Math.max(n1, n2);
        }
        summaryParts.push(`${n1}×${n2}×${n3}'`);
        break;
      } else if (n3 >= 24) {
        result.lengthIn = roundTo(n3, 3);
        result.lengthFt = roundTo(n3 / 12, 5);
        if (Number.isFinite(n2) && n2 > 0) {
          result.widthIn = Math.max(n1, n2);
        }
        summaryParts.push(`${n1}×${n2}×${n3} in.`);
        break;
      }
    }
  }

  // Pattern C: Standalone feet or large inch dimension (>= 24 in.)
  if (result.lengthFt === undefined) {
    const standaloneFt = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:ft\.?|feet|foot|')(?=\s|$|[.,;)\-])/i);
    if (standaloneFt) {
      const ft = Number(standaloneFt[1]);
      if (Number.isFinite(ft) && ft > 0 && ft <= 250) {
        result.lengthFt = roundTo(ft, 5);
        result.lengthIn = roundTo(ft * 12, 3);
        summaryParts.push(`${roundTo(ft, 2)} ft`);
      }
    }
  }

  if (result.lengthFt === undefined) {
    const standaloneInRegex = new RegExp(`(${numPat})\\s*(?:in\\.?|inches?|")(?=\\s|$|[.,;)\\-])`, 'gi');
    for (const match of cleaned.matchAll(standaloneInRegex)) {
      const inches = parseNumericFractionOrDecimal(match[1]);
      if (inches !== null && inches >= 24) {
        result.lengthIn = roundTo(inches, 3);
        result.lengthFt = roundTo(inches / 12, 5);
        summaryParts.push(formatLengthFt(result.lengthFt));
        break;
      }
    }
  }

  // Explicit area (sq. ft. or roofing squares)
  if (result.coverageSqFt === undefined) {
    const sqFtMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft\.?|square\s*feet?)\b/i);
    if (sqFtMatch) {
      const sqFt = Number(sqFtMatch[1]);
      if (Number.isFinite(sqFt) && sqFt > 0) {
        result.coverageSqFt = roundTo(sqFt, 2);
      }
    } else {
      const sqRollMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:sq\.?|square)\s*roll\b/i);
      if (sqRollMatch) {
        const squares = Number(sqRollMatch[1]);
        if (Number.isFinite(squares) && squares > 0) {
          result.coverageSqFt = roundTo(squares * 100, 2);
        }
      }
    }
  }

  // Explicit weight (lbs)
  const weightMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:lb\.?|lbs\.?|pounds?)\b/i);
  if (weightMatch) {
    const lbs = Number(weightMatch[1]);
    if (Number.isFinite(lbs) && lbs > 0) {
      result.weightLbs = roundTo(lbs, 2);
    }
  }

  // Explicit paint/liquid gallon volume
  const galMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*-?\s*(?:gal\.?|gallons?)\b/i);
  if (galMatch) {
    const gal = Number(galMatch[1]);
    if (Number.isFinite(gal) && gal > 0) {
      result.volumeGal = roundTo(gal, 2);
    }
  }

  // Explicit pack count or pair
  const packMatch = cleaned.match(/(\d+)\s*-?\s*(?:pack|pk|count|ct|piece|pcs)\b/i);
  if (packMatch) {
    const count = parseInt(packMatch[1], 10);
    if (Number.isFinite(count) && count > 1) {
      result.packCount = count;
    }
  } else if (/\bpair\b/i.test(cleaned)) {
    result.packCount = 2;
  }

  if (summaryParts.length > 0) {
    result.dimensionSummary = summaryParts[0];
  } else if (result.coverageSqFt !== undefined) {
    result.dimensionSummary = `${result.coverageSqFt} sq ft`;
  } else if (result.weightLbs !== undefined) {
    result.dimensionSummary = `${result.weightLbs} lb`;
  } else if (result.packCount !== undefined) {
    result.dimensionSummary = `${result.packCount}-Pack`;
  }

  return result;
}

export function parseLowesProductUrl(rawUrl: string): ParsedLowesUrl | null {
  const canonicalUrl = normalizeLowesUrl(rawUrl);
  if (!canonicalUrl) return null;

  let pathname = '';
  try {
    pathname = new URL(canonicalUrl).pathname;
  } catch {
    return null;
  }

  const pdMatch = pathname.match(/^\/pd\/([^/]+)(?:\/(\d+))?/i);
  if (!pdMatch) {
    return {
      canonicalUrl,
      title: '',
      dimensions: {},
      suggestedSpec: "Lowe's Product Link",
    };
  }

  const rawSlug = pdMatch[1];
  const productId = pdMatch[2];
  const title = normalizeSlugText(rawSlug);
  const dimensions = parseDimensionsFromText(title);

  const specParts: string[] = [];
  if (dimensions.dimensionSummary) {
    specParts.push(dimensions.dimensionSummary);
  }
  if (dimensions.weightLbs !== undefined && !dimensions.dimensionSummary?.includes('lb')) {
    specParts.push(`${dimensions.weightLbs} lb`);
  }
  if (dimensions.packCount !== undefined && !dimensions.dimensionSummary?.includes('Pack')) {
    specParts.push(`${dimensions.packCount}-Pack`);
  }
  if (productId) {
    specParts.push(`Lowe's Product #${productId}`);
  }

  return {
    canonicalUrl,
    ...(productId ? { productId } : {}),
    title,
    dimensions,
    suggestedSpec: specParts.join(' · ') || title,
  };
}

export function formatRequirementSummary(req: TakeoffRequirement): string {
  switch (req.kind) {
    case 'piece_length':
      return `${req.pieceCount} ${req.pieceLabel} × ${roundTo(req.pieceLengthFt, 2)}' (${formatLengthFt(req.pieceLengthFt)})`;
    case 'linear_run':
      return `${roundTo(req.totalLinearFt, 1)}' total ${req.runLabel}`;
    case 'area':
      return `${Math.round(req.totalAreaSqFt)} sq ft ${req.areaLabel}${
        req.wasteRatio > 0 ? ` (+${Math.round(req.wasteRatio * 100)}% waste)` : ''
      }`;
    case 'weight':
      return `${req.requiredLbs} lbs ${req.weightLabel}`;
    case 'count':
      return `${req.requiredUnits} ${req.unitLabel}`;
  }
}

export function calculateSubstitutedQuantity(
  req: TakeoffRequirement,
  sub: ItemSubstitution,
  originalQty: number,
): QuantityRecalcResult {
  if (sub.quantityMode === 'manual' && typeof sub.manualQuantity === 'number' && Number.isFinite(sub.manualQuantity)) {
    const manualQty = Math.max(0, Math.round(sub.manualQuantity));
    return {
      quantity: manualQty,
      isAuto: false,
      explanation: `Manual override: ${manualQty} ${sub.uom} (replaces default ${originalQty})`,
    };
  }

  const pack = sub.packCount && Number.isFinite(sub.packCount) && sub.packCount > 1 ? Math.round(sub.packCount) : 1;

  switch (req.kind) {
    case 'piece_length': {
      const len = sub.lengthFt && Number.isFinite(sub.lengthFt) && sub.lengthFt > 0 ? sub.lengthFt : req.defaultLengthFt;
      if (len + 0.01 >= req.pieceLengthFt) {
        const piecesPerBoard = Math.max(1, Math.floor((len + 0.01) / req.pieceLengthFt));
        const boardsNeeded = Math.ceil(req.pieceCount / piecesPerBoard);
        const qty = Math.max(1, Math.ceil(boardsNeeded / pack));
        const lenLabel = formatLengthFt(len);
        const pieceFtLabel = `${roundTo(req.pieceLengthFt, 2)}'`;
        const packNote = pack > 1 ? ` ÷ ${pack}/pk` : '';
        return {
          quantity: qty,
          isAuto: true,
          explanation: `${req.pieceCount} ${req.pieceLabel} × ${pieceFtLabel} → ${piecesPerBoard} pc${
            piecesPerBoard > 1 ? 's' : ''
          } per ${lenLabel} board${packNote} = ${qty} ${sub.uom}`,
        };
      }

      const totalLf = req.pieceCount * req.pieceLengthFt;
      const boardsNeeded = Math.ceil(totalLf / len - 1e-9);
      const qty = Math.max(1, Math.ceil(boardsNeeded / pack));
      const warning = !req.allowSplice
        ? `Substitute length (${formatLengthFt(len)}) is shorter than the required ${roundTo(
            req.pieceLengthFt,
            2,
          )}' single-piece span — requires splicing or a longer stock length.`
        : `Substitute length (${formatLengthFt(len)}) is shorter than ${roundTo(
            req.pieceLengthFt,
            2,
          )}' — verify splice layout.`;

      return {
        quantity: qty,
        isAuto: true,
        warning,
        explanation: `${req.pieceCount} ${req.pieceLabel} × ${roundTo(req.pieceLengthFt, 2)}' (${roundTo(
          totalLf,
          1,
        )} LF total) ÷ ${roundTo(len, 2)}' spliced${pack > 1 ? ` ÷ ${pack}/pk` : ''} = ${qty} ${sub.uom}`,
      };
    }

    case 'linear_run': {
      const len = sub.lengthFt && Number.isFinite(sub.lengthFt) && sub.lengthFt > 0 ? sub.lengthFt : req.defaultLengthFt;
      const minQty = req.minQuantity ?? 1;
      const boardsNeeded = Math.max(minQty, Math.ceil(req.totalLinearFt / len - 1e-9));
      const qty = Math.max(1, Math.ceil(boardsNeeded / pack));
      const warning =
        req.preferSinglePiece && len + 0.01 < req.totalLinearFt
          ? `Substitute length (${formatLengthFt(len)}) is shorter than the ${roundTo(
              req.totalLinearFt,
              1,
            )}' span and will require splicing over framing.`
          : undefined;

      return {
        quantity: qty,
        isAuto: true,
        ...(warning ? { warning } : {}),
        explanation: `${roundTo(req.totalLinearFt, 1)}' ${req.runLabel} ÷ ${roundTo(len, 2)}' stock${
          pack > 1 ? ` ÷ ${pack}/pk` : ''
        } = ${qty} ${sub.uom}`,
      };
    }

    case 'area': {
      const cov =
        sub.coverageSqFt && Number.isFinite(sub.coverageSqFt) && sub.coverageSqFt > 0
          ? sub.coverageSqFt
          : req.defaultCoverageSqFt;
      const extra = req.extraUnits ?? 0;
      const effectiveMin = req.minQuantity
        ? Math.max(1, Math.ceil(req.minQuantity * Math.min(1, req.defaultCoverageSqFt / cov) - 1e-9))
        : 1;
      const rawUnits = Math.ceil((req.totalAreaSqFt * (1 + req.wasteRatio)) / cov - 1e-9) + extra;
      const unitsNeeded = Math.max(effectiveMin, rawUnits);
      const qty = Math.max(1, Math.ceil(unitsNeeded / pack));
      const wasteNote = req.wasteRatio > 0 ? ` (+${Math.round(req.wasteRatio * 100)}% waste)` : '';
      const extraNote = extra > 0 ? ` + ${extra}` : '';
      const packNote = pack > 1 ? ` ÷ ${pack}/pk` : '';

      return {
        quantity: qty,
        isAuto: true,
        explanation: `${Math.round(req.totalAreaSqFt)} sq ft ${req.areaLabel}${wasteNote} ÷ ${roundTo(
          cov,
          1,
        )} sq ft/${sub.uom}${extraNote}${packNote} = ${qty} ${sub.uom}`,
      };
    }

    case 'weight': {
      const wt =
        sub.weightLbs && Number.isFinite(sub.weightLbs) && sub.weightLbs > 0 ? sub.weightLbs : req.defaultWeightLbs;
      const qty = Math.max(1, Math.ceil(req.requiredLbs / wt - 1e-9));
      return {
        quantity: qty,
        isAuto: true,
        explanation: `${req.requiredLbs} lbs ${req.weightLabel} ÷ ${roundTo(wt, 2)} lb/${sub.uom} = ${qty} ${sub.uom}`,
      };
    }

    case 'count': {
      const qty = Math.max(1, Math.ceil(req.requiredUnits / pack));
      return {
        quantity: qty,
        isAuto: true,
        explanation: `${req.requiredUnits} ${req.unitLabel}${pack > 1 ? ` ÷ ${pack} per pack` : ''} = ${qty} ${sub.uom}`,
      };
    }
  }
}
