import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Info,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildLowesSearchUrl,
  LOWES_REDDING_STORE,
  type LowesPriceResult,
  type LowesPricingApiError,
  type LowesProductLookupResponse,
} from '../lib/lowesCatalog';
import type { MaterialUom, PriceSourceTag } from '../lib/bidStorage';
import {
  calculateSubstitutedQuantity,
  formatLengthFt,
  formatRequirementSummary,
  isLowesProSupplyUrl,
  normalizeLowesUrl,
  parseLowesProductUrl,
  type ItemSubstitution,
  type ParsedLowesUrl,
  type TakeoffRequirement,
} from '../lib/itemSubstitutions';

export interface SubstitutionTargetItem {
  id: string;
  name: string;
  spec: string;
  quantity: number;
  uom: MaterialUom;
  defaultPrice: number;
  explanation: string;
  requirement: TakeoffRequirement;
  lowesUrl?: string;
}

interface SubstituteItemModalProps {
  targetItem: SubstitutionTargetItem;
  existingSubstitution?: ItemSubstitution;
  currentUnitPrice: number;
  currentItemNumber?: string;
  onApply: (
    substitution: ItemSubstitution,
    nextUnitPrice: number | undefined,
    nextPriceSource: PriceSourceTag | undefined,
    aiMeta?: LowesPriceResult,
  ) => void;
  onRevert?: () => void;
  onClose: () => void;
}

const ALL_UOMS: readonly MaterialUom[] = ['EA', 'SHT', 'BDL', 'ROLL', 'LBS', 'TUB', 'GL'];

function formatCleanNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '';
  return String(Number(value.toFixed(maxDecimals)));
}

function getDefaultLengthFt(req: TakeoffRequirement): number | undefined {
  if (req.kind === 'piece_length' || req.kind === 'linear_run') {
    return req.defaultLengthFt;
  }
  return undefined;
}

function getDefaultCoverageSqFt(req: TakeoffRequirement): number | undefined {
  return req.kind === 'area' ? req.defaultCoverageSqFt : undefined;
}

function getDefaultWeightLbs(req: TakeoffRequirement): number | undefined {
  return req.kind === 'weight' ? req.defaultWeightLbs : undefined;
}

