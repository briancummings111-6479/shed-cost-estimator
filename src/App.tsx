/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Printer,
  RotateCcw,
  Hammer,
  DollarSign,
  AlertTriangle,
  Info,
  PhoneCall,
  CheckCircle2,
  FileSpreadsheet,
  Building2,
  ChevronDown,
  Layers,
  Sparkles,
  HelpCircle,
  Eye,
  Sliders,
  Maximize2,
  Download,
  ExternalLink,
  X,
  FileText,
  GraduationCap,
  ShieldCheck,
  Check,
  RefreshCw,
  Loader2,
  MapPin,
  Globe,
  Save,
  Share2,
  FolderOpen,
  Upload,
  Copy,
  Trash2,
  StickyNote,
  Phone,
  Mail,
  Link2,
  Plus,
  Search,
  ArrowLeftRight
} from 'lucide-react';
import SubstituteItemModal, { type SubstitutionTargetItem } from './components/SubstituteItemModal';
import {
  calculateSubstitutedQuantity,
  type ItemSubstitution,
  type TakeoffRequirement,
} from './lib/itemSubstitutions';
import {
  buildLowesSearchUrl,
  LOWES_CATALOG,
  LOWES_REDDING_STORE,
  resolveLowesProduct,
  type LowesPriceLookupItemInput,
  type LowesPriceResult,
  type LowesPriceSource,
  type LowesPricingApiError,
  type LowesPricingApiResponse,
} from './lib/lowesCatalog';
import {
  buildBidShareUrl,
  createAdditionalItemId,
  createDefaultJobInfo,
  createDefaultShedConfig,
  createSaveId,
  decodeSharedBidInput,
  deleteSavedBid,
  encodeBidShareCode,
  extractSharedBidFromLocation,
  formatSiteAddress,
  listSavedBids,
  loadWorkingDraft,
  normalizeItemSubstitutions,
  saveWorkingDraft,
  upsertSavedBid,
  type AdditionalSupplierItem,
  type BuildModel,
  type DoorType,
  type FoundationType,
  type InteriorFinish,
  type JobInfo,
  type JoistSpacing,
  type MaterialUom,
  type Overhang,
  type PriceSourceTag,
  type RoofPitch,
  type RoofingMaterial,
  type RoofStyle,
  type SavedBidPayload,
  type ShedConfig,
  type ShedLength,
  type ShedWidth,
  type SidingType,
  type StudSpacing,
  type Ventilation,
  type WallHeight,
  type WindowCount,
} from './lib/bidStorage';

export { LOWES_CATALOG, LOWES_REDDING_STORE };

// --- TYPES & INTERFACES ---

interface MaterialItem {
  id: string;
  category: 1 | 2 | 3 | 4 | 5 | 6;
  categoryTitle: string;
  name: string;
  spec: string;
  quantity: number;
  uom: MaterialUom;
  defaultPrice: number;
  explanation: string;
  lowesUrl?: string;
  lowesModel?: string;
  lowesTitle?: string;
  lowesSearchQuery?: string;
  requirement?: TakeoffRequirement;
  substitution?: ItemSubstitution;
  originalItem?: {
    name: string;
    spec: string;
    quantity: number;
    uom: MaterialUom;
    defaultPrice: number;
    explanation: string;
  };
  substitutionWarning?: string;
}

interface PriceCheckBannerState {
  type: 'success' | 'warning' | 'error';
  title: string;
  message: string;
  actionUrl?: string;
  sources?: LowesPriceSource[];
  modelUsed?: string;
  checkedAt?: string;
}

// Baseline Trade Price Defaults
const DEFAULT_BASELINE_PRICES: Record<string, number> = {
  // Foundation & Floor
  'found_skids_pt': 24.50,
  'found_piers_block': 11.25,
  'found_rim_joists': 16.75,
  'found_floor_joists': 13.90,
  'found_subfloor_osb': 32.50,
  'found_subfloor_glue': 9.25,
  'found_sill_sealer': 14.50,
  'found_slab_anchors': 2.35,

  // Framing
  'frame_plates_long': 7.95,
  'frame_plates_short': 6.40,
  'frame_studs': 4.95,
  'frame_headers': 9.40,
  'frame_transit_braces': 7.85,
  'frame_rafters': 11.50,
  'frame_ridge_board': 19.50,

  // Sheathing, Siding, Trim
  'sheath_roof_osb': 17.80,
  'siding_panels': 38.50,
  'trim_corners': 12.75,
  'trim_fascia': 16.25,
  'interior_sheathing': 19.50,

  // Roofing & Weather Barrier
  'roof_underlayment': 68.00,
  'roof_drip_edge': 8.50,
  'roof_cover_material': 38.50,
  'roof_ventilation': 18.50,

  // Hardware & Fasteners
  'fasteners_16d_framing': 3.45,
  'fasteners_8d_sheathing': 3.65,
  'fasteners_roofing_nails': 3.85,
  'door_unit_or_hinges': 9.50,
  'door_lock_latch': 34.00,
  'door_cane_bolts': 12.50,
  'door_prehung_unit': 285.00,
  'window_units': 89.00,
  'primer_paint': 42.00,
  'exterior_caulk': 7.50,
};

function getStandardBoardLength(neededFt: number): number {
  const standardStock = [8, 10, 12, 14, 16, 20, 24];
  for (const s of standardStock) {
    if (s >= neededFt - 0.05) return s;
  }
  return 24;
}

