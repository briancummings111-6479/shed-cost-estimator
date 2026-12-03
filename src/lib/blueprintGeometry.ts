import type { ShedConfig } from './bidStorage';

export interface DoorBlueprintSpec {
  mark: 'D1';
  label: string;
  unitWidthIn: number;
  unitHeightIn: number;
  roWidthIn: number;
  roHeightIn: number;
  isDouble: boolean;
  leafWidthIn: number;
  headerSpec: string;
  hardware: string;
}

export interface WindowBlueprintSpec {
  mark: string;
  wall: 'left' | 'right';
  /** Distance from front-to-back along length wall, in feet from top (rear) or front — measured from rear (y=0) to center */
  centerAlongLengthFt: number;
  unitWidthIn: number;
  unitHeightIn: number;
  roWidthIn: number;
  roHeightIn: number;
  sillHeightIn: number;
  headerSpec: string;
  sillNote: string;
}

export interface WallOpeningSpec {
  id: string;
  kind: 'door' | 'window';
  centerIn: number;
  roWidthIn: number;
  roHeightIn: number;
  sillHeightIn: number;
  headerDepthIn: number;
}

export interface OpeningFramingGeometry {
  opening: WallOpeningSpec;
  kingLeftIn: number;
  jackLeftIn: number;
  jackRightIn: number;
  kingRightIn: number;
  headerBottomIn: number;
  headerTopIn: number;
  sillBottomIn: number;
  sillTopIn: number;
  topCrippleCentersIn: number[];
  bottomCrippleCentersIn: number[];
}

export interface WallStudLayout {
  wallLengthIn: number;
  studThicknessIn: number;
  commonStudCentersIn: number[];
  openings: OpeningFramingGeometry[];
}

export interface SlabAnchorPoint {
  xFt: number;
  yFt: number;
}

export interface BlueprintMetrics {
  widthFt: number;
  lengthFt: number;
  wallHeightFt: number;
  perimeterFt: number;
  floorAreaSqFt: number;
  overhangFt: number;
  pitchRatio: number;

  // Foundation & Floor
  isSlab: boolean;
  hasPiers: boolean;
  foundationHeightIn: number;
  skidCount: number;
  skidPositionsFt: number[];
  pierRowsAlongLength: number;
  totalPierBlocks: number;
  pierPositionsAlongLengthFt: number[];
  slabAnchorCount: number;
  slabAnchorPoints: SlabAnchorPoint[];
  floorJoistCount: number;
  joistPositionsFt: number[];
  subfloorSheetsCount: number;

  // Wall & Openings
  studCutLengthLabel: string;
  rawTotalStuds: number;
  finalStudsCount: number;
  headerBoardCount: number;
  hasTransitBraces: boolean;
  doorSpec: DoorBlueprintSpec;
  windowSpecs: WindowBlueprintSpec[];

  // Roof
  isGable: boolean;
  roofRiseFt: number;
  lowWallHeightFt: number;
  highWallHeightFt: number;
  peakHeightFromFloorFt: number;
  peakHeightFromGradeFt: number;
  rafterRunFt: number;
  rafterLengthFt: number;
  rafterStockLengthFt: number;
  rafterMemberSize: '2x4' | '2x6';
  rafterPairs: number;
  rafterCount: number;
  rafterPositionsFt: number[];
  ridgeLengthFt: number;
  ridgeStockLengthFt: number;
  totalRoofAreaSqFt: number;
  roofSquares: number;

  // General Construction Notes
  generalNotes: string[];
}

/**
 * Formats a measurement in decimal feet into architectural feet-inches notation
 * (e.g., 10.5 -> `10'-6"`, 9.54 -> `9'-6 1/2"`), properly carrying 12" into feet.
 */
