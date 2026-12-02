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
  Check
} from 'lucide-react';

// --- TYPES & INTERFACES ---

type ShedWidth = 8 | 10 | 12;
type ShedLength = 8 | 10 | 12 | 14 | 16 | 20;
type WallHeight = 7 | 8;
type BuildModel = 'Shop-Built (Delivered via Trailer)' | 'On-Site (Stick-Built on Property)';
type FoundationType = 'Wood Floor on Skids' | 'Wood Floor on Pier Blocks' | 'Concrete Slab (No Wooden Floor)';
type JoistSpacing = 12 | 16;
type StudSpacing = 16 | 24;
type SidingType = 'LP SmartSide Panel (4x8)' | 'T1-11 Plywood (4x8)' | 'OSB + Housewrap + Lap Siding';
type DoorType = 'Single 36" Pre-Hung Door' | '60" Shop-Built Double Doors' | '72" Shop-Built Double Doors';
type WindowCount = 0 | 1 | 2 | 3 | 4;
type InteriorFinish = 'Open Studs (None)' | '1/2" Plywood / OSB' | '1/2" Drywall';
type RoofStyle = 'Gable' | 'Lean-To (Single Slope)';
type RoofPitch = 3 | 4 | 6;
type Overhang = 6 | 12;
type RoofingMaterial = 'Architectural Shingles' | '3-Tab Shingles' | 'Corrugated Metal Panels';
type Ventilation = 'Gable Louvers (Pair)' | 'Ridge Vent' | 'None';

interface JobInfo {
  projectId: string;
  customerName: string;
  estimatorName: string;
  instructorName: string;
  supplierName: string;
  salesDeskRep: string;
  quoteDate: string;
}

