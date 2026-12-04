import type { MaterialUom } from './bidStorage';

export interface LowesStoreInfo {
  storeNumber: string;
  name: string;
  address: string;
  zipCode: string;
  city: string;
  state: string;
  mainPhone: string;
  proDeskPhone: string;
  storeUrl: string;
  searchBaseUrl: string;
}

export const LOWES_REDDING_STORE: LowesStoreInfo = {
  storeNumber: '1926',
  name: "Lowe's of Redding, CA",
  address: '1200 East Cypress Avenue, Redding, CA 96002',
  zipCode: '96002',
  city: 'Redding',
  state: 'CA',
  mainPhone: '(530) 351-0181',
  proDeskPhone: '(530) 351-0210',
  storeUrl: 'https://www.lowes.com/store/CA-Redding/1926',
  searchBaseUrl: 'https://www.lowes.com/search?searchTerm=',
};

export function buildLowesSearchUrl(query: string): string {
  return `${LOWES_REDDING_STORE.searchBaseUrl}${encodeURIComponent(query.trim())}`;
}

export interface LowesCatalogEntry {
  url: string;
  sku: string;
  title: string;
  searchQuery: string;
}

export type LowesPriceBasis =
  | 'store_redding_1926'
  | 'lowes_online_estimate'
  | 'regional_retail_estimate'
  | 'not_found';

export interface LowesPriceLookupItemInput {
  id: string;
  name: string;
  spec: string;
  uom: string;
  searchQuery: string;
  itemNumber?: string;
  productUrl?: string;
  currentPrice?: number;
}

export interface LowesProductLookupRequest {
  url?: string;
  query?: string;
  itemNumber?: string;
  targetItemName?: string;
  targetUom?: MaterialUom;
}

export interface LowesProductLookupData {
  title: string;
  spec: string;
  itemNumber: string | null;
  itemNumberVerified?: boolean;
  productUrl: string | null;
  unitPrice: number | null;
  priceBasis: LowesPriceBasis;
  uom: MaterialUom;
  lengthFt: number | null;
  coverageSqFt: number | null;
  weightLbs: number | null;
  packCount: number | null;
  notes: string;
}

export interface LowesProductLookupResponse {
  store: LowesStoreInfo;
  modelUsed: string;
  grounded: boolean;
  cached: boolean;
  checkedAt: string;
  product: LowesProductLookupData;
  sources: LowesPriceSource[];
  disclaimer: string;
}

export interface LowesPriceSource {
  title: string;
  url: string;
}

export interface LowesPriceResult {
  id: string;
  unitPrice: number | null;
  matchedProduct: string;
  itemNumber: string | null;
  itemNumberVerified?: boolean;
  productUrl: string | null;
  priceBasis: LowesPriceBasis;
  notes: string;
  checkedAt: string;
  cached: boolean;
  sources: LowesPriceSource[];
}

export interface LowesPricingApiResponse {
  store: LowesStoreInfo;
  modelUsed: string;
  grounded: boolean;
  checkedAt: string;
  results: LowesPriceResult[];
  sources: LowesPriceSource[];
  disclaimer: string;
}

export interface LowesPricingApiError {
  error: string;
  code:
    | 'MISSING_API_KEY'
    | 'INVALID_REQUEST'
    | 'SEARCH_GROUNDING_QUOTA_EXCEEDED'
    | 'MODEL_UNAVAILABLE'
    | 'UPSTREAM_ERROR';
  details?: string;
  actionUrl?: string;
}

function catalogEntry(sku: string, title: string, searchQuery: string): LowesCatalogEntry {
  return {
    url: buildLowesSearchUrl(searchQuery),
    sku,
    title,
    searchQuery,
  };
}