export default function SubstituteItemModal({
  targetItem,
  existingSubstitution,
  currentUnitPrice,
  currentItemNumber,
  onApply,
  onRevert,
  onClose,
}: SubstituteItemModalProps) {
  const req = targetItem.requirement;

  const initialLengthFt = existingSubstitution?.lengthFt ?? getDefaultLengthFt(req);
  const initialCoverage = existingSubstitution?.coverageSqFt ?? getDefaultCoverageSqFt(req);
  const initialWeight = existingSubstitution?.weightLbs ?? getDefaultWeightLbs(req);
  const initialParsed = existingSubstitution?.productUrl
    ? parseLowesProductUrl(existingSubstitution.productUrl)
    : null;

  const [productUrlInput, setProductUrlInput] = useState<string>(existingSubstitution?.productUrl ?? '');
  const [parsedUrlInfo, setParsedUrlInfo] = useState<ParsedLowesUrl | null>(initialParsed);
  const [name, setName] = useState<string>(existingSubstitution?.name ?? '');
  const [spec, setSpec] = useState<string>(existingSubstitution?.spec ?? '');
  const [itemNumber, setItemNumber] = useState<string>(
    existingSubstitution?.itemNumber ?? (existingSubstitution ? currentItemNumber ?? '' : ''),
  );
  const [uom, setUom] = useState<MaterialUom>(existingSubstitution?.uom ?? targetItem.uom);
  const [unitPriceInput, setUnitPriceInput] = useState<string>(
    existingSubstitution && currentUnitPrice > 0 ? currentUnitPrice.toFixed(2) : '',
  );
  const [unitPriceEditedManually, setUnitPriceEditedManually] = useState<boolean>(false);

  const [lengthUnit, setLengthUnit] = useState<'ft' | 'in'>('ft');
  const [lengthInput, setLengthInput] = useState<string>(
    initialLengthFt !== undefined ? formatCleanNumber(initialLengthFt) : '',
  );
  const [coverageInput, setCoverageInput] = useState<string>(
    initialCoverage !== undefined ? formatCleanNumber(initialCoverage, 2) : '',
  );
  const [weightInput, setWeightInput] = useState<string>(
    initialWeight !== undefined ? formatCleanNumber(initialWeight, 2) : '',
  );
  const [packCountInput, setPackCountInput] = useState<string>(
    existingSubstitution?.packCount ? String(existingSubstitution.packCount) : '1',
  );

  const [quantityMode, setQuantityMode] = useState<'auto' | 'manual'>(
    existingSubstitution?.quantityMode ?? 'auto',
  );
  const [manualQtyInput, setManualQtyInput] = useState<string>(
    existingSubstitution?.manualQuantity !== undefined
      ? String(existingSubstitution.manualQuantity)
      : String(targetItem.quantity),
  );

  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [lookupBanner, setLookupBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
    actionUrl?: string;
    sources?: Array<{ title: string; url: string }>;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [fetchedAiMeta, setFetchedAiMeta] = useState<LowesPriceResult | undefined>(undefined);
  const [fetchedPriceSource, setFetchedPriceSource] = useState<PriceSourceTag | undefined>(undefined);

  const parsedLengthFt = useMemo(() => {
    const val = parseFloat(lengthInput);
    if (!Number.isFinite(val) || val <= 0) return undefined;
    return lengthUnit === 'in' ? val / 12 : val;
  }, [lengthInput, lengthUnit]);

  const parsedCoverageSqFt = useMemo(() => {
    const val = parseFloat(coverageInput);
    return Number.isFinite(val) && val > 0 ? val : undefined;
  }, [coverageInput]);

  const parsedWeightLbs = useMemo(() => {
    const val = parseFloat(weightInput);
    return Number.isFinite(val) && val > 0 ? val : undefined;
  }, [weightInput]);

  const parsedPackCount = useMemo(() => {
    const val = parseInt(packCountInput, 10);
    return Number.isFinite(val) && val > 1 ? val : undefined;
  }, [packCountInput]);

  const parsedManualQty = useMemo(() => {
    const val = parseInt(manualQtyInput, 10);
    return Number.isFinite(val) && val >= 0 ? val : targetItem.quantity;
  }, [manualQtyInput, targetItem.quantity]);

  const previewSubstitution = useMemo<ItemSubstitution>(
    () => ({
      targetItemId: targetItem.id,
      name: name.trim() || targetItem.name,
      spec: spec.trim(),
      uom,
      quantityMode,
      ...(parsedLengthFt !== undefined ? { lengthFt: parsedLengthFt } : {}),
      ...(parsedCoverageSqFt !== undefined ? { coverageSqFt: parsedCoverageSqFt } : {}),
      ...(parsedWeightLbs !== undefined ? { weightLbs: parsedWeightLbs } : {}),
      ...(parsedPackCount !== undefined ? { packCount: parsedPackCount } : {}),
      ...(quantityMode === 'manual' ? { manualQuantity: parsedManualQty } : {}),
    }),
    [
      targetItem.id,
      targetItem.name,
      name,
      spec,
      uom,
      quantityMode,
      parsedLengthFt,
      parsedCoverageSqFt,
      parsedWeightLbs,
      parsedPackCount,
      parsedManualQty,
    ],
  );

  const recalcPreview = useMemo(
    () => calculateSubstitutedQuantity(req, previewSubstitution, targetItem.quantity),
    [req, previewSubstitution, targetItem.quantity],
  );

  const parsedUnitPrice = useMemo(() => {
    if (!unitPriceInput.trim()) return undefined;
    const val = parseFloat(unitPriceInput);
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : undefined;
  }, [unitPriceInput]);

  const effectivePreviewUnitPrice = parsedUnitPrice ?? currentUnitPrice;
  const originalLineTotal = targetItem.quantity * currentUnitPrice;
  const newLineTotal = recalcPreview.quantity * effectivePreviewUnitPrice;
  const costDelta = newLineTotal - originalLineTotal;

  const setLengthFromFt = (ft: number, targetDisplayUnit: 'ft' | 'in' = lengthUnit) => {
    const displayValue = targetDisplayUnit === 'in' ? ft * 12 : ft;
    setLengthInput(formatCleanNumber(displayValue, targetDisplayUnit === 'in' ? 2 : 4));
  };

  const handleToggleLengthUnit = (nextUnit: 'ft' | 'in') => {
    if (nextUnit === lengthUnit) return;
    const currentVal = parseFloat(lengthInput);
    setLengthUnit(nextUnit);
    if (Number.isFinite(currentVal) && currentVal > 0) {
      const ft = lengthUnit === 'in' ? currentVal / 12 : currentVal;
      setLengthFromFt(ft, nextUnit);
    }
  };

  const applyDetectedDimensions = (dims: {
    lengthFt?: number | null;
    coverageSqFt?: number | null;
    weightLbs?: number | null;
    packCount?: number | null;
    volumeGal?: number | null;
  }) => {
    if (typeof dims.lengthFt === 'number' && dims.lengthFt > 0) {
      setLengthFromFt(dims.lengthFt);
    }
    if (typeof dims.coverageSqFt === 'number' && dims.coverageSqFt > 0) {
      setCoverageInput(formatCleanNumber(dims.coverageSqFt, 2));
    } else if (
      targetItem.id === 'primer_paint' &&
      typeof dims.volumeGal === 'number' &&
      dims.volumeGal > 0
    ) {
      setCoverageInput(String(Math.round(dims.volumeGal * 350)));
    }
    if (typeof dims.weightLbs === 'number' && dims.weightLbs > 0) {
      setWeightInput(formatCleanNumber(dims.weightLbs, 2));
      if (req.kind === 'weight' && dims.weightLbs > 1) {
        setUom('EA');
      }
    }
    if (typeof dims.packCount === 'number' && dims.packCount > 1) {
      setPackCountInput(String(Math.round(dims.packCount)));
    }
  };

  const handleUrlChange = (raw: string) => {
    setProductUrlInput(raw);
    setFormError(null);
    const parsed = parseLowesProductUrl(raw);
    setParsedUrlInfo(parsed);

    if (parsed) {
      if (parsed.title) {
        setName(parsed.title);
      }
      if (parsed.suggestedSpec) {
        setSpec(parsed.suggestedSpec);
      }
      applyDetectedDimensions(parsed.dimensions);
    }
  };

  const handleFetchAiDetails = async () => {
    if (isLookingUp) return;

    const trimmedUrl = productUrlInput.trim();
    if (trimmedUrl && isLowesProSupplyUrl(trimmedUrl)) {
      setLookupBanner({
        type: 'error',
        message: 'lowesprosupply.com is a separate B2B catalog — shop only on www.lowes.com and paste a www.lowes.com URL.',
      });
      return;
    }
    const canonicalUrl = trimmedUrl ? normalizeLowesUrl(trimmedUrl) : null;
    if (trimmedUrl && !canonicalUrl) {
      setLookupBanner({
        type: 'error',
        message: "Please enter a valid lowes.com URL (for example, https://www.lowes.com/pd/...) before running AI lookup.",
      });
      return;
    }

    const trimmedQuery = name.trim();
    const trimmedItemNum = itemNumber.trim();
    if (!canonicalUrl && !trimmedQuery && !trimmedItemNum) {
      setLookupBanner({
        type: 'warning',
        message: "Paste a Lowe's product URL, enter a Lowe's Item #, or type a product name first.",
      });
      return;
    }

    setIsLookingUp(true);
    setLookupBanner(null);
    setFormError(null);

    try {
      const res = await fetch('/api/lowes-product-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(canonicalUrl ? { url: canonicalUrl } : {}),
          ...(!canonicalUrl && trimmedQuery ? { query: trimmedQuery } : {}),
          ...(trimmedItemNum ? { itemNumber: trimmedItemNum } : {}),
          targetItemName: targetItem.name,
          targetUom: uom,
        }),
      });

      const data = (await res.json()) as LowesProductLookupResponse | LowesPricingApiError;
      if (!res.ok) {
        const apiErr = data as LowesPricingApiError;
        setLookupBanner({
          type: 'error',
          message: apiErr.error || `Product lookup failed (status ${res.status}). You can still fill in price and dimensions manually below.`,
          actionUrl: apiErr.actionUrl,
        });
        return;
      }

      const okData = data as LowesProductLookupResponse;
      const prod = okData.product;

      if (prod.productUrl) {
        setProductUrlInput(prod.productUrl);
        const reparsed = parseLowesProductUrl(prod.productUrl);
        if (reparsed) setParsedUrlInfo(reparsed);
      }
      if (prod.title) {
        setName(prod.title);
      }
      if (prod.spec) {
        setSpec(prod.spec);
      }
      if (prod.itemNumber) {
        setItemNumber(prod.itemNumber);
      }
      if (prod.uom) {
        setUom(prod.uom);
      }

      applyDetectedDimensions({
        lengthFt: prod.lengthFt,
        coverageSqFt: prod.coverageSqFt,
        weightLbs: prod.weightLbs,
        packCount: prod.packCount,
      });

      if (prod.unitPrice !== null) {
        setUnitPriceInput(prod.unitPrice.toFixed(2));
        setUnitPriceEditedManually(false);

        const sourceTag: PriceSourceTag =
          prod.priceBasis === 'store_redding_1926'
            ? 'ai_redding'
            : prod.priceBasis === 'regional_retail_estimate'
              ? 'ai_market'
              : 'ai_estimate';
        setFetchedPriceSource(sourceTag);
        setFetchedAiMeta({
          id: targetItem.id,
          unitPrice: prod.unitPrice,
          matchedProduct: prod.title,
          itemNumber: prod.itemNumber,
          productUrl: prod.productUrl,
          priceBasis: prod.priceBasis,
          notes: prod.notes,
          checkedAt: okData.checkedAt,
          cached: okData.cached,
          sources: okData.sources,
        });

        setLookupBanner({
          type: 'success',
          message: `Matched ${prod.title} → $${prod.unitPrice.toFixed(2)} / ${prod.uom}${
            prod.itemNumber ? ` (Item #${prod.itemNumber})` : ''
          }.${prod.notes ? ` ${prod.notes}` : ''}`,
          sources: okData.sources,
        });
      } else {
        setLookupBanner({
          type: 'warning',
          message: `Found product details for "${prod.title}", but no live price was returned.${
            prod.notes ? ` ${prod.notes}` : ''
          } Open the Lowe's link to check Store #${LOWES_REDDING_STORE.storeNumber} price and enter it manually.`,
          sources: okData.sources,
        });
      }
    } catch (err) {
      setLookupBanner({
        type: 'error',
        message:
          err instanceof Error && err.message
            ? `${err.message} You can still enter the price and dimensions manually.`
            : 'Unable to reach product lookup endpoint. Enter details manually below.',
      });
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Enter a product name or paste a Lowe's product URL.");
      return;
    }

    const trimmedUrl = productUrlInput.trim();
    let canonicalUrl: string | undefined;
    if (trimmedUrl) {
      if (isLowesProSupplyUrl(trimmedUrl)) {
        setFormError('lowesprosupply.com is a separate B2B catalog — shop only on www.lowes.com.');
        return;
      }
      const normalized = normalizeLowesUrl(trimmedUrl);
      if (!normalized) {
        setFormError("Lowe's URL must be a valid www.lowes.com address (e.g. https://www.lowes.com/pd/...).");
        return;
      }
      canonicalUrl = normalized;
    }

    const trimmedItemNum = itemNumber.trim().slice(0, 64) || undefined;
    const substitution: ItemSubstitution = {
      targetItemId: targetItem.id,
      name: trimmedName,
      spec: spec.trim() || "Substituted Lowe's Material",
      uom,
      quantityMode,
      substitutedAt: new Date().toISOString(),
      ...(canonicalUrl ? { productUrl: canonicalUrl } : {}),
      ...(trimmedItemNum ? { itemNumber: trimmedItemNum } : {}),
      ...(parsedLengthFt !== undefined ? { lengthFt: parsedLengthFt } : {}),
      ...(parsedCoverageSqFt !== undefined ? { coverageSqFt: parsedCoverageSqFt } : {}),
      ...(parsedWeightLbs !== undefined ? { weightLbs: parsedWeightLbs } : {}),
      ...(parsedPackCount !== undefined ? { packCount: parsedPackCount } : {}),
      ...(quantityMode === 'manual' ? { manualQuantity: parsedManualQty } : {}),
    };

    let nextUnitPrice: number | undefined;
    let nextPriceSource: PriceSourceTag | undefined;
    let aiMetaToSave: LowesPriceResult | undefined;

    if (parsedUnitPrice !== undefined) {
      nextUnitPrice = parsedUnitPrice;
      if (
        fetchedAiMeta &&
        !unitPriceEditedManually &&
        fetchedAiMeta.unitPrice === parsedUnitPrice &&
        fetchedPriceSource
      ) {
        nextPriceSource = fetchedPriceSource;
        aiMetaToSave = fetchedAiMeta;
      } else {
        nextPriceSource = 'manual';
      }
    }

    onApply(substitution, nextUnitPrice, nextPriceSource, aiMetaToSave);
  };

  const directLowesHref =
    normalizeLowesUrl(productUrlInput) ||
    (itemNumber.trim() ? buildLowesSearchUrl(itemNumber.trim()) : undefined) ||
    (name.trim() ? buildLowesSearchUrl(name.trim()) : targetItem.lowesUrl);

  const lengthConversionHint = useMemo(() => {
    const val = parseFloat(lengthInput);
    if (!Number.isFinite(val) || val <= 0) return null;
    if (lengthUnit === 'ft') {
      return `= ${formatCleanNumber(val * 12, 2)} in.`;
    }
    return `= ${formatCleanNumber(val / 12, 3)} ft`;
  }, [lengthInput, lengthUnit]);

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="bg-[#7E1524] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#F4B323]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-black/25 flex items-center justify-center text-[#F4B323] shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base font-cinzel text-white leading-tight">
                Substitute Lowe&apos;s Material
              </h3>
              <p className="text-[0.6875rem] text-amber-200 truncate">
                Replacing: {targetItem.name} &middot; Default: {targetItem.quantity} {targetItem.uom}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white hover:bg-black/20 rounded-lg cursor-pointer shrink-0"
            aria-label="Close substitute modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-700">
          {/* 1. Lowe's Product URL & AI Lookup */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="sub-lowes-url" className="font-bold text-[#004990] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>Paste Lowe&apos;s Product URL</span>
              </label>
              {directLowesHref && (
                <a
                  href={directLowesHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-[#004990] hover:underline"
                >
                  <span>Open on Lowes.com</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="sub-lowes-url"
                type="url"
                value={productUrlInput}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://www.lowes.com/pd/LP-SmartSide-3-46-in-in-x-192-in-in-.../5015216133"
                className="flex-1 px-2.5 py-1.5 border border-blue-300 rounded-lg bg-white text-xs text-slate-900 focus:border-[#004990] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleFetchAiDetails}
                disabled={isLookingUp}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#004990] hover:bg-[#003870] disabled:bg-blue-400 text-white font-bold text-[0.6875rem] cursor-pointer disabled:cursor-wait shrink-0 shadow-2xs"
              >
                {isLookingUp ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Fetching...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Fetch Price &amp; Details</span>
                  </>
                )}
              </button>
            </div>

            {parsedUrlInfo && (
              <div className="flex flex-wrap items-center gap-2 text-[0.6875rem] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="font-semibold">Parsed from URL:</span>
                <span>
                  {parsedUrlInfo.dimensions.lengthFt !== undefined
                    ? formatLengthFt(parsedUrlInfo.dimensions.lengthFt)
                    : parsedUrlInfo.dimensions.dimensionSummary || parsedUrlInfo.title || "Lowe's product"}
                </span>
                {parsedUrlInfo.productId && (
                  <span className="font-mono text-[0.625rem] bg-white px-1.5 py-0.2 rounded border border-emerald-200">
                    ID {parsedUrlInfo.productId}
                  </span>
                )}
              </div>
            )}

            {lookupBanner && (
              <div
                className={`rounded-lg border px-3 py-2 text-[0.6875rem] space-y-1 ${
                  lookupBanner.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : lookupBanner.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                <div>{lookupBanner.message}</div>
                {lookupBanner.actionUrl && (
                  <a
                    href={lookupBanner.actionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#004990] hover:underline"
                  >
                    <span>Check Google AI Studio Quota</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {lookupBanner.sources && lookupBanner.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {lookupBanner.sources.slice(0, 3).map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[0.625rem] text-[#004990] hover:underline max-w-[14rem] truncate"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Substitute Product Details */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-12">
              <label htmlFor="sub-name" className="block font-semibold text-slate-700 mb-1">
                Substitute Product Name <span className="text-red-600">*</span>
              </label>
              <input
                id="sub-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. LP SmartSide 3.46 in. x 192 in. Pre-Primed Engineered Wood Composite Basic Trim Board"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg focus:border-[#7E1524] focus:outline-none font-medium text-slate-900"
              />
            </div>

            <div className="col-span-12">
              <label htmlFor="sub-spec" className="block font-semibold text-slate-700 mb-1">
                Trade Spec / Description
              </label>
              <input
                id="sub-spec"
                type="text"
                value={spec}
                onChange={(e) => setSpec(e.target.value)}
                placeholder="Dimensions, thickness, grade, or finish note"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg focus:border-[#7E1524] focus:outline-none text-slate-800"
              />
            </div>

            <div className="col-span-5 sm:col-span-4">
              <label htmlFor="sub-item-number" className="block font-semibold text-slate-700 mb-1">
                Lowe&apos;s Item #
              </label>
              <input
                id="sub-item-number"
                type="text"
                value={itemNumber}
                onChange={(e) => setItemNumber(e.target.value.slice(0, 64))}
                placeholder="e.g. 5859214"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono focus:border-[#004990] focus:outline-none"
              />
            </div>

            <div className="col-span-4 sm:col-span-5">
              <label htmlFor="sub-unit-price" className="block font-semibold text-slate-700 mb-1">
                Unit Price ($)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1.5 text-slate-400">$</span>
                <input
                  id="sub-unit-price"
                  type="text"
                  inputMode="decimal"
                  value={unitPriceInput}
                  onChange={(e) => {
                    const stripped = e.target.value.replace(/[^0-9.]/g, '');
                    const dotIdx = stripped.indexOf('.');
                    const clean =
                      dotIdx === -1
                        ? stripped
                        : `${stripped.slice(0, dotIdx + 1)}${stripped.slice(dotIdx + 1).replace(/\./g, '')}`;
                    setUnitPriceInput(clean);
                    setUnitPriceEditedManually(true);
                  }}
                  placeholder={`Keep ${currentUnitPrice.toFixed(2)}`}
                  className="w-full pl-6 pr-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-right focus:border-[#7E1524] focus:outline-none"
                />
              </div>
            </div>

            <div className="col-span-3">
              <label htmlFor="sub-uom" className="block font-semibold text-slate-700 mb-1">
                Unit
              </label>
              <select
                id="sub-uom"
                value={uom}
                onChange={(e) => setUom(e.target.value as MaterialUom)}
                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono bg-white focus:border-[#7E1524] focus:outline-none"
              >
                {ALL_UOMS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Shed Configuration Quantity Recalculation */}
          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-300/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[#7E1524] flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-[#7E1524]" />
                <span>Shed Configuration Quantity Adjustment</span>
              </div>
              <span className="text-[0.6875rem] font-mono bg-white px-2 py-0.5 rounded border border-amber-300 text-slate-700">
                Need: {formatRequirementSummary(req)}
              </span>
            </div>

            {/* Dimension Inputs based on Requirement Kind */}
            {(req.kind === 'piece_length' || req.kind === 'linear_run') && (
              <div className="grid grid-cols-12 gap-3 items-end">
                <div className="col-span-8">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="sub-length" className="font-semibold text-slate-700">
                      Substitute Board / Piece Length
                    </label>
                    <div className="inline-flex rounded border border-slate-300 bg-white p-0.5 text-[0.625rem]">
                      <button
                        type="button"
                        onClick={() => handleToggleLengthUnit('ft')}
                        className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                          lengthUnit === 'ft' ? 'bg-[#7E1524] text-white' : 'text-slate-600'
                        }`}
                      >
                        ft
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleLengthUnit('in')}
                        className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                          lengthUnit === 'in' ? 'bg-[#7E1524] text-white' : 'text-slate-600'
                        }`}
                      >
                        in
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="sub-length"
                      type="number"
                      min="0.1"
                      step="any"
                      value={lengthInput}
                      onChange={(e) => setLengthInput(e.target.value)}
                      placeholder={lengthUnit === 'in' ? '192' : '16'}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                    />
                    {lengthConversionHint && (
                      <span className="text-[0.6875rem] font-mono text-slate-600 whitespace-nowrap">
                        {lengthConversionHint}
                      </span>
                    )}
                  </div>
                </div>

                <div className="col-span-4">
                  <label htmlFor="sub-pack-linear" className="block font-semibold text-slate-700 mb-1">
                    Units / Pack
                  </label>
                  <input
                    id="sub-pack-linear"
                    type="number"
                    min="1"
                    step="1"
                    value={packCountInput}
                    onChange={(e) => setPackCountInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {req.kind === 'area' && (
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-3 items-end">
                  <div className="col-span-8">
                    <label htmlFor="sub-coverage" className="block font-semibold text-slate-700 mb-1">
                      Coverage per Purchasing Unit (sq ft)
                    </label>
                    <input
                      id="sub-coverage"
                      type="number"
                      min="0.5"
                      step="any"
                      value={coverageInput}
                      onChange={(e) => setCoverageInput(e.target.value)}
                      placeholder={String(req.defaultCoverageSqFt)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                    />
                  </div>
                  <div className="col-span-4">
                    <label htmlFor="sub-pack-area" className="block font-semibold text-slate-700 mb-1">
                      Units / Pack
                    </label>
                    <input
                      id="sub-pack-area"
                      type="number"
                      min="1"
                      step="1"
                      value={packCountInput}
                      onChange={(e) => setPackCountInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[0.625rem]">
                  <span className="text-slate-500">Quick sizes:</span>
                  {targetItem.id === 'primer_paint' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCoverageInput('350');
                          setUom('GL');
                        }}
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        1 Gal (350 sq ft)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoverageInput('1750');
                          setUom('EA');
                        }}
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        5 Gal Bucket (1,750 sq ft)
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setCoverageInput('32')}
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        4×8 Sheet (32 sq ft)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCoverageInput('36')}
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        4×9 Sheet (36 sq ft)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCoverageInput('40')}
                        className="px-2 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        4×10 Sheet (40 sq ft)
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {req.kind === 'weight' && (
              <div className="space-y-2">
                <label htmlFor="sub-weight" className="block font-semibold text-slate-700">
                  Weight per Box / Pail (lbs)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="sub-weight"
                    type="number"
                    min="0.1"
                    step="any"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="w-32 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                  />
                  {[1, 5, 30].map((lbs) => (
                    <button
                      key={lbs}
                      type="button"
                      onClick={() => {
                        setWeightInput(String(lbs));
                        setUom(lbs === 1 ? 'LBS' : 'EA');
                      }}
                      className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[0.6875rem] font-medium cursor-pointer"
                    >
                      {lbs} lb {lbs === 1 ? '(Bulk)' : 'Box'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {req.kind === 'count' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sub-pack-count" className="block font-semibold text-slate-700 mb-1">
                    Pieces per Pack / Unit
                  </label>
                  <input
                    id="sub-pack-count"
                    type="number"
                    min="1"
                    step="1"
                    value={packCountInput}
                    onChange={(e) => setPackCountInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono focus:border-[#7E1524] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Auto vs Manual Quantity Mode */}
            <div className="pt-2 border-t border-amber-200/80 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setQuantityMode('auto')}
                    className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-bold cursor-pointer ${
                      quantityMode === 'auto' ? 'bg-[#7E1524] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Auto-Calculate from Shed Config
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (quantityMode === 'auto') {
                        setManualQtyInput(String(recalcPreview.quantity));
                      }
                      setQuantityMode('manual');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-bold cursor-pointer ${
                      quantityMode === 'manual' ? 'bg-[#7E1524] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Manual Qty Override
                  </button>
                </div>

                {quantityMode === 'manual' && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="sub-manual-qty" className="font-semibold text-slate-700">
                      Qty:
                    </label>
                    <input
                      id="sub-manual-qty"
                      type="number"
                      min="0"
                      step="1"
                      value={manualQtyInput}
                      onChange={(e) => setManualQtyInput(e.target.value)}
                      className="w-20 px-2 py-1 border border-slate-300 rounded bg-white font-mono font-bold text-center focus:border-[#7E1524] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Live Recalculation Result */}
              <div className="bg-white rounded-lg border border-amber-200 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[0.6875rem] text-slate-500">
                    Default: <strong className="font-mono text-slate-700">{targetItem.quantity} {targetItem.uom}</strong>
                  </span>
                  <span className="text-xs font-bold text-[#7E1524] font-mono">
                    Updated Qty: {recalcPreview.quantity} {uom}
                  </span>
                </div>
                <div className="text-[0.6875rem] text-slate-700 font-mono flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>{recalcPreview.explanation}</span>
                </div>
                {recalcPreview.warning && (
                  <div className="text-[0.6875rem] text-amber-950 bg-amber-100/80 border border-amber-300 rounded px-2 py-1.5 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#7E1524] shrink-0 mt-0.5" />
                    <span>{recalcPreview.warning}</span>
                  </div>
                )}
              </div>

              {/* Cost Comparison */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] bg-slate-900 text-white rounded-lg px-3 py-2 font-mono">
                <span>
                  Original: ${originalLineTotal.toFixed(2)} ({targetItem.quantity} × ${currentUnitPrice.toFixed(2)})
                </span>
                <span>
                  Substitute: ${newLineTotal.toFixed(2)} ({recalcPreview.quantity} × ${effectivePreviewUnitPrice.toFixed(2)})
                </span>
                <span
                  className={`font-bold ${
                    costDelta < 0 ? 'text-emerald-300' : costDelta > 0 ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {costDelta >= 0 ? `+$${costDelta.toFixed(2)}` : `-$${Math.abs(costDelta).toFixed(2)}`}
                </span>
              </div>
            </div>
          </div>

          {formError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-900 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              {existingSubstitution && onRevert && (
                <button
                  type="button"
                  onClick={onRevert}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-200 font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Revert to Default</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#7E1524] hover:bg-[#68101C] text-white font-bold cursor-pointer shadow-xs"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#F4B323]" />
                <span>Apply Substitution</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