interface ShedConfig {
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

interface MaterialItem {
  id: string;
  category: 1 | 2 | 3 | 4 | 5;
  categoryTitle: string;
  name: string;
  spec: string;
  quantity: number;
  uom: 'EA' | 'SHT' | 'BDL' | 'ROLL' | 'LBS' | 'TUB' | 'GL';
  defaultPrice: number;
  explanation: string;
  homeDepotUrl?: string;
  homeDepotModel?: string;
  homeDepotTitle?: string;
}

// Verified Home Depot Product Catalog mapping for trade items
export const HOME_DEPOT_CATALOG: Record<string, { url: string; sku: string; title: string }> = {
  // 1. Foundation & Floor System
  found_sill_sealer: {
    url: 'https://www.homedepot.com/s/Owens%20Corning%20FoamSealR%205.5%20in%20x%2050%20ft',
    sku: 'FoamSealR 5.5"x50\'',
    title: 'Owens Corning FoamSealR 5.5 in. x 50 ft. Polyethylene Sill Plate Gasket',
  },
  found_slab_anchors: {
    url: 'https://www.homedepot.com/s/Red%20Head%201%2F2%20in%20x%205-1%2F2%20in%20Wedge%20Anchor',
    sku: 'Red Head 1/2"x5-1/2"',
    title: 'Red Head 1/2 in. x 5-1/2 in. Hex-Head Concrete Wedge Anchors',
  },
  found_skids_pt: {
    url: 'https://www.homedepot.com/s/4%20in.%20x%204%20in.%20Ground%20Contact%20Pressure-Treated%20Timber',
    sku: '4x4 PT Timber',
    title: '4 in. x 4 in. Ground Contact Pressure-Treated Skid Timber',
  },
  found_piers_block: {
    url: 'https://www.homedepot.com/s/Concrete%20Deck%20Block%204-way',
    sku: 'Deck Block 4-Way',
    title: 'Precast Concrete Deck Pier Block with 4-Way Notch',
  },
  found_rim_joists: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%206%20in.%20Ground%20Contact%20Pressure-Treated%20Lumber',
    sku: '2x6 PT Ground Contact',
    title: '2 in. x 6 in. Ground Contact #2 Prime Pressure-Treated Rim Joists',
  },
  found_floor_joists: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%206%20in.%20Pressure-Treated%20Lumber',
    sku: '2x6 PT Joists',
    title: '2 in. x 6 in. #2 Prime Pressure-Treated Floor Joists',
  },
  found_subfloor_osb: {
    url: 'https://www.homedepot.com/s/23%2F32%20in%20x%204%20ft%20x%208%20ft%20Tongue%20and%20Groove%20OSB',
    sku: '23/32" T&G OSB',
    title: '23/32 in. (3/4") x 4 ft. x 8 ft. Tongue and Groove Subfloor OSB Panel',
  },
  found_subfloor_glue: {
    url: 'https://www.homedepot.com/s/Liquid%20Nails%20Subfloor%20Adhesive%2028%20oz',
    sku: 'Liquid Nails LNP-902',
    title: 'Liquid Nails Subfloor and Deck 28 oz. Heavy-Duty Construction Adhesive',
  },

  // 2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)
  frame_plates_long: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%204%20in.%20SPF%20Framing%20Lumber',
    sku: '2x4 SPF Plates',
    title: '2 in. x 4 in. #2 Prime Kiln-Dried SPF Wall Plate Lumber',
  },
  frame_plates_short: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%204%20in.%20SPF%20Framing%20Lumber',
    sku: '2x4 SPF Plates',
    title: '2 in. x 4 in. #2 Prime Kiln-Dried SPF Wall Plate Lumber',
  },
  frame_studs: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%204%20in.%20x%2092-5%2F8%20in.%20Stud',
    sku: '2x4x92-5/8" Stud',
    title: '2 in. x 4 in. x 92-5/8 in. Kiln-Dried SPF Pre-Cut Wall Studs',
  },
  frame_headers: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%206%20in.%20x%208%20ft.%20Framing%20Lumber',
    sku: '2x6x8\' Header',
    title: '2 in. x 6 in. x 8 ft. #2 SPF Structural Door & Window Header Lumber',
  },
  frame_transit_braces: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%204%20in.%20x%2012%20ft.%20Lumber',
    sku: '2x4x12\' Bracing',
    title: '2 in. x 4 in. x 12 ft. #2 SPF Diagonal Transport Braces',
  },
  frame_rafters: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%204%20in.%20SPF%20Lumber',
    sku: 'SPF Rafter Lumber',
    title: '2 in. x 4 in. / 2 in. x 6 in. SPF Structural Roof Rafter Stock',
  },
  frame_ridge_board: {
    url: 'https://www.homedepot.com/s/2%20in.%20x%206%20in.%20SPF%20Lumber',
    sku: '2x6 SPF Ridge',
    title: '2 in. x 6 in. #2 SPF Structural Center Ridge Board',
  },

  // 3. Sheathing, Siding & Trim
  sheath_roof_osb: {
    url: 'https://www.homedepot.com/s/7%2F16%20in.%20x%204%20ft.%20x%208%20ft.%20OSB',
    sku: '7/16" 4x8 OSB',
    title: '7/16 in. x 4 ft. x 8 ft. OSB Structural Roof Sheathing Panel',
  },
  siding_panels: {
    url: 'https://www.homedepot.com/s/LP%20SmartSide%2038%20Series%204%20ft.%20x%208%20ft.',
    sku: 'LP SmartSide 38 Series',
    title: 'LP SmartSide 38 Series 4 ft. x 8 ft. Primed Engineered Strand Siding',
  },
  trim_corners: {
    url: 'https://www.homedepot.com/s/1%20in.%20x%204%20in.%20Primed%20Exterior%20Trim%20Board',
    sku: '1x4 Primed Trim',
    title: '1 in. x 4 in. Primed Engineered Exterior Corner Trim Board',
  },
  trim_fascia: {
    url: 'https://www.homedepot.com/s/1%20in.%20x%206%20in.%20x%2012%20ft.%20Primed%20Trim%20Board',
    sku: '1x6x12\' Fascia',
    title: '1 in. x 6 in. x 12 ft. Primed Exterior Eave & Rake Fascia Board',
  },
  interior_sheathing: {
    url: 'https://www.homedepot.com/s/1%2F2%20in.%20x%204%20ft.%20x%208%20ft.%20CDX%20Plywood',
    sku: '1/2" 4x8 Sheathing',
    title: '1/2 in. x 4 ft. x 8 ft. CDX Plywood / Drywall Interior Liner',
  },

  // 4. Roofing & Weather Barrier
  roof_underlayment: {
    url: 'https://www.homedepot.com/s/Synthetic%20Roof%20Underlayment%2010%20sq',
    sku: 'Synthetic 10 Sq Roll',
    title: 'Synthetic High-Performance Roof Underlayment (10 Square Roll)',
  },
  roof_drip_edge: {
    url: 'https://www.homedepot.com/s/10%20ft.%20Aluminum%20Drip%20Edge%20Flashing',
    sku: '10\' Drip Edge',
    title: '10 ft. Aluminum Roof Perimeter Drip Edge Flashing',
  },
  roof_cover_material: {
    url: 'https://www.homedepot.com/s/GAF%20Timberline%20HDZ%20Architectural%20Shingles',
    sku: 'GAF Timberline HDZ',
    title: 'GAF Timberline HDZ Architectural Lifetime Shingles (33.3 sq. ft./bundle)',
  },
  roof_ventilation: {
    url: 'https://www.homedepot.com/s/12%20in.%20x%2012%20in.%20Gable%20Louver%20Vent',
    sku: '12x12 Louver / Ridge Vent',
    title: '12 in. x 12 in. Aluminum Gable Louver Vent with Bug Screen',
  },

  // 5. Hardware, Fasteners & Finishes
  fasteners_16d_framing: {
    url: 'https://www.homedepot.com/s/16d%203-1%2F2%20in.%20Common%20Framing%20Nails',
    sku: '16d Common Nails',
    title: '16d (3-1/2 in.) Smooth-Shank Common Steel Framing Nails',
  },
  fasteners_8d_sheathing: {
    url: 'https://www.homedepot.com/s/8d%202-3%2F8%20in.%20Ring%20Shank%20Nails',
    sku: '8d Ring-Shank Nails',
    title: '8d (2-3/8 in.) Ring-Shank Exterior Sheathing Nails',
  },
  fasteners_roofing_nails: {
    url: 'https://www.homedepot.com/s/1-1%2F4%20in.%20Galvanized%20Roofing%20Nails',
    sku: '1-1/4" Roofing Nails',
    title: '1-1/4 in. Electro-Galvanized Coil/Hand Roofing Nails',
  },
  door_prehung_unit: {
    url: 'https://www.homedepot.com/s/36%20in.%20x%2080%20in.%20Outswing%20Prehung%20Exterior%20Door',
    sku: '36x80 Prehung Door',
    title: '36 in. x 80 in. Outswing Solid-Core Pre-Hung Exterior Door',
  },
  door_unit_or_hinges: {
    url: 'https://www.homedepot.com/p/Everbilt-8-in-Black-Heavy-Duty-Tee-Hinge-24585/327600106',
    sku: 'Everbilt 24585 (327600106)',
    title: 'Everbilt 8 in. Heavy-Duty Black Zinc Heavy T-Hinge',
  },
  door_lock_latch: {
    url: 'https://www.homedepot.com/s/Shed%20Door%20Locking%20T-Handle%20Latch',
    sku: 'Locking T-Handle Kit',
    title: 'Heavy-Duty Shed Door Locking T-Handle Latch Kit with Rods',
  },
  door_cane_bolts: {
    url: 'https://www.homedepot.com/s/Heavy-Duty%20Cane%20Bolt',
    sku: '18" Cane Bolt',
    title: '18 in. Heavy-Duty Spring-Loaded Cane Bolt and Flush Lock',
  },
  window_units: {
    url: 'https://www.homedepot.com/s/24%20in.%20x%2036%20in.%20Shed%20Window',
    sku: '24x36 Vinyl Window',
    title: '24 in. x 36 in. Single-Hung Vinyl Shed Window with Screen',
  },
  primer_paint: {
    url: 'https://www.homedepot.com/s/Behr%20Premium%20Plus%20Exterior%20Paint%20Primer',
    sku: 'Behr Premium Plus 1 Gal',
    title: 'Behr Premium Plus Exterior 100% Acrylic Primer & Paint (1 Gallon)',
  },
  exterior_caulk: {
    url: 'https://www.homedepot.com/s/DAP%20Dynaflex%20230%20Exterior%20Sealant',
    sku: 'DAP Dynaflex 230 10 oz',
    title: 'DAP Dynaflex 230 Premium Elastomeric Exterior Sealant (10 oz)',
  },
};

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