// --- CHYBA LOGO COMPONENT ---
export function ChybaLogo({ className = 'h-14', isLight = false }: { className?: string; isLight?: boolean }) {
  return (
    <div className={`flex items-center shrink-0 ${className}`}>
      <img
        src="/chyba-logo.svg"
        alt="California Heritage YouthBuild Academy Logo"
        className="h-full w-auto object-contain select-none"
        onError={(e) => {
          // Graceful SVG fallback if image path ever fails
          e.currentTarget.style.display = 'none';
        }}
      />
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildDefaultPriceSources(): Record<string, PriceSourceTag> {
  const sources: Record<string, PriceSourceTag> = {};
  Object.keys(DEFAULT_BASELINE_PRICES).forEach((k) => {
    sources[k] = 'baseline';
  });
  return sources;
}

const INDIVIDUAL_FINISH_PRESETS: Record<'primer' | 'paint' | 'caulk', Omit<AdditionalSupplierItem, 'id'>> = {
  primer: {
    name: 'Valspar Exterior Latex Primer (1 Gal)',
    sku: 'Valspar Primer 1 Gal',
    description: 'Exterior bonding primer for bare wood, siding, and trim',
    quantity: 1,
    uom: 'GL',
    unitPrice: 36.0,
  },
  paint: {
    name: 'Valspar Duramax Exterior Paint (1 Gal)',
    sku: 'Valspar Duramax 1 Gal',
    description: '100% acrylic exterior siding & trim finish coat',
    quantity: 2,
    uom: 'GL',
    unitPrice: 44.0,
  },
  caulk: {
    name: 'DAP Dynaflex 230 Exterior Sealant & Caulk (10.1 oz)',
    sku: 'DAP Dynaflex 230',
    description: 'Elastomeric exterior caulk for trim, door jambs, and window seams',
    quantity: 4,
    uom: 'TUB',
    unitPrice: 7.5,
  },
};

export default function App() {
  // --- STATE ---
  const [jobInfo, setJobInfo] = useState<JobInfo>(() => createDefaultJobInfo());
  const [config, setConfig] = useState<ShedConfig>(() => createDefaultShedConfig());
  const [unitPrices, setUnitPrices] = useState<Record<string, number>>(() => ({ ...DEFAULT_BASELINE_PRICES }));
  const [priceSources, setPriceSources] = useState<Record<string, PriceSourceTag>>(() => buildDefaultPriceSources());
  const [lowesItemNumbers, setLowesItemNumbers] = useState<Record<string, string>>({});
  const [itemSubstitutions, setItemSubstitutions] = useState<Record<string, ItemSubstitution>>({});
  const [substitutingItemId, setSubstitutingItemId] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [additionalItems, setAdditionalItems] = useState<AdditionalSupplierItem[]>([]);
  const [additionalItemsNotes, setAdditionalItemsNotes] = useState<string>('');

  const [currentSaveId, setCurrentSaveId] = useState<string>(() => createSaveId());
  const [savedBids, setSavedBids] = useState<SavedBidPayload[]>([]);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [showSaveShareModal, setShowSaveShareModal] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [shareFeedback, setShareFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [sharedBidBanner, setSharedBidBanner] = useState<string | null>(null);

  const didHydrateRef = useRef(false);
  const skipNextChangeTrackingRef = useRef(true);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const [aiPriceMeta, setAiPriceMeta] = useState<Record<string, LowesPriceResult>>({});
  const [isCheckingAllPrices, setIsCheckingAllPrices] = useState<boolean>(false);
  const [checkingItemIds, setCheckingItemIds] = useState<Record<string, boolean>>({});
  const [priceCheckProgress, setPriceCheckProgress] = useState<string | null>(null);
  const [priceCheckBanner, setPriceCheckBanner] = useState<PriceCheckBannerState | null>(null);
  const [activeTab, setActiveTab] = useState<'takeoff' | 'printPreview' | 'schematic'>('takeoff');
  const [showCallGuideModal, setShowCallGuideModal] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [printSuccessNotice, setPrintSuccessNotice] = useState<string | null>(null);

  const mergeWithBaselinePrices = (
    incoming: Record<string, number>,
    extraItems: AdditionalSupplierItem[] = [],
  ): Record<string, number> => {
    const merged: Record<string, number> = {
      ...DEFAULT_BASELINE_PRICES,
      ...incoming,
    };
    extraItems.forEach((item) => {
      if (merged[item.id] === undefined) {
        merged[item.id] = item.unitPrice;
      }
    });
    return merged;
  };

  const mergeWithBaselineSources = (incoming: Record<string, PriceSourceTag>): Record<string, PriceSourceTag> => ({
    ...buildDefaultPriceSources(),
    ...incoming,
  });

  const cleanLowesItemNumberMap = (map?: Record<string, string>): Record<string, string> => {
    const cleaned: Record<string, string> = {};
    if (!map) return cleaned;
    Object.entries(map).forEach(([key, val]) => {
      const trimmed = val.trim().slice(0, 64);
      if (trimmed) {
        cleaned[key] = trimmed;
      }
    });
    return cleaned;
  };

  const mergeLowesItemNumbers = (
    incoming?: Record<string, string>,
    extraItems: AdditionalSupplierItem[] = [],
  ): Record<string, string> => {
    const merged = cleanLowesItemNumberMap(incoming);
    extraItems.forEach((item) => {
      const sku = item.sku.trim().slice(0, 64);
      if (sku && !merged[item.id]) {
        merged[item.id] = sku;
      }
    });
    return merged;
  };

  const sanitizeDecimalDraft = (raw: string): string => {
    const stripped = raw.replace(/[^0-9.]/g, '');
    const dotIdx = stripped.indexOf('.');
    if (dotIdx === -1) return stripped;
    return `${stripped.slice(0, dotIdx + 1)}${stripped.slice(dotIdx + 1).replace(/\./g, '')}`;
  };

  const buildCurrentBidPayload = (saveIdOverride?: string, savedAtOverride?: string): SavedBidPayload => {
    const labelProject = jobInfo.projectId.trim() || 'Untitled Project';
    const labelCustomer = jobInfo.customerName.trim() || 'Customer';
    const cleanSubs = normalizeItemSubstitutions(itemSubstitutions);
    return {
      schemaVersion: 1,
      saveId: saveIdOverride || currentSaveId,
      savedAt: savedAtOverride || new Date().toISOString(),
      label: `${labelProject} — ${labelCustomer}`,
      jobInfo,
      config,
      unitPrices,
      priceSources,
      lowesItemNumbers: cleanLowesItemNumberMap(lowesItemNumbers),
      ...(Object.keys(cleanSubs).length > 0 ? { itemSubstitutions: cleanSubs } : {}),
      additionalItems,
      additionalItemsNotes,
    };
  };

  // Hydrate shared bid from URL or working draft from localStorage on mount
  useEffect(() => {
    const existingSaved = listSavedBids();
    setSavedBids(existingSaved);

    const sharedFromUrl = extractSharedBidFromLocation();
    if (sharedFromUrl) {
      skipNextChangeTrackingRef.current = true;
      setJobInfo(sharedFromUrl.jobInfo);
      setConfig(sharedFromUrl.config);
      setAdditionalItems(sharedFromUrl.additionalItems || []);
      setAdditionalItemsNotes(sharedFromUrl.additionalItemsNotes || '');
      setUnitPrices(mergeWithBaselinePrices(sharedFromUrl.unitPrices, sharedFromUrl.additionalItems));
      setPriceSources(mergeWithBaselineSources(sharedFromUrl.priceSources));
      setLowesItemNumbers(mergeLowesItemNumbers(sharedFromUrl.lowesItemNumbers, sharedFromUrl.additionalItems));
      setItemSubstitutions(normalizeItemSubstitutions(sharedFromUrl.itemSubstitutions));
      setPriceDrafts({});
      setCurrentSaveId(createSaveId());
      setLastSavedAt(null);
      setHasUnsavedChanges(true);
      setSharedBidBanner(
        `Loaded shared bid "${sharedFromUrl.label}" — click Save Bid to store a copy in this browser.`,
      );
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // Ignore history restriction
      }
      didHydrateRef.current = true;
      return;
    }

    const draft = loadWorkingDraft();
    if (draft) {
      skipNextChangeTrackingRef.current = true;
      setJobInfo(draft.jobInfo);
      setConfig(draft.config);
      setAdditionalItems(draft.additionalItems || []);
      setAdditionalItemsNotes(draft.additionalItemsNotes || '');
      setUnitPrices(mergeWithBaselinePrices(draft.unitPrices, draft.additionalItems));
      setPriceSources(mergeWithBaselineSources(draft.priceSources));
      setLowesItemNumbers(mergeLowesItemNumbers(draft.lowesItemNumbers, draft.additionalItems));
      setItemSubstitutions(normalizeItemSubstitutions(draft.itemSubstitutions));
      setPriceDrafts({});
      setCurrentSaveId(draft.saveId);
      const matchingSaved = existingSaved.find((b) => b.saveId === draft.saveId);
      if (matchingSaved) {
        setLastSavedAt(matchingSaved.savedAt);
        setHasUnsavedChanges(matchingSaved.savedAt !== draft.savedAt);
      } else {
        setLastSavedAt(null);
        setHasUnsavedChanges(true);
      }
    }

    didHydrateRef.current = true;
  }, []);

  // Auto-save working draft to localStorage & track unsaved progress
  useEffect(() => {
    if (!didHydrateRef.current) return;
    const payload = buildCurrentBidPayload();
    saveWorkingDraft(payload);

    if (skipNextChangeTrackingRef.current) {
      skipNextChangeTrackingRef.current = false;
      return;
    }
    setHasUnsavedChanges(true);
  }, [jobInfo, config, unitPrices, priceSources, lowesItemNumbers, itemSubstitutions, additionalItems, additionalItemsNotes]);

  const showNoticeToast = (message: string) => {
    setPrintSuccessNotice(message);
    setTimeout(() => setPrintSuccessNotice(null), 4000);
  };

  const copyTextToClipboard = async (text: string, successMessage: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setShareFeedback({ type: 'success', message: successMessage });
      showNoticeToast(successMessage);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setShareFeedback({ type: 'success', message: successMessage });
        showNoticeToast(successMessage);
      } catch {
        setShareFeedback({
          type: 'error',
          message: 'Could not copy automatically. Download the .chyba.json file instead.',
        });
      }
    }
  };

  const handleSaveBid = (asNewCopy = false) => {
    const targetId = asNewCopy ? createSaveId() : currentSaveId;
    const nowIso = new Date().toISOString();
    const payload = buildCurrentBidPayload(targetId, nowIso);
    const updated = upsertSavedBid(payload);
    saveWorkingDraft(payload);

    setCurrentSaveId(targetId);
    setSavedBids(updated);
    setLastSavedAt(nowIso);
    setHasUnsavedChanges(false);
    setSharedBidBanner(null);

    const msg = asNewCopy ? `Saved new bid copy "${payload.label}"` : `Saved progress for "${payload.label}"`;
    setShareFeedback({ type: 'success', message: msg });
    showNoticeToast(msg);
  };

  const applyLoadedBidPayload = (bid: SavedBidPayload, saveIdToUse: string, isSavedLocally: boolean) => {
    skipNextChangeTrackingRef.current = true;
    setJobInfo(bid.jobInfo);
    setConfig(bid.config);
    setAdditionalItems(bid.additionalItems || []);
    setAdditionalItemsNotes(bid.additionalItemsNotes || '');
    setUnitPrices(mergeWithBaselinePrices(bid.unitPrices, bid.additionalItems));
    setPriceSources(mergeWithBaselineSources(bid.priceSources));
    setLowesItemNumbers(mergeLowesItemNumbers(bid.lowesItemNumbers, bid.additionalItems));
    setItemSubstitutions(normalizeItemSubstitutions(bid.itemSubstitutions));
    setSubstitutingItemId(null);
    setPriceDrafts({});
    setCurrentSaveId(saveIdToUse);
    setLastSavedAt(isSavedLocally ? bid.savedAt : null);
    setHasUnsavedChanges(!isSavedLocally);
    setAiPriceMeta({});
    setPriceCheckBanner(null);
  };

  const handleLoadSavedBid = (bid: SavedBidPayload) => {
    applyLoadedBidPayload(bid, bid.saveId, true);
    saveWorkingDraft(bid);
    setSharedBidBanner(null);
    setShowSaveShareModal(false);
    showNoticeToast(`Loaded saved bid "${bid.label}"`);
  };

  const handleDeleteSavedBid = (saveId: string) => {
    const updated = deleteSavedBid(saveId);
    setSavedBids(updated);
    if (saveId === currentSaveId) {
      setLastSavedAt(null);
      setHasUnsavedChanges(true);
    }
    setShareFeedback({ type: 'success', message: 'Removed bid from Saved Bids.' });
  };

  const handleCopyShareLink = (bid?: SavedBidPayload) => {
    const payload = bid || buildCurrentBidPayload();
    const url = buildBidShareUrl(payload);
    void copyTextToClipboard(url, `Copied shareable link for "${payload.label}"!`);
  };

  const handleCopyShareCode = (bid?: SavedBidPayload) => {
    const payload = bid || buildCurrentBidPayload();
    const code = encodeBidShareCode(payload);
    void copyTextToClipboard(code, `Copied CHYBA1 share code for "${payload.label}"!`);
  };

  const handleDownloadBidFile = (bid?: SavedBidPayload) => {
    const payload = bid || buildCurrentBidPayload();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeProjectId = (payload.jobInfo.projectId || 'CHYBA_Bid').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.href = url;
    link.download = `${safeProjectId}_CHYBA_Bid.chyba.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    const msg = `Downloaded ${safeProjectId}_CHYBA_Bid.chyba.json`;
    setShareFeedback({ type: 'success', message: msg });
    showNoticeToast(msg);
  };

  const importDecodedBid = (imported: SavedBidPayload) => {
    const collides = savedBids.some((b) => b.saveId === imported.saveId);
    const assignedId = collides ? createSaveId() : imported.saveId;
    const savedNow = new Date().toISOString();
    const storedPayload: SavedBidPayload = {
      ...imported,
      saveId: assignedId,
      savedAt: savedNow,
    };

    const updated = upsertSavedBid(storedPayload);
    setSavedBids(updated);
    applyLoadedBidPayload(storedPayload, assignedId, true);
    saveWorkingDraft(storedPayload);
    setImportText('');
    setSharedBidBanner(null);
    setShareFeedback({ type: 'success', message: `Imported and saved "${storedPayload.label}".` });
    showNoticeToast(`Imported shared bid "${storedPayload.label}"`);
  };

  const handleImportFromText = () => {
    const decoded = decodeSharedBidInput(importText);
    if (!decoded.ok) {
      setShareFeedback({ type: 'error', message: decoded.error });
      return;
    }
    importDecodedBid(decoded.payload);
  };

  const handleImportFromFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const content = await file.text();
      const decoded = decodeSharedBidInput(content);
      if (!decoded.ok) {
        setShareFeedback({ type: 'error', message: decoded.error });
        return;
      }
      importDecodedBid(decoded.payload);
    } catch {
      setShareFeedback({ type: 'error', message: 'Unable to read the selected bid file.' });
    }
  };

  const handleAddAdditionalItem = (preset?: Partial<Omit<AdditionalSupplierItem, 'id'>>) => {
    const id = createAdditionalItemId();
    const newItem: AdditionalSupplierItem = {
      id,
      name: '',
      sku: '',
      description: '',
      quantity: 1,
      uom: 'EA',
      unitPrice: 0,
      ...preset,
    };
    setAdditionalItems((prev) => [...prev, newItem]);
    setUnitPrices((prev) => ({
      ...prev,
      [id]: newItem.unitPrice,
    }));
    setPriceSources((prev) => ({
      ...prev,
      [id]: preset ? 'baseline' : 'manual',
    }));
    const initialSku = newItem.sku.trim().slice(0, 64);
    if (initialSku) {
      setLowesItemNumbers((prev) => ({
        ...prev,
        [id]: initialSku,
      }));
    }
  };

  const handleUpdateAdditionalItem = (id: string, patch: Partial<AdditionalSupplierItem>) => {
    setAdditionalItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    if (patch.unitPrice !== undefined) {
      const cleanPrice = Number.isFinite(patch.unitPrice) ? Math.max(0, patch.unitPrice) : 0;
      setUnitPrices((prev) => ({
        ...prev,
        [id]: cleanPrice,
      }));
      setPriceSources((prev) => ({
        ...prev,
        [id]: 'manual',
      }));
    }
    if (patch.sku !== undefined) {
      const cleanSku = patch.sku.slice(0, 64);
      setLowesItemNumbers((prev) => {
        const next = { ...prev };
        if (cleanSku === '') {
          delete next[id];
        } else {
          next[id] = cleanSku;
        }
        return next;
      });
    }
  };

  const handleRemoveAdditionalItem = (id: string) => {
    setAdditionalItems((prev) => prev.filter((item) => item.id !== id));
    setUnitPrices((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPriceSources((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setLowesItemNumbers((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setAiPriceMeta((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handlePriceFocus = (id: string, currentPrice: number, e: React.FocusEvent<HTMLInputElement>) => {
    setPriceDrafts((prev) => ({
      ...prev,
      [id]: currentPrice > 0 ? currentPrice.toFixed(2) : '',
    }));
    const input = e.currentTarget;
    requestAnimationFrame(() => {
      input.select();
    });
  };

  const handlePriceDraftChange = (id: string, rawValue: string) => {
    const sanitized = sanitizeDecimalDraft(rawValue);
    setPriceDrafts((prev) => ({
      ...prev,
      [id]: sanitized,
    }));
    const parsed = parseFloat(sanitized);
    const cleanValue = !sanitized || isNaN(parsed) ? 0 : Math.max(0, parsed);
    setUnitPrices((prev) => ({
      ...prev,
      [id]: cleanValue,
    }));
    setPriceSources((prev) => ({
      ...prev,
      [id]: 'manual',
    }));
    setAdditionalItems((prev) =>
      prev.some((item) => item.id === id)
        ? prev.map((item) => (item.id === id ? { ...item, unitPrice: cleanValue } : item))
        : prev,
    );
  };

  const handlePriceBlur = (id: string) => {
    setPriceDrafts((prev) => {
      if (prev[id] === undefined) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleLowesItemNumberChange = (id: string, rawValue: string) => {
    const clean = rawValue.slice(0, 64);
    setLowesItemNumbers((prev) => {
      const next = { ...prev };
      if (clean === '') {
        delete next[id];
      } else {
        next[id] = clean;
      }
      return next;
    });
    setItemSubstitutions((prev) => {
      if (!prev[id]) return prev;
      const trimmed = clean.trim();
      const updatedSub: ItemSubstitution = { ...prev[id] };
      if (trimmed) {
        updatedSub.itemNumber = trimmed;
      } else {
        delete updatedSub.itemNumber;
      }
      return {
        ...prev,
        [id]: updatedSub,
      };
    });
    setAdditionalItems((prev) =>
      prev.some((item) => item.id === id)
        ? prev.map((item) => (item.id === id ? { ...item, sku: clean } : item))
        : prev,
    );
  };

  const handleApplySubstitution = (
    sub: ItemSubstitution,
    nextUnitPrice: number | undefined,
    nextPriceSource: PriceSourceTag | undefined,
    aiResult?: LowesPriceResult,
  ) => {
    const id = sub.targetItemId;
    setItemSubstitutions((prev) => ({
      ...prev,
      [id]: sub,
    }));
    setLowesItemNumbers((prev) => {
      const next = { ...prev };
      const cleanNum = (sub.itemNumber || '').trim().slice(0, 64);
      if (cleanNum) {
        next[id] = cleanNum;
      } else {
        delete next[id];
      }
      return next;
    });
    if (nextUnitPrice !== undefined) {
      setUnitPrices((prev) => ({
        ...prev,
        [id]: nextUnitPrice,
      }));
      setPriceSources((prev) => ({
        ...prev,
        [id]: nextPriceSource || 'manual',
      }));
      setPriceDrafts((prev) => {
        if (prev[id] === undefined) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    setAiPriceMeta((prev) => {
      const next = { ...prev };
      if (aiResult) {
        next[id] = aiResult;
      } else {
        delete next[id];
      }
      return next;
    });
    setSubstitutingItemId(null);
    showNoticeToast(`Substituted "${sub.name}"`);
  };

  const handleRevertSubstitution = (itemId: string) => {
    setItemSubstitutions((prev) => {
      if (!prev[itemId]) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    if (DEFAULT_BASELINE_PRICES[itemId] !== undefined) {
      setUnitPrices((prev) => ({
        ...prev,
        [itemId]: DEFAULT_BASELINE_PRICES[itemId],
      }));
      setPriceSources((prev) => ({
        ...prev,
        [itemId]: 'baseline',
      }));
    }
    setLowesItemNumbers((prev) => {
      if (prev[itemId] === undefined) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setPriceDrafts((prev) => {
      if (prev[itemId] === undefined) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setAiPriceMeta((prev) => {
      if (prev[itemId] === undefined) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setSubstitutingItemId((curr) => (curr === itemId ? null : curr));
    showNoticeToast('Reverted item to default CHYBA specification');
  };

  const resetToBaseline = () => {
    setUnitPrices((prev) => {
      const next = { ...prev };
      Object.entries(DEFAULT_BASELINE_PRICES).forEach(([k, v]) => {
        if (!itemSubstitutions[k]) {
          next[k] = v;
        }
      });
      return next;
    });
    setPriceSources((prev) => {
      const next = { ...prev };
      Object.keys(DEFAULT_BASELINE_PRICES).forEach((k) => {
        if (!itemSubstitutions[k]) {
          next[k] = 'baseline';
        }
      });
      return next;
    });
    setPriceDrafts((prev) => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (itemSubstitutions[k]) next[k] = v;
      });
      return next;
    });
    setAiPriceMeta((prev) => {
      const next: Record<string, LowesPriceResult> = {};
      additionalItems.forEach((item) => {
        if (prev[item.id]) next[item.id] = prev[item.id];
      });
      Object.keys(itemSubstitutions).forEach((id) => {
        if (prev[id]) next[id] = prev[id];
      });
      return next;
    });
    setPriceCheckBanner(null);
  };

  const clearPricesForPhone = () => {
    const blank: Record<string, number> = {};
    const blankSources: Record<string, PriceSourceTag> = {};
    Object.keys(DEFAULT_BASELINE_PRICES).forEach((k) => {
      blank[k] = 0;
      blankSources[k] = 'manual';
    });
    additionalItems.forEach((item) => {
      blank[item.id] = 0;
      blankSources[item.id] = 'manual';
    });
    setUnitPrices(blank);
    setPriceSources(blankSources);
    setPriceDrafts({});
    setAdditionalItems((prev) => prev.map((item) => ({ ...item, unitPrice: 0 })));
    setAiPriceMeta({});
    setPriceCheckBanner(null);
  };

  const applyPreset = (preset: 'garden8x10' | 'standard10x12' | 'heavyDuty12x16') => {
    if (preset === 'garden8x10') {
      setConfig({
        ...config,
        width: 8,
        length: 10,
        wallHeight: 7,
        buildModel: 'Shop-Built (Delivered via Trailer)',
        foundationType: 'Wood Floor on Skids',
        joistSpacing: 16,
        studSpacing: 24,
        doorType: 'Single 36" Pre-Hung Door',
        windowCount: 0,
        roofStyle: 'Gable',
        roofPitch: 4,
        overhang: 6,
        sidingType: 'LP SmartSide Panel (4x8)',
      });
    } else if (preset === 'standard10x12') {
      setConfig({
        ...config,
        width: 10,
        length: 12,
        wallHeight: 8,
        buildModel: 'Shop-Built (Delivered via Trailer)',
        foundationType: 'Wood Floor on Skids',
        joistSpacing: 16,
        studSpacing: 16,
        doorType: '60" Shop-Built Double Doors',
        windowCount: 1,
        roofStyle: 'Gable',
        roofPitch: 4,
        overhang: 6,
        sidingType: 'LP SmartSide Panel (4x8)',
      });
    } else if (preset === 'heavyDuty12x16') {
      setConfig({
        ...config,
        width: 12,
        length: 16,
        wallHeight: 8,
        buildModel: 'On-Site (Stick-Built on Property)',
        foundationType: 'Wood Floor on Pier Blocks',
        joistSpacing: 12,
        studSpacing: 16,
        doorType: '72" Shop-Built Double Doors',
        windowCount: 2,
        roofStyle: 'Gable',
        roofPitch: 6,
        overhang: 12,
        sidingType: 'LP SmartSide Panel (4x8)',
      });
    }
  };

  // --- DETERMINISTIC TAKEOFF ENGINE ---
  const takeoffItems = useMemo<MaterialItem[]>(() => {
    const items: MaterialItem[] = [];

    const {
      width,
      length,
      wallHeight,
      buildModel,
      foundationType,
      joistSpacing,
      studSpacing,
      sidingType,
      doorType,
      windowCount,
      interiorFinish,
      roofStyle,
      roofPitch,
      overhang,
      roofingMaterial,
      ventilation,
      primerCaulkPackage,
      wasteFactor,
    } = config;

    const perimeter = 2 * (width + length);
    const floorSqFt = width * length;
    const waste = wasteFactor / 100;
    const overhangFt = overhang / 12;
    const pitchRatio = roofPitch / 12;

    // 1. FOUNDATION & FLOOR
    let subfloorSheetsCount = 0;

    if (foundationType === 'Concrete Slab (No Wooden Floor)') {
      const sillSealerRolls = Math.ceil(perimeter / 50);
      items.push({
        id: 'found_sill_sealer',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: 'Sill Sealer Polyethylene Foam Gasket (5.5" x 50\')',
        spec: 'Closed-cell moisture capillary barrier under PT bottom plates',
        quantity: sillSealerRolls,
        uom: 'ROLL',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_sill_sealer'],
        explanation: `Perimeter (${perimeter}') / 50' roll = ${sillSealerRolls} roll(s)`,
        requirement: {
          kind: 'linear_run',
          totalLinearFt: perimeter,
          defaultLengthFt: 50,
          minQuantity: 1,
          runLabel: 'perimeter sill plate',
        },
      });

      const wedgeAnchors = Math.ceil(perimeter / 4) + 4;
      items.push({
        id: 'found_slab_anchors',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: '1/2" x 5-1/2" Concrete Wedge Anchors with Hardware',
        spec: 'Zinc-plated concrete expansion bolts (spaced 4\' O.C. + corners)',
        quantity: wedgeAnchors,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_slab_anchors'],
        explanation: `Perimeter (${perimeter}') / 4' spacing + 4 corner anchors = ${wedgeAnchors} pcs`,
        requirement: {
          kind: 'count',
          requiredUnits: wedgeAnchors,
          defaultPackCount: 1,
          unitLabel: 'concrete wedge anchors',
        },
      });
    } else {
      const skidCount = width <= 10 ? 3 : 4;
      items.push({
        id: 'found_skids_pt',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: `4x4x${length}' Ground-Contact PT Skids (Runners)`,
        spec: 'Pressure Treated UC4A Ground Contact structural skid timbers',
        quantity: skidCount,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_skids_pt'],
        explanation: `Width ${width}' requires ${skidCount} skids along ${length}' length`,
        requirement: {
          kind: 'piece_length',
          pieceCount: skidCount,
          pieceLengthFt: length,
          defaultLengthFt: length,
          allowSplice: false,
          pieceLabel: 'foundation skids',
        },
      });

      if (foundationType === 'Wood Floor on Pier Blocks') {
        const pierBlocks = skidCount * (Math.ceil(length / 4) + 1);
        items.push({
          id: 'found_piers_block',
          category: 1,
          categoryTitle: '1. Foundation & Floor System',
          name: 'Concrete Deck Pier Blocks (4-way cross notch)',
          spec: 'Precast concrete pier blocks supporting 4x4 skids 4\' O.C.',
          quantity: pierBlocks,
          uom: 'EA',
          defaultPrice: DEFAULT_BASELINE_PRICES['found_piers_block'],
          explanation: `${skidCount} skids × (ceil(${length}/4) + 1) = ${pierBlocks} blocks`,
          requirement: {
            kind: 'count',
            requiredUnits: pierBlocks,
            defaultPackCount: 1,
            unitLabel: 'concrete pier blocks',
          },
        });
      }

      items.push({
        id: 'found_rim_joists',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: `2x6x${length}' #2 Treated Rim Joists (Bands)`,
        spec: 'Pressure Treated framing grade outer band joists',
        quantity: 2,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_rim_joists'],
        explanation: `2 outer rim bands running full ${length}' length`,
        requirement: {
          kind: 'piece_length',
          pieceCount: 2,
          pieceLengthFt: length,
          defaultLengthFt: length,
          allowSplice: false,
          pieceLabel: 'rim joists',
        },
      });

      const floorJoistCount = Math.ceil((length * 12) / joistSpacing) + 1;
      items.push({
        id: 'found_floor_joists',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: `2x6x${width}' #2 Treated Floor Joists`,
        spec: `Pressure Treated floor joists spaced @ ${joistSpacing}" O.C.`,
        quantity: floorJoistCount,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_floor_joists'],
        explanation: `(${length}' × 12) / ${joistSpacing}" O.C. + 1 end joist = ${floorJoistCount} pcs`,
        requirement: {
          kind: 'piece_length',
          pieceCount: floorJoistCount,
          pieceLengthFt: width,
          defaultLengthFt: width,
          allowSplice: false,
          pieceLabel: 'floor joists',
        },
      });

      subfloorSheetsCount = Math.ceil(((width * length) / 32) * (1 + waste));
      items.push({
        id: 'found_subfloor_osb',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: '3/4" Tongue & Groove OSB Sturd-I-Floor (4\' x 8\')',
        spec: 'APA-rated exterior tongue-and-groove structural floor panels',
        quantity: subfloorSheetsCount,
        uom: 'SHT',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_subfloor_osb'],
        explanation: `Floor Area ${floorSqFt} sq ft / 32 sq ft per sheet + ${config.wasteFactor}% waste = ${subfloorSheetsCount} sheets`,
        requirement: {
          kind: 'area',
          totalAreaSqFt: floorSqFt,
          wasteRatio: waste,
          defaultCoverageSqFt: 32,
          minQuantity: 1,
          areaLabel: 'floor deck',
        },
      });

      const adhesiveTubes = Math.ceil(floorSqFt / 100);
      items.push({
        id: 'found_subfloor_glue',
        category: 1,
        categoryTitle: '1. Foundation & Floor System',
        name: 'Heavy-Duty Subfloor Construction Adhesive (28 oz)',
        spec: 'Polyurethane or elastomeric adhesive for squeak-free joist bonding',
        quantity: adhesiveTubes,
        uom: 'TUB',
        defaultPrice: DEFAULT_BASELINE_PRICES['found_subfloor_glue'],
        explanation: `${floorSqFt} sq ft / 100 sq ft per tube = ${adhesiveTubes} tube(s)`,
        requirement: {
          kind: 'area',
          totalAreaSqFt: floorSqFt,
          wasteRatio: 0,
          defaultCoverageSqFt: 100,
          minQuantity: 1,
          areaLabel: 'subfloor joist bonding',
        },
      });
    }

    // 2. WALL & ROOF FRAMING
    const longPlateStock = length <= 10 ? 10 : 12;
    const longPlateCount = Math.ceil(length / 12) * 6;
    items.push({
      id: 'frame_plates_long',
      category: 2,
      categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
      name: `2x4x${longPlateStock}' #2 SPF Wall Plates (Long Walls)`,
      spec: `3 plates per long wall (1 sole plate + double top tie plates)`,
      quantity: longPlateCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['frame_plates_long'],
      explanation: `ceil(${length}/12) × 6 plates for 2 opposing ${length}' walls = ${longPlateCount} pcs`,
      requirement: {
        kind: 'linear_run',
        totalLinearFt: length * 6,
        defaultLengthFt: longPlateStock,
        minQuantity: 1,
        runLabel: 'long wall plates (6 runs)',
      },
    });

    const shortPlateStock = width <= 8 ? 8 : 10;
    const shortPlateCount = Math.ceil(width / 10) * 6;
    items.push({
      id: 'frame_plates_short',
      category: 2,
      categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
      name: `2x4x${shortPlateStock}' #2 SPF Wall Plates (Short Walls)`,
      spec: `3 plates per short wall (1 sole plate + double top tie plates)`,
      quantity: shortPlateCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['frame_plates_short'],
      explanation: `ceil(${width}/10) × 6 plates for 2 opposing ${width}' walls = ${shortPlateCount} pcs`,
      requirement: {
        kind: 'linear_run',
        totalLinearFt: width * 6,
        defaultLengthFt: shortPlateStock,
        minQuantity: 1,
        runLabel: 'short wall plates (6 runs)',
      },
    });

    const perimeterStudsRaw = (perimeter * 12) / studSpacing;
    const cornerAssemblyStuds = 8;
    const doorOpeningStuds = 4;
    const windowStuds = windowCount * 4;
    const rawTotalStuds = perimeterStudsRaw + cornerAssemblyStuds + doorOpeningStuds + windowStuds;
    const finalStudsCount = Math.ceil(rawTotalStuds * (1 + waste));
    const studLengthDesc = wallHeight === 8 ? '92-5/8" Pre-Cut (for 8\' wall)' : '84" Pre-Cut (for 7\' wall)';
    const studCutLengthFt = wallHeight === 8 ? 92.625 / 12 : 7;

    items.push({
      id: 'frame_studs',
      category: 2,
      categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
      name: `2x4 x ${studLengthDesc} Stud-Grade SPF`,
      spec: `Wall studs @ ${studSpacing}" O.C., 4 corner assemblies (8), door frame (4), windows (${windowStuds})`,
      quantity: finalStudsCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['frame_studs'],
      explanation: `(${perimeterStudsRaw.toFixed(0)} perimeter + 8 corners + 4 door + ${windowStuds} windows) × (1 + ${config.wasteFactor}%) = ${finalStudsCount} studs`,
      requirement: {
        kind: 'piece_length',
        pieceCount: finalStudsCount,
        pieceLengthFt: studCutLengthFt,
        defaultLengthFt: studCutLengthFt,
        allowSplice: false,
        pieceLabel: 'wall studs',
      },
    });

    const headerCount = 2 + windowCount;
    items.push({
      id: 'frame_headers',
      category: 2,
      categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
      name: `2x6x8' #2 SPF Structural Header Lumber`,
      spec: `Double header lumber for door (2 pcs) and window openings (${windowCount} pcs)`,
      quantity: headerCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['frame_headers'],
      explanation: `2 for main door header span + 1 per window (${windowCount}) = ${headerCount} pcs`,
      requirement: {
        kind: 'piece_length',
        pieceCount: headerCount,
        pieceLengthFt: 8,
        defaultLengthFt: 8,
        allowSplice: false,
        pieceLabel: "8' header blanks",
      },
    });

    if (buildModel === 'Shop-Built (Delivered via Trailer)') {
      items.push({
        id: 'frame_transit_braces',
        category: 2,
        categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
        name: "2x4x12' #2 SPF Diagonal Transit & Racking Braces",
        spec: 'Temporary interior structural cross-bracing for trailer transport and unloading',
        quantity: 4,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['frame_transit_braces'],
        explanation: 'Mandatory 4 diagonal corner braces to prevent racking during highway transit',
        requirement: {
          kind: 'piece_length',
          pieceCount: 4,
          pieceLengthFt: 12,
          defaultLengthFt: 12,
          allowSplice: false,
          pieceLabel: 'diagonal transit braces',
        },
      });
    }

    let rafterCount = 0;
    let rafterLengthFt = 0;
    let totalRoofArea = 0;
    let gableEndTriangleArea = 0;

    if (roofStyle === 'Gable') {
      const halfWidth = width / 2;
      const rafterRun = halfWidth + overhangFt;
      rafterLengthFt = rafterRun * Math.sqrt(1 + Math.pow(pitchRatio, 2));
      const rafterStockLength = getStandardBoardLength(rafterLengthFt);
      const rafterPairs = Math.ceil((length * 12) / 24) + 1;
      rafterCount = rafterPairs * 2;

      items.push({
        id: 'frame_rafters',
        category: 2,
        categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
        name: `2x4x${rafterStockLength}' #2 SPF Roof Rafters`,
        spec: `Gable rafter pairs spaced 24" O.C. (${rafterLengthFt.toFixed(2)}' cut length w/ birdsmouth)`,
        quantity: rafterCount,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['frame_rafters'],
        explanation: `${rafterPairs} rafter pairs spaced 24" O.C. × 2 slopes = ${rafterCount} rafters`,
        requirement: {
          kind: 'piece_length',
          pieceCount: rafterCount,
          pieceLengthFt: rafterLengthFt,
          defaultLengthFt: rafterStockLength,
          allowSplice: false,
          pieceLabel: 'roof rafters',
        },
      });

      const ridgeLengthNeeded = length + 2 * overhangFt;
      const ridgeStock = getStandardBoardLength(ridgeLengthNeeded);
      items.push({
        id: 'frame_ridge_board',
        category: 2,
        categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
        name: `2x6x${ridgeStock}' #2 SPF Center Ridge Board`,
        spec: `Center structural ridge board spanning ${ridgeLengthNeeded.toFixed(1)}' with overhangs`,
        quantity: 1,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['frame_ridge_board'],
        explanation: `Ridge span = ${length}' shed length + (2 × ${overhangFt}' overhang) = ${ridgeLengthNeeded.toFixed(1)}'`,
        requirement: {
          kind: 'linear_run',
          totalLinearFt: ridgeLengthNeeded,
          defaultLengthFt: ridgeStock,
          minQuantity: 1,
          preferSinglePiece: true,
          runLabel: 'center ridge span',
        },
      });

      totalRoofArea = 2 * (rafterLengthFt * (length + 2 * overhangFt));
      gableEndTriangleArea = width * halfWidth * pitchRatio;
    } else {
      const rafterRun = width + 2 * overhangFt;
      rafterLengthFt = rafterRun * Math.sqrt(1 + Math.pow(pitchRatio, 2));
      const rafterStockLength = getStandardBoardLength(rafterLengthFt);
      rafterCount = Math.ceil((length * 12) / 24) + 1;

      items.push({
        id: 'frame_rafters',
        category: 2,
        categoryTitle: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)',
        name: `2x6x${rafterStockLength}' #2 SPF Lean-To Roof Rafters`,
        spec: `Single slope full-span rafters spaced 24" O.C. (${rafterLengthFt.toFixed(2)}' cut length)`,
        quantity: rafterCount,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['frame_rafters'],
        explanation: `(${length}' × 12) / 24" O.C. + 1 = ${rafterCount} rafters`,
        requirement: {
          kind: 'piece_length',
          pieceCount: rafterCount,
          pieceLengthFt: rafterLengthFt,
          defaultLengthFt: rafterStockLength,
          allowSplice: false,
          pieceLabel: 'lean-to rafters',
        },
      });

      totalRoofArea = rafterLengthFt * (length + 2 * overhangFt);
      gableEndTriangleArea = width * (width * pitchRatio);
    }

    // 3. SHEATHING, SIDING & TRIM
    const roofSheathingSheets = Math.ceil((totalRoofArea / 32) * (1 + waste));
    items.push({
      id: 'sheath_roof_osb',
      category: 3,
      categoryTitle: '3. Sheathing, Siding & Trim',
      name: '7/16" OSB Roof Sheathing Panels (4\' x 8\')',
      spec: 'APA Exposure 1 rated structural roof decking panels',
      quantity: roofSheathingSheets,
      uom: 'SHT',
      defaultPrice: DEFAULT_BASELINE_PRICES['sheath_roof_osb'],
      explanation: `Roof surface ${totalRoofArea.toFixed(0)} sq ft / 32 sq ft per sheet + ${config.wasteFactor}% waste = ${roofSheathingSheets} sheets`,
      requirement: {
        kind: 'area',
        totalAreaSqFt: totalRoofArea,
        wasteRatio: waste,
        defaultCoverageSqFt: 32,
        minQuantity: 1,
        areaLabel: 'roof surface',
      },
    });

    const totalWallArea = perimeter * wallHeight + gableEndTriangleArea;
    const sidingSheets = Math.ceil((totalWallArea / 32) * (1 + waste));
    const sidingDesc =
      sidingType === 'LP SmartSide Panel (4x8)'
        ? 'LP SmartSide 38 Series Primed Vertical Siding (4\' x 8\')'
        : sidingType === 'T1-11 Plywood (4x8)'
          ? 'T1-11 4" O.C. Textured Exterior Plywood Siding (4\' x 8\')'
          : '7/16" OSB Wall Sheathing (4\' x 8\') with Housewrap & Lap Siding';

    items.push({
      id: 'siding_panels',
      category: 3,
      categoryTitle: '3. Sheathing, Siding & Trim',
      name: sidingDesc,
      spec: `Exterior weather-resistant siding panels for ${totalWallArea.toFixed(0)} sq ft gross wall surface`,
      quantity: sidingSheets,
      uom: 'SHT',
      defaultPrice: DEFAULT_BASELINE_PRICES['siding_panels'],
      explanation: `Wall & gable area (${totalWallArea.toFixed(0)} sq ft) / 32 sq ft + ${config.wasteFactor}% waste = ${sidingSheets} sheets`,
      requirement: {
        kind: 'area',
        totalAreaSqFt: totalWallArea,
        wasteRatio: waste,
        defaultCoverageSqFt: 32,
        minQuantity: 1,
        areaLabel: 'wall & gable surface',
      },
    });

    const cornerTrimLength = wallHeight === 8 ? 10 : 8;
    items.push({
      id: 'trim_corners',
      category: 3,
      categoryTitle: '3. Sheathing, Siding & Trim',
      name: `1x4x${cornerTrimLength}' Primed Engineered Exterior Corner Trim`,
      spec: 'Pre-primed moisture resistant exterior corner trim boards',
      quantity: 4,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['trim_corners'],
      explanation: `4 exterior building corners (full ${wallHeight}' height + soffit coverage)`,
      requirement: {
        kind: 'piece_length',
        pieceCount: 4,
        pieceLengthFt: wallHeight,
        defaultLengthFt: cornerTrimLength,
        allowSplice: false,
        pieceLabel: 'exterior corners',
      },
    });

    const fasciaTotalRun = (length + 2 * overhangFt) * 2;
    const fasciaBoardCount = Math.max(2, Math.ceil(fasciaTotalRun / 12));
    items.push({
      id: 'trim_fascia',
      category: 3,
      categoryTitle: '3. Sheathing, Siding & Trim',
      name: "1x6x12' Primed Exterior Eave & Gable Fascia Board",
      spec: 'Sub-fascia & finish fascia for roof rafter tails and gable rakes',
      quantity: fasciaBoardCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['trim_fascia'],
      explanation: `Roof perimeter eave run / 12' standard board length = ${fasciaBoardCount} boards`,
      requirement: {
        kind: 'linear_run',
        totalLinearFt: fasciaTotalRun,
        defaultLengthFt: 12,
        minQuantity: 2,
        runLabel: 'eave fascia run',
      },
    });

    let interiorSheets = 0;
    if (interiorFinish !== 'Open Studs (None)') {
      const interiorWallSqFt = perimeter * wallHeight;
      interiorSheets = Math.ceil((interiorWallSqFt / 32) * (1 + waste));
      const interiorDesc =
        interiorFinish === '1/2" Plywood / OSB'
          ? '1/2" CDX Plywood / OSB Interior Wall Liners (4\' x 8\')'
          : '1/2" Standard Gypsum Drywall Panels (4\' x 8\')';
      items.push({
        id: 'interior_sheathing',
        category: 3,
        categoryTitle: '3. Sheathing, Siding & Trim',
        name: interiorDesc,
        spec: `Interior perimeter wall lining (${interiorWallSqFt} sq ft)`,
        quantity: interiorSheets,
        uom: 'SHT',
        defaultPrice: DEFAULT_BASELINE_PRICES['interior_sheathing'],
        explanation: `Perimeter wall area (${interiorWallSqFt} sq ft) / 32 + waste = ${interiorSheets} sheets`,
        requirement: {
          kind: 'area',
          totalAreaSqFt: interiorWallSqFt,
          wasteRatio: waste,
          defaultCoverageSqFt: 32,
          minQuantity: 1,
          areaLabel: 'interior wall surface',
        },
      });
    }

    // 4. ROOFING & WEATHER BARRIER
    const squares = totalRoofArea / 100;
    const underlaymentRolls = Math.max(1, Math.ceil(squares / 10));
    items.push({
      id: 'roof_underlayment',
      category: 4,
      categoryTitle: '4. Roofing & Weather Barrier',
      name: 'Synthetic High-Performance Roof Underlayment (10 Sq Roll)',
      spec: 'Water-resistant slip-resistant polymer synthetic roof underlayment',
      quantity: underlaymentRolls,
      uom: 'ROLL',
      defaultPrice: DEFAULT_BASELINE_PRICES['roof_underlayment'],
      explanation: `${squares.toFixed(2)} roofing squares / 10 squares per roll = ${underlaymentRolls} roll(s)`,
      requirement: {
        kind: 'area',
        totalAreaSqFt: totalRoofArea,
        wasteRatio: 0,
        defaultCoverageSqFt: 1000,
        minQuantity: 1,
        areaLabel: 'roof deck',
      },
    });

    const dripEdgeTotalRun =
      roofStyle === 'Gable'
        ? (length + 2 * overhangFt) * 2 + rafterLengthFt * 4
        : (length + 2 * overhangFt) * 2 + rafterLengthFt * 2;
    const dripEdgeCount = Math.ceil(dripEdgeTotalRun / 10);
    items.push({
      id: 'roof_drip_edge',
      category: 4,
      categoryTitle: '4. Roofing & Weather Barrier',
      name: "10' Aluminum Roof Perimeter Drip Edge Flashing",
      spec: 'Style-D aluminum perimeter drip edge for eaves and rakes',
      quantity: dripEdgeCount,
      uom: 'EA',
      defaultPrice: DEFAULT_BASELINE_PRICES['roof_drip_edge'],
      explanation: `Total roof perimeter ${dripEdgeTotalRun.toFixed(1)}' / 10' stick = ${dripEdgeCount} pcs`,
      requirement: {
        kind: 'linear_run',
        totalLinearFt: dripEdgeTotalRun,
        defaultLengthFt: 10,
        minQuantity: 1,
        runLabel: 'roof perimeter drip edge',
      },
    });

    if (roofingMaterial === 'Corrugated Metal Panels') {
      const panelsPerSide = Math.ceil((length + 2 * overhangFt) / 2.5);
      const totalPanels = panelsPerSide * (roofStyle === 'Gable' ? 2 : 1);
      items.push({
        id: 'roof_cover_material',
        category: 4,
        categoryTitle: '4. Roofing & Weather Barrier',
        name: `29-Gauge Ribbed Metal Roofing Panels (36" x ${Math.ceil(rafterLengthFt)}')`,
        spec: 'Pre-painted galvalume metal panels with closure strips',
        quantity: totalPanels,
        uom: 'EA',
        defaultPrice: 42.00,
        explanation: `${panelsPerSide} panels per slope × ${roofStyle === 'Gable' ? 2 : 1} = ${totalPanels} panels`,
        requirement: {
          kind: 'count',
          requiredUnits: totalPanels,
          defaultPackCount: 1,
          unitLabel: 'metal roofing panels',
        },
      });
    } else {
      const shingleBundles = Math.ceil(squares * 3) + 1;
      const shingleName =
        roofingMaterial === 'Architectural Shingles'
          ? 'Architectural Lifetime Laminated Asphalt Shingles (33.3 sq ft)'
          : '25-Year Traditional 3-Tab Asphalt Shingles (33.3 sq ft)';
      items.push({
        id: 'roof_cover_material',
        category: 4,
        categoryTitle: '4. Roofing & Weather Barrier',
        name: shingleName,
        spec: 'Class A fire-rated fiberglass asphalt shingles (3 bundles per square)',
        quantity: shingleBundles,
        uom: 'BDL',
        defaultPrice: roofingMaterial === 'Architectural Shingles' ? 38.50 : 31.00,
        explanation: `ceil(${squares.toFixed(2)} squares × 3) + 1 bundle for starters & ridge caps = ${shingleBundles} bundles`,
        requirement: {
          kind: 'area',
          totalAreaSqFt: totalRoofArea,
          wasteRatio: 0,
          defaultCoverageSqFt: 100 / 3,
          extraUnits: 1,
          minQuantity: 1,
          areaLabel: 'roof surface',
        },
      });
    }

    if (ventilation === 'Gable Louvers (Pair)') {
      items.push({
        id: 'roof_ventilation',
        category: 4,
        categoryTitle: '4. Roofing & Weather Barrier',
        name: '12" x 12" Aluminum Gable Louver Vents with Bug Screen (Pair)',
        spec: 'Cross-ventilation attic louvers installed at gable peaks',
        quantity: 2,
        uom: 'EA',
        defaultPrice: 19.50,
        explanation: '1 louver unit installed on each opposing gable peak',
        requirement: {
          kind: 'count',
          requiredUnits: 2,
          defaultPackCount: 1,
          unitLabel: 'gable louver vents',
        },
      });
    } else if (ventilation === 'Ridge Vent') {
      const ridgeVentSticks = Math.ceil(length / 4);
      items.push({
        id: 'roof_ventilation',
        category: 4,
        categoryTitle: '4. Roofing & Weather Barrier',
        name: "4' Shingle-Over Ridge Vent Strips with End Plugs",
        spec: 'Continuous ridge ventilation allowing hot air attic escape',
        quantity: ridgeVentSticks,
        uom: 'EA',
        defaultPrice: 13.50,
        explanation: `${length}' ridge line / 4' vent section = ${ridgeVentSticks} pcs`,
        requirement: {
          kind: 'linear_run',
          totalLinearFt: length,
          defaultLengthFt: 4,
          minQuantity: 1,
          runLabel: 'ridge vent line',
        },
      });
    }

    // 5. HARDWARE, FASTENERS & FINISHES
    const joistBf = foundationType === 'Concrete Slab (No Wooden Floor)'
      ? 0
      : (2 * (2 * 6 * length) / 12) + (Math.ceil((length * 12) / joistSpacing) + 1) * ((2 * 6 * width) / 12);
    const studsBf = finalStudsCount * ((2 * 4 * wallHeight) / 12);
    const platesBf = (longPlateCount * 2 * 4 * longPlateStock + shortPlateCount * 2 * 4 * shortPlateStock) / 12;
    const raftersBf = rafterCount * ((2 * (roofStyle === 'Gable' ? 4 : 6) * rafterLengthFt) / 12);
    const totalFramingBoardFeet = joistBf + studsBf + platesBf + raftersBf;
    const framingNailsLbs = Math.max(10, Math.ceil(totalFramingBoardFeet / 100) * 5);

    items.push({
      id: 'fasteners_16d_framing',
      category: 5,
      categoryTitle: '5. Hardware, Fasteners & Finishes',
      name: '16d (3-1/2") Smooth-Shank Common Framing Nails',
      spec: 'Heavy-duty steel framing nails for stud plates, rim joists, and rafters',
      quantity: framingNailsLbs,
      uom: 'LBS',
      defaultPrice: DEFAULT_BASELINE_PRICES['fasteners_16d_framing'],
      explanation: `Est. ${totalFramingBoardFeet.toFixed(0)} framing board feet (~5 lbs per 100 BF) = ${framingNailsLbs} lbs`,
      requirement: {
        kind: 'weight',
        requiredLbs: framingNailsLbs,
        defaultWeightLbs: 1,
        weightLabel: '16d framing nails',
      },
    });

    const totalSheathingSheets = subfloorSheetsCount + roofSheathingSheets + sidingSheets + interiorSheets;
    const sheathingNailsLbs = Math.max(5, Math.ceil(totalSheathingSheets / 3) * 2);
    items.push({
      id: 'fasteners_8d_sheathing',
      category: 5,
      categoryTitle: '5. Hardware, Fasteners & Finishes',
      name: '8d (2-3/8") Ring-Shank Exterior Sheathing Nails',
      spec: 'High-holding power ring shank nails for subfloor, wall siding, and roof deck',
      quantity: sheathingNailsLbs,
      uom: 'LBS',
      defaultPrice: DEFAULT_BASELINE_PRICES['fasteners_8d_sheathing'],
      explanation: `${totalSheathingSheets} total sheathing & siding panels (~2 lbs per 3 sheets) = ${sheathingNailsLbs} lbs`,
      requirement: {
        kind: 'weight',
        requiredLbs: sheathingNailsLbs,
        defaultWeightLbs: 1,
        weightLabel: '8d sheathing nails',
      },
    });

    const roofingNailsLbs = Math.max(5, Math.ceil(squares * 2.5));
    items.push({
      id: 'fasteners_roofing_nails',
      category: 5,
      categoryTitle: '5. Hardware, Fasteners & Finishes',
      name: '1-1/4" Electro-Galvanized Roofing Nails',
      spec: 'Wide flat-head galvanized nails for asphalt shingles and underlayment',
      quantity: roofingNailsLbs,
      uom: 'LBS',
      defaultPrice: DEFAULT_BASELINE_PRICES['fasteners_roofing_nails'],
      explanation: `${squares.toFixed(2)} roofing squares × 2.5 lbs/sq = ${roofingNailsLbs} lbs`,
      requirement: {
        kind: 'weight',
        requiredLbs: roofingNailsLbs,
        defaultWeightLbs: 1,
        weightLabel: 'roofing nails',
      },
    });

    if (doorType === 'Single 36" Pre-Hung Door') {
      items.push({
        id: 'door_prehung_unit',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: '36" x 80" Outswing Pre-Hung Solid-Core Exterior Door',
        spec: 'Weatherstripped composite jamb with aluminum sill and primer finish',
        quantity: 1,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['door_prehung_unit'],
        explanation: '1 complete pre-hung entry door package',
        requirement: {
          kind: 'count',
          requiredUnits: 1,
          defaultPackCount: 1,
          unitLabel: 'pre-hung door unit',
        },
      });
      items.push({
        id: 'door_lock_latch',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: 'Exterior Keyed Entry Lockset & Deadbolt Combo',
        spec: 'Satin nickel or matte black keyed entry lockset with interior turn',
        quantity: 1,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['door_lock_latch'],
        explanation: '1 standard entry door lockset and security deadbolt',
        requirement: {
          kind: 'count',
          requiredUnits: 1,
          defaultPackCount: 1,
          unitLabel: 'door lockset combo',
        },
      });
    } else {
      items.push({
        id: 'door_unit_or_hinges',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: '8" Heavy-Duty Black Zinc Heavy T-Hinges',
        spec: 'Weather-resistant structural strap hinges (3 hinges per door leaf)',
        quantity: 6,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['door_unit_or_hinges'],
        explanation: '3 heavy hinges per door leaf for 2 swinging doors = 6 hinges',
        requirement: {
          kind: 'count',
          requiredUnits: 6,
          defaultPackCount: 1,
          unitLabel: 'door hinges',
        },
      });
      items.push({
        id: 'door_lock_latch',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: 'Heavy-Duty Locking T-Handle Latch Kit with Keys & Rods',
        spec: 'Shed door master keyed locking T-handle with dual-point interior cam rods',
        quantity: 1,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['door_lock_latch'],
        explanation: '1 complete keyed latch system for active door leaf',
        requirement: {
          kind: 'count',
          requiredUnits: 1,
          defaultPackCount: 1,
          unitLabel: 'door latch kit',
        },
      });
      items.push({
        id: 'door_cane_bolts',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: '18" Heavy-Duty Spring-Loaded Cane & Flush Bolts',
        spec: 'Top and bottom interior lock rods to anchor the stationary door leaf',
        quantity: 2,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['door_cane_bolts'],
        explanation: '2 cane bolts (1 top, 1 bottom) to secure stationary double door',
        requirement: {
          kind: 'count',
          requiredUnits: 2,
          defaultPackCount: 1,
          unitLabel: 'cane bolts',
        },
      });
    }

    if (windowCount > 0) {
      items.push({
        id: 'window_units',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: '24" x 36" Single-Hung Vinyl Shed Windows with Screen',
        spec: 'Nailing-fin frame with insulated glass and insect screen',
        quantity: windowCount,
        uom: 'EA',
        defaultPrice: DEFAULT_BASELINE_PRICES['window_units'],
        explanation: `${windowCount} window units selected in configurator`,
        requirement: {
          kind: 'count',
          requiredUnits: windowCount,
          defaultPackCount: 1,
          unitLabel: 'shed windows',
        },
      });
    }

    if (primerCaulkPackage) {
      const paintGallons = Math.max(2, Math.ceil(totalWallArea / 350));
      items.push({
        id: 'primer_paint',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: 'Exterior 100% Acrylic Primer & Paint Package (1 Gal)',
        spec: 'High-solids exterior protective coating for exterior siding and trim',
        quantity: paintGallons,
        uom: 'GL',
        defaultPrice: DEFAULT_BASELINE_PRICES['primer_paint'],
        explanation: `Wall area (${totalWallArea.toFixed(0)} sq ft) / 350 sq ft coverage = ${paintGallons} gallons`,
        requirement: {
          kind: 'area',
          totalAreaSqFt: totalWallArea,
          wasteRatio: 0,
          defaultCoverageSqFt: 350,
          minQuantity: 2,
          areaLabel: 'exterior wall paint coverage',
        },
      });

      items.push({
        id: 'exterior_caulk',
        category: 5,
        categoryTitle: '5. Hardware, Fasteners & Finishes',
        name: 'Exterior Elastomeric Polyurethane Sealant & Caulk (10 oz)',
        spec: 'Flexible waterproof sealant for corner trim, door jambs, and window fins',
        quantity: 4,
        uom: 'TUB',
        defaultPrice: DEFAULT_BASELINE_PRICES['exterior_caulk'],
        explanation: '4 tubes for all exterior corners, door perimeter, and window trim seams',
        requirement: {
          kind: 'count',
          requiredUnits: 4,
          defaultPackCount: 1,
          unitLabel: 'caulk tubes',
        },
      });
    }

    const standardItems: MaterialItem[] = items.map((item) => {
      const sub = itemSubstitutions[item.id];
      if (sub && item.requirement) {
        const recalc = calculateSubstitutedQuantity(item.requirement, sub, item.quantity);
        const searchQuery = [sub.name, sub.itemNumber].filter(Boolean).join(' ') || sub.name;
        const lowesUrl =
          sub.productUrl ||
          (sub.itemNumber ? buildLowesSearchUrl(sub.itemNumber) : buildLowesSearchUrl(searchQuery));
        return {
          ...item,
          name: sub.name,
          spec: sub.spec,
          quantity: recalc.quantity,
          uom: sub.uom,
          explanation: recalc.explanation,
          lowesUrl,
          lowesModel: sub.itemNumber || 'Substituted',
          lowesTitle: sub.name,
          lowesSearchQuery: searchQuery,
          substitution: sub,
          substitutionWarning: recalc.warning,
          originalItem: {
            name: item.name,
            spec: item.spec,
            quantity: item.quantity,
            uom: item.uom,
            defaultPrice: item.defaultPrice,
            explanation: item.explanation,
          },
        };
      }

      const lowes = resolveLowesProduct(item, config);
      return {
        ...item,
        lowesUrl: lowes.url,
        lowesModel: lowes.sku,
        lowesTitle: lowes.title,
        lowesSearchQuery: lowes.searchQuery,
      };
    });

    const customItems: MaterialItem[] = additionalItems.map((custom) => {
      const trimmedName = custom.name.trim() || 'Additional Supplier Item';
      const trimmedSku = custom.sku.trim();
      const trimmedDesc = custom.description.trim();
      const searchQuery = [custom.name.trim(), trimmedSku].filter(Boolean).join(' ') || 'building materials';
      const url = custom.customUrl?.trim() || buildLowesSearchUrl(searchQuery);
      return {
        id: custom.id,
        category: 6,
        categoryTitle: '6. Additional Supplier & Optional Items',
        name: trimmedName,
        spec: trimmedDesc || (trimmedSku ? `Supplier Item #${trimmedSku}` : 'Optional supplier line item'),
        quantity: Math.max(0, custom.quantity),
        uom: custom.uom,
        defaultPrice: Math.max(0, custom.unitPrice),
        explanation: 'Custom supplier item added in Section 6',
        lowesUrl: url,
        lowesModel: trimmedSku || 'Custom Item',
        lowesTitle: trimmedName,
        lowesSearchQuery: searchQuery,
      };
    });

    return [...standardItems, ...customItems];
  }, [config, additionalItems, itemSubstitutions]);

  // Financial Calculations
  const financials = useMemo(() => {
    let materialsSubtotal = 0;

    takeoffItems.forEach((item) => {
      const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
      materialsSubtotal += item.quantity * price;
    });

    const wasteAllowance = materialsSubtotal * (config.wasteFactor / 100);
    const taxableAmount = materialsSubtotal;
    const salesTax = taxableAmount * (config.salesTaxRate / 100);
    const delivery = config.deliveryFee || 0;
    const totalMaterialCost = materialsSubtotal + salesTax + delivery;

    const marginRatio = Math.min(0.95, Math.max(0.01, config.profitMargin / 100));
    const retailPrice = totalMaterialCost / (1 - marginRatio);
    const grossProfit = retailPrice - totalMaterialCost;

    return {
      materialsSubtotal,
      wasteAllowance,
      salesTax,
      delivery,
      totalMaterialCost,
      retailPrice,
      grossProfit,
      marginRatio,
    };
  }, [takeoffItems, unitPrices, config.wasteFactor, config.salesTaxRate, config.deliveryFee, config.profitMargin]);

  // Group items by category
  const categorizedItems = useMemo(() => {
    const map: Record<number, { title: string; items: MaterialItem[] }> = {
      1: { title: '1. Foundation & Floor System', items: [] },
      2: { title: '2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)', items: [] },
      3: { title: '3. Sheathing, Siding & Trim', items: [] },
      4: { title: '4. Roofing & Weather Barrier', items: [] },
      5: { title: '5. Hardware, Fasteners & Finishes', items: [] },
      6: { title: '6. Additional Supplier & Optional Items', items: [] },
    };

    takeoffItems.forEach((item) => {
      if (map[item.category]) {
        map[item.category].items.push(item);
      }
    });

    return Object.values(map).filter((cat) => cat.items.length > 0);
  }, [takeoffItems]);

  const isDoubleDoorSelected =
    config.doorType === '60" Shop-Built Double Doors' || config.doorType === '72" Shop-Built Double Doors';

  const activeSubstitutedCount = useMemo(
    () => takeoffItems.filter((item) => Boolean(item.substitution)).length,
    [takeoffItems],
  );

  const substitutingTarget = useMemo<{
    targetItem: SubstitutionTargetItem;
    existingSubstitution?: ItemSubstitution;
    currentUnitPrice: number;
    currentItemNumber?: string;
  } | null>(() => {
    if (!substitutingItemId) return null;
    const found = takeoffItems.find((t) => t.id === substitutingItemId);
    if (!found || !found.requirement) return null;

    const base = found.originalItem;
    const targetItem: SubstitutionTargetItem = {
      id: found.id,
      name: base ? base.name : found.name,
      spec: base ? base.spec : found.spec,
      quantity: base ? base.quantity : found.quantity,
      uom: base ? base.uom : found.uom,
      defaultPrice: base ? base.defaultPrice : found.defaultPrice,
      explanation: base ? base.explanation : found.explanation,
      requirement: found.requirement,
      lowesUrl: found.lowesUrl,
    };
    const currentUnitPrice = unitPrices[found.id] !== undefined ? unitPrices[found.id] : targetItem.defaultPrice;
    return {
      targetItem,
      existingSubstitution: found.substitution,
      currentUnitPrice,
      currentItemNumber: lowesItemNumbers[found.id],
    };
  }, [substitutingItemId, takeoffItems, unitPrices, lowesItemNumbers]);

  // --- LOWE'S AI PRICE CHECK HANDLERS ---
  const formatPriceSourceLabel = (source: PriceSourceTag | undefined): string => {
    switch (source) {
      case 'ai_redding':
        return "AI Estimate (Redding #1926)";
      case 'ai_estimate':
        return "AI Estimate (Lowe's)";
      case 'ai_market':
        return 'AI Market Estimate (Grounded)';
      case 'manual':
        return 'Manual';
      case 'baseline':
      default:
        return 'Baseline';
    }
  };

  const requestLowesPricingBatch = async (
    batchItems: MaterialItem[],
    forceRefresh: boolean,
  ): Promise<LowesPricingApiResponse> => {
    const payloadItems: LowesPriceLookupItemInput[] = batchItems.map((item) => {
      const itemNum = (lowesItemNumbers[item.id] || '').trim();
      const baseQuery = item.lowesSearchQuery || item.name;
      const productUrl = item.substitution?.productUrl;
      return {
        id: item.id,
        name: item.name,
        spec: item.spec,
        uom: item.uom,
        searchQuery: itemNum ? `Lowe's Item #${itemNum} ${baseQuery}` : baseQuery,
        ...(itemNum ? { itemNumber: itemNum } : {}),
        ...(productUrl ? { productUrl } : {}),
        currentPrice: unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice,
      };
    });

    const res = await fetch('/api/lowes-pricing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: payloadItems, forceRefresh }),
    });

    const data = (await res.json()) as LowesPricingApiResponse | LowesPricingApiError;
    if (!res.ok) {
      const apiErr = data as LowesPricingApiError;
      const err = new Error(apiErr.error || `Request failed with status ${res.status}`) as Error & {
        code?: LowesPricingApiError['code'];
        actionUrl?: string;
        status?: number;
      };
      err.code = apiErr.code;
      err.actionUrl = apiErr.actionUrl;
      err.status = res.status;
      throw err;
    }

    return data as LowesPricingApiResponse;
  };

  const applyLowesPriceResults = (results: LowesPriceResult[]) => {
    setAiPriceMeta((prev) => {
      const next = { ...prev };
      results.forEach((r) => {
        next[r.id] = r;
      });
      return next;
    });

    setPriceDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      results.forEach((r) => {
        if (r.unitPrice !== null && next[r.id] !== undefined) {
          delete next[r.id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    setUnitPrices((prev) => {
      const next = { ...prev };
      let changed = false;
      results.forEach((r) => {
        if (r.unitPrice !== null) {
          next[r.id] = r.unitPrice;
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    setPriceSources((prev) => {
      const next = { ...prev };
      let changed = false;
      results.forEach((r) => {
        if (r.unitPrice !== null) {
          next[r.id] =
            r.priceBasis === 'store_redding_1926'
              ? 'ai_redding'
              : r.priceBasis === 'regional_retail_estimate'
                ? 'ai_market'
                : 'ai_estimate';
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    setLowesItemNumbers((prev) => {
      const next = { ...prev };
      let changed = false;
      results.forEach((r) => {
        const cleanNum = r.itemNumber?.trim().slice(0, 64);
        if (cleanNum && !next[r.id]?.trim()) {
          next[r.id] = cleanNum;
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    const resultById = new Map<string, LowesPriceResult>();
    results.forEach((r) => resultById.set(r.id, r));
    setAdditionalItems((prev) => {
      let changed = false;
      const updated = prev.map((item) => {
        const res = resultById.get(item.id);
        if (!res) return item;
        const nextPrice = res.unitPrice !== null ? res.unitPrice : item.unitPrice;
        const nextUrl = res.productUrl || item.customUrl;
        const nextSku = !item.sku.trim() && res.itemNumber ? res.itemNumber.trim().slice(0, 64) : item.sku;
        if (nextPrice !== item.unitPrice || nextUrl !== item.customUrl || nextSku !== item.sku) {
          changed = true;
          return {
            ...item,
            unitPrice: nextPrice,
            sku: nextSku,
            ...(nextUrl ? { customUrl: nextUrl } : {}),
          };
        }
        return item;
      });
      return changed ? updated : prev;
    });
  };

  const handleCheckSingleItemPrice = async (item: MaterialItem, forceRefresh = false) => {
    if (isCheckingAllPrices || checkingItemIds[item.id]) return;

    setCheckingItemIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const response = await requestLowesPricingBatch([item], forceRefresh);
      applyLowesPriceResults(response.results);
      const result = response.results[0];

      if (result && result.unitPrice !== null) {
        setPriceCheckBanner({
          type: 'success',
          title: `Updated ${item.name} → $${result.unitPrice.toFixed(2)} / ${item.uom}`,
          message: `${result.matchedProduct}${result.notes ? ` — ${result.notes}` : ''} (${response.disclaimer})`,
          sources: response.sources,
          modelUsed: response.modelUsed,
          checkedAt: response.checkedAt,
        });
      } else {
        setPriceCheckBanner({
          type: 'warning',
          title: `No live Lowe's price matched for ${item.name}`,
          message: `${result?.notes || 'Existing unit price was kept unchanged.'} Use the Lowe's link to verify at Redding Store #1926.`,
          sources: response.sources,
          modelUsed: response.modelUsed,
          checkedAt: response.checkedAt,
        });
      }
    } catch (err) {
      const typedErr = err as Error & { code?: string; actionUrl?: string };
      setPriceCheckBanner({
        type: 'error',
        title:
          typedErr.code === 'SEARCH_GROUNDING_QUOTA_EXCEEDED'
            ? 'Google Search Grounding Quota Exceeded'
            : 'AI Price Check Unavailable',
        message: typedErr.message || "Unable to retrieve Lowe's pricing right now.",
        actionUrl: typedErr.actionUrl,
      });
    } finally {
      setCheckingItemIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleCheckAllLowesPrices = async (forceRefresh = false) => {
    if (isCheckingAllPrices || categorizedItems.length === 0) return;

    setIsCheckingAllPrices(true);
    setPriceCheckBanner(null);

    let updatedCount = 0;
    let notFoundCount = 0;
    let lastModelUsed = '';
    let lastCheckedAt = new Date().toISOString();
    let disclaimer = '';
    const sourceMap = new Map<string, LowesPriceSource>();

    const MAX_BATCH_SIZE = 12;
    const batches: Array<{ title: string; items: MaterialItem[] }> = [];
    categorizedItems.forEach((cat) => {
      for (let offset = 0; offset < cat.items.length; offset += MAX_BATCH_SIZE) {
        batches.push({
          title: cat.title,
          items: cat.items.slice(offset, offset + MAX_BATCH_SIZE),
        });
      }
    });

    try {
      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        setPriceCheckProgress(`Checking Batch ${i + 1}/${batches.length}: ${batch.title}...`);

        const response = await requestLowesPricingBatch(batch.items, forceRefresh);
        applyLowesPriceResults(response.results);

        lastModelUsed = response.modelUsed;
        lastCheckedAt = response.checkedAt;
        disclaimer = response.disclaimer;

        response.results.forEach((r) => {
          if (r.unitPrice !== null) {
            updatedCount += 1;
          } else {
            notFoundCount += 1;
          }
        });
        response.sources.forEach((s) => {
          if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
        });
      }

      setPriceCheckBanner({
        type: updatedCount > 0 ? 'success' : 'warning',
        title: `Lowe's AI Price Check Complete (${updatedCount} updated${notFoundCount > 0 ? `, ${notFoundCount} unchanged` : ''})`,
        message:
          disclaimer ||
          "AI price estimates are grounded in Google Search results and should be confirmed at Lowe's Redding Store #1926 Pro Desk.",
        sources: Array.from(sourceMap.values()),
        modelUsed: lastModelUsed,
        checkedAt: lastCheckedAt,
      });
    } catch (err) {
      const typedErr = err as Error & { code?: string; actionUrl?: string };
      setPriceCheckBanner({
        type: 'error',
        title:
          typedErr.code === 'SEARCH_GROUNDING_QUOTA_EXCEEDED'
            ? 'Google Search Grounding Quota Exceeded'
            : 'AI Price Check Interrupted',
        message:
          updatedCount > 0
            ? `${updatedCount} items updated before interruption: ${typedErr.message}`
            : typedErr.message || "Unable to complete Lowe's AI price check.",
        actionUrl: typedErr.actionUrl,
        sources: Array.from(sourceMap.values()),
      });
    } finally {
      setIsCheckingAllPrices(false);
      setPriceCheckProgress(null);
    }
  };

  // --- PRINT & EXPORT HANDLERS ---
  const handleOpenPrintModal = () => {
    setShowPrintModal(true);
    // Also try standard window.print if not sandboxed
    try {
      window.print();
    } catch {
      // Ignored if restricted in iframe
    }
  };

  const handleBrowserPrint = () => {
    try {
      window.print();
      setPrintSuccessNotice('Print dialog triggered from browser.');
      setTimeout(() => setPrintSuccessNotice(null), 4000);
    } catch {
      setPrintSuccessNotice('Direct print is restricted in this sandboxed frame. Please use "Download Printable File" below!');
      setTimeout(() => setPrintSuccessNotice(null), 6000);
    }
  };

  // Generate self-contained printable HTML document with embedded CSS and styling
  const generatePrintableHtmlDocument = () => {
    const formattedSiteAddress = formatSiteAddress(jobInfo);
    const trimmedNotes = jobInfo.notes.trim();
    const trimmedAdditionalNotes = additionalItemsNotes.trim();
    const rowsHtml = categorizedItems.map((cat) => {
      const headerRow = `
        <tr style="background:#e2e8f0;font-weight:bold;">
          <td colspan="6" style="border:1px solid #000;padding:5px 8px;text-transform:uppercase;font-size:11px;">
            ${escapeHtml(cat.title)}
          </td>
        </tr>
      `;
      const itemRows = cat.items.map((item) => {
        const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
        const lineTotal = item.quantity * price;
        const priceText = price > 0 ? `$${price.toFixed(2)}` : '$__________';
        const totalText = price > 0 ? `$${lineTotal.toFixed(2)}` : '$__________';
        const itemNum = (lowesItemNumbers[item.id] || '').trim();
        const itemNumText = itemNum ? `#${escapeHtml(itemNum)}` : '________';
        const subTagHtml = item.substitution
          ? ' <span style="font-weight:bold;color:#004990;">[Substituted]</span>'
          : '';

        return `
          <tr>
            <td style="border:1px solid #333;padding:4px 6px;">
              <div style="font-weight:600;color:#000;">${escapeHtml(item.name)}${subTagHtml}</div>
              <div style="font-size:10px;color:#444;">${escapeHtml(item.spec)}</div>
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:center;font-family:monospace;">
              ${itemNumText}
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:center;font-family:monospace;font-weight:bold;">
              ${item.quantity}
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:center;font-family:monospace;">
              ${escapeHtml(item.uom)}
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:right;font-family:monospace;">
              ${priceText}
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:right;font-family:monospace;font-weight:bold;">
              ${totalText}
            </td>
          </tr>
        `;
      }).join('');

      return headerRow + itemRows;
    }).join('');

    const notesSectionHtml = trimmedNotes
      ? `<div style="margin-top:8px;border:1px solid #94a3b8;background:#fffbeb;padding:6px 8px;font-size:10.5px;white-space:pre-wrap;"><strong>PROJECT / BID NOTES:</strong><br/>${escapeHtml(trimmedNotes)}</div>`
      : '';
    const additionalNotesSectionHtml = trimmedAdditionalNotes
      ? `<div style="margin-top:6px;border:1px solid #93c5fd;background:#eff6ff;padding:6px 8px;font-size:10.5px;white-space:pre-wrap;"><strong>ADDITIONAL ITEMS NOTES:</strong><br/>${escapeHtml(trimmedAdditionalNotes)}</div>`
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>CHYBA Takeoff Sheet - ${escapeHtml(jobInfo.projectId)}</title>
  <style>
    @page { size: portrait; margin: 10mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #000; background: #fff; margin: 0; padding: 12px; font-size: 11px; }
    .box { border: 2px solid #000; padding: 10px; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th { border: 1px solid #000; background: #f1f5f9; padding: 5px 6px; text-transform: uppercase; font-size: 9px; text-align: left; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; font-size: 11px; }
    .under { border-bottom: 1px solid #000; height: 16px; margin-top: 2px; }
    @media print { button { display: none !important; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;" class="no-print">
    <button onclick="window.print()" style="background:#7E1524;color:#fff;border:none;padding:8px 16px;font-weight:bold;border-radius:4px;cursor:pointer;">
      PRINT DOCUMENT (CTRL+P)
    </button>
    <span style="font-size:11px;color:#555;">California Heritage YouthBuild Academy · Shed Material Takeoff</span>
  </div>

  <div class="box">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:8px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="/chyba-logo.svg" alt="CHYBA" style="height:60px;width:auto;" onerror="this.style.display='none'" />
        <div>
          <div style="font-size:17px;font-weight:900;letter-spacing:0.5px;">CHYBA CONSTRUCTION SHED ESTIMATOR</div>
          <div style="font-size:12px;font-weight:bold;color:#7E1524;">CALIFORNIA HERITAGE YOUTHBUILD ACADEMY</div>
          <div style="font-size:10px;color:#333;">Lumberyard Material Takeoff &amp; Price Inquiry Sheet</div>
        </div>
      </div>
      <div style="text-align:right;font-family:monospace;font-size:11px;">
        <div style="font-weight:bold;">JOB CODE: ${escapeHtml(jobInfo.projectId)}</div>
        <div>DATE: ${escapeHtml(jobInfo.quoteDate)}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <strong>CUSTOMER / CLIENT:</strong>
        <div>${escapeHtml(jobInfo.customerName || '—')}</div>
        ${jobInfo.customerPhone ? `<div style="font-size:10px;color:#334155;">Tel: ${escapeHtml(jobInfo.customerPhone)}</div>` : ''}
        ${jobInfo.customerEmail ? `<div style="font-size:10px;color:#334155;">${escapeHtml(jobInfo.customerEmail)}</div>` : ''}
        ${formattedSiteAddress ? `<div style="font-size:10px;color:#334155;margin-top:2px;">Site: ${escapeHtml(formattedSiteAddress)}</div>` : ''}
      </div>
      <div>
        <strong>STUDENT ESTIMATOR:</strong>
        <div>${escapeHtml(jobInfo.estimatorName || '—')}</div>
        ${jobInfo.instructorName ? `<div style="font-size:10px;color:#334155;margin-top:2px;">Instructor: ${escapeHtml(jobInfo.instructorName)}</div>` : ''}
      </div>
      <div>
        <strong>LUMBER SUPPLIER:</strong>
        <div>${escapeHtml(jobInfo.supplierName || '—')}</div>
      </div>
      <div>
        <strong>COUNTER SALES REP:</strong>
        <div class="under"></div>
      </div>
    </div>

    <div style="margin-top:8px;padding-top:6px;border-top:1px solid #000;background:#f8fafc;padding:5px;font-family:monospace;font-size:10.5px;">
      <strong>BUILD SPECIFICATION:</strong> ${config.width}'W × ${config.length}'L × ${config.wallHeight}'H &middot; ${escapeHtml(config.roofStyle)} Roof (${config.roofPitch}/12 pitch) &middot; ${escapeHtml(config.buildModel)} &middot; Foundation: ${escapeHtml(config.foundationType)}
    </div>
    ${notesSectionHtml}
    ${additionalNotesSectionHtml}
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:41%;">Item Description &amp; Trade Specification</th>
        <th style="width:14%;text-align:center;">Lowe&#39;s Item #</th>
        <th style="width:8%;text-align:center;">Quantity</th>
        <th style="width:8%;text-align:center;">Unit</th>
        <th style="width:14%;text-align:right;">Unit Price ($)</th>
        <th style="width:15%;text-align:right;">Line Total ($)</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div style="border:1.5px solid #000;margin-top:12px;padding:8px 12px;display:flex;justify-content:space-between;">
    <div style="width:48%;">
      <div style="font-size:10px;font-weight:bold;margin-bottom:4px;">MATERIAL COST SUMMARY</div>
      <div>Materials Subtotal: <strong>$${financials.materialsSubtotal.toFixed(2)}</strong></div>
      <div>Lumber Waste Allowance (${config.wasteFactor}%): $${financials.wasteAllowance.toFixed(2)}</div>
      <div>Sales Tax (${config.salesTaxRate}%): $${financials.salesTax.toFixed(2)}</div>
      <div>Supplier Delivery Fee: $${financials.delivery.toFixed(2)}</div>
      <div style="margin-top:4px;font-size:12px;font-weight:bold;">TOTAL MATERIAL COST: $${financials.totalMaterialCost.toFixed(2)}</div>
    </div>
    <div style="width:48%;border-left:1px solid #000;padding-left:12px;">
      <div style="font-size:10px;font-weight:bold;margin-bottom:4px;">RETAIL BID PRICING (CHYBA BUSINESS MODEL)</div>
      <div>Target Contractor Margin: <strong>${config.profitMargin}% ($${financials.grossProfit.toFixed(2)})</strong></div>
      <div style="margin-top:6px;font-size:13px;font-weight:bold;color:#7E1524;">
        SUGGESTED CUSTOMER PRICE: $${financials.retailPrice.toFixed(2)}
      </div>
    </div>
  </div>

  <div style="margin-top:18px;border-top:1.5px solid #000;padding-top:10px;">
    <div class="grid" style="grid-template-columns: repeat(3, 1fr); gap: 16px;">
      <div>
        <div class="under" style="height:22px;"></div>
        <div style="font-size:10px;font-weight:bold;margin-top:2px;">Lumberyard Sales Desk Rep Signature</div>
      </div>
      <div>
        <div class="under" style="height:22px;"></div>
        <div style="font-size:10px;font-weight:bold;margin-top:2px;">Student Estimator Signature</div>
      </div>
      <div>
        <div class="under" style="height:22px;"></div>
        <div style="font-size:10px;font-weight:bold;margin-top:2px;">CHYBA Trades Instructor Approval</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  };

  const handleDownloadPrintableHtml = () => {
    const html = generatePrintableHtmlDocument();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${jobInfo.projectId}_CHYBA_Takeoff_Sheet.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setPrintSuccessNotice('Downloaded standalone printable document!');
    setTimeout(() => setPrintSuccessNotice(null), 4000);
  };

  const exportCSV = () => {
    const formattedSiteAddress = formatSiteAddress(jobInfo);
    const headers = [
      'Academy',
      'Job ID',
      'Customer Name',
      'Customer Phone',
      'Customer Email',
      'Site Address',
      'Project Notes',
      'Additional Items Notes',
      'Category',
      'Item Description',
      'Trade Specification',
      'Lowes Item #',
      'Substituted',
      'Quantity',
      'UOM',
      'Unit Price ($)',
      'Line Total ($)',
      'Price Source',
      'Lowes Product URL',
      'Calculation Note',
    ];
    const rows = takeoffItems.map((item) => {
      const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
      const total = item.quantity * price;
      const sourceLabel = formatPriceSourceLabel(priceSources[item.id]);
      const itemNum = (lowesItemNumbers[item.id] || '').trim();
      const aiMeta = aiPriceMeta[item.id];
      const aiMatchesItemNum = !itemNum || aiMeta?.itemNumber?.trim().toLowerCase() === itemNum.toLowerCase();
      const lowesLink =
        item.substitution?.productUrl ||
        (aiMatchesItemNum ? aiMeta?.productUrl : null) ||
        (itemNum ? buildLowesSearchUrl(itemNum) : item.lowesUrl) ||
        '';
      return [
        '"California Heritage YouthBuild Academy (CHYBA)"',
        `"${jobInfo.projectId.replace(/"/g, '""')}"`,
        `"${jobInfo.customerName.replace(/"/g, '""')}"`,
        `"${jobInfo.customerPhone.replace(/"/g, '""')}"`,
        `"${jobInfo.customerEmail.replace(/"/g, '""')}"`,
        `"${formattedSiteAddress.replace(/"/g, '""')}"`,
        `"${jobInfo.notes.replace(/"/g, '""')}"`,
        `"${additionalItemsNotes.replace(/"/g, '""')}"`,
        `"${item.categoryTitle}"`,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.spec.replace(/"/g, '""')}"`,
        `"${itemNum.replace(/"/g, '""')}"`,
        item.substitution ? '"Yes"' : '"No"',
        item.quantity,
        item.uom,
        price.toFixed(2),
        total.toFixed(2),
        `"${sourceLabel}"`,
        `"${lowesLink}"`,
        `"${item.explanation.replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${jobInfo.projectId}_CHYBA_BOM.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* ======================================================== */}
      {/* OFFICIAL CHYBA HEADER BAR (Screen Only) */}
      {/* ======================================================== */}
      <header className="no-print bg-[#7E1524] text-white border-b-4 border-[#F4B323] sticky top-0 z-30 shadow-lg">
        <div className="max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 min-h-20 py-2.5 flex items-center justify-between gap-4">
          {/* Brand lockup with CHYBA Logo and exact header title */}
          <div className="flex items-center gap-3 min-w-0">
            <ChybaLogo className="h-14 sm:h-16 shrink-0" />
            <div className="border-l border-white/20 pl-3 min-w-0">
              <h1 className="font-bold text-base sm:text-xl tracking-tight text-white font-cinzel leading-tight">
                CHYBA Construction Shed Estimator
              </h1>
              <p className="text-[0.6875rem] sm:text-xs text-amber-200/90 font-medium hidden xs:block">
                California Heritage YouthBuild Academy &middot; Material Takeoff &amp; Pricing Counter
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              onClick={() => handleSaveBid(false)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-white border border-white/25 rounded-lg transition-colors cursor-pointer relative whitespace-nowrap"
              title={lastSavedAt ? `Last saved ${new Date(lastSavedAt).toLocaleString()}` : 'Save progress on the working bid'}
            >
              {hasUnsavedChanges ? (
                <span className="w-2 h-2 rounded-full bg-[#F4B323]" title="Unsaved changes" />
              ) : (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              )}
              <Save className="w-3.5 h-3.5 text-[#F4B323]" />
              <span className="hidden sm:inline">Save Bid</span>
            </button>

            <button
              onClick={() => {
                setShareFeedback(null);
                setShowSaveShareModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-white border border-white/25 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Manage saved bids, share working bid data, or import a shared bid"
            >
              <Share2 className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden md:inline">Saved / Share</span>
              {savedBids.length > 0 && (
                <span className="bg-[#F4B323] text-[#4A0B14] font-bold text-[0.625rem] px-1.5 py-0.2 rounded-full leading-tight">
                  {savedBids.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowCallGuideModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-amber-200 border border-amber-300/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Lumberyard phone script and trade questions"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#F4B323]" />
              <span className="hidden 2xl:inline">Calling Script</span>
            </button>

            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-white border border-white/20 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Export Bill of Materials as CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden 2xl:inline">Export CSV</span>
            </button>

            {/* Prominent Print Takeoff Sheet Button */}
            <button
              onClick={handleOpenPrintModal}
              className="flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] rounded-lg shadow-md transition-all transform active:scale-95 cursor-pointer whitespace-nowrap"
              title="Open and print the official CHYBA Lumberyard Inquiry Sheet"
            >
              <Printer className="w-4 h-4 text-[#7E1524]" />
              <span>Print Takeoff Sheet</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notification Toast for Save / Share / Print feedback */}
      {printSuccessNotice && (
        <div className="no-print bg-emerald-800 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{printSuccessNotice}</span>
        </div>
      )}

      {/* Shared Bid Loaded Banner */}
      {sharedBidBanner && (
        <div className="no-print bg-blue-900 text-white px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-center gap-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-sky-300 shrink-0" />
            <span>{sharedBidBanner}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSaveBid(false)}
              className="px-2.5 py-1 rounded bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] font-bold text-[0.6875rem] cursor-pointer"
            >
              Save Copy Now
            </button>
            <button
              onClick={() => setSharedBidBanner(null)}
              className="text-blue-200 hover:text-white p-0.5 cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Spec Presets Bar (Screen Only) */}
      <div className="no-print bg-[#FDF8EE] border-b border-amber-200/80 px-4 py-2.5">
        <div className="max-w-[85rem] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-bold text-[#7E1524] flex items-center gap-1 font-cinzel">
              <Sparkles className="w-3.5 h-3.5 text-[#F4B323]" /> CHYBA Project Presets:
            </span>
            <button
              onClick={() => applyPreset('garden8x10')}
              className="px-2.5 py-1 bg-white hover:bg-amber-50 text-slate-700 border border-amber-300/60 rounded shadow-2xs font-medium cursor-pointer"
            >
              8&apos; × 10&apos; Community Garden Shed
            </button>
            <button
              onClick={() => applyPreset('standard10x12')}
              className="px-2.5 py-1 bg-white hover:bg-amber-50 text-slate-700 border border-amber-300/60 rounded shadow-2xs font-medium cursor-pointer"
            >
              10&apos; × 12&apos; Trades Workshop (Standard)
            </button>
            <button
              onClick={() => applyPreset('heavyDuty12x16')}
              className="px-2.5 py-1 bg-white hover:bg-amber-50 text-slate-700 border border-amber-300/60 rounded shadow-2xs font-medium cursor-pointer"
            >
              12&apos; × 16&apos; Heavy-Duty Storage Barn
            </button>
          </div>

          <div className="flex items-center gap-2 text-slate-600">
            <span className="font-mono text-[0.6875rem]">Active Spec:</span>
            <span className="font-semibold text-[#7E1524] bg-white px-2 py-0.5 border border-amber-300 rounded font-mono">
              {config.width}&apos; × {config.length}&apos; × {config.wallHeight}&apos; {config.roofStyle}
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MAIN TWO-PANEL INTERFACE */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-[85rem] w-full mx-auto p-4 sm:p-6 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ---------------------------------------------------- */}
          {/* LEFT PANEL: CONFIGURATOR CONTROLS (Hidden in Print) */}
          {/* ---------------------------------------------------- */}
          <div className="no-print lg:col-span-5 space-y-6">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[#7E1524]" />
                Shed Configurator Controls
              </h2>
              <span className="text-xs text-[#7E1524] font-medium bg-amber-100/60 px-2 py-0.5 rounded border border-amber-200">
                CHYBA Curriculum
              </span>
            </div>

            {/* CARD 1: Job Info */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#7E1524]" />
                  1. Job Information &amp; Bid Metadata
                </h3>
                <span
                  className={`text-[0.625rem] font-medium px-2 py-0.5 rounded border ${
                    hasUnsavedChanges
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {hasUnsavedChanges ? 'Unsaved edits' : 'Saved'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Project ID / Job Code</label>
                  <input
                    type="text"
                    value={jobInfo.projectId}
                    onChange={(e) => setJobInfo({ ...jobInfo, projectId: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:border-[#7E1524] focus:outline-none"
                    placeholder="e.g. CHYBA-SHED-2026-01"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Quote Date</label>
                  <input
                    type="date"
                    value={jobInfo.quoteDate}
                    onChange={(e) => setJobInfo({ ...jobInfo, quoteDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                  />
                </div>

                {/* Customer / Client Contact & Job Site */}
                <div className="col-span-2 pt-2 border-t border-slate-100 space-y-2.5">
                  <div className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#7E1524]">
                    Customer / Client Contact &amp; Job Site
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-slate-600 font-medium mb-1">Customer / Client Name</label>
                      <input
                        type="text"
                        value={jobInfo.customerName}
                        onChange={(e) => setJobInfo({ ...jobInfo, customerName: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                        placeholder="Client full name or organization"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-medium mb-1 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>Customer Phone</span>
                      </label>
                      <input
                        type="tel"
                        value={jobInfo.customerPhone}
                        onChange={(e) => setJobInfo({ ...jobInfo, customerPhone: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                        placeholder="(530) 555-0199"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-medium mb-1 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        <span>Customer Email</span>
                      </label>
                      <input
                        type="email"
                        value={jobInfo.customerEmail}
                        onChange={(e) => setJobInfo({ ...jobInfo, customerEmail: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                        placeholder="client@example.com"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-slate-600 font-medium mb-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>Job Site Street Address</span>
                      </label>
                      <input
                        type="text"
                        value={jobInfo.siteAddress}
                        onChange={(e) => setJobInfo({ ...jobInfo, siteAddress: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                        placeholder="e.g. 1234 Shasta View Dr"
                      />
                    </div>

                    <div className="col-span-2 grid grid-cols-12 gap-2">
                      <div className="col-span-6">
                        <label className="block text-slate-600 font-medium mb-1">City</label>
                        <input
                          type="text"
                          value={jobInfo.siteCity}
                          onChange={(e) => setJobInfo({ ...jobInfo, siteCity: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                          placeholder="Redding"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-slate-600 font-medium mb-1">State</label>
                        <input
                          type="text"
                          value={jobInfo.siteState}
                          onChange={(e) => setJobInfo({ ...jobInfo, siteState: e.target.value })}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded uppercase focus:border-[#7E1524] focus:outline-none"
                          placeholder="CA"
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="block text-slate-600 font-medium mb-1">ZIP</label>
                        <input
                          type="text"
                          value={jobInfo.siteZip}
                          onChange={(e) => setJobInfo({ ...jobInfo, siteZip: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:border-[#7E1524] focus:outline-none"
                          placeholder="96002"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">Student Estimator</label>
                  <input
                    type="text"
                    value={jobInfo.estimatorName}
                    onChange={(e) => setJobInfo({ ...jobInfo, estimatorName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                    placeholder="Student name"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Trades Instructor</label>
                  <input
                    type="text"
                    value={jobInfo.instructorName}
                    onChange={(e) => setJobInfo({ ...jobInfo, instructorName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                    placeholder="Instructor name"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-slate-600 font-medium mb-1">Supplier / Lumberyard Pro Desk</label>
                  <input
                    type="text"
                    value={jobInfo.supplierName}
                    onChange={(e) => setJobInfo({ ...jobInfo, supplierName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                    placeholder="e.g. Lowe's Redding #1926 Pro Desk, Meeks Lumber, 84 Lumber"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-600 font-medium mb-1 flex items-center gap-1">
                    <StickyNote className="w-3 h-3 text-[#7E1524]" />
                    <span>Project / Bid Notes</span>
                  </label>
                  <textarea
                    rows={3}
                    value={jobInfo.notes}
                    onChange={(e) => setJobInfo({ ...jobInfo, notes: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none resize-y"
                    placeholder="Gate/trailer clearance, delivery access, paint color, shingle color, or special customer requests..."
                  />
                </div>
              </div>

              {/* Save / Share Progress Footer Strip */}
              <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[0.6875rem]">
                <span className="text-slate-500">
                  {lastSavedAt
                    ? `Saved ${new Date(lastSavedAt).toLocaleString()}`
                    : 'Auto-saved working draft in browser'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveBid(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#7E1524] hover:bg-[#68101C] text-white font-semibold cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    <span>Save Progress</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShareFeedback(null);
                      setShowSaveShareModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#004990] border border-blue-200 font-semibold cursor-pointer"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Share / Load</span>
                  </button>
                </div>
              </div>
            </section>

            {/* CARD 2: Footprint & Build Model */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Maximize2 className="w-4 h-4 text-[#7E1524]" />
                2. Footprint &amp; Build Model
              </h3>

              <div className="grid grid-cols-3 gap-3">
                {/* Width */}
                <div>
                  <label htmlFor="shed-width" className="block text-xs font-medium text-slate-700 mb-1">
                    Width (ft)
                  </label>
                  <select
                    id="shed-width"
                    value={config.width}
                    onChange={(e) => setConfig({ ...config, width: Number(e.target.value) as ShedWidth })}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none cursor-pointer"
                  >
                    {([8, 10, 12] as ShedWidth[]).map((w) => (
                      <option key={w} value={w}>
                        {w} ft
                      </option>
                    ))}
                  </select>
                </div>

                {/* Wall Height */}
                <div>
                  <label htmlFor="shed-wall-height" className="block text-xs font-medium text-slate-700 mb-1">
                    Wall Height (ft)
                  </label>
                  <select
                    id="shed-wall-height"
                    value={config.wallHeight}
                    onChange={(e) => setConfig({ ...config, wallHeight: Number(e.target.value) as WallHeight })}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none cursor-pointer"
                  >
                    {([7, 8] as WallHeight[]).map((h) => (
                      <option key={h} value={h}>
                        {h} ft
                      </option>
                    ))}
                  </select>
                </div>

                {/* Length */}
                <div>
                  <label htmlFor="shed-length" className="block text-xs font-medium text-slate-700 mb-1">
                    Length (ft)
                  </label>
                  <select
                    id="shed-length"
                    value={config.length}
                    onChange={(e) => setConfig({ ...config, length: Number(e.target.value) as ShedLength })}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none cursor-pointer"
                  >
                    {([8, 10, 12, 14, 16, 20] as ShedLength[]).map((l) => (
                      <option key={l} value={l}>
                        {l} ft
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Build Model Toggle */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Build Model Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, buildModel: 'Shop-Built (Delivered via Trailer)' })}
                    className={`p-2.5 text-left text-xs rounded-lg border transition-all cursor-pointer ${
                      config.buildModel === 'Shop-Built (Delivered via Trailer)'
                        ? 'border-[#7E1524] bg-red-50/50 text-[#7E1524] font-medium'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-slate-900">Shop-Built (Trailer Delivery)</div>
                    <div className="text-[0.6875rem] text-slate-500 mt-0.5">Includes diagonal transit cross-bracing</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, buildModel: 'On-Site (Stick-Built on Property)' })}
                    className={`p-2.5 text-left text-xs rounded-lg border transition-all cursor-pointer ${
                      config.buildModel === 'On-Site (Stick-Built on Property)'
                        ? 'border-[#7E1524] bg-red-50/50 text-[#7E1524] font-medium'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-slate-900">On-Site (Stick-Built)</div>
                    <div className="text-[0.6875rem] text-slate-500 mt-0.5">Assembled on homeowner property</div>
                  </button>
                </div>
              </div>
            </section>

            {/* CARD 3: Foundation & Floor */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#7E1524]" />
                3. Foundation &amp; Floor Substructure
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Foundation Type</label>
                  <select
                    value={config.foundationType}
                    onChange={(e) => setConfig({ ...config, foundationType: e.target.value as FoundationType })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Wood Floor on Skids">Wood Floor on Skids (Default)</option>
                    <option value="Wood Floor on Pier Blocks">Wood Floor on Pier Blocks</option>
                    <option value="Concrete Slab (No Wooden Floor)">Concrete Slab (No Wooden Floor)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Floor Joist Spacing</label>
                  <select
                    disabled={config.foundationType === 'Concrete Slab (No Wooden Floor)'}
                    value={config.joistSpacing}
                    onChange={(e) => setConfig({ ...config, joistSpacing: parseInt(e.target.value) as JoistSpacing })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400 focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value={16}>16&quot; O.C. (Standard Duty)</option>
                    <option value={12}>12&quot; O.C. (Heavy Duty / Mowers)</option>
                  </select>
                </div>
              </div>
            </section>

            {/* CARD 4: Walls & Openings */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Hammer className="w-4 h-4 text-[#7E1524]" />
                4. Walls, Siding &amp; Openings
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Stud spacing */}
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Wall Stud Spacing</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([16, 24] as StudSpacing[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setConfig({ ...config, studSpacing: sp })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.studSpacing === sp
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {sp}&quot; O.C.
                      </button>
                    ))}
                  </div>
                </div>

                {/* Siding type */}
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Exterior Siding Type</label>
                  <select
                    value={config.sidingType}
                    onChange={(e) => setConfig({ ...config, sidingType: e.target.value as SidingType })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="LP SmartSide Panel (4x8)">LP SmartSide Panel (4x8)</option>
                    <option value="T1-11 Plywood (4x8)">T1-11 Plywood (4x8)</option>
                    <option value="OSB + Housewrap + Lap Siding">OSB + Housewrap + Lap Siding</option>
                  </select>
                </div>

                {/* Door Type */}
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Main Entry Door Type</label>
                  <select
                    value={config.doorType}
                    onChange={(e) => setConfig({ ...config, doorType: e.target.value as DoorType })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Single 36&quot; Pre-Hung Door">Single 36&quot; Pre-Hung Door</option>
                    <option value="60&quot; Shop-Built Double Doors">60&quot; Shop-Built Double Doors (5 ft opening)</option>
                    <option value="72&quot; Shop-Built Double Doors">72&quot; Shop-Built Double Doors (6 ft opening)</option>
                  </select>
                </div>

                {/* Window count */}
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Window Count (2x3 Vinyl)</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([0, 1, 2, 3, 4] as WindowCount[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setConfig({ ...config, windowCount: c })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.windowCount === c
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interior Finish */}
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Interior Wall Finish</label>
                  <select
                    value={config.interiorFinish}
                    onChange={(e) => setConfig({ ...config, interiorFinish: e.target.value as InteriorFinish })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Open Studs (None)">Open Studs (None)</option>
                    <option value="1/2&quot; Plywood / OSB">1/2&quot; Plywood / OSB</option>
                    <option value="1/2&quot; Drywall">1/2&quot; Drywall</option>
                  </select>
                </div>
              </div>

              {isDoubleDoorSelected && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-amber-950 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#7E1524] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#7E1524] block">CHYBA Structural Advisory:</span>
                    For 60&quot; or 72&quot; double doors installed on an <em>eave-bearing wall</em> (supporting roof rafters),
                    confirm whether code requires double 2x8 headers with 1/2&quot; OSB flitch plate.
                    On a <em>gable non-bearing wall</em>, double 2x6 headers are sufficient.
                  </div>
                </div>
              )}
            </section>

            {/* CARD 5: Roof Framing, Weather & Ventilation */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#7E1524]" />
                5. Roof Framing, Weather &amp; Ventilation
              </h3>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Roof Style</label>
                  <select
                    value={config.roofStyle}
                    onChange={(e) => setConfig({ ...config, roofStyle: e.target.value as RoofStyle })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Gable">Gable (Peak Ridge)</option>
                    <option value="Lean-To (Single Slope)">Lean-To (Single Slope)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Roof Pitch</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([3, 4, 6] as RoofPitch[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setConfig({ ...config, roofPitch: p })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.roofPitch === p
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {p}/12
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Eave Overhang</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([6, 12] as Overhang[]).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setConfig({ ...config, overhang: o })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.overhang === o
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {o}&quot; {o === 6 ? 'Flush' : 'Eaves'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Roof Covering</label>
                  <select
                    value={config.roofingMaterial}
                    onChange={(e) => setConfig({ ...config, roofingMaterial: e.target.value as RoofingMaterial })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Architectural Shingles">Architectural Shingles</option>
                    <option value="3-Tab Shingles">3-Tab Shingles</option>
                    <option value="Corrugated Metal Panels">Corrugated Metal Panels</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label htmlFor="roof-ventilation" className="block text-slate-700 font-medium mb-1">
                    Ventilation Package
                  </label>
                  <select
                    id="roof-ventilation"
                    value={config.ventilation}
                    onChange={(e) => setConfig({ ...config, ventilation: e.target.value as Ventilation })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Gable Louvers (Pair)">Gable Louvers (Pair)</option>
                    <option value="Ridge Vent">Ridge Vent</option>
                    <option value="None">None</option>
                  </select>
                </div>
              </div>
            </section>

            {/* CARD 6: Finishes, Additional Supplier Items & Financial Rates */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-[#7E1524]" />
                6. Finishes, Additional Supplier Items &amp; Financial Rates
              </h3>

              {/* Primer, Paint & Caulk Package + Individual Quick-Add */}
              <div className="p-3 rounded-lg bg-slate-50/80 border border-slate-200 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.primerCaulkPackage}
                    onChange={(e) => setConfig({ ...config, primerCaulkPackage: e.target.checked })}
                    className="w-4 h-4 text-[#7E1524] rounded border-slate-300 focus:ring-[#7E1524]"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Include Primer, Paint &amp; Caulk
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem]">
                  <span className="text-slate-500 mr-1">Or add finishes individually:</span>
                  <button
                    type="button"
                    onClick={() => handleAddAdditionalItem(INDIVIDUAL_FINISH_PRESETS.primer)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-amber-50 text-[#7E1524] border border-amber-300 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Primer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddAdditionalItem(INDIVIDUAL_FINISH_PRESETS.paint)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-amber-50 text-[#7E1524] border border-amber-300 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Paint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddAdditionalItem(INDIVIDUAL_FINISH_PRESETS.caulk)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-amber-50 text-[#7E1524] border border-amber-300 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Caulk</span>
                  </button>
                </div>
              </div>

              {/* Additional Supplier Items (Unlimited) */}
              <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#004990]">
                      Additional Supplier Items
                    </span>
                    <span className="text-[0.625rem] font-mono bg-blue-50 text-[#004990] px-1.5 py-0.5 rounded border border-blue-200">
                      {additionalItems.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddAdditionalItem()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#004990] hover:bg-[#003870] text-white font-bold text-[0.6875rem] shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Supplier Item</span>
                  </button>
                </div>

                {additionalItems.length === 0 ? (
                  <p className="text-[0.6875rem] text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-lg px-3 py-2">
                    Add unlimited extra items from Lowe&apos;s (e.g., hurricane ties, shelving, solar light, ramp hardware, or individual primer/paint/caulk) with direct store lookup.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {additionalItems.map((custom, idx) => {
                      const lookupQuery =
                        [custom.name.trim(), custom.sku.trim()].filter(Boolean).join(' ') || 'building materials';
                      const storeLookupHref = custom.customUrl?.trim() || buildLowesSearchUrl(lookupQuery);
                      const matchingTakeoffItem = takeoffItems.find((t) => t.id === custom.id);
                      const isRowChecking = Boolean(checkingItemIds[custom.id]);
                      const effectivePrice =
                        unitPrices[custom.id] !== undefined ? unitPrices[custom.id] : custom.unitPrice;

                      return (
                        <div
                          key={custom.id}
                          className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={custom.name}
                              onChange={(e) => handleUpdateAdditionalItem(custom.id, { name: e.target.value })}
                              placeholder={`Item #${idx + 1} name or search term (e.g., Simpson H2.5A Hurricane Tie)`}
                              className="flex-1 min-w-[10rem] px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs font-medium focus:border-[#004990] focus:outline-none"
                            />

                            <a
                              href={storeLookupHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-blue-50 hover:bg-blue-100 text-[#004990] border border-blue-200 font-semibold text-[0.6875rem] shrink-0"
                              title="Look up this item at Lowe's Redding Store #1926"
                            >
                              <Search className="w-3 h-3" />
                              <span>Store Lookup</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>

                            {matchingTakeoffItem && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCheckSingleItemPrice(matchingTakeoffItem, Boolean(aiPriceMeta[custom.id]))
                                }
                                disabled={isCheckingAllPrices || isRowChecking}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-[0.6875rem] cursor-pointer disabled:opacity-60 shrink-0"
                                title="Check grounded Lowe's price via AI"
                              >
                                {isRowChecking ? (
                                  <Loader2 className="w-3 h-3 animate-spin text-[#004990]" />
                                ) : (
                                  <Sparkles className="w-3 h-3 text-[#004990]" />
                                )}
                                <span>AI Check</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveAdditionalItem(custom.id)}
                              className="p-1.5 rounded bg-white hover:bg-red-50 text-red-600 border border-red-200 cursor-pointer shrink-0"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-12 gap-2">
                            <div className="col-span-3">
                              <label className="block text-[0.625rem] text-slate-500 font-medium mb-0.5">Qty</label>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={custom.quantity}
                                onChange={(e) =>
                                  handleUpdateAdditionalItem(custom.id, {
                                    quantity: Math.max(0, parseFloat(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs focus:border-[#7E1524] focus:outline-none"
                              />
                            </div>

                            <div className="col-span-3">
                              <label className="block text-[0.625rem] text-slate-500 font-medium mb-0.5">Unit</label>
                              <select
                                value={custom.uom}
                                onChange={(e) =>
                                  handleUpdateAdditionalItem(custom.id, { uom: e.target.value as MaterialUom })
                                }
                                className="w-full px-1.5 py-1 border border-slate-300 rounded bg-white font-mono text-xs focus:border-[#7E1524] focus:outline-none"
                              >
                                {(['EA', 'SHT', 'BDL', 'ROLL', 'LBS', 'TUB', 'GL'] as MaterialUom[]).map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="col-span-3">
                              <label className="block text-[0.625rem] text-slate-500 font-medium mb-0.5">
                                Unit Price ($)
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={
                                  priceDrafts[custom.id] !== undefined
                                    ? priceDrafts[custom.id]
                                    : effectivePrice > 0
                                      ? effectivePrice.toFixed(2)
                                      : ''
                                }
                                placeholder="0.00"
                                onFocus={(e) => handlePriceFocus(custom.id, effectivePrice, e)}
                                onChange={(e) => handlePriceDraftChange(custom.id, e.target.value)}
                                onBlur={() => handlePriceBlur(custom.id)}
                                className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-right text-xs focus:border-[#7E1524] focus:outline-none"
                              />
                            </div>

                            <div className="col-span-3">
                              <label className="block text-[0.625rem] text-slate-500 font-medium mb-0.5">
                                Lowe&apos;s Item #
                              </label>
                              <input
                                type="text"
                                value={lowesItemNumbers[custom.id] ?? custom.sku}
                                onChange={(e) => handleLowesItemNumberChange(custom.id, e.target.value)}
                                placeholder="Add Lowe's #"
                                className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs focus:border-[#7E1524] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <input
                              type="text"
                              value={custom.description}
                              onChange={(e) =>
                                handleUpdateAdditionalItem(custom.id, { description: e.target.value })
                              }
                              placeholder="Item description / note (size, brand, color, finish, or usage)..."
                              className="w-full px-2.5 py-1 border border-slate-300 rounded bg-white text-[0.6875rem] focus:border-[#7E1524] focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="additional-items-notes"
                    className="block text-slate-700 font-medium mb-1 flex items-center gap-1"
                  >
                    <StickyNote className="w-3 h-3 text-[#7E1524]" />
                    <span>Additional Items Description / Notes</span>
                  </label>
                  <textarea
                    id="additional-items-notes"
                    rows={2}
                    value={additionalItemsNotes}
                    onChange={(e) => setAdditionalItemsNotes(e.target.value)}
                    placeholder="Describe optional supplier items, paint/primer colors, special orders, or counter lookup notes..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs focus:border-[#7E1524] focus:outline-none resize-y"
                  />
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-slate-700 flex items-center gap-1">
                      Lumber Waste / Cull Allowance:
                      <span className="font-bold text-[#7E1524] font-mono">{config.wasteFactor}%</span>
                    </span>
                    <span className="text-[0.6875rem] text-slate-500">(Standard: 10%)</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="15"
                    step="1"
                    value={config.wasteFactor}
                    onChange={(e) => setConfig({ ...config, wasteFactor: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#7E1524]"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-slate-700 flex items-center gap-1">
                      CHYBA Target Profit Margin:
                      <span className="font-bold text-emerald-700 font-mono">{config.profitMargin}%</span>
                    </span>
                    <span className="text-[0.6875rem] text-slate-500">(Youth entrepreneurship)</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="45"
                    step="1"
                    value={config.profitMargin}
                    onChange={(e) => setConfig({ ...config, profitMargin: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-slate-700 font-medium mb-1">CA Sales Tax %</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="20"
                        value={config.salesTaxRate}
                        onChange={(e) => setConfig({ ...config, salesTaxRate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs focus:border-[#7E1524] focus:outline-none"
                      />
                      <span className="absolute right-2.5 top-1.5 text-slate-400 text-xs">%</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-medium mb-1">Lumberyard Drop / Delivery ($)</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1.5 text-slate-400 text-xs">$</span>
                      <input
                        type="number"
                        step="5"
                        min="0"
                        value={config.deliveryFee}
                        onChange={(e) => setConfig({ ...config, deliveryFee: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-6 pr-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs focus:border-[#7E1524] focus:outline-none"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ---------------------------------------------------- */}
          {/* RIGHT PANEL: SUPPLIER TAKEOFF & INQUIRY SHEET */}
          {/* ---------------------------------------------------- */}
          <div className="lg:col-span-7 space-y-6 print-container print-full-width">
            {/* Top Toolbar / Mode Tabs (Screen Only) */}
            <div className="no-print bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setActiveTab('takeoff')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'takeoff'
                      ? 'bg-[#7E1524] text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Itemized BOM &amp; Live Pricing
                </button>
                <button
                  onClick={() => setActiveTab('printPreview')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'printPreview'
                      ? 'bg-[#7E1524] text-white'
                      : 'text-[#7E1524] hover:bg-amber-50 bg-amber-50/50 border border-amber-300/50'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Official Sheet View (Print Form)
                </button>
                <button
                  onClick={() => setActiveTab('schematic')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'schematic'
                      ? 'bg-[#7E1524] text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Blueprint Schematic
                </button>
              </div>

              {/* Price Table Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={clearPricesForPhone}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-300 rounded font-medium flex items-center gap-1 cursor-pointer"
                  title="Zero out all prices for entering quotes live during a supplier call"
                >
                  <PhoneCall className="w-3 h-3 text-slate-500" />
                  Blank (Call Mode)
                </button>

                <button
                  onClick={resetToBaseline}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-300 rounded font-medium flex items-center gap-1 cursor-pointer"
                  title="Reset to typical trade market baseline unit prices"
                >
                  <RotateCcw className="w-3 h-3 text-slate-500" />
                  Reset Baseline
                </button>
              </div>
            </div>

            {/* SCREEN-ONLY SUMMARY BAR */}
            <div className="no-print bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#7E1524] flex items-center gap-1">
                    <GraduationCap className="w-4 h-4 text-[#F4B323]" />
                    CHYBA Vocational Takeoff &middot; {jobInfo.supplierName}
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {jobInfo.customerName} &mdash; Job: {jobInfo.projectId}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>
                      {takeoffItems.length} Trade Items &middot; {config.wasteFactor}% Lumber Cull Built In
                    </span>
                    {activeSubstitutedCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-blue-50 text-[#004990] border border-blue-200 font-semibold text-[0.6875rem]">
                        <ArrowLeftRight className="w-3 h-3" />
                        {activeSubstitutedCount} Substituted
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Materials Subtotal</div>
                    <div className="text-base font-bold text-slate-900 font-mono">
                      ${financials.materialsSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Total Material + Tax</div>
                    <div className="text-lg font-black text-[#7E1524] font-mono">
                      ${financials.totalMaterialCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* TAB: SCHEMATIC */}
            {activeTab === 'schematic' && (
              <div className="no-print bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">2D Architectural Blueprint &amp; Framing Schematic</h3>
                    <p className="text-xs text-slate-500">Proportional model rendered from CHYBA shed dimensions</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('takeoff')}
                    className="text-xs text-[#7E1524] font-semibold hover:underline cursor-pointer"
                  >
                    Back to Takeoff Table &rarr;
                  </button>
                </div>

                {/* SVG Blueprint */}
                <div className="bg-slate-900 rounded-lg p-6 flex flex-col items-center justify-center text-white border border-slate-800">
                  <div className="w-full max-w-lg">
                    <svg viewBox="0 0 500 320" className="w-full h-auto drop-shadow-md">
                      <defs>
                        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.8" />
                        </pattern>
                      </defs>
                      <rect width="500" height="320" fill="#0f172a" />
                      <rect width="500" height="320" fill="url(#grid)" />

                      {/* Ground line */}
                      <line x1="20" y1="280" x2="480" y2="280" stroke="#475569" strokeWidth="2" strokeDasharray="6,4" />
                      <text x="30" y="295" fill="#64748b" fontSize="10" fontFamily="monospace">GRADE ELEVATION</text>

                      {/* Foundation */}
                      {config.foundationType !== 'Concrete Slab (No Wooden Floor)' ? (
                        <>
                          <rect x="70" y="268" width="360" height="12" fill="#78350f" stroke="#b45309" strokeWidth="1.5" rx="1" />
                          <text x="250" y="278" fill="#fef3c7" fontSize="9" textAnchor="middle" fontWeight="bold">
                            {config.width <= 10 ? '3x' : '4x'} 4x4 PT SKIDS ON GRADE
                          </text>
                        </>
                      ) : (
                        <>
                          <rect x="65" y="272" width="370" height="8" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="1.5" />
                          <text x="250" y="279" fill="#0f172a" fontSize="8" textAnchor="middle" fontWeight="bold">
                            4&quot; CONCRETE SLAB WITH SILL SEALER GASKET
                          </text>
                        </>
                      )}

                      {/* Walls */}
                      <rect
                        x="80"
                        y={config.wallHeight === 8 ? "130" : "150"}
                        width="340"
                        height={config.wallHeight === 8 ? "138" : "118"}
                        fill="#1e293b"
                        stroke="#f59e0b"
                        strokeWidth="2"
                      />

                      {/* Door */}
                      {config.doorType.includes('Double') ? (
                        <g>
                          <rect
                            x="190"
                            y={config.wallHeight === 8 ? "160" : "175"}
                            width="120"
                            height={config.wallHeight === 8 ? "108" : "93"}
                            fill="#0f172a"
                            stroke="#38bdf8"
                            strokeWidth="2"
                          />
                          <line
                            x1="250"
                            y1={config.wallHeight === 8 ? "160" : "175"}
                            x2="250"
                            y2="268"
                            stroke="#38bdf8"
                            strokeWidth="1.5"
                          />
                          <text x="250" y="210" fill="#38bdf8" fontSize="10" textAnchor="middle" fontWeight="bold">
                            {config.doorType.split(' ')[0]} DOUBLE DOOR
                          </text>
                        </g>
                      ) : (
                        <g>
                          <rect
                            x="220"
                            y={config.wallHeight === 8 ? "160" : "175"}
                            width="60"
                            height={config.wallHeight === 8 ? "108" : "93"}
                            fill="#0f172a"
                            stroke="#38bdf8"
                            strokeWidth="2"
                          />
                          <circle cx="230" cy={config.wallHeight === 8 ? "215" : "220"} r="2" fill="#f59e0b" />
                          <text x="250" y="215" fill="#38bdf8" fontSize="9" textAnchor="middle" fontWeight="bold">
                            36&quot; ENTRY
                          </text>
                        </g>
                      )}

                      {/* Roof Profile */}
                      {config.roofStyle === 'Gable' ? (
                        (() => {
                          const peakY = config.wallHeight === 8
                            ? 130 - (config.roofPitch * 10)
                            : 150 - (config.roofPitch * 10);
                          const overhangX = config.overhang === 12 ? 20 : 10;
                          return (
                            <g>
                              <polygon
                                points={`250,${peakY} ${420 + overhangX},${config.wallHeight === 8 ? 130 : 150} ${80 - overhangX},${config.wallHeight === 8 ? 130 : 150}`}
                                fill="#1e293b"
                                stroke="#f59e0b"
                                strokeWidth="2.5"
                              />
                              <text x="250" y={peakY - 8} fill="#f59e0b" fontSize="10" textAnchor="middle" fontWeight="bold">
                                {config.roofPitch}/12 GABLE PITCH
                              </text>
                            </g>
                          );
                        })()
                      ) : (
                        (() => {
                          const highY = (config.wallHeight === 8 ? 130 : 150) - (config.roofPitch * 14);
                          const lowY = config.wallHeight === 8 ? 130 : 150;
                          return (
                            <g>
                              <polygon
                                points={`70,${highY} 430,${lowY} 420,${lowY} 80,${lowY}`}
                                fill="#1e293b"
                                stroke="#f59e0b"
                                strokeWidth="2.5"
                              />
                              <text x="250" y={highY + 15} fill="#f59e0b" fontSize="10" textAnchor="middle" fontWeight="bold">
                                {config.roofPitch}/12 LEAN-TO SINGLE SLOPE
                              </text>
                            </g>
                          );
                        })()
                      )}

                      <text x="250" y="310" fill="#94a3b8" fontSize="11" textAnchor="middle" fontFamily="monospace">
                        CHYBA SPEC: {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H &middot; {config.studSpacing}&quot; O.C.
                      </text>
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: ON-SCREEN OFFICIAL PRINT PREVIEW VIEW */}
            {activeTab === 'printPreview' && (
              <div className="bg-white rounded-xl border-2 border-[#7E1524] p-6 shadow-md space-y-4">
                <div className="no-print flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#7E1524]" />
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">Official CHYBA Lumberyard Inquiry Sheet Preview</h3>
                      <p className="text-xs text-slate-500">Contractor-grade format ready for phone calls or counter printing</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleBrowserPrint}
                      className="px-3 py-1.5 text-xs font-bold bg-[#7E1524] hover:bg-[#68101C] text-white rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print (Ctrl+P)
                    </button>
                    <button
                      onClick={handleDownloadPrintableHtml}
                      className="px-3 py-1.5 text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Printable File
                    </button>
                  </div>
                </div>

                {/* Printable Document Presentation */}
                <div className="border border-slate-400 p-5 bg-white text-black space-y-4">
                  {/* Official Header */}
                  <div className="border-b-2 border-black pb-3 flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <ChybaLogo className="h-16" />
                      <div>
                        <h1 className="text-base font-black uppercase tracking-tight text-black font-cinzel">
                          CHYBA CONSTRUCTION SHED ESTIMATOR
                        </h1>
                        <p className="text-xs font-bold text-[#7E1524]">
                          CALIFORNIA HERITAGE YOUTHBUILD ACADEMY
                        </p>
                        <p className="text-[0.6875rem] text-slate-600">
                          Lumberyard Material Takeoff &amp; Price Inquiry Sheet
                        </p>
                      </div>
                    </div>

                    <div className="text-right text-xs font-mono">
                      <div className="font-bold">JOB CODE: {jobInfo.projectId}</div>
                      <div>DATE: {jobInfo.quoteDate}</div>
                    </div>
                  </div>

                  {/* 4-Column Metadata Grid */}
                  <div className="grid grid-cols-4 gap-3 text-xs border-b border-black pb-3">
                    <div>
                      <span className="font-bold block text-[0.625rem] uppercase">Customer / Client:</span>
                      <div>{jobInfo.customerName || '—'}</div>
                      {jobInfo.customerPhone && (
                        <div className="text-[0.625rem] text-slate-600">Tel: {jobInfo.customerPhone}</div>
                      )}
                      {jobInfo.customerEmail && (
                        <div className="text-[0.625rem] text-slate-600 break-all">{jobInfo.customerEmail}</div>
                      )}
                      {formatSiteAddress(jobInfo) && (
                        <div className="text-[0.625rem] text-slate-600 mt-0.5">Site: {formatSiteAddress(jobInfo)}</div>
                      )}
                    </div>
                    <div>
                      <span className="font-bold block text-[0.625rem] uppercase">Student Estimator:</span>
                      <div>{jobInfo.estimatorName || '—'}</div>
                      {jobInfo.instructorName && (
                        <div className="text-[0.625rem] text-slate-600 mt-0.5">Instructor: {jobInfo.instructorName}</div>
                      )}
                    </div>
                    <div>
                      <span className="font-bold block text-[0.625rem] uppercase">Lumber Supplier:</span>
                      <div>{jobInfo.supplierName || '—'}</div>
                    </div>
                    <div>
                      <span className="font-bold block text-[0.625rem] uppercase">Counter Sales Rep:</span>
                      <div className="border-b border-black h-4"></div>
                    </div>
                  </div>

                  {/* Build Spec summary */}
                  <div className="bg-slate-100 p-2 text-xs font-mono border border-slate-300">
                    <strong>BUILD SPECIFICATION:</strong> {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H &middot; {config.roofStyle} Roof ({config.roofPitch}/12 pitch) &middot; {config.buildModel} &middot; Foundation: {config.foundationType}
                  </div>

                  {jobInfo.notes.trim() && (
                    <div className="bg-amber-50/70 p-2 text-xs border border-amber-300 whitespace-pre-wrap">
                      <strong className="uppercase text-[0.625rem] block mb-0.5">Project / Bid Notes:</strong>
                      {jobInfo.notes.trim()}
                    </div>
                  )}

                  {additionalItemsNotes.trim() && (
                    <div className="bg-blue-50/70 p-2 text-xs border border-blue-300 whitespace-pre-wrap">
                      <strong className="uppercase text-[0.625rem] block mb-0.5">Additional Items Notes:</strong>
                      {additionalItemsNotes.trim()}
                    </div>
                  )}

                  {/* Table compact */}
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-200 border-b border-black text-[0.6875rem] font-bold">
                        <th className="p-1.5 border border-black w-[41%]">Item Description &amp; Trade Specification</th>
                        <th className="p-1.5 border border-black text-center w-[14%]">Lowe&apos;s Item #</th>
                        <th className="p-1.5 border border-black text-center w-[8%]">Qty</th>
                        <th className="p-1.5 border border-black text-center w-[8%]">Unit</th>
                        <th className="p-1.5 border border-black text-right w-[14%]">Unit Price</th>
                        <th className="p-1.5 border border-black text-right w-[15%]">Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categorizedItems.map((cat, idx) => (
                        <React.Fragment key={idx}>
                          <tr className="bg-slate-100 font-bold">
                            <td colSpan={6} className="p-1.5 border border-black uppercase text-[0.625rem]">
                              {cat.title}
                            </td>
                          </tr>
                          {cat.items.map((item) => {
                            const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                            const total = item.quantity * price;
                            const itemNum = (lowesItemNumbers[item.id] || '').trim();
                            return (
                              <tr key={item.id} className="border-b border-slate-300">
                                <td className="p-1.5 border border-slate-400">
                                  <div className="font-semibold">
                                    {item.name}
                                    {item.substitution && (
                                      <span className="ml-1.5 text-[0.625rem] font-bold text-[#004990]">
                                        [Substituted]
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[0.625rem] text-slate-600">{item.spec}</div>
                                </td>
                                <td className="p-1.5 border border-slate-400 text-center font-mono text-slate-800">
                                  {itemNum ? `#${itemNum}` : '________'}
                                </td>
                                <td className="p-1.5 border border-slate-400 text-center font-mono font-bold">
                                  {item.quantity}
                                </td>
                                <td className="p-1.5 border border-slate-400 text-center font-mono text-slate-700">
                                  {item.uom}
                                </td>
                                <td className="p-1.5 border border-slate-400 text-right font-mono">
                                  {price > 0 ? `$${price.toFixed(2)}` : '$__________'}
                                </td>
                                <td className="p-1.5 border border-slate-400 text-right font-mono font-bold">
                                  {price > 0 ? `$${total.toFixed(2)}` : '$__________'}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>

                  {/* Totals & Signature */}
                  <div className="border-2 border-black p-3 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-bold text-[0.6875rem] mb-1">MATERIAL COST TOTALS</div>
                      <div>Materials Subtotal: <strong>${financials.materialsSubtotal.toFixed(2)}</strong></div>
                      <div>Waste &amp; Cull Allowance ({config.wasteFactor}%): ${financials.wasteAllowance.toFixed(2)}</div>
                      <div>Sales Tax ({config.salesTaxRate}%): ${financials.salesTax.toFixed(2)}</div>
                      <div>Delivery Charge: ${financials.delivery.toFixed(2)}</div>
                      <div className="font-bold mt-1 text-sm">TOTAL MATERIAL COST: ${financials.totalMaterialCost.toFixed(2)}</div>
                    </div>
                    <div className="border-l border-black pl-4">
                      <div className="font-bold text-[0.6875rem] mb-1">CHYBA RETAIL ESTIMATE</div>
                      <div>Target Contractor Margin: <strong>{config.profitMargin}% (${financials.grossProfit.toFixed(2)})</strong></div>
                      <div className="mt-2 text-base font-black text-[#7E1524]">
                        SUGGESTED RETAIL PRICE: ${financials.retailPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6 pt-4 text-xs">
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[0.625rem] mt-1">Lumberyard Sales Rep Signature</div>
                    </div>
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[0.625rem] mt-1">Student Estimator Signature</div>
                    </div>
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[0.625rem] mt-1">CHYBA Trades Instructor Approval</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: INTERACTIVE TAKEOFF TABLE */}
            {activeTab === 'takeoff' && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="no-print px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Itemized Bill of Materials (BOM)</h3>
                    <p className="text-xs text-slate-500">
                      Standard trade purchasing units. Add Lowe&apos;s Item #s, update any Unit Price directly, click <span className="text-[#004990] font-semibold">[LOWE&apos;S]</span> links, or run AI Price Check for Redding #1926.
                    </p>
                  </div>
                  <button
                    onClick={handleOpenPrintModal}
                    className="px-3 py-1.5 text-xs font-bold bg-[#7E1524] hover:bg-[#68101C] text-white rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Takeoff Sheet
                  </button>
                </div>

                {/* Lowe's Redding #1926 & AI Price Check Banner */}
                <div className="no-print px-4 py-2.5 bg-blue-50/80 border-b border-blue-200/90 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-800">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="bg-[#004990] text-white font-black text-[0.5625rem] px-1.5 py-0.5 rounded-xs tracking-wider shrink-0">
                      LOWE&apos;S REDDING #{LOWES_REDDING_STORE.storeNumber}
                    </span>
                    <span className="text-[0.6875rem] sm:text-xs text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                        <MapPin className="w-3 h-3 text-[#004990] shrink-0" />
                        {LOWES_REDDING_STORE.address}
                      </span>
                      <span className="text-slate-400">&middot;</span>
                      <span>Pro Desk: <strong>{LOWES_REDDING_STORE.proDeskPhone}</strong></span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleCheckAllLowesPrices(false)}
                      disabled={isCheckingAllPrices}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[0.6875rem] font-bold bg-[#004990] hover:bg-[#003870] disabled:bg-blue-400 text-white shadow-2xs transition-colors cursor-pointer disabled:cursor-wait"
                      title="Use Gemini with Google Search grounding to look up current Lowe's pricing for all BOM items"
                    >
                      {isCheckingAllPrices ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{priceCheckProgress || 'Checking Lowe\'s...'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>AI Price Check (All)</span>
                        </>
                      )}
                    </button>

                    {Object.keys(aiPriceMeta).length > 0 && !isCheckingAllPrices && (
                      <button
                        onClick={() => handleCheckAllLowesPrices(true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.6875rem] font-semibold bg-white hover:bg-blue-100 text-[#004990] border border-blue-300 transition-colors cursor-pointer"
                        title="Bypass 6-hour cache and re-check all items"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    )}

                    <a
                      href={LOWES_REDDING_STORE.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.6875rem] font-bold text-[#004990] hover:underline flex items-center gap-1"
                    >
                      <span>Store #{LOWES_REDDING_STORE.storeNumber} Page</span>
                      <ExternalLink className="w-3 h-3 text-[#004990]" />
                    </a>
                  </div>
                </div>

                {/* AI Price Check Status & Citations Banner */}
                {priceCheckBanner && (
                  <div
                    className={`no-print px-4 py-2.5 border-b text-xs flex items-start justify-between gap-3 ${
                      priceCheckBanner.type === 'error'
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : priceCheckBanner.type === 'warning'
                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                          : 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="font-bold flex flex-wrap items-center gap-2">
                        {priceCheckBanner.type === 'error' ? (
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                        ) : priceCheckBanner.type === 'warning' ? (
                          <Info className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span>{priceCheckBanner.title}</span>
                        {priceCheckBanner.modelUsed && (
                          <span className="text-[0.625rem] font-mono font-normal px-1.5 py-0.5 rounded bg-white/80 border border-slate-300/70 text-slate-600">
                            {priceCheckBanner.modelUsed}
                          </span>
                        )}
                      </div>

                      <p className="text-[0.6875rem] leading-relaxed">{priceCheckBanner.message}</p>

                      {priceCheckBanner.actionUrl && (
                        <div>
                          <a
                            href={priceCheckBanner.actionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-[#004990] hover:underline"
                          >
                            <span>Check Google AI Studio Quota &amp; Billing</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {priceCheckBanner.sources && priceCheckBanner.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            Sources:
                          </span>
                          {priceCheckBanner.sources.slice(0, 6).map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-300/80 text-[0.625rem] text-[#004990] hover:underline max-w-[13.75rem] truncate"
                              title={src.url}
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => setPriceCheckBanner(null)}
                      className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer shrink-0"
                      title="Dismiss notice"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left takeoff-print-table">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-xs font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3 sm:px-4 w-[46%]">Item Description &amp; Trade Spec</th>
                        <th className="py-2.5 px-2 text-center w-[8%]">Qty</th>
                        <th className="py-2.5 px-2 text-center w-[9%]">Unit</th>
                        <th className="py-2.5 px-3 text-right w-[18%]">Unit Price ($)</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right w-[19%]">Line Total ($)</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-200 text-xs">
                      {categorizedItems.map((cat, catIdx) => (
                        <React.Fragment key={catIdx}>
                          <tr className="bg-slate-100/90 font-bold text-slate-900 print-category-header">
                            <td colSpan={5} className="py-2 px-3 sm:px-4 uppercase text-[0.6875rem] tracking-wide border-y border-slate-300 text-[#7E1524]">
                              {cat.title}
                            </td>
                          </tr>

                          {cat.items.map((item) => {
                            const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                            const lineTotal = item.quantity * price;
                            const aiMeta = aiPriceMeta[item.id];
                            const sourceTag = priceSources[item.id] || 'baseline';
                            const isRowChecking = Boolean(checkingItemIds[item.id]);
                            const userItemNumber = (lowesItemNumbers[item.id] || '').trim();
                            const aiMatchesUserItemNumber =
                              !userItemNumber ||
                              aiMeta?.itemNumber?.trim().toLowerCase() === userItemNumber.toLowerCase();
                            const explicitSubUrl = item.substitution?.productUrl;
                            const primaryLowesUrl =
                              explicitSubUrl ||
                              (aiMatchesUserItemNumber ? aiMeta?.productUrl : null) ||
                              (userItemNumber ? buildLowesSearchUrl(userItemNumber) : item.lowesUrl);
                            const primaryLowesLabel =
                              explicitSubUrl || (aiMatchesUserItemNumber && aiMeta?.productUrl)
                                ? "Lowe's Product Page"
                                : userItemNumber
                                  ? `Lookup #${userItemNumber}`
                                  : 'Check on Lowes.com';
                            const searchFallbackUrl = userItemNumber
                              ? buildLowesSearchUrl(userItemNumber)
                              : item.lowesUrl;

                            return (
                              <tr
                                key={item.id}
                                className={`transition-colors ${
                                  item.substitution
                                    ? 'bg-sky-50/40 hover:bg-sky-50/70'
                                    : 'hover:bg-amber-50/40'
                                }`}
                              >
                                <td className="py-2.5 px-3 sm:px-4 align-top">
                                  <div className="font-semibold text-slate-900 leading-tight flex flex-wrap items-center gap-1.5">
                                    <span>{item.name}</span>
                                    {item.substitution && (
                                      <span className="no-print inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.5625rem] font-bold bg-[#004990] text-white uppercase tracking-wide">
                                        <ArrowLeftRight className="w-2.5 h-2.5" />
                                        Substituted
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[0.6875rem] text-slate-500 mt-0.5 leading-tight">
                                    {item.spec}
                                  </div>
                                  {item.originalItem && (
                                    <div className="no-print text-[0.625rem] text-slate-500 mt-0.5">
                                      Replaces: {item.originalItem.name} ({item.originalItem.quantity}{' '}
                                      {item.originalItem.uom})
                                    </div>
                                  )}
                                  {userItemNumber && (
                                    <div className="hidden print:block text-[0.625rem] font-mono text-black mt-0.5">
                                      Lowe&apos;s Item #: #{userItemNumber}
                                    </div>
                                  )}
                                  <div className="no-print text-[0.625rem] text-amber-800/90 mt-0.5 flex items-center gap-1 font-mono">
                                    <Info className="w-3 h-3 shrink-0" />
                                    <span>{item.explanation}</span>
                                  </div>

                                  {item.substitutionWarning && (
                                    <div className="no-print text-[0.625rem] text-amber-950 bg-amber-100/80 border border-amber-300 rounded px-2 py-1 mt-1 flex items-start gap-1.5">
                                      <AlertTriangle className="w-3 h-3 text-[#7E1524] shrink-0 mt-0.5" />
                                      <span>{item.substitutionWarning}</span>
                                    </div>
                                  )}

                                  {aiMeta && (
                                    <div className="no-print text-[0.625rem] text-blue-900/90 mt-1 bg-blue-50/70 border border-blue-200/70 rounded px-2 py-1">
                                      <span className="font-semibold">{aiMeta.matchedProduct}</span>
                                      {aiMeta.notes && <span className="text-slate-600"> — {aiMeta.notes}</span>}
                                    </div>
                                  )}

                                  {/* Inline Lowe's Item #, Product Link, AI Check & Substitution Controls */}
                                  <div className="no-print mt-2 flex flex-wrap items-center gap-1.5">
                                    <label className="inline-flex items-center rounded border border-slate-300 bg-white hover:border-[#004990]/60 focus-within:border-[#004990] focus-within:ring-2 focus-within:ring-[#004990]/15 overflow-hidden">
                                      <span className="bg-blue-50 text-[#004990] font-bold text-[0.625rem] px-1.5 py-1 border-r border-blue-200 select-none">
                                        Item #
                                      </span>
                                      <input
                                        type="text"
                                        value={lowesItemNumbers[item.id] ?? ''}
                                        onChange={(e) => handleLowesItemNumberChange(item.id, e.target.value)}
                                        placeholder="Add Lowe's #"
                                        aria-label={`Lowe's Item Number for ${item.name}`}
                                        className="w-24 px-1.5 py-0.5 font-mono text-[0.6875rem] text-slate-900 placeholder:text-slate-400 focus:outline-none bg-white"
                                      />
                                    </label>

                                    {primaryLowesUrl && (
                                      <a
                                        href={primaryLowesUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[0.6875rem] font-semibold bg-blue-50 hover:bg-blue-100 text-[#004990] border border-blue-200 transition-colors shadow-2xs group cursor-pointer"
                                        title={`Open ${userItemNumber ? `Lowe's #${userItemNumber}` : item.lowesTitle || item.name} on Lowes.com in new tab`}
                                      >
                                        <span className="bg-[#004990] text-white font-black text-[0.5625rem] px-1 py-0.2 rounded-xs leading-none">
                                          LOWE&apos;S
                                        </span>
                                        <span className="group-hover:underline">{primaryLowesLabel}</span>
                                        <ExternalLink className="w-3 h-3 text-[#004990]" />
                                      </a>
                                    )}

                                    {(explicitSubUrl || (aiMatchesUserItemNumber && aiMeta?.productUrl)) &&
                                      searchFallbackUrl &&
                                      searchFallbackUrl !== primaryLowesUrl && (
                                        <a
                                          href={searchFallbackUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[0.625rem] font-medium text-[#004990] hover:underline"
                                          title="Open Lowe's search results in new tab"
                                        >
                                          Search
                                        </a>
                                      )}

                                    <button
                                      type="button"
                                      onClick={() => handleCheckSingleItemPrice(item, Boolean(aiMeta))}
                                      disabled={isCheckingAllPrices || isRowChecking}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.6875rem] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                                      title="Look up grounded Lowe's price estimate for this item"
                                    >
                                      {isRowChecking ? (
                                        <Loader2 className="w-3 h-3 animate-spin text-[#004990]" />
                                      ) : (
                                        <Sparkles className="w-3 h-3 text-[#004990]" />
                                      )}
                                      <span>{isRowChecking ? 'Checking...' : 'AI Check'}</span>
                                    </button>

                                    {item.category !== 6 && item.requirement && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => setSubstitutingItemId(item.id)}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.6875rem] font-semibold border transition-colors cursor-pointer ${
                                            item.substitution
                                              ? 'bg-amber-50 hover:bg-amber-100 text-[#7E1524] border-amber-300'
                                              : 'bg-white hover:bg-amber-50 text-[#7E1524] border-slate-300 hover:border-amber-300'
                                          }`}
                                          title={
                                            item.substitution
                                              ? 'Edit substituted Lowe\'s product or length'
                                              : 'Substitute with a different Lowe\'s product or length'
                                          }
                                        >
                                          <ArrowLeftRight className="w-3 h-3" />
                                          <span>{item.substitution ? 'Edit Sub' : 'Substitute'}</span>
                                        </button>

                                        {item.substitution && (
                                          <button
                                            type="button"
                                            onClick={() => handleRevertSubstitution(item.id)}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[0.6875rem] font-semibold bg-white hover:bg-red-50 text-red-700 border border-red-200 transition-colors cursor-pointer"
                                            title="Revert to default CHYBA item and quantity"
                                          >
                                            <RotateCcw className="w-3 h-3" />
                                            <span>Revert</span>
                                          </button>
                                        )}
                                      </>
                                    )}

                                    {!userItemNumber && item.lowesModel && item.lowesModel !== 'Custom Item' && item.lowesModel !== 'Substituted' && (
                                      <span className="text-[0.625rem] text-slate-400 font-mono hidden md:inline">
                                        ({item.lowesModel})
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td className="py-2.5 px-2 text-center align-top font-mono font-bold text-slate-900 text-xs">
                                  <div>{item.quantity}</div>
                                  {item.originalItem && item.originalItem.quantity !== item.quantity && (
                                    <div className="no-print text-[0.5625rem] font-normal text-slate-500">
                                      was {item.originalItem.quantity}
                                    </div>
                                  )}
                                  {item.substitution?.quantityMode === 'manual' && (
                                    <div className="no-print text-[0.5625rem] font-semibold text-amber-700">
                                      Manual
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-2 text-center align-top font-mono text-slate-600 text-xs">
                                  {item.uom}
                                </td>

                                <td className="py-2.5 px-2 sm:px-3 text-right align-top">
                                  <div className="inline-flex items-center rounded border border-slate-300 bg-white hover:border-[#7E1524]/60 focus-within:border-[#7E1524] focus-within:ring-2 focus-within:ring-[#7E1524]/15 overflow-hidden">
                                    <span className="px-1.5 text-slate-400 text-xs select-none">$</span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={
                                        priceDrafts[item.id] !== undefined
                                          ? priceDrafts[item.id]
                                          : price > 0
                                            ? price.toFixed(2)
                                            : ''
                                      }
                                      placeholder="0.00"
                                      aria-label={`Unit price for ${item.name}`}
                                      onFocus={(e) => handlePriceFocus(item.id, price, e)}
                                      onChange={(e) => handlePriceDraftChange(item.id, e.target.value)}
                                      onBlur={() => handlePriceBlur(item.id)}
                                      className="w-20 pr-2 py-1 font-mono text-right text-xs font-semibold text-slate-900 focus:outline-none bg-white"
                                    />
                                  </div>
                                  <div className="no-print mt-1 flex justify-end">
                                    <span
                                      title={
                                        sourceTag === 'manual' && DEFAULT_BASELINE_PRICES[item.id] !== undefined
                                          ? `Baseline: $${item.defaultPrice.toFixed(2)}`
                                          : undefined
                                      }
                                      className={`inline-block text-[0.5625rem] font-semibold px-1.5 py-0.5 rounded border ${
                                        sourceTag === 'ai_redding'
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : sourceTag === 'ai_estimate'
                                            ? 'bg-blue-50 text-[#004990] border-blue-200'
                                            : sourceTag === 'ai_market'
                                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                              : sourceTag === 'manual'
                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                : 'bg-slate-100 text-slate-500 border-slate-200'
                                      }`}
                                    >
                                      {sourceTag === 'ai_redding'
                                        ? 'Redding #1926 Est.'
                                        : sourceTag === 'ai_estimate'
                                          ? 'AI Est.'
                                          : sourceTag === 'ai_market'
                                            ? 'CA Market Est.'
                                            : sourceTag === 'manual'
                                              ? 'Manual'
                                              : 'Baseline'}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 sm:px-4 text-right align-top font-mono font-bold text-slate-900">
                                  {price > 0 ? (
                                    `$${lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                  ) : (
                                    <span className="text-slate-400">$0.00</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* FINANCIAL SUMMARY CARD */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-200 pb-2 flex justify-between items-center">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#7E1524]" />
                  CHYBA Takeoff Cost Summary &amp; Customer Bid Price
                </h3>
                <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Target Margin: {config.profitMargin}%
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-2 border-r-0 md:border-r md:border-slate-200 md:pr-6">
                  <div className="flex justify-between text-slate-600">
                    <span>Lumber &amp; Materials Subtotal:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      ${financials.materialsSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span className="flex items-center gap-1">
                      Lumber Waste &amp; Cull ({config.wasteFactor}%):
                      <span className="text-[0.625rem] text-slate-400">(Built into BOM)</span>
                    </span>
                    <span className="font-mono font-medium text-slate-600">
                      ≈ ${financials.wasteAllowance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Local Sales Tax ({config.salesTaxRate}%):</span>
                    <span className="font-mono font-semibold text-slate-900">
                      ${financials.salesTax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Supplier Drop / Delivery Fee:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      ${financials.delivery.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-sm">
                    <span>Total Material Cost:</span>
                    <span className="font-mono text-[#7E1524]">
                      ${financials.totalMaterialCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 bg-[#FDF8EE] p-4 rounded-lg border border-amber-300/80">
                  <div className="text-[0.6875rem] text-[#7E1524] font-bold uppercase tracking-wide flex items-center justify-between font-cinzel">
                    <span>CHYBA Student Business Pricing</span>
                    <span className="text-emerald-700 font-mono">+{config.profitMargin}%</span>
                  </div>

                  <div className="flex justify-between text-slate-700">
                    <span>Projected Gross Margin:</span>
                    <span className="font-mono font-bold text-emerald-700">
                      ${financials.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-amber-300 flex justify-between items-baseline">
                    <div>
                      <div className="text-xs font-bold text-slate-900">Suggested Customer Retail Bid:</div>
                      <div className="text-[0.625rem] text-slate-500">Materials + Tax + Delivery + Target Margin</div>
                    </div>
                    <div className="text-xl font-black text-[#7E1524] font-mono">
                      ${financials.retailPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ======================================================== */}
      {/* PRINT TAKEOFF SHEET MODAL DIALOG (Opens when user clicks Print) */}
      {/* ======================================================== */}
      {showPrintModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-300 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#7E1524] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#F4B323]">
              <div className="flex items-center gap-3">
                <ChybaLogo className="h-10" />
                <div>
                  <h3 className="font-bold text-base font-cinzel text-white">
                    CHYBA Lumberyard Inquiry &amp; Takeoff Sheet
                  </h3>
                  <p className="text-xs text-amber-200">
                    Print ready for phone inquiries, desk counter bidding, and student portfolio
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleBrowserPrint}
                  className="px-3.5 py-1.5 text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4 text-[#7E1524]" />
                  <span>Send to Printer</span>
                </button>

                <button
                  onClick={handleDownloadPrintableHtml}
                  className="px-3.5 py-1.5 text-xs font-bold bg-black/30 hover:bg-black/50 text-white rounded-lg flex items-center gap-1.5 cursor-pointer border border-white/20"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>Save HTML/PDF</span>
                </button>

                <button
                  onClick={() => setShowPrintModal(false)}
                  className="p-1.5 text-white/80 hover:text-white hover:bg-black/20 rounded-lg cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Help Note if inside sandboxed iframe */}
            <div className="bg-amber-50 px-6 py-2.5 border-b border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#7E1524] shrink-0" />
                <span>
                  <strong>Tip for students:</strong> You can print directly using <strong>Send to Printer</strong>, or click <strong>Save HTML/PDF</strong> to download the exact standalone document.
                </span>
              </div>
            </div>

            {/* Printable Document Preview Area */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-100">
              <div className="bg-white p-6 sm:p-8 rounded-lg shadow-sm border border-slate-300 max-w-3xl mx-auto space-y-4 text-black">
                {/* Header Title Block */}
                <div className="border-b-2 border-black pb-3 flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <ChybaLogo className="h-16" />
                    <div>
                      <div className="text-lg font-black uppercase tracking-tight text-black font-cinzel">
                        CHYBA CONSTRUCTION SHED ESTIMATOR
                      </div>
                      <div className="text-xs font-bold text-[#7E1524]">
                        CALIFORNIA HERITAGE YOUTHBUILD ACADEMY
                      </div>
                      <div className="text-[0.6875rem] text-slate-600">
                        Lumberyard Material Takeoff &amp; Counter Inquiry Sheet
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono">
                    <div className="font-bold">JOB CODE: {jobInfo.projectId}</div>
                    <div>DATE: {jobInfo.quoteDate}</div>
                  </div>
                </div>

                {/* 4-column metadata */}
                <div className="grid grid-cols-4 gap-3 text-xs border-b border-black pb-3">
                  <div>
                    <span className="font-bold block text-[0.625rem] uppercase text-black">Customer / Client:</span>
                    <div className="font-medium">{jobInfo.customerName || '—'}</div>
                    {jobInfo.customerPhone && (
                      <div className="text-[0.625rem] text-slate-600">Tel: {jobInfo.customerPhone}</div>
                    )}
                    {jobInfo.customerEmail && (
                      <div className="text-[0.625rem] text-slate-600 break-all">{jobInfo.customerEmail}</div>
                    )}
                    {formatSiteAddress(jobInfo) && (
                      <div className="text-[0.625rem] text-slate-600 mt-0.5">Site: {formatSiteAddress(jobInfo)}</div>
                    )}
                  </div>
                  <div>
                    <span className="font-bold block text-[0.625rem] uppercase text-black">Student Estimator:</span>
                    <div className="font-medium">{jobInfo.estimatorName || '—'}</div>
                    {jobInfo.instructorName && (
                      <div className="text-[0.625rem] text-slate-600 mt-0.5">Instructor: {jobInfo.instructorName}</div>
                    )}
                  </div>
                  <div>
                    <span className="font-bold block text-[0.625rem] uppercase text-black">Supplier / Yard:</span>
                    <div className="font-medium">{jobInfo.supplierName || '—'}</div>
                  </div>
                  <div>
                    <span className="font-bold block text-[0.625rem] uppercase text-black">Counter Sales Rep:</span>
                    <div className="border-b border-black h-4"></div>
                  </div>
                </div>

                {/* Shed Specs */}
                <div className="bg-slate-100 p-2 text-xs font-mono border border-slate-300">
                  <strong>BUILD SPECIFICATION:</strong> {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H &middot; {config.roofStyle} ({config.roofPitch}/12 pitch) &middot; {config.buildModel} &middot; Foundation: {config.foundationType}
                </div>

                {jobInfo.notes.trim() && (
                  <div className="bg-amber-50/70 p-2 text-xs border border-amber-300 whitespace-pre-wrap">
                    <strong className="uppercase text-[0.625rem] block mb-0.5 text-black">Project / Bid Notes:</strong>
                    {jobInfo.notes.trim()}
                  </div>
                )}

                {additionalItemsNotes.trim() && (
                  <div className="bg-blue-50/70 p-2 text-xs border border-blue-300 whitespace-pre-wrap">
                    <strong className="uppercase text-[0.625rem] block mb-0.5 text-black">Additional Items Notes:</strong>
                    {additionalItemsNotes.trim()}
                  </div>
                )}

                {/* Takeoff Table */}
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-200 border-b border-black text-[0.6875rem] font-bold">
                      <th className="p-1.5 border border-black w-[41%]">Item Description &amp; Trade Specification</th>
                      <th className="p-1.5 border border-black text-center w-[14%]">Lowe&apos;s Item #</th>
                      <th className="p-1.5 border border-black text-center w-[8%]">Qty</th>
                      <th className="p-1.5 border border-black text-center w-[8%]">Unit</th>
                      <th className="p-1.5 border border-black text-right w-[14%]">Unit Price</th>
                      <th className="p-1.5 border border-black text-right w-[15%]">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categorizedItems.map((cat, idx) => (
                      <React.Fragment key={idx}>
                        <tr className="bg-slate-100 font-bold">
                          <td colSpan={6} className="p-1.5 border border-black uppercase text-[0.625rem]">
                            {cat.title}
                          </td>
                        </tr>
                        {cat.items.map((item) => {
                          const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                          const total = item.quantity * price;
                          const itemNum = (lowesItemNumbers[item.id] || '').trim();
                          return (
                            <tr key={item.id} className="border-b border-slate-300">
                              <td className="p-1.5 border border-slate-400">
                                <div className="font-semibold">
                                  {item.name}
                                  {item.substitution && (
                                    <span className="ml-1.5 text-[0.625rem] font-bold text-[#004990]">
                                      [Substituted]
                                    </span>
                                  )}
                                </div>
                                <div className="text-[0.625rem] text-slate-600">{item.spec}</div>
                              </td>
                              <td className="p-1.5 border border-slate-400 text-center font-mono text-slate-800">
                                {itemNum ? `#${itemNum}` : '________'}
                              </td>
                              <td className="p-1.5 border border-slate-400 text-center font-mono font-bold">
                                {item.quantity}
                              </td>
                              <td className="p-1.5 border border-slate-400 text-center font-mono text-slate-700">
                                {item.uom}
                              </td>
                              <td className="p-1.5 border border-slate-400 text-right font-mono">
                                {price > 0 ? `$${price.toFixed(2)}` : '$__________'}
                              </td>
                              <td className="p-1.5 border border-slate-400 text-right font-mono font-bold">
                                {price > 0 ? `$${total.toFixed(2)}` : '$__________'}
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>

                {/* Financial Summary */}
                <div className="border-2 border-black p-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="font-bold text-[0.6875rem] mb-1">MATERIAL COST TOTALS</div>
                    <div>Materials Subtotal: <strong>${financials.materialsSubtotal.toFixed(2)}</strong></div>
                    <div>Waste &amp; Cull Allowance ({config.wasteFactor}%): ${financials.wasteAllowance.toFixed(2)}</div>
                    <div>Sales Tax ({config.salesTaxRate}%): ${financials.salesTax.toFixed(2)}</div>
                    <div>Delivery Charge: ${financials.delivery.toFixed(2)}</div>
                    <div className="font-bold mt-1 text-sm">TOTAL MATERIAL COST: ${financials.totalMaterialCost.toFixed(2)}</div>
                  </div>
                  <div className="border-l border-black pl-4">
                    <div className="font-bold text-[0.6875rem] mb-1">CHYBA RETAIL ESTIMATE</div>
                    <div>Target Contractor Margin: <strong>{config.profitMargin}% (${financials.grossProfit.toFixed(2)})</strong></div>
                    <div className="mt-2 text-base font-black text-[#7E1524]">
                      SUGGESTED RETAIL PRICE: ${financials.retailPrice.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Signatures */}
                <div className="grid grid-cols-3 gap-6 pt-4 text-xs">
                  <div>
                    <div className="border-b border-black h-8"></div>
                    <div className="font-bold text-[0.625rem] mt-1">Lumberyard Sales Rep Signature</div>
                  </div>
                  <div>
                    <div className="border-b border-black h-8"></div>
                    <div className="font-bold text-[0.625rem] mt-1">Student Estimator Signature</div>
                  </div>
                  <div>
                    <div className="border-b border-black h-8"></div>
                    <div className="font-bold text-[0.625rem] mt-1">CHYBA Trades Instructor Approval</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-500">
                California Heritage YouthBuild Academy &middot; Construction Trades Program
              </span>
              <button
                onClick={() => setShowPrintModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-lg cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VENDOR PHONE CALL GUIDE MODAL (Screen Only) */}
      {/* ======================================================== */}
      {showCallGuideModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2 text-slate-900">
                <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center text-[#7E1524]">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base font-cinzel">CHYBA Lumberyard Contractor Desk Script</h3>
                  <p className="text-xs text-slate-500">Student vocational training guide for live vendor price inquiries</p>
                </div>
              </div>
              <button
                onClick={() => setShowCallGuideModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="p-3 bg-blue-50/80 rounded-lg border border-blue-200 text-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#004990] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {LOWES_REDDING_STORE.name} &mdash; Store #{LOWES_REDDING_STORE.storeNumber}
                    </span>
                  </div>
                  <div className="text-[0.6875rem] text-slate-600 mt-0.5">
                    {LOWES_REDDING_STORE.address} &middot; Pro Desk: <strong>{LOWES_REDDING_STORE.proDeskPhone}</strong> &middot; Main: {LOWES_REDDING_STORE.mainPhone}
                  </div>
                </div>
                <a
                  href={LOWES_REDDING_STORE.storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-[#004990] hover:underline"
                >
                  <span>Store #{LOWES_REDDING_STORE.storeNumber}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="p-3 bg-red-50/70 rounded-lg border border-red-200 text-[#7E1524]">
                <strong className="block mb-1 font-cinzel">CHYBA Student Opening Script:</strong>
                <p>
                  &ldquo;Hello, this is <span className="font-semibold text-black">{jobInfo.estimatorName || '[Your Name]'}</span> from{' '}
                  <span className="font-semibold text-black">California Heritage YouthBuild Academy</span>.
                  We are working on a student construction takeoff for a custom <span className="font-semibold text-black">{config.width}&apos; × {config.length}&apos; {config.roofStyle} shed</span> and
                  would like to check current unit pricing and stock availability on your contractor board stock.&rdquo;
                </p>
              </div>

              <div className="space-y-2">
                <strong className="text-slate-900 font-semibold block">Key Trade Questions to Ask the Lumberyard:</strong>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                  <li>
                    <strong>Forklift vs. Dump:</strong> Does your delivery fee cover a piggyback forklift drop, or a flatbed dump? (A forklift drop protects straight lumber from crown cracking).
                  </li>
                  <li>
                    <strong>Pre-Cut Studs:</strong> Confirm they are quoting <em>92-5/8&quot; stud grade</em> SPF pre-cuts rather than 96&quot; boards to avoid unnecessary student trimming.
                  </li>
                  <li>
                    <strong>Ground Contact:</strong> Confirm skids are UC4A ground-contact treated, not above-ground decking PT.
                  </li>
                  <li>
                    <strong>Cull Return Policy:</strong> What is your policy for exchanging bowed or crowned lumber upon job delivery?
                  </li>
                  <li>
                    <strong>YouthBuild / Educational Discount:</strong> Does your counter provide an educational, student, or cash discount (typically 5%–10%)?
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                onClick={() => setShowCallGuideModal(false)}
                className="px-4 py-2 bg-[#7E1524] text-white rounded-lg text-xs font-semibold hover:bg-[#68101C] transition-colors cursor-pointer"
              >
                Close &amp; Return to Takeoff
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SAVE & SHARE WORKING BID MODAL (Screen Only) */}
      {/* ======================================================== */}
      {showSaveShareModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#7E1524] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#F4B323]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-black/25 flex items-center justify-center text-[#F4B323]">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base font-cinzel text-white">
                    Save &amp; Share Working Bid
                  </h3>
                  <p className="text-xs text-amber-200">
                    Save bid progress locally or share with another CHYBA estimator via link, code, or file
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSaveShareModal(false)}
                className="p-1.5 text-white/80 hover:text-white hover:bg-black/20 rounded-lg cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
              {shareFeedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                    shareFeedback.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {shareFeedback.type === 'error' ? (
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span>{shareFeedback.message}</span>
                  </div>
                  <button
                    onClick={() => setShareFeedback(null)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* 1. Working Bid Progress */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Save className="w-4 h-4 text-[#7E1524]" />
                      Working Bid Progress
                    </h4>
                    <div className="mt-1 text-slate-600">
                      <span className="font-mono font-semibold text-slate-900">{jobInfo.projectId || 'Untitled'}</span>
                      {' · '}
                      <span>{jobInfo.customerName || 'No client name'}</span>
                      {' · '}
                      <span className={hasUnsavedChanges ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                        {hasUnsavedChanges ? 'Unsaved changes' : 'All changes saved'}
                      </span>
                    </div>
                    <div className="text-[0.6875rem] text-slate-500 mt-0.5">
                      {lastSavedAt
                        ? `Last saved: ${new Date(lastSavedAt).toLocaleString()}`
                        : 'Not yet added to Saved Bids list (auto-saved as working draft)'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveBid(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7E1524] hover:bg-[#68101C] text-white font-bold cursor-pointer shadow-2xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Progress</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveBid(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Save as New Copy</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. Share With Another User */}
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
                <div>
                  <h4 className="font-bold text-[#004990] text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Share2 className="w-4 h-4" />
                    Share With Another User
                  </h4>
                  <p className="text-[0.6875rem] text-slate-600 mt-1">
                    Send your current working bid (customer contact, site address, notes, shed specs, and unit prices) to another user of this app.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#004990] hover:bg-[#003870] text-white font-bold cursor-pointer shadow-2xs"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Copy Share Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShareCode()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-100 text-[#004990] border border-blue-300 font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Share Code (CHYBA1:...)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadBidFile()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .chyba.json File</span>
                  </button>
                </div>

                {typeof window !== 'undefined' &&
                  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
                    <div className="text-[0.6875rem] text-blue-900 bg-white/80 border border-blue-200 rounded-lg px-3 py-2">
                      <strong>Sharing across computers:</strong> Since this app is running on <code>localhost</code>, send the <strong>CHYBA1 Share Code</strong> or <strong>.chyba.json file</strong> to the other user (or append the <code>#bid=...</code> hash from the copied link onto your hosted URL).
                    </div>
                  )}
              </div>

              {/* 3. Import Bid From Another User */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-[#7E1524]" />
                      Import Bid From Another User
                    </h4>
                    <p className="text-[0.6875rem] text-slate-500 mt-0.5">
                      Paste a Share Link, CHYBA1 Share Code, or upload a <code>.chyba.json</code> file.
                    </p>
                  </div>

                  <div>
                    <input
                      ref={importFileInputRef}
                      type="file"
                      accept=".json,.chyba.json,application/json"
                      onChange={handleImportFromFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => importFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#7E1524]" />
                      <span>Upload .chyba.json File</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste CHYBA1:... share code, #bid=... share link, or bid JSON here..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[0.6875rem] focus:border-[#7E1524] focus:outline-none"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleImportFromText}
                    disabled={!importText.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#7E1524] hover:bg-[#68101C] disabled:bg-slate-300 text-white font-bold cursor-pointer disabled:cursor-not-allowed"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Load Shared Bid</span>
                  </button>
                </div>
              </div>

              {/* 4. Saved Bids List */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-[#7E1524]" />
                  Saved Bids ({savedBids.length})
                </h4>

                {savedBids.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-slate-500 text-xs">
                    No bids saved yet. Click <strong>Save Progress</strong> above to keep a named snapshot in this browser.
                  </div>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {savedBids.map((bid) => {
                      const addr = formatSiteAddress(bid.jobInfo);
                      const isActive = bid.saveId === currentSaveId;
                      return (
                        <div
                          key={bid.saveId}
                          className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                            isActive ? 'border-[#7E1524] bg-red-50/40' : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[#7E1524]">{bid.jobInfo.projectId || 'Untitled'}</span>
                              <span>&mdash; {bid.jobInfo.customerName || 'No client'}</span>
                              {isActive && (
                                <span className="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-[#7E1524] text-white">
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="text-[0.6875rem] text-slate-600">
                              {bid.config.width}&apos;×{bid.config.length}&apos;×{bid.config.wallHeight}&apos; {bid.config.roofStyle}
                              {addr ? ` · ${addr}` : ''}
                            </div>
                            <div className="text-[0.625rem] text-slate-400">
                              Saved {new Date(bid.savedAt).toLocaleString()}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLoadSavedBid(bid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#7E1524] hover:bg-[#68101C] text-white font-semibold text-[0.6875rem] cursor-pointer"
                            >
                              <FolderOpen className="w-3 h-3" />
                              <span>Load</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyShareCode(bid)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#004990] border border-blue-200 font-semibold text-[0.6875rem] cursor-pointer"
                              title="Copy CHYBA1 share code"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy Code</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadBidFile(bid)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-semibold text-[0.6875rem] cursor-pointer"
                              title="Download .chyba.json"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSavedBid(bid.saveId)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white hover:bg-red-50 text-red-700 border border-red-200 font-semibold text-[0.6875rem] cursor-pointer"
                              title="Delete saved bid"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSaveShareModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBSTITUTE LOWE'S ITEM MODAL (Screen Only) */}
      {/* ======================================================== */}
      {substitutingTarget && (
        <SubstituteItemModal
          targetItem={substitutingTarget.targetItem}
          existingSubstitution={substitutingTarget.existingSubstitution}
          currentUnitPrice={substitutingTarget.currentUnitPrice}
          currentItemNumber={substitutingTarget.currentItemNumber}
          onApply={handleApplySubstitution}
          onRevert={
            substitutingTarget.existingSubstitution
              ? () => handleRevertSubstitution(substitutingTarget.targetItem.id)
              : undefined
          }
          onClose={() => setSubstitutingItemId(null)}
        />
      )}

      {/* FOOTER */}
      <footer className="no-print border-t border-slate-200 bg-white py-4 mt-8">
        <div className="max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#7E1524] font-cinzel">California Heritage YouthBuild Academy (CHYBA)</span>
            <span>&middot;</span>
            <span>Vocational Construction Trades Estimator</span>
          </div>
          <div>
            <span>Printable 8.5&quot; × 11&quot; Lumberyard Inquiry Form</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