// Lowe's product catalog mapping for trade items (Redding Store #1926 reference brands)
export const LOWES_CATALOG: Record<string, LowesCatalogEntry> = {
  // 1. Foundation & Floor System
  found_sill_sealer: catalogEntry(
    'FoamSealR 5.5"x50\'',
    'Owens Corning FoamSealR 5.5 in. x 50 ft. Polyethylene Sill Plate Gasket',
    'Owens Corning FoamSealR 5.5 in x 50 ft sill sealer',
  ),
  found_slab_anchors: catalogEntry(
    'Red Head 1/2"x5-1/2"',
    'Red Head 1/2 in. x 5-1/2 in. Zinc-Plated Concrete Wedge Anchor',
    'Red Head 1/2 in x 5-1/2 in wedge anchor',
  ),
  found_skids_pt: catalogEntry(
    'Severe Weather 4x4 PT',
    'Severe Weather 4 in. x 4 in. Ground Contact Pressure-Treated Lumber',
    '4 in x 4 in ground contact pressure treated lumber',
  ),
  found_piers_block: catalogEntry(
    'Deck Block 4-Way',
    'Concrete 4-Way Deck Pier Block',
    'concrete deck block 4 way',
  ),
  found_rim_joists: catalogEntry(
    'Severe Weather 2x6 PT',
    'Severe Weather 2 in. x 6 in. Ground Contact Pressure-Treated Lumber',
    '2 in x 6 in ground contact pressure treated lumber',
  ),
  found_floor_joists: catalogEntry(
    'Severe Weather 2x6 PT',
    'Severe Weather 2 in. x 6 in. Pressure-Treated Framing Lumber',
    '2 in x 6 in pressure treated lumber',
  ),
  found_subfloor_osb: catalogEntry(
    '23/32" T&G Subfloor OSB',
    '23/32 in. x 4 ft. x 8 ft. Tongue and Groove OSB Subfloor Panel',
    '23/32 in x 4 ft x 8 ft tongue and groove OSB subfloor',
  ),
  found_subfloor_glue: catalogEntry(
    'Liquid Nails Subfloor 28 oz',
    'Liquid Nails Subfloor and Deck 28 oz. Construction Adhesive',
    'Liquid Nails subfloor construction adhesive 28 oz',
  ),

  // 2. Framing Lumber (Plates, Studs, Headers, Rafters, Ridge)
  frame_plates_long: catalogEntry(
    'Top Choice 2x4 SPF',
    'Top Choice 2 in. x 4 in. Kiln-Dried SPF Framing Lumber',
    '2 in x 4 in SPF framing lumber',
  ),
  frame_plates_short: catalogEntry(
    'Top Choice 2x4 SPF',
    'Top Choice 2 in. x 4 in. Kiln-Dried SPF Framing Lumber',
    '2 in x 4 in SPF framing lumber',
  ),
  frame_studs: catalogEntry(
    '2x4x92-5/8" Stud',
    'Top Choice 2 in. x 4 in. x 92-5/8 in. Kiln-Dried SPF Stud',
    '2 in x 4 in x 92-5/8 in stud lumber',
  ),
  frame_headers: catalogEntry(
    'Top Choice 2x6x8\'',
    'Top Choice 2 in. x 6 in. x 8 ft. #2 SPF Framing Lumber',
    '2 in x 6 in x 8 ft framing lumber',
  ),
  frame_transit_braces: catalogEntry(
    'Top Choice 2x4x12\'',
    'Top Choice 2 in. x 4 in. x 12 ft. #2 SPF Framing Lumber',
    '2 in x 4 in x 12 ft framing lumber',
  ),
  frame_rafters: catalogEntry(
    'Top Choice SPF Rafter',
    'Top Choice 2 in. x 4 in. / 2 in. x 6 in. SPF Roof Rafter Lumber',
    '2 in x 4 in SPF framing lumber',
  ),
  frame_ridge_board: catalogEntry(
    'Top Choice 2x6 SPF',
    'Top Choice 2 in. x 6 in. #2 SPF Ridge Board Lumber',
    '2 in x 6 in SPF framing lumber',
  ),

  // 3. Sheathing, Siding & Trim
  sheath_roof_osb: catalogEntry(
    '7/16" 4x8 OSB',
    '7/16 in. x 4 ft. x 8 ft. OSB Structural Roof Sheathing Panel',
    '7/16 in x 4 ft x 8 ft OSB sheathing',
  ),
  siding_panels: catalogEntry(
    'LP SmartSide 38 Series',
    'LP SmartSide 38 Series 4 ft. x 8 ft. Primed Engineered Wood Siding',
    'LP SmartSide 38 Series 4 ft x 8 ft siding',
  ),
  trim_corners: catalogEntry(
    '1x4 Primed Trim',
    '1 in. x 4 in. Primed Exterior Trim Board',
    '1 in x 4 in primed exterior trim board',
  ),
  trim_fascia: catalogEntry(
    '1x6x12\' Primed Fascia',
    '1 in. x 6 in. x 12 ft. Primed Exterior Trim Board',
    '1 in x 6 in x 12 ft primed trim board',
  ),
  interior_sheathing: catalogEntry(
    '1/2" 4x8 CDX Plywood',
    '1/2 in. x 4 ft. x 8 ft. CDX Plywood Sheathing Panel',
    '1/2 in x 4 ft x 8 ft CDX plywood',
  ),

  // 4. Roofing & Weather Barrier
  roof_underlayment: catalogEntry(
    'Synthetic 10 Sq Roll',
    'Synthetic Roof Underlayment (10 Square Roll)',
    'synthetic roof underlayment 10 square roll',
  ),
  roof_drip_edge: catalogEntry(
    '10\' Aluminum Drip Edge',
    '10 ft. Aluminum Roof Perimeter Drip Edge Flashing',
    '10 ft aluminum drip edge flashing',
  ),
  roof_cover_material: catalogEntry(
    'OC TruDefinition Duration',
    'Owens Corning TruDefinition Duration Architectural Shingles (33.3 sq. ft./bundle)',
    'Owens Corning TruDefinition Duration architectural shingles',
  ),
  roof_ventilation: catalogEntry(
    '12x12 Gable Louver Vent',
    '12 in. x 12 in. Aluminum Gable Louver Vent with Screen',
    '12 in x 12 in aluminum gable louver vent',
  ),

  // 5. Hardware, Fasteners & Finishes
  fasteners_16d_framing: catalogEntry(
    'Grip-Rite 16d Common',
    'Grip-Rite 16d 3-1/2 in. Bright Steel Common Framing Nails',
    'Grip-Rite 16d 3-1/2 in common framing nails',
  ),
  fasteners_8d_sheathing: catalogEntry(
    'Grip-Rite 8d Ring Shank',
    'Grip-Rite 8d 2-3/8 in. Ring-Shank Exterior Nails',
    'Grip-Rite 8d 2-3/8 in ring shank nails',
  ),
  fasteners_roofing_nails: catalogEntry(
    'Grip-Rite 1-1/4" Roofing',
    'Grip-Rite 1-1/4 in. Electro-Galvanized Roofing Nails',
    'Grip-Rite 1-1/4 in galvanized roofing nails',
  ),
  door_prehung_unit: catalogEntry(
    'ReliaBilt 36x80 Outswing',
    'ReliaBilt 36 in. x 80 in. Outswing Prehung Exterior Utility Door',
    'ReliaBilt 36 in x 80 in outswing prehung exterior door',
  ),
  door_unit_or_hinges: catalogEntry(
    'National Hardware 8" T-Hinge',
    'National Hardware 8 in. Black Heavy-Duty T-Hinge',
    'National Hardware 8 in black heavy duty T-hinge',
  ),
  door_lock_latch: catalogEntry(
    'Locking T-Handle Latch',
    'Heavy-Duty Shed Door Locking T-Handle Latch Kit',
    'shed door locking T-handle latch',
  ),
  door_cane_bolts: catalogEntry(
    'National Hardware 18" Cane Bolt',
    'National Hardware 18 in. Heavy-Duty Cane Bolt',
    'National Hardware 18 in heavy duty cane bolt',
  ),
  window_units: catalogEntry(
    'ReliaBilt 24x36 Shed Window',
    '24 in. x 36 in. Single-Hung Vinyl Shed Window with Screen',
    '24 in x 36 in vinyl shed window',
  ),
  primer_paint: catalogEntry(
    'Valspar Duramax 1 Gal',
    'Valspar Duramax Exterior Paint and Primer (1 Gallon)',
    'Valspar Duramax exterior paint and primer 1 gallon',
  ),
  exterior_caulk: catalogEntry(
    'DAP Dynaflex 230 10 oz',
    'DAP Dynaflex 230 Exterior Elastomeric Sealant (10.1 oz)',
    'DAP Dynaflex 230 exterior sealant',
  ),
};