export function formatFeetInches(feet: number, precisionInches: 0.5 | 1 = 0.5): string {
  if (!Number.isFinite(feet)) return `0'-0"`;
  const sign = feet < 0 ? '-' : '';
  const absFeet = Math.abs(feet);
  const totalInchesRaw = absFeet * 12;
  const roundedInches =
    precisionInches === 1
      ? Math.round(totalInchesRaw)
      : Math.round(totalInchesRaw * 2) / 2;

  let wholeFeet = Math.floor(roundedInches / 12);
  let remInches = roundedInches - wholeFeet * 12;

  if (remInches >= 12 - 1e-6) {
    wholeFeet += 1;
    remInches = 0;
  }

  const wholeInchPart = Math.floor(remInches + 1e-6);
  const hasHalf = Math.abs(remInches - wholeInchPart - 0.5) < 0.1;
  const inchLabel = hasHalf ? `${wholeInchPart} 1/2"` : `${wholeInchPart}"`;

  return `${sign}${wholeFeet}'-${inchLabel}`;
}

/**
 * Formats a measurement in inches into architectural feet-inches notation.
 */
export function formatInchesToFeetInches(inches: number, precisionInches: 0.5 | 1 = 0.5): string {
  return formatFeetInches(inches / 12, precisionInches);
}

/**
 * Safely truncates text with an ellipsis so title block cells never overflow.
 */
export function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 1) return clean.slice(0, maxChars);
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

/**
 * Matches standard lumber stock lengths used in the CHYBA deterministic takeoff engine.
 */
export function getStandardBoardLength(neededFt: number): number {
  const standardStock = [8, 10, 12, 14, 16, 20, 24];
  for (const s of standardStock) {
    if (s >= neededFt - 0.05) return s;
  }
  return 24;
}

function buildEvenStations(startFt: number, endFt: number, count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [(startFt + endFt) / 2];
  const step = (endFt - startFt) / (count - 1);
  return Array.from({ length: count }, (_, idx) => Number((startFt + idx * step).toFixed(4)));
}

function buildOnCenterStations(spanFt: number, spacingIn: number): number[] {
  const stepFt = spacingIn / 12;
  const stations: number[] = [0];
  let cursor = stepFt;
  while (cursor < spanFt - 0.02) {
    stations.push(Number(cursor.toFixed(4)));
    cursor += stepFt;
  }
  if (Math.abs(stations[stations.length - 1] - spanFt) > 0.01) {
    stations.push(spanFt);
  }
  return stations;
}

function buildSlabAnchorPoints(widthFt: number, lengthFt: number): SlabAnchorPoint[] {
  const edgeInset = 0.25;
  const cornerOffset = 0.75;
  const points: SlabAnchorPoint[] = [];

  const alongXSpan = Math.max(1, widthFt - 2 * cornerOffset);
  const xInteriorSteps = Math.max(1, Math.ceil(alongXSpan / 4));
  const xStations = buildEvenStations(cornerOffset, widthFt - cornerOffset, xInteriorSteps + 1);
  xStations.forEach((x) => {
    points.push({ xFt: x, yFt: edgeInset });
    points.push({ xFt: x, yFt: lengthFt - edgeInset });
  });

  const alongYSpan = Math.max(1, lengthFt - 2 * cornerOffset);
  const yInteriorSteps = Math.max(1, Math.ceil(alongYSpan / 4));
  const yStations = buildEvenStations(cornerOffset, lengthFt - cornerOffset, yInteriorSteps + 1);
  yStations.forEach((y) => {
    points.push({ xFt: edgeInset, yFt: y });
    points.push({ xFt: widthFt - edgeInset, yFt: y });
  });

  return points;
}

function getDoorSpec(config: ShedConfig): DoorBlueprintSpec {
  const headerSpec = 'DBL 2x6 #2 SPF w/ 1/2" PLY SPACER';
  if (config.doorType === 'Single 36" Pre-Hung Door') {
    return {
      mark: 'D1',
      label: '36" x 80" Single Pre-Hung Entry Door',
      unitWidthIn: 36,
      unitHeightIn: 80,
      roWidthIn: 38,
      roHeightIn: 82,
      isDouble: false,
      leafWidthIn: 36,
      headerSpec,
      hardware: 'Pre-Hung Weatherstripped Jamb + Keyed Lockset & Deadbolt',
    };
  }
  if (config.doorType === '72" Shop-Built Double Doors') {
    return {
      mark: 'D1',
      label: '72" x 78" Shop-Built Double Doors',
      unitWidthIn: 72,
      unitHeightIn: 78,
      roWidthIn: 74,
      roHeightIn: 80,
      isDouble: true,
      leafWidthIn: 36,
      headerSpec,
      hardware: '6× 8" Heavy T-Hinges, Locking T-Handle, 2× 18" Cane Bolts',
    };
  }
  return {
    mark: 'D1',
    label: '60" x 78" Shop-Built Double Doors',
    unitWidthIn: 60,
    unitHeightIn: 78,
    roWidthIn: 62,
    roHeightIn: 80,
    isDouble: true,
    leafWidthIn: 30,
    headerSpec,
    hardware: '6× 8" Heavy T-Hinges, Locking T-Handle, 2× 18" Cane Bolts',
  };
}