export default function App() {
  // --- STATE ---
  const [jobInfo, setJobInfo] = useState<JobInfo>({
    projectId: 'CHYBA-SHED-2026-01',
    customerName: 'Redding Community Project',
    estimatorName: 'CHYBA Trades Student Crew',
    instructorName: 'Vocational Construction Lead',
    supplierName: 'Meeks Lumber / 84 Lumber Pro Desk',
    salesDeskRep: 'Contractor Desk Representative',
    quoteDate: new Date().toISOString().split('T')[0],
  });

  const [config, setConfig] = useState<ShedConfig>({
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
  });

  const [unitPrices, setUnitPrices] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<'takeoff' | 'printPreview' | 'schematic'>('takeoff');
  const [showCallGuideModal, setShowCallGuideModal] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [printSuccessNotice, setPrintSuccessNotice] = useState<string | null>(null);

  // Initialize or maintain unit prices from defaults
  useEffect(() => {
    setUnitPrices((prev) => {
      const updated = { ...prev };
      let changed = false;
      Object.keys(DEFAULT_BASELINE_PRICES).forEach((key) => {
        if (updated[key] === undefined) {
          updated[key] = DEFAULT_BASELINE_PRICES[key];
          changed = true;
        }
      });
      return changed ? updated : prev;
    });
  }, []);

  const handlePriceChange = (id: string, value: string) => {
    const parsed = parseFloat(value);
    setUnitPrices((prev) => ({
      ...prev,
      [id]: isNaN(parsed) ? 0 : Math.max(0, parsed),
    }));
  };

  const resetToBaseline = () => {
    setUnitPrices({ ...DEFAULT_BASELINE_PRICES });
  };

  const clearPricesForPhone = () => {
    const blank: Record<string, number> = {};
    Object.keys(DEFAULT_BASELINE_PRICES).forEach((k) => {
      blank[k] = 0;
    });
    setUnitPrices(blank);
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
    });

    const perimeterStudsRaw = (perimeter * 12) / studSpacing;
    const cornerAssemblyStuds = 8;
    const doorOpeningStuds = 4;
    const windowStuds = windowCount * 4;
    const rawTotalStuds = perimeterStudsRaw + cornerAssemblyStuds + doorOpeningStuds + windowStuds;
    const finalStudsCount = Math.ceil(rawTotalStuds * (1 + waste));
    const studLengthDesc = wallHeight === 8 ? '92-5/8" Pre-Cut (for 8\' wall)' : '84" Pre-Cut (for 7\' wall)';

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
    });

    const fasciaBoardCount = Math.max(2, Math.ceil(((length + 2 * overhangFt) * 2) / 12));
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
      });
    }

    return items.map((item) => {
      const hd = HOME_DEPOT_CATALOG[item.id];
      const encodedQuery = encodeURIComponent(item.name.replace(/#2|\(Runners\)|\(Bands\)|\(Pairs 24" O\.C\.\)/g, '').trim());
      return {
        ...item,
        homeDepotUrl: hd?.url || `https://www.homedepot.com/s/${encodedQuery}`,
        homeDepotModel: hd?.sku || item.spec,
        homeDepotTitle: hd?.title || item.name,
      };
    });
  }, [config]);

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
    const rowsHtml = categorizedItems.map((cat) => {
      const headerRow = `
        <tr style="background:#e2e8f0;font-weight:bold;">
          <td colspan="5" style="border:1px solid #000;padding:5px 8px;text-transform:uppercase;font-size:11px;">
            ${cat.title}
          </td>
        </tr>
      `;
      const itemRows = cat.items.map((item) => {
        const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
        const lineTotal = item.quantity * price;
        const priceText = price > 0 ? `$${price.toFixed(2)}` : '$__________';
        const totalText = price > 0 ? `$${lineTotal.toFixed(2)}` : '$__________';

        return `
          <tr>
            <td style="border:1px solid #333;padding:4px 6px;">
              <div style="font-weight:600;color:#000;">${item.name}</div>
              <div style="font-size:10px;color:#444;">${item.spec}</div>
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:center;font-family:monospace;font-weight:bold;">
              ${item.quantity}
            </td>
            <td style="border:1px solid #333;padding:4px 6px;text-align:center;font-family:monospace;">
              ${item.uom}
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

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>CHYBA Takeoff Sheet - ${jobInfo.projectId}</title>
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
        <div style="font-weight:bold;">JOB CODE: ${jobInfo.projectId}</div>
        <div>DATE: ${jobInfo.quoteDate}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <strong>CUSTOMER NAME:</strong>
        <div>${jobInfo.customerName || '—'}</div>
      </div>
      <div>
        <strong>STUDENT ESTIMATOR:</strong>
        <div>${jobInfo.estimatorName || '—'}</div>
      </div>
      <div>
        <strong>LUMBER SUPPLIER:</strong>
        <div>${jobInfo.supplierName || '—'}</div>
      </div>
      <div>
        <strong>COUNTER SALES REP:</strong>
        <div class="under"></div>
      </div>
    </div>

    <div style="margin-top:8px;padding-top:6px;border-top:1px solid #000;background:#f8fafc;padding:5px;font-family:monospace;font-size:10.5px;">
      <strong>BUILD SPECIFICATION:</strong> ${config.width}'W × ${config.length}'L × ${config.wallHeight}'H &middot; ${config.roofStyle} Roof (${config.roofPitch}/12 pitch) &middot; ${config.buildModel} &middot; Foundation: ${config.foundationType}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:45%;">Item Description &amp; Trade Specification</th>
        <th style="width:10%;text-align:center;">Quantity</th>
        <th style="width:10%;text-align:center;">Unit</th>
        <th style="width:15%;text-align:right;">Unit Price ($)</th>
        <th style="width:20%;text-align:right;">Line Total ($)</th>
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
    const headers = [
      'Academy',
      'Job ID',
      'Category',
      'Item Description',
      'Trade Specification',
      'Quantity',
      'UOM',
      'Unit Price ($)',
      'Line Total ($)',
      'Home Depot Product URL',
      'Calculation Note',
    ];
    const rows = takeoffItems.map((item) => {
      const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
      const total = item.quantity * price;
      return [
        '"California Heritage YouthBuild Academy (CHYBA)"',
        `"${jobInfo.projectId}"`,
        `"${item.categoryTitle}"`,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.spec.replace(/"/g, '""')}"`,
        item.quantity,
        item.uom,
        price.toFixed(2),
        total.toFixed(2),
        `"${item.homeDepotUrl || ''}"`,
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Brand lockup with CHYBA Logo and exact header title */}
          <div className="flex items-center gap-3">
            <ChybaLogo className="h-14 sm:h-16" />
            <div className="border-l border-white/20 pl-3">
              <h1 className="font-bold text-base sm:text-xl tracking-tight text-white font-cinzel leading-tight">
                CHYBA Construction Shed Estimator
              </h1>
              <p className="text-[11px] sm:text-xs text-amber-200/90 font-medium hidden xs:block">
                California Heritage YouthBuild Academy &middot; Material Takeoff &amp; Pricing Counter
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setShowCallGuideModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-amber-200 border border-amber-300/30 rounded-lg transition-colors cursor-pointer"
              title="Lumberyard phone script and trade questions"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#F4B323]" />
              <span className="hidden md:inline">Calling Script</span>
            </button>

            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-black/25 hover:bg-black/40 text-white border border-white/20 rounded-lg transition-colors cursor-pointer"
              title="Export Bill of Materials as CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            {/* Prominent Print Takeoff Sheet Button */}
            <button
              onClick={handleOpenPrintModal}
              className="flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] rounded-lg shadow-md transition-all transform active:scale-95 cursor-pointer"
              title="Open and print the official CHYBA Lumberyard Inquiry Sheet"
            >
              <Printer className="w-4 h-4 text-[#7E1524]" />
              <span>Print Takeoff Sheet</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notification Toast for Print feedback */}
      {printSuccessNotice && (
        <div className="no-print bg-emerald-800 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{printSuccessNotice}</span>
        </div>
      )}

      {/* Quick Spec Presets Bar (Screen Only) */}
      <div className="no-print bg-[#FDF8EE] border-b border-amber-200/80 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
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
            <span className="font-mono text-[11px]">Active Spec:</span>
            <span className="font-semibold text-[#7E1524] bg-white px-2 py-0.5 border border-amber-300 rounded font-mono">
              {config.width}&apos; × {config.length}&apos; × {config.wallHeight}&apos; {config.roofStyle}
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MAIN TWO-PANEL INTERFACE */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#7E1524]" />
                1. Job Information &amp; Bid Metadata
              </h3>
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
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Customer / Client</label>
                  <input
                    type="text"
                    value={jobInfo.customerName}
                    onChange={(e) => setJobInfo({ ...jobInfo, customerName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                    placeholder="Client name"
                  />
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
                <div className="col-span-2">
                  <label className="block text-slate-600 font-medium mb-1">Supplier / Lumberyard Pro Desk</label>
                  <input
                    type="text"
                    value={jobInfo.supplierName}
                    onChange={(e) => setJobInfo({ ...jobInfo, supplierName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:border-[#7E1524] focus:outline-none"
                    placeholder="e.g. Meeks Lumber, 84 Lumber, ProBuild"
                  />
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Width (ft)</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([8, 10, 12] as ShedWidth[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setConfig({ ...config, width: w })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.width === w
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {w}&apos;
                      </button>
                    ))}
                  </div>
                </div>

                {/* Wall Height */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Wall Height</label>
                  <div className="flex rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                    {([7, 8] as WallHeight[]).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setConfig({ ...config, wallHeight: h })}
                        className={`flex-1 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          config.wallHeight === h
                            ? 'bg-[#7E1524] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {h}&apos; Wall
                      </button>
                    ))}
                  </div>
                </div>

                {/* Length */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Length (ft)</label>
                  <select
                    value={config.length}
                    onChange={(e) => setConfig({ ...config, length: parseInt(e.target.value) as ShedLength })}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    {([8, 10, 12, 14, 16, 20] as ShedLength[]).map((l) => (
                      <option key={l} value={l}>
                        {l} Feet Length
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
                    <div className="text-[11px] text-slate-500 mt-0.5">Includes diagonal transit cross-bracing</div>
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
                    <div className="text-[11px] text-slate-500 mt-0.5">Assembled on homeowner property</div>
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

            {/* CARD 5: Roof System */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#7E1524]" />
                5. Roof Framing &amp; Weather System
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
              </div>
            </section>

            {/* CARD 6: Finishes & Financial Rates */}
            <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-[#7E1524]" />
                6. Finishes, Ventilation &amp; Financial Rates
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Ventilation Package</label>
                  <select
                    value={config.ventilation}
                    onChange={(e) => setConfig({ ...config, ventilation: e.target.value as Ventilation })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:border-[#7E1524] focus:outline-none"
                  >
                    <option value="Gable Louvers (Pair)">Gable Louvers (Pair)</option>
                    <option value="Ridge Vent">Ridge Vent</option>
                    <option value="None">None</option>
                  </select>
                </div>

                <div className="flex items-center pt-5">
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
                    <span className="text-[11px] text-slate-500">(Standard: 10%)</span>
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
                    <span className="text-[11px] text-slate-500">(Youth entrepreneurship)</span>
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
                  <div className="text-xs text-slate-500 mt-0.5">
                    {takeoffItems.length} Trade Items &middot; {config.wasteFactor}% Lumber Cull Built In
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
                        <p className="text-[11px] text-slate-600">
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
                      <span className="font-bold block text-[10px] uppercase">Customer / Client:</span>
                      <div>{jobInfo.customerName || '—'}</div>
                    </div>
                    <div>
                      <span className="font-bold block text-[10px] uppercase">Student Estimator:</span>
                      <div>{jobInfo.estimatorName || '—'}</div>
                    </div>
                    <div>
                      <span className="font-bold block text-[10px] uppercase">Lumber Supplier:</span>
                      <div>{jobInfo.supplierName || '—'}</div>
                    </div>
                    <div>
                      <span className="font-bold block text-[10px] uppercase">Counter Sales Rep:</span>
                      <div className="border-b border-black h-4"></div>
                    </div>
                  </div>

                  {/* Build Spec summary */}
                  <div className="bg-slate-100 p-2 text-xs font-mono border border-slate-300">
                    <strong>BUILD SPECIFICATION:</strong> {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H &middot; {config.roofStyle} Roof ({config.roofPitch}/12 pitch) &middot; {config.buildModel} &middot; Foundation: {config.foundationType}
                  </div>

                  {/* Table compact */}
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-200 border-b border-black text-[11px] font-bold">
                        <th className="p-1.5 border border-black w-[45%]">Item Description &amp; Trade Specification</th>
                        <th className="p-1.5 border border-black text-center w-[10%]">Qty</th>
                        <th className="p-1.5 border border-black text-center w-[10%]">Unit</th>
                        <th className="p-1.5 border border-black text-right w-[15%]">Unit Price</th>
                        <th className="p-1.5 border border-black text-right w-[20%]">Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categorizedItems.map((cat, idx) => (
                        <React.Fragment key={idx}>
                          <tr className="bg-slate-100 font-bold">
                            <td colSpan={5} className="p-1.5 border border-black uppercase text-[10px]">
                              {cat.title}
                            </td>
                          </tr>
                          {cat.items.map((item) => {
                            const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                            const total = item.quantity * price;
                            return (
                              <tr key={item.id} className="border-b border-slate-300">
                                <td className="p-1.5 border border-slate-400">
                                  <div className="font-semibold">{item.name}</div>
                                  <div className="text-[10px] text-slate-600">{item.spec}</div>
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
                      <div className="font-bold text-[11px] mb-1">MATERIAL COST TOTALS</div>
                      <div>Materials Subtotal: <strong>${financials.materialsSubtotal.toFixed(2)}</strong></div>
                      <div>Waste &amp; Cull Allowance ({config.wasteFactor}%): ${financials.wasteAllowance.toFixed(2)}</div>
                      <div>Sales Tax ({config.salesTaxRate}%): ${financials.salesTax.toFixed(2)}</div>
                      <div>Delivery Charge: ${financials.delivery.toFixed(2)}</div>
                      <div className="font-bold mt-1 text-sm">TOTAL MATERIAL COST: ${financials.totalMaterialCost.toFixed(2)}</div>
                    </div>
                    <div className="border-l border-black pl-4">
                      <div className="font-bold text-[11px] mb-1">CHYBA RETAIL ESTIMATE</div>
                      <div>Target Contractor Margin: <strong>{config.profitMargin}% (${financials.grossProfit.toFixed(2)})</strong></div>
                      <div className="mt-2 text-base font-black text-[#7E1524]">
                        SUGGESTED RETAIL PRICE: ${financials.retailPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6 pt-4 text-xs">
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[10px] mt-1">Lumberyard Sales Rep Signature</div>
                    </div>
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[10px] mt-1">Student Estimator Signature</div>
                    </div>
                    <div>
                      <div className="border-b border-black h-8"></div>
                      <div className="font-bold text-[10px] mt-1">CHYBA Trades Instructor Approval</div>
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
                      Standard trade purchasing units. Click <span className="text-[#D95300] font-semibold">[HD]</span> links to look up live HomeDepot.com pricing &amp; specifications.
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

                {/* Home Depot Helper Banner */}
                <div className="no-print px-4 py-2 bg-orange-50/80 border-b border-orange-200/80 flex items-center justify-between text-xs text-orange-950">
                  <div className="flex items-center gap-2">
                    <span className="bg-[#F96302] text-white font-black text-[9px] px-1.5 py-0.5 rounded-xs tracking-wider">
                      HOME DEPOT LINKS
                    </span>
                    <span className="text-[11px] sm:text-xs">
                      Each item includes a direct link to search or view product specs on <strong>HomeDepot.com</strong> for real-time price quotes.
                    </span>
                  </div>
                  <a
                    href="https://www.homedepot.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-[#D95300] hover:underline flex items-center gap-1 shrink-0 hidden md:flex"
                  >
                    <span>Visit HomeDepot.com</span>
                    <ExternalLink className="w-3 h-3 text-[#F96302]" />
                  </a>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left takeoff-print-table">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-xs font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3 sm:px-4 w-[45%]">Item Description &amp; Trade Spec</th>
                        <th className="py-2.5 px-2 text-center w-[10%]">Qty</th>
                        <th className="py-2.5 px-2 text-center w-[10%]">Unit</th>
                        <th className="py-2.5 px-3 text-right w-[15%]">Unit Price ($)</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right w-[20%]">Line Total ($)</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-200 text-xs">
                      {categorizedItems.map((cat, catIdx) => (
                        <React.Fragment key={catIdx}>
                          <tr className="bg-slate-100/90 font-bold text-slate-900 print-category-header">
                            <td colSpan={5} className="py-2 px-3 sm:px-4 uppercase text-[11px] tracking-wide border-y border-slate-300 text-[#7E1524]">
                              {cat.title}
                            </td>
                          </tr>

                          {cat.items.map((item) => {
                            const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                            const lineTotal = item.quantity * price;

                            return (
                              <tr key={item.id} className="hover:bg-amber-50/40 transition-colors">
                                <td className="py-2.5 px-3 sm:px-4 align-top">
                                  <div className="font-semibold text-slate-900 leading-tight">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">
                                    {item.spec}
                                  </div>
                                  <div className="no-print text-[10px] text-amber-800/90 mt-0.5 flex items-center gap-1 font-mono">
                                    <Info className="w-3 h-3 shrink-0" />
                                    <span>{item.explanation}</span>
                                  </div>

                                  {/* Home Depot Product Link Button */}
                                  {item.homeDepotUrl && (
                                    <div className="no-print mt-2 flex flex-wrap items-center gap-2">
                                      <a
                                        href={item.homeDepotUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFF4ED] hover:bg-[#FFE5D3] text-[#D95300] border border-[#FDBA8C] transition-colors shadow-2xs group cursor-pointer"
                                        title={`Open ${item.homeDepotTitle || item.name} on HomeDepot.com in new tab`}
                                      >
                                        <span className="bg-[#F96302] text-white font-black text-[9px] px-1 py-0.2 rounded-xs leading-none">
                                          HD
                                        </span>
                                        <span className="group-hover:underline">Home Depot Product Page</span>
                                        <ExternalLink className="w-3 h-3 text-[#F96302]" />
                                      </a>
                                      {item.homeDepotModel && (
                                        <span className="text-[10px] text-slate-400 font-mono hidden md:inline">
                                          ({item.homeDepotModel})
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-2 text-center align-top font-mono font-bold text-slate-900 text-xs">
                                  {item.quantity}
                                </td>

                                <td className="py-2.5 px-2 text-center align-top font-mono text-slate-600 text-xs">
                                  {item.uom}
                                </td>

                                <td className="py-2.5 px-2 sm:px-3 text-right align-top">
                                  <div className="inline-flex items-center justify-end">
                                    <span className="text-slate-400 text-xs mr-1">$</span>
                                    <input
                                      type="number"
                                      step="0.05"
                                      min="0"
                                      value={price === 0 ? '' : price}
                                      placeholder="0.00"
                                      onChange={(e) => handlePriceChange(item.id, e.target.value)}
                                      className="w-20 px-2 py-1 border border-slate-300 rounded font-mono text-right text-xs focus:border-[#7E1524] focus:bg-white focus:outline-none bg-slate-50/50"
                                    />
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
                      <span className="text-[10px] text-slate-400">(Built into BOM)</span>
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
                  <div className="text-[11px] text-[#7E1524] font-bold uppercase tracking-wide flex items-center justify-between font-cinzel">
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
                      <div className="text-[10px] text-slate-500">Materials + Tax + Delivery + Target Margin</div>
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
                      <div className="text-[11px] text-slate-600">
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
                    <span className="font-bold block text-[10px] uppercase text-black">Customer Name:</span>
                    <div className="font-medium">{jobInfo.customerName || '—'}</div>
                  </div>
                  <div>
                    <span className="font-bold block text-[10px] uppercase text-black">Student Estimator:</span>
                    <div className="font-medium">{jobInfo.estimatorName || '—'}</div>
                  </div>
                  <div>
                    <span className="font-bold block text-[10px] uppercase text-black">Supplier / Yard:</span>
                    <div className="font-medium">{jobInfo.supplierName || '—'}</div>
                  </div>
                  <div>
                    <span className="font-bold block text-[10px] uppercase text-black">Counter Sales Rep:</span>
                    <div className="border-b border-black h-4"></div>
                  </div>
                </div>

                {/* Shed Specs */}
                <div className="bg-slate-100 p-2 text-xs font-mono border border-slate-300">
                  <strong>BUILD SPECIFICATION:</strong> {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H &middot; {config.roofStyle} ({config.roofPitch}/12 pitch) &middot; {config.buildModel} &middot; Foundation: {config.foundationType}
                </div>

                {/* Takeoff Table */}
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-200 border-b border-black text-[11px] font-bold">
                      <th className="p-1.5 border border-black w-[45%]">Item Description &amp; Trade Specification</th>
                      <th className="p-1.5 border border-black text-center w-[10%]">Qty</th>
                      <th className="p-1.5 border border-black text-center w-[10%]">Unit</th>
                      <th className="p-1.5 border border-black text-right w-[15%]">Unit Price</th>
                      <th className="p-1.5 border border-black text-right w-[20%]">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categorizedItems.map((cat, idx) => (
                      <React.Fragment key={idx}>
                        <tr className="bg-slate-100 font-bold">
                          <td colSpan={5} className="p-1.5 border border-black uppercase text-[10px]">
                            {cat.title}
                          </td>
                        </tr>
                        {cat.items.map((item) => {
                          const price = unitPrices[item.id] !== undefined ? unitPrices[item.id] : item.defaultPrice;
                          const total = item.quantity * price;
                          return (
                            <tr key={item.id} className="border-b border-slate-300">
                              <td className="p-1.5 border border-slate-400">
                                <div className="font-semibold">{item.name}</div>
                                <div className="text-[10px] text-slate-600">{item.spec}</div>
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
                    <div className="font-bold text-[11px] mb-1">MATERIAL COST TOTALS</div>
                    <div>Materials Subtotal: <strong>${financials.materialsSubtotal.toFixed(2)}</strong></div>
                    <div>Waste &amp; Cull Allowance ({config.wasteFactor}%): ${financials.wasteAllowance.toFixed(2)}</div>
                    <div>Sales Tax ({config.salesTaxRate}%): ${financials.salesTax.toFixed(2)}</div>
                    <div>Delivery Charge: ${financials.delivery.toFixed(2)}</div>
                    <div className="font-bold mt-1 text-sm">TOTAL MATERIAL COST: ${financials.totalMaterialCost.toFixed(2)}</div>
                  </div>
                  <div className="border-l border-black pl-4">
                    <div className="font-bold text-[11px] mb-1">CHYBA RETAIL ESTIMATE</div>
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
                    <div className="font-bold text-[10px] mt-1">Lumberyard Sales Rep Signature</div>
                  </div>
                  <div>
                    <div className="border-b border-black h-8"></div>
                    <div className="font-bold text-[10px] mt-1">Student Estimator Signature</div>
                  </div>
                  <div>
                    <div className="border-b border-black h-8"></div>
                    <div className="font-bold text-[10px] mt-1">CHYBA Trades Instructor Approval</div>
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

      {/* FOOTER */}
      <footer className="no-print border-t border-slate-200 bg-white py-4 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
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