export interface ResolveLowesConfigContext {
  wallHeight: number;
  sidingType: string;
  doorType?: string;
  interiorFinish: string;
  roofingMaterial: string;
  ventilation: string;
}

function extractDimensionPrefix(name: string): string | null {
  const match = name.match(/\b(\d+x\d+x\d+)'/i);
  return match ? match[1] : null;
}

export function resolveLowesProduct(
  item: { id: string; name: string; spec: string },
  config: ResolveLowesConfigContext,
): LowesCatalogEntry {
  const base = LOWES_CATALOG[item.id];

  if (item.id === 'frame_studs') {
    if (config.wallHeight === 7) {
      return catalogEntry(
        '2x4x84" Stud',
        'Top Choice 2 in. x 4 in. x 84 in. Kiln-Dried SPF Stud',
        '2 in x 4 in x 84 in stud lumber',
      );
    }
    return catalogEntry(
      '2x4x92-5/8" Stud',
      'Top Choice 2 in. x 4 in. x 92-5/8 in. Kiln-Dried SPF Stud',
      '2 in x 4 in x 92-5/8 in stud lumber',
    );
  }

  if (item.id === 'siding_panels') {
    if (config.sidingType === 'T1-11 Plywood (4x8)') {
      return catalogEntry(
        'T1-11 4x8 Plywood Siding',
        'T1-11 4 in. O.C. 4 ft. x 8 ft. Plywood Siding Panel',
        'T1-11 plywood 4 ft x 8 ft siding',
      );
    }
    if (config.sidingType === 'OSB + Housewrap + Lap Siding') {
      return catalogEntry(
        '7/16" 4x8 OSB Wall Panel',
        '7/16 in. x 4 ft. x 8 ft. OSB Wall Sheathing Panel',
        '7/16 in x 4 ft x 8 ft OSB wall sheathing',
      );
    }
    return base;
  }

  if (item.id === 'interior_sheathing') {
    if (config.interiorFinish === '1/2" Drywall') {
      return catalogEntry(
        '1/2" 4x8 Drywall Sheet',
        '1/2 in. x 4 ft. x 8 ft. Standard Gypsum Drywall Panel',
        '1/2 in x 4 ft x 8 ft drywall sheet',
      );
    }
    return base;
  }

  if (item.id === 'roof_cover_material') {
    if (config.roofingMaterial === 'Corrugated Metal Panels') {
      return catalogEntry(
        '29-Gauge Metal Panel',
        '29-Gauge Corrugated Galvalume Metal Roofing Panel',
        '29 gauge corrugated metal roofing panel',
      );
    }
    if (config.roofingMaterial === '3-Tab Shingles') {
      return catalogEntry(
        'OC Supreme 3-Tab',
        'Owens Corning Supreme 3-Tab Asphalt Roof Shingles (33.3 sq. ft./bundle)',
        'Owens Corning Supreme 3-tab asphalt shingles',
      );
    }
    return base;
  }

  if (item.id === 'roof_ventilation') {
    if (config.ventilation === 'Ridge Vent') {
      return catalogEntry(
        '4\' Shingle-Over Ridge Vent',
        '4 ft. Shingle-Over Roof Ridge Vent',
        '4 ft shingle over roof ridge vent',
      );
    }
    return base;
  }

  if (item.id === 'door_lock_latch' && config.doorType === 'Single 36" Pre-Hung Door') {
    return catalogEntry(
      'Keyed Entry & Deadbolt',
      'Exterior Keyed Entry Knob and Deadbolt Combo Pack',
      'exterior keyed entry knob deadbolt combo',
    );
  }

  if (
    item.id === 'found_skids_pt' ||
    item.id === 'found_rim_joists' ||
    item.id === 'found_floor_joists' ||
    item.id === 'frame_plates_long' ||
    item.id === 'frame_plates_short' ||
    item.id === 'frame_rafters' ||
    item.id === 'frame_ridge_board'
  ) {
    const dims = extractDimensionPrefix(item.name);
    if (dims && base) {
      const formatted = dims.replace(/x/gi, ' in x ') + ' ft';
      const isTreated = item.id.startsWith('found_');
      const query = isTreated
        ? `${formatted} ${item.id === 'found_floor_joists' ? '' : 'ground contact '}pressure treated lumber`.replace(/\s+/g, ' ').trim()
        : `${formatted} SPF framing lumber`;
      return catalogEntry(`${dims}' ${isTreated ? 'PT' : 'SPF'}`, `${base.title} (${dims}')`, query);
    }
  }

  if (base) {
    return base;
  }

  const fallbackQuery = item.name.replace(/#2|\(Runners\)|\(Bands\)|\(Pairs 24" O\.C\.\)/g, '').trim();
  return catalogEntry(item.spec, item.name, fallbackQuery);
}