function getWindowSpecs(config: ShedConfig): WindowBlueprintSpec[] {
  const sillHeightIn = config.wallHeight === 8 ? 44 : 40;
  const headerSpec = 'DBL 2x6 #2 SPF';
  const sillNote = '2x4 SPF Rough Sill + Nailing Fin & Flashing Tape';
  const len = config.length;

  const placements: Array<{ mark: string; wall: 'left' | 'right'; ratio: number }> = [];
  if (config.windowCount === 1) {
    placements.push({ mark: 'W1', wall: 'right', ratio: 0.5 });
  } else if (config.windowCount === 2) {
    placements.push(
      { mark: 'W1', wall: 'right', ratio: 0.5 },
      { mark: 'W2', wall: 'left', ratio: 0.5 },
    );
  } else if (config.windowCount === 3) {
    placements.push(
      { mark: 'W1', wall: 'right', ratio: 0.28 },
      { mark: 'W2', wall: 'right', ratio: 0.72 },
      { mark: 'W3', wall: 'left', ratio: 0.5 },
    );
  } else if (config.windowCount === 4) {
    placements.push(
      { mark: 'W1', wall: 'right', ratio: 0.28 },
      { mark: 'W2', wall: 'right', ratio: 0.72 },
      { mark: 'W3', wall: 'left', ratio: 0.28 },
      { mark: 'W4', wall: 'left', ratio: 0.72 },
    );
  }

  return placements.map((p) => ({
    mark: p.mark,
    wall: p.wall,
    centerAlongLengthFt: Number((len * p.ratio).toFixed(2)),
    unitWidthIn: 24,
    unitHeightIn: 36,
    roWidthIn: 24.5,
    roHeightIn: 36.5,
    sillHeightIn,
    headerSpec,
    sillNote,
  }));
}

/**
 * Computes all geometric, structural, foundation, framing, roof, and schedule metrics
 * synchronized 1:1 with the CHYBA deterministic takeoff engine.
 */
export function computeBlueprintMetrics(config: ShedConfig): BlueprintMetrics {
  const widthFt = config.width;
  const lengthFt = config.length;
  const wallHeightFt = config.wallHeight;
  const perimeterFt = 2 * (widthFt + lengthFt);
  const floorAreaSqFt = widthFt * lengthFt;
  const overhangFt = config.overhang / 12;
  const pitchRatio = config.roofPitch / 12;
  const wasteRatio = config.wasteFactor / 100;

  const isSlab = config.foundationType === 'Concrete Slab (No Wooden Floor)';
  const hasPiers = config.foundationType === 'Wood Floor on Pier Blocks';
  const foundationHeightIn = isSlab ? 4 : hasPiers ? 17.75 : 9.75;

  const skidCount = isSlab ? 0 : widthFt <= 10 ? 3 : 4;
  const skidPositionsFt = isSlab
    ? []
    : skidCount === 3
      ? [1, widthFt / 2, widthFt - 1]
      : buildEvenStations(1, widthFt - 1, 4);

  const pierRowsAlongLength = hasPiers ? Math.ceil(lengthFt / 4) + 1 : 0;
  const totalPierBlocks = skidCount * pierRowsAlongLength;
  const pierPositionsAlongLengthFt = hasPiers
    ? buildEvenStations(0.5, lengthFt - 0.5, pierRowsAlongLength)
    : [];

  const slabAnchorCount = isSlab ? Math.ceil(perimeterFt / 4) + 4 : 0;
  const slabAnchorPoints = isSlab ? buildSlabAnchorPoints(widthFt, lengthFt) : [];

  const floorJoistCount = isSlab ? 0 : Math.ceil((lengthFt * 12) / config.joistSpacing) + 1;
  const joistPositionsFt = isSlab ? [] : buildOnCenterStations(lengthFt, config.joistSpacing);
  const subfloorSheetsCount = isSlab
    ? 0
    : Math.ceil((floorAreaSqFt / 32) * (1 + wasteRatio));

  const studCutLengthLabel = wallHeightFt === 8 ? '92-5/8"' : '84"';
  const perimeterStudsRaw = (perimeterFt * 12) / config.studSpacing;
  const rawTotalStuds = perimeterStudsRaw + 8 + 4 + config.windowCount * 4;
  const finalStudsCount = Math.ceil(rawTotalStuds * (1 + wasteRatio));
  const headerBoardCount = 2 + config.windowCount;
  const hasTransitBraces = config.buildModel === 'Shop-Built (Delivered via Trailer)';

  const doorSpec = getDoorSpec(config);
  const windowSpecs = getWindowSpecs(config);

  const isGable = config.roofStyle === 'Gable';
  let roofRiseFt = 0;
  let lowWallHeightFt: number = wallHeightFt;
  let highWallHeightFt: number = wallHeightFt;
  let peakHeightFromFloorFt: number = wallHeightFt;
  let rafterRunFt = 0;
  let rafterLengthFt = 0;
  let rafterStockLengthFt = 8;
  let rafterMemberSize: '2x4' | '2x6' = '2x4';
  let rafterPairs = 0;
  let rafterCount = 0;
  let ridgeLengthFt = 0;
  let ridgeStockLengthFt = 0;
  let totalRoofAreaSqFt = 0;

  if (isGable) {
    roofRiseFt = (widthFt / 2) * pitchRatio;
    peakHeightFromFloorFt = wallHeightFt + roofRiseFt;
    highWallHeightFt = wallHeightFt;
    rafterRunFt = widthFt / 2 + overhangFt;
    rafterLengthFt = rafterRunFt * Math.sqrt(1 + pitchRatio * pitchRatio);
    rafterStockLengthFt = getStandardBoardLength(rafterLengthFt);
    rafterMemberSize = '2x4';
    rafterPairs = Math.ceil((lengthFt * 12) / 24) + 1;
    rafterCount = rafterPairs * 2;
    ridgeLengthFt = lengthFt + 2 * overhangFt;
    ridgeStockLengthFt = getStandardBoardLength(ridgeLengthFt);
    totalRoofAreaSqFt = 2 * (rafterLengthFt * ridgeLengthFt);
  } else {
    roofRiseFt = widthFt * pitchRatio;
    lowWallHeightFt = wallHeightFt;
    highWallHeightFt = wallHeightFt + roofRiseFt;
    peakHeightFromFloorFt = highWallHeightFt;
    rafterRunFt = widthFt + 2 * overhangFt;
    rafterLengthFt = rafterRunFt * Math.sqrt(1 + pitchRatio * pitchRatio);
    rafterStockLengthFt = getStandardBoardLength(rafterLengthFt);
    rafterMemberSize = '2x6';
    rafterPairs = Math.ceil((lengthFt * 12) / 24) + 1;
    rafterCount = rafterPairs;
    ridgeLengthFt = 0;
    ridgeStockLengthFt = 0;
    totalRoofAreaSqFt = rafterLengthFt * (lengthFt + 2 * overhangFt);
  }

  const peakHeightFromGradeFt = peakHeightFromFloorFt + foundationHeightIn / 12;
  const rafterPositionsFt = buildOnCenterStations(lengthFt, 24);
  const roofSquares = totalRoofAreaSqFt / 100;

  const foundationNote = isSlab
    ? `FOUNDATION: 4" MIN. 3,000 PSI MONOLITHIC CONCRETE SLAB ON 4" COMPACTED GRAVEL & 6-MIL VAPOR BARRIER. INSTALL SILL SEALER GASKET & 1/2"×5-1/2" WEDGE ANCHORS @ 4'-0" O.C. MAX & WITHIN 12" OF CORNERS/ENDS.`
    : hasPiers
      ? `FOUNDATION: (${skidCount}) 4×4 GROUND-CONTACT PT SKIDS (UC4A) BEARING ON (${totalPierBlocks}) PRECAST CONCRETE PIER BLOCKS SPACED MAX 4'-0" O.C. OVER COMPACTED CRUSHED GRAVEL PAD.`
      : `FOUNDATION: (${skidCount}) 4×4 GROUND-CONTACT PT SKIDS (UC4A) ON LEVEL COMPACTED 3/4" CRUSHED ROCK PAD FOR POSITIVE DRAINAGE & SKID BEARING.`;

  const floorNote = isSlab
    ? `BOTTOM WALL PLATE ON CONCRETE: USE PRESSURE-TREATED (UC3B/UC4A) SOLE PLATE OVER CLOSED-CELL SILL SEALER GASKET; CUT PLATE CLEANLY AT DOOR THRESHOLD.`
    : `FLOOR FRAMING: 2×6 #2 PT RIM & FLOOR JOISTS @ ${config.joistSpacing}" O.C. W/ (2) 16d END NAILS PER JOIST; 3/4" T&G OSB STURD-I-FLOOR GLUED & FASTENED W/ 8d RING-SHANK NAILS @ 6" EDGES / 12" FIELD.`;

  const roofNote = isGable
    ? `ROOF FRAMING: ${rafterMemberSize} #2 SPF GABLE RAFTERS @ 24" O.C. BEARING ON 2×6 RIDGE BOARD W/ BIRDSMOUTH SEAT CUTS, 2×4 COLLAR TIES @ 48" O.C. (UPPER THIRD), & SIMPSON H2.5 HURRICANE TIES AT EVERY RAFTER-TO-PLATE JOINT.`
    : `ROOF FRAMING: ${rafterMemberSize} #2 SPF SINGLE-SLOPE RAFTERS @ 24" O.C. W/ BIRDSMOUTH CUTS AT HIGH & LOW TOP PLATES & SIMPSON H2.5 HURRICANE TIES AT EVERY RAFTER BEARING POINT.`;

  const generalNotes = [
    `DESIGN BASIS & CODE COMPLIANCE: LIGHT-FRAME WOOD ACCESSORY STRUCTURE PER IRC PRESCRIPTIVE PROVISIONS (IRC CHAPTERS R3, R5, R6, R8). VERIFY LOCAL SETBACKS, ZONING, AND PERMIT THRESHOLDS PRIOR TO FABRICATION.`,
    foundationNote,
    floorNote,
    `WALL FRAMING: 2×4 #2/STUD-GRADE SPF STUDS (${studCutLengthLabel} CUT) @ ${config.studSpacing}" O.C. W/ SINGLE SOLE PLATE, DOUBLE 2×4 TOP PLATE (LAPPED AT CORNERS), AND 3-STUD CORNER ASSEMBLIES.`,
    `OPENINGS & HEADERS: ALL DOOR & WINDOW OPENINGS FRAMED W/ FULL-HEIGHT KING STUDS, JACK/TRIMMER STUDS, AND DBL 2×6 #2 SPF HEADERS (W/ 1/2" PLYWOOD SPACER ON DOOR R.O.).`,
    roofNote,
    `ENVELOPE & ROOF COVER: 7/16" OSB ROOF SHEATHING (H-CLIPS AS REQ'D), SYNTHETIC UNDERLAYMENT, STYLE-D DRIP EDGE, AND ${config.roofingMaterial.toUpperCase()}. WALL CLADDING: ${config.sidingType.toUpperCase()}; INTERIOR: ${config.interiorFinish.toUpperCase()}.`,
    config.buildModel === 'Shop-Built (Delivered via Trailer)'
      ? `DELIVERY & BRACING: ${config.buildModel.toUpperCase()} — INSTALL (4) TEMPORARY 2×4×12' DIAGONAL INTERIOR TRANSIT BRACES PRIOR TO TRAILERING & UNLOADING.`
      : `FIELD ERECTION: ${config.buildModel.toUpperCase()} — CHECK WALL PLUMB/SQUARE & BRACE DIAGONALLY DURING FRAMING UNTIL ROOF & WALL SHEATHING ARE FASTENED.`,
  ];

  return {
    widthFt,
    lengthFt,
    wallHeightFt,
    perimeterFt,
    floorAreaSqFt,
    overhangFt,
    pitchRatio,
    isSlab,
    hasPiers,
    foundationHeightIn,
    skidCount,
    skidPositionsFt,
    pierRowsAlongLength,
    totalPierBlocks,
    pierPositionsAlongLengthFt,
    slabAnchorCount,
    slabAnchorPoints,
    floorJoistCount,
    joistPositionsFt,
    subfloorSheetsCount,
    studCutLengthLabel,
    rawTotalStuds,
    finalStudsCount,
    headerBoardCount,
    hasTransitBraces,
    doorSpec,
    windowSpecs,
    isGable,
    roofRiseFt,
    lowWallHeightFt,
    highWallHeightFt,
    peakHeightFromFloorFt,
    peakHeightFromGradeFt,
    rafterRunFt,
    rafterLengthFt,
    rafterStockLengthFt,
    rafterMemberSize,
    rafterPairs,
    rafterCount,
    rafterPositionsFt,
    ridgeLengthFt,
    ridgeStockLengthFt,
    totalRoofAreaSqFt,
    roofSquares,
    generalNotes,
  };
}

/**
 * Generates an accurate open-stud framing layout along a wall length (in inches),
 * automatically placing corner packs, modular O.C. common studs, king/jack studs,
 * headers, rough sills, and top/bottom cripple studs without collisions.
 */
export function computeWallStudLayout(
  wallLengthIn: number,
  studSpacingIn: number,
  openings: WallOpeningSpec[],
): WallStudLayout {
  const studThicknessIn = 1.5;
  const cornerZoneIn = 4.5; // 3-stud corner assembly clearance on each end
  const sortedOpenings = [...openings].sort((a, b) => a.centerIn - b.centerIn);

  const openingsGeometry: OpeningFramingGeometry[] = sortedOpenings.map((op) => {
    const halfRo = op.roWidthIn / 2;
    const jackLeftIn = op.centerIn - halfRo - studThicknessIn / 2;
    const jackRightIn = op.centerIn + halfRo + studThicknessIn / 2;
    const kingLeftIn = jackLeftIn - studThicknessIn;
    const kingRightIn = jackRightIn + studThicknessIn;

    const headerBottomIn = op.sillHeightIn + op.roHeightIn;
    const headerTopIn = headerBottomIn + op.headerDepthIn;
    const sillTopIn = op.sillHeightIn;
    const sillBottomIn = op.sillHeightIn - studThicknessIn;

    const topCrippleCentersIn: number[] = [];
    const bottomCrippleCentersIn: number[] = [];

    // Place modular O.C. cripples inside the opening span
    let cursor = Math.ceil((op.centerIn - halfRo) / studSpacingIn) * studSpacingIn;
    while (cursor < op.centerIn + halfRo - 2.0) {
      if (cursor > op.centerIn - halfRo + 2.0) {
        topCrippleCentersIn.push(cursor);
        if (op.kind === 'window' && sillBottomIn > 3.0) {
          bottomCrippleCentersIn.push(cursor);
        }
      }
      cursor += studSpacingIn;
    }
    // Ensure wide double-door headers always show clean intermediate cripples even at 24" O.C.
    if (op.kind === 'door' && topCrippleCentersIn.length === 0 && op.roWidthIn >= 36) {
      topCrippleCentersIn.push(op.centerIn);
    }

    return {
      opening: op,
      kingLeftIn,
      jackLeftIn,
      jackRightIn,
      kingRightIn,
      headerBottomIn,
      headerTopIn,
      sillBottomIn,
      sillTopIn,
      topCrippleCentersIn,
      bottomCrippleCentersIn,
    };
  });

  const commonStudCentersIn: number[] = [];
  for (let pos = studSpacingIn; pos < wallLengthIn - cornerZoneIn; pos += studSpacingIn) {
    if (pos <= cornerZoneIn) continue;

    const collidesWithOpening = openingsGeometry.some((og) => {
      const leftClear = og.kingLeftIn - 2.0;
      const rightClear = og.kingRightIn + 2.0;
      return pos >= leftClear && pos <= rightClear;
    });

    if (!collidesWithOpening) {
      commonStudCentersIn.push(pos);
    }
  }

  return {
    wallLengthIn,
    studThicknessIn,
    commonStudCentersIn,
    openings: openingsGeometry,
  };
}
