import React from 'react';
import type { JobInfo, ShedConfig } from '../lib/bidStorage';
import {
  computeWallStudLayout,
  formatFeetInches,
  formatInchesToFeetInches,
  type BlueprintMetrics,
  type WallOpeningSpec,
  type WindowBlueprintSpec,
} from '../lib/blueprintGeometry';
import {
  BlueprintSheetFrame,
  CrossBox,
  DimLine,
  ElevationDatum,
  GraphicScaleBar,
  LeaderCallout,
  MONO_FONT,
  NorthArrow,
  SANS_FONT,
  SectionCutMarker,
  SlopeTriangle,
  ViewHeader,
  type BlueprintTheme,
} from './BlueprintPrimitives';

export interface BlueprintSheetProps {
  config: ShedConfig;
  jobInfo: JobInfo;
  metrics: BlueprintMetrics;
  theme: BlueprintTheme;
  idPrefix: string;
  svgRef?: React.Ref<SVGSVGElement>;
}

function getSidingPatternId(idPrefix: string, sidingType: ShedConfig['sidingType']): string {
  if (sidingType === 'OSB + Housewrap + Lap Siding') {
    return `url(#${idPrefix}siding-lap)`;
  }
  return `url(#${idPrefix}siding-vert)`;
}

function getRoofPatternId(idPrefix: string, roofingMaterial: ShedConfig['roofingMaterial']): string {
  if (roofingMaterial === 'Corrugated Metal Panels') {
    return `url(#${idPrefix}metal)`;
  }
  return `url(#${idPrefix}shingles)`;
}

function renderHexTag(
  x: number,
  y: number,
  label: string,
  theme: BlueprintTheme,
  r = 9.5,
) {
  const pts = Array.from({ length: 6 }, (_, idx) => {
    const angle = (Math.PI / 3) * idx;
    return `${x + r * Math.cos(angle)},${y + r * Math.sin(angle)}`;
  }).join(' ');

  return (
    <g>
      <polygon points={pts} fill={theme.knockout} stroke={theme.highlight} strokeWidth="1.2" />
      <text
        x={x}
        y={y + 2.5}
        fill={theme.highlight}
        fontSize="6.8"
        fontFamily={MONO_FONT}
        fontWeight="800"
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  );
}

function renderCircleTag(
  x: number,
  y: number,
  label: string,
  theme: BlueprintTheme,
  r = 8.5,
) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={theme.knockout} stroke={theme.highlight} strokeWidth="1.2" />
      <text
        x={x}
        y={y + 2.5}
        fill={theme.highlight}
        fontSize="7"
        fontFamily={MONO_FONT}
        fontWeight="800"
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  );
}

/* ========================================================================== */
/* SHEET A-1: ARCHITECTURAL FLOOR PLAN & EXTERIOR ELEVATIONS                  */
/* ========================================================================== */

export function SheetA1FloorAndElevations({
  config,
  jobInfo,
  metrics,
  theme,
  idPrefix,
  svgRef,
}: BlueprintSheetProps) {
  const { widthFt, lengthFt, wallHeightFt, overhangFt, pitchRatio, doorSpec, windowSpecs } = metrics;

  // Zone Divider
  const divX = 494;

  // --- LEFT ZONE: ARCHITECTURAL FLOOR PLAN (x=28..488, y=28..582) ---
  const planCenterX = 264;
  const planScale = Math.min(
    252 / (widthFt + 2 * overhangFt),
    268 / (lengthFt + overhangFt + 3.4),
  );
  const bw = widthFt * planScale;
  const bh = lengthFt * planScale;
  const ohPx = overhangFt * planScale;
  const wallThick = Math.max(5.5, Math.min(8.5, 0.36 * planScale));

  const contentTotalH = ohPx + bh + Math.max(ohPx, (doorSpec.leafWidthIn / 12) * planScale) + 28;
  const ohTopY = 96 + Math.max(0, (392 - contentTotalH) / 2);
  const bx = planCenterX - bw / 2;
  const by = ohTopY + ohPx;

  const doorWpx = (doorSpec.unitWidthIn / 12) * planScale;
  const leafPx = (doorSpec.leafWidthIn / 12) * planScale;
  const doorLeftX = planCenterX - doorWpx / 2;
  const doorRightX = planCenterX + doorWpx / 2;
  const frontWallY = by + bh;
  // Position section cut between window stations so bubbles never collide with window tags
  const sectionRatio =
    windowSpecs.length === 1 || windowSpecs.length === 2
      ? 0.30
      : windowSpecs.length >= 3
        ? 0.50
        : 0.42;
  const sectionY = by + bh * sectionRatio;
  const roomLabelTopY = sectionRatio >= 0.48 ? by + bh * 0.58 : by + bh * 0.54;

  const rightWindows = windowSpecs.filter((w) => w.wall === 'right');

  // --- RIGHT TOP: FRONT ELEVATION (x=504..972, y=28..300) ---
  const frontElevScale = Math.min(
    238 / (widthFt + 2 * overhangFt),
    166 / metrics.peakHeightFromGradeFt,
  );
  const fGradeY = 250;
  const fFoundH = Math.max(5.5, (metrics.foundationHeightIn / 12) * frontElevScale);
  const fFfeY = fGradeY - fFoundH;
  const fWallW = widthFt * frontElevScale;
  const fWallH = wallHeightFt * frontElevScale;
  const fPlateY = fFfeY - fWallH;
  const fCenterX = 688;
  const fWallLeft = fCenterX - fWallW / 2;
  const fWallRight = fCenterX + fWallW / 2;
  const fOhPx = overhangFt * frontElevScale;
  const fRoofRisePx = metrics.roofRiseFt * frontElevScale;
  const fPeakY = fPlateY - fRoofRisePx;
  const fTrimW = Math.max(3, 0.28 * frontElevScale);
  const fRoofThick = Math.max(4, 0.35 * frontElevScale);

  const fDoorW = (doorSpec.unitWidthIn / 12) * frontElevScale;
  const fDoorH = (doorSpec.unitHeightIn / 12) * frontElevScale;
  const fDoorX = fCenterX - fDoorW / 2;
  const fDoorY = fFfeY - fDoorH;

  // --- RIGHT BOTTOM: RIGHT SIDE ELEVATION (x=504..972, y=308..582) ---
  const sideElevScale = Math.min(
    252 / (lengthFt + 2 * overhangFt),
    164 / metrics.peakHeightFromGradeFt,
  );
  const sGradeY = 532;
  const sFoundH = Math.max(5.5, (metrics.foundationHeightIn / 12) * sideElevScale);
  const sFfeY = sGradeY - sFoundH;
  const sWallW = lengthFt * sideElevScale;
  const sWallH = wallHeightFt * sideElevScale;
  const sPlateY = sFfeY - sWallH;
  const sCenterX = 688;
  const sWallLeft = sCenterX - sWallW / 2;
  const sWallRight = sCenterX + sWallW / 2;
  const sOhPx = overhangFt * sideElevScale;
  const sRoofRisePx = metrics.roofRiseFt * sideElevScale;
  const sPeakY = sPlateY - sRoofRisePx;
  const sTrimW = Math.max(3, 0.28 * sideElevScale);

  const renderPlanWindow = (w: WindowBlueprintSpec) => {
    const winPx = (w.unitWidthIn / 12) * planScale;
    const wyCenter = by + w.centerAlongLengthFt * planScale;
    const wyTop = wyCenter - winPx / 2;
    const isRight = w.wall === 'right';
    const wx = isRight ? bx + bw - wallThick : bx;
    const tagX = isRight ? bx + bw + 20 : bx - 20;

    return (
      <g key={w.mark}>
        {/* Wall Break */}
        <rect x={wx - 0.5} y={wyTop} width={wallThick + 1} height={winPx} fill={theme.knockout} />
        {/* Outer Jambs & Sill */}
        <rect
          x={wx}
          y={wyTop}
          width={wallThick}
          height={winPx}
          fill="none"
          stroke={theme.linePrimary}
          strokeWidth="1.1"
        />
        {/* Glazing Line */}
        <line
          x1={wx + wallThick / 2}
          y1={wyTop}
          x2={wx + wallThick / 2}
          y2={wyTop + winPx}
          stroke={theme.accentAlt}
          strokeWidth="1.4"
        />
        <line
          x1={wx}
          y1={wyTop}
          x2={wx + wallThick}
          y2={wyTop}
          stroke={theme.linePrimary}
          strokeWidth="1.2"
        />
        <line
          x1={wx}
          y1={wyTop + winPx}
          x2={wx + wallThick}
          y2={wyTop + winPx}
          stroke={theme.linePrimary}
          strokeWidth="1.2"
        />
        {renderHexTag(tagX, wyCenter, w.mark, theme, 9)}
      </g>
    );
  };

  return (
    <BlueprintSheetFrame
      idPrefix={idPrefix}
      theme={theme}
      sheetNumber="A-1"
      sheetIndex={1}
      sheetTitle="FLOOR PLAN & EXTERIOR ELEVATIONS"
      config={config}
      jobInfo={jobInfo}
      svgRef={svgRef}
    >
      {/* Zone Divider */}
      <line x1={divX} y1="24" x2={divX} y2="584" stroke={theme.borderMuted} strokeWidth="1.2" />
      <line x1="502" y1="303" x2="974" y2="303" stroke={theme.borderMuted} strokeWidth="1" />

      {/* ================================================================ */}
      {/* 1. ARCHITECTURAL FLOOR PLAN                                       */}
      {/* ================================================================ */}
      <ViewHeader
        x={28}
        y={28}
        width={458}
        title="1. ARCHITECTURAL FLOOR PLAN"
        subtitle={`WALL POCHÉ, ${config.overhang}" OVERHANG, OPENINGS & SECTION CUT`}
        badge={`AREA: ${metrics.floorAreaSqFt} SQ FT`}
        theme={theme}
      />

      {/* Roof Overhang Perimeter (Dashed) */}
      <rect
        x={bx - ohPx}
        y={by - ohPx}
        width={bw + 2 * ohPx}
        height={bh + 2 * ohPx}
        fill="none"
        stroke={theme.lineMuted}
        strokeWidth="1"
        strokeDasharray="5,4"
      />

      {/* Roof Ridge / Slope Indicator */}
      {metrics.isGable ? (
        <g>
          <line
            x1={planCenterX}
            y1={by - ohPx}
            x2={planCenterX}
            y2={by + bh + ohPx}
            stroke={theme.dim}
            strokeWidth="1"
            strokeDasharray="8,4"
          />
          <rect
            x={planCenterX - 30}
            y={by + bh * 0.16 - 5}
            width="60"
            height="10"
            fill={theme.knockout}
          />
          <text
            x={planCenterX}
            y={by + bh * 0.16 + 2.5}
            fill={theme.dim}
            fontSize="6.5"
            fontFamily={MONO_FONT}
            fontWeight="700"
            textAnchor="middle"
          >
            RIDGE ({config.roofPitch}:12)
          </text>
        </g>
      ) : (
        <g>
          <line
            x1={bx + bw * 0.22}
            y1={by + bh * 0.18}
            x2={bx + bw * 0.78}
            y2={by + bh * 0.18}
            stroke={theme.dim}
            strokeWidth="1.1"
          />
          <polygon
            points={`${bx + bw * 0.78},${by + bh * 0.18 - 3} ${bx + bw * 0.78 + 6},${by + bh * 0.18} ${bx + bw * 0.78},${by + bh * 0.18 + 3}`}
            fill={theme.dim}
          />
          <text
            x={planCenterX}
            y={by + bh * 0.18 - 5}
            fill={theme.dim}
            fontSize="6.5"
            fontFamily={MONO_FONT}
            fontWeight="700"
            textAnchor="middle"
          >
            SLOPE {config.roofPitch}:12 DOWN →
          </text>
        </g>
      )}

      {/* Interior Floor Background */}
      <rect
        x={bx + wallThick}
        y={by + wallThick}
        width={bw - 2 * wallThick}
        height={bh - 2 * wallThick}
        fill={metrics.isSlab ? `url(#${idPrefix}concrete)` : theme.panelBg}
        opacity="0.55"
      />

      {/* Double-Line Wall Poché */}
      <path
        d={`
          M ${bx} ${by} H ${bx + bw} V ${by + bh} H ${bx} Z
          M ${bx + wallThick} ${by + wallThick} V ${by + bh - wallThick} H ${bx + bw - wallThick} V ${by + wallThick} Z
        `}
        fill={theme.wallPoche}
        fillRule="evenodd"
        stroke={theme.linePrimary}
        strokeWidth="1.5"
      />

      {/* Section Cut Line A / S-3 */}
      <SectionCutMarker
        x1={bx - ohPx - 4}
        x2={bx + bw + ohPx + 4}
        y={sectionY}
        sectionLetter="A"
        targetSheet="S-3"
        theme={theme}
      />

      {/* Front Entry Door D1 w/ 90° Outswing Leaf & Arc */}
      <g>
        {/* Clear wall opening */}
        <rect
          x={doorLeftX}
          y={frontWallY - wallThick - 0.5}
          width={doorWpx}
          height={wallThick + 1}
          fill={theme.knockout}
        />
        {/* Jamb Caps */}
        <line
          x1={doorLeftX}
          y1={frontWallY - wallThick}
          x2={doorLeftX}
          y2={frontWallY}
          stroke={theme.linePrimary}
          strokeWidth="1.5"
        />
        <line
          x1={doorRightX}
          y1={frontWallY - wallThick}
          x2={doorRightX}
          y2={frontWallY}
          stroke={theme.linePrimary}
          strokeWidth="1.5"
        />
        {/* Threshold line */}
        <line
          x1={doorLeftX}
          y1={frontWallY}
          x2={doorRightX}
          y2={frontWallY}
          stroke={theme.lineMuted}
          strokeWidth="0.7"
          strokeDasharray="2,2"
        />

        {doorSpec.isDouble ? (
          <g>
            {/* Left leaf open 90° outward */}
            <rect
              x={doorLeftX}
              y={frontWallY}
              width="2.5"
              height={leafPx}
              fill={theme.highlight}
              stroke={theme.linePrimary}
              strokeWidth="0.8"
            />
            <path
              d={`M ${doorLeftX} ${frontWallY + leafPx} A ${leafPx} ${leafPx} 0 0 0 ${planCenterX} ${frontWallY}`}
              fill="none"
              stroke={theme.accentAlt}
              strokeWidth="0.9"
              strokeDasharray="3,2"
            />
            {/* Right leaf open 90° outward */}
            <rect
              x={doorRightX - 2.5}
              y={frontWallY}
              width="2.5"
              height={leafPx}
              fill={theme.highlight}
              stroke={theme.linePrimary}
              strokeWidth="0.8"
            />
            <path
              d={`M ${doorRightX} ${frontWallY + leafPx} A ${leafPx} ${leafPx} 0 0 1 ${planCenterX} ${frontWallY}`}
              fill="none"
              stroke={theme.accentAlt}
              strokeWidth="0.9"
              strokeDasharray="3,2"
            />
          </g>
        ) : (
          <g>
            <rect
              x={doorLeftX}
              y={frontWallY}
              width="2.8"
              height={leafPx}
              fill={theme.highlight}
              stroke={theme.linePrimary}
              strokeWidth="0.8"
            />
            <path
              d={`M ${doorLeftX} ${frontWallY + leafPx} A ${leafPx} ${leafPx} 0 0 0 ${doorRightX} ${frontWallY}`}
              fill="none"
              stroke={theme.accentAlt}
              strokeWidth="0.9"
              strokeDasharray="3,2"
            />
          </g>
        )}

        {renderCircleTag(planCenterX, frontWallY - wallThick - 12, 'D1', theme, 8.5)}
      </g>

      {/* Side Wall Windows */}
      {windowSpecs.map(renderPlanWindow)}

      {/* Room Center Label */}
      <g>
        <rect
          x={planCenterX - 66}
          y={roomLabelTopY}
          width="132"
          height="29"
          fill={theme.knockout}
          opacity="0.88"
          rx="2"
        />
        <text
          x={planCenterX}
          y={roomLabelTopY + 9.5}
          fill={theme.textPrimary}
          fontSize="7.2"
          fontFamily={SANS_FONT}
          fontWeight="800"
          textAnchor="middle"
        >
          UTILITY / STORAGE SHED
        </text>
        <text
          x={planCenterX}
          y={roomLabelTopY + 18.5}
          fill={theme.dim}
          fontSize="7"
          fontFamily={MONO_FONT}
          fontWeight="700"
          textAnchor="middle"
        >
          {widthFt}&apos;-0&quot; × {lengthFt}&apos;-0&quot; ({metrics.floorAreaSqFt} SF)
        </text>
        <text
          x={planCenterX}
          y={roomLabelTopY + 26.5}
          fill={theme.textMuted}
          fontSize="6.2"
          fontFamily={MONO_FONT}
          textAnchor="middle"
        >
          {metrics.isSlab ? '4" CONCRETE SLAB' : '3/4" T&G OSB FLOOR'}
        </text>
      </g>

      {/* Plan Dimensions */}
      <DimLine
        orientation="horizontal"
        start={bx}
        end={bx + bw}
        linePos={by - ohPx - 18}
        anchorPos={by}
        label={`${widthFt}'-0" OVERALL`}
        theme={theme}
      />
      <DimLine
        orientation="vertical"
        start={by}
        end={by + bh}
        linePos={bx - ohPx - 42}
        anchorPos={bx}
        label={`${lengthFt}'-0" OVERALL`}
        theme={theme}
      />
      <DimLine
        orientation="horizontal"
        start={doorLeftX}
        end={doorRightX}
        linePos={frontWallY + leafPx + 18}
        anchorPos={frontWallY}
        label={`D1 R.O. ${formatInchesToFeetInches(doorSpec.roWidthIn, 1)}`}
        theme={theme}
        fontSize={7.2}
      />
      {rightWindows.length > 0 && (
        <DimLine
          orientation="vertical"
          start={by}
          end={by + rightWindows[0].centerAlongLengthFt * planScale}
          linePos={bx + bw + ohPx + 36}
          anchorPos={by}
          label={`${formatFeetInches(rightWindows[0].centerAlongLengthFt)} CL`}
          theme={theme}
          fontSize={7}
        />
      )}

      {/* Bottom Plan Legend, North Arrow & Scale Bar */}
      <g>
        <line x1="28" y1="518" x2="484" y2="518" stroke={theme.borderMuted} strokeWidth="0.9" />
        <NorthArrow x={48} y={550} theme={theme} />
        <GraphicScaleBar x={74} y={544} pxPerFt={planScale} theme={theme} />

        {/* Legend Box */}
        <rect
          x="248"
          y="526"
          width="236"
          height="52"
          fill={theme.panelBg}
          stroke={theme.borderMuted}
          strokeWidth="0.9"
          rx="2"
        />
        <text x="256" y="537" fill={theme.titleAccent} fontSize="6.8" fontFamily={MONO_FONT} fontWeight="800">
          PLAN SYMBOLS &amp; TAGS
        </text>
        <rect x="256" y="544" width="12" height="6" fill={theme.wallPoche} stroke={theme.linePrimary} strokeWidth="0.8" />
        <text x="273" y="549" fill={theme.textSecondary} fontSize="6.4" fontFamily={MONO_FONT}>
          2x4 FRAMED WALL
        </text>
        <line x1="256" y1="560" x2="268" y2="560" stroke={theme.lineMuted} strokeWidth="1" strokeDasharray="3,2" />
        <text x="273" y="563" fill={theme.textSecondary} fontSize="6.4" fontFamily={MONO_FONT}>
          {config.overhang}&quot; ROOF OVERHANG
        </text>
        <circle cx="378" cy="547" r="5" fill={theme.knockout} stroke={theme.highlight} strokeWidth="1" />
        <text x="378" y="549" fill={theme.highlight} fontSize="5.2" fontFamily={MONO_FONT} fontWeight="800" textAnchor="middle">
          D1
        </text>
        <text x="387" y="549" fill={theme.textSecondary} fontSize="6.4" fontFamily={MONO_FONT}>
          DOOR SCHEDULE TAG
        </text>
        <polygon
          points="383,560 380.5,564.3 375.5,564.3 373,560 375.5,555.7 380.5,555.7"
          fill={theme.knockout}
          stroke={theme.highlight}
          strokeWidth="1"
        />
        <text x="387" y="563" fill={theme.textSecondary} fontSize="6.4" fontFamily={MONO_FONT}>
          WINDOW TAG ({config.windowCount} EA)
        </text>
        <text x="256" y="573" fill={theme.textMuted} fontSize="6" fontFamily={MONO_FONT}>
          SECTION CUT A / S-3 INDICATES FULL CROSS-SECTION
        </text>
      </g>

      {/* ================================================================ */}
      {/* 2. FRONT ELEVATION                                                */}
      {/* ================================================================ */}
      <ViewHeader
        x={504}
        y={28}
        width={468}
        title="2. FRONT ELEVATION (DOOR ENTRY)"
        subtitle={`${config.sidingType.toUpperCase()} · ${doorSpec.label.toUpperCase()}`}
        badge={`PEAK: ${formatFeetInches(metrics.peakHeightFromGradeFt)}`}
        theme={theme}
      />

      {/* Grade & Gravel Strip */}
      <rect x="526" y={fGradeY} width="322" height="10" fill={`url(#${idPrefix}earth)`} />
      <line x1="522" y1={fGradeY} x2="852" y2={fGradeY} stroke={theme.linePrimary} strokeWidth="1.4" />

      {/* Front Foundation */}
      {metrics.isSlab ? (
        <rect
          x={fWallLeft - 4}
          y={fFfeY}
          width={fWallW + 8}
          height={fFoundH}
          fill={`url(#${idPrefix}concrete)`}
          stroke={theme.linePrimary}
          strokeWidth="1.2"
        />
      ) : (
        <g>
          {/* Pier Blocks & Skids */}
          {metrics.skidPositionsFt.map((skidX, idx) => {
            const sx = fWallLeft + skidX * frontElevScale;
            const skidSize = Math.max(4.5, 0.34 * frontElevScale);
            const joistRimH = Math.max(5, (6.25 / 12) * frontElevScale);
            const skidTopY = fFfeY + joistRimH;
            return (
              <g key={idx}>
                {metrics.hasPiers && (
                  <polygon
                    points={`${sx - skidSize * 1.1},${fGradeY} ${sx + skidSize * 1.1},${fGradeY} ${sx + skidSize * 0.75},${skidTopY + skidSize} ${sx - skidSize * 0.75},${skidTopY + skidSize}`}
                    fill={`url(#${idPrefix}concrete)`}
                    stroke={theme.lineSecondary}
                    strokeWidth="1"
                  />
                )}
                <CrossBox
                  x={sx - skidSize / 2}
                  y={skidTopY}
                  width={skidSize}
                  height={skidSize}
                  theme={theme}
                  strokeWidth={1}
                />
              </g>
            );
          })}
          {/* Rim Joist + Subfloor Band */}
          <rect
            x={fWallLeft}
            y={fFfeY}
            width={fWallW}
            height={Math.max(5, (6.25 / 12) * frontElevScale)}
            fill={theme.woodFill}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Front Wall & Siding */}
      <rect
        x={fWallLeft}
        y={fPlateY}
        width={fWallW}
        height={fWallH}
        fill={getSidingPatternId(idPrefix, config.sidingType)}
        stroke={theme.linePrimary}
        strokeWidth="1.4"
      />
      {/* 1x4 Corner Trim */}
      <rect
        x={fWallLeft}
        y={fPlateY}
        width={fTrimW}
        height={fWallH}
        fill={theme.panelBg}
        stroke={theme.lineSecondary}
        strokeWidth="0.9"
      />
      <rect
        x={fWallRight - fTrimW}
        y={fPlateY}
        width={fTrimW}
        height={fWallH}
        fill={theme.panelBg}
        stroke={theme.lineSecondary}
        strokeWidth="0.9"
      />

      {/* Gable End or Lean-To Roof */}
      {metrics.isGable ? (
        <g>
          {/* Gable Wall Triangle */}
          <polygon
            points={`${fWallLeft},${fPlateY} ${fCenterX},${fPeakY} ${fWallRight},${fPlateY}`}
            fill={getSidingPatternId(idPrefix, config.sidingType)}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
          {/* Gable Fascia / Rake Roof Profile */}
          <polygon
            points={`${fWallLeft - fOhPx},${fPlateY + 2} ${fCenterX},${fPeakY - fRoofThick} ${fWallRight + fOhPx},${fPlateY + 2} ${fWallRight + fOhPx},${fPlateY + fRoofThick + 2} ${fCenterX},${fPeakY + 2} ${fWallLeft - fOhPx},${fPlateY + fRoofThick + 2}`}
            fill={theme.panelBg}
            stroke={theme.linePrimary}
            strokeWidth="1.5"
          />
          {/* Gable Louver Vent */}
          {config.ventilation === 'Gable Louvers (Pair)' && fRoofRisePx >= 16 && (
            <g>
              {(() => {
                const vSize = Math.min(16, Math.max(9, fRoofRisePx * 0.42));
                const vx = fCenterX - vSize / 2;
                const vy = fPeakY + fRoofRisePx * 0.42;
                return (
                  <g>
                    <rect
                      x={vx}
                      y={vy}
                      width={vSize}
                      height={vSize}
                      fill={theme.knockout}
                      stroke={theme.highlight}
                      strokeWidth="1.1"
                    />
                    <line x1={vx + 2} y1={vy + vSize * 0.33} x2={vx + vSize - 2} y2={vy + vSize * 0.33} stroke={theme.highlight} strokeWidth="0.8" />
                    <line x1={vx + 2} y1={vy + vSize * 0.66} x2={vx + vSize - 2} y2={vy + vSize * 0.66} stroke={theme.highlight} strokeWidth="0.8" />
                  </g>
                );
              })()}
            </g>
          )}
          <SlopeTriangle
            x={fCenterX + fWallW * 0.12}
            y={fPeakY - 6}
            pitch={config.roofPitch}
            direction="right"
            size={22}
            theme={theme}
          />
        </g>
      ) : (
        <g>
          {/* Lean-To High Wall Extension (Left = High, Right = Low) */}
          <polygon
            points={`${fWallLeft},${fPlateY} ${fWallLeft},${fPeakY} ${fWallRight},${fPlateY}`}
            fill={getSidingPatternId(idPrefix, config.sidingType)}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
          <rect
            x={fWallLeft}
            y={fPeakY}
            width={fTrimW}
            height={fRoofRisePx}
            fill={theme.panelBg}
            stroke={theme.lineSecondary}
            strokeWidth="0.9"
          />
          {/* Sloped Roof Overhang Fascia */}
          <polygon
            points={`${fWallLeft - fOhPx},${fPeakY - fOhPx * pitchRatio - fRoofThick} ${fWallRight + fOhPx},${fPlateY + fOhPx * pitchRatio - fRoofThick} ${fWallRight + fOhPx},${fPlateY + fOhPx * pitchRatio + 2} ${fWallLeft - fOhPx},${fPeakY - fOhPx * pitchRatio + 2}`}
            fill={theme.panelBg}
            stroke={theme.linePrimary}
            strokeWidth="1.5"
          />
          <SlopeTriangle
            x={fCenterX - 10}
            y={fPeakY + fRoofRisePx * 0.25 - 10}
            pitch={config.roofPitch}
            direction="right"
            size={24}
            theme={theme}
          />
        </g>
      )}

      {/* Front Door Elevation */}
      <g>
        <rect
          x={fDoorX - 2}
          y={fDoorY - 2}
          width={fDoorW + 4}
          height={fDoorH + 2}
          fill={theme.panelBg}
          stroke={theme.lineSecondary}
          strokeWidth="0.9"
        />
        <rect
          x={fDoorX}
          y={fDoorY}
          width={fDoorW}
          height={fDoorH}
          fill={theme.knockout}
          stroke={theme.linePrimary}
          strokeWidth="1.3"
        />
        {doorSpec.isDouble ? (
          <g>
            {/* Center seam */}
            <line x1={fCenterX} y1={fDoorY} x2={fCenterX} y2={fFfeY} stroke={theme.linePrimary} strokeWidth="1.2" />
            {/* Z-buck shop-built trim hints */}
            <line x1={fDoorX + 2} y1={fDoorY + 4} x2={fCenterX - 2} y2={fFfeY - 4} stroke={theme.lineMuted} strokeWidth="0.7" strokeDasharray="3,2" />
            <line x1={fDoorX + 2} y1={fFfeY - 4} x2={fCenterX - 2} y2={fDoorY + 4} stroke={theme.lineMuted} strokeWidth="0.7" strokeDasharray="3,2" />
            <line x1={fCenterX + 2} y1={fDoorY + 4} x2={fDoorX + fDoorW - 2} y2={fFfeY - 4} stroke={theme.lineMuted} strokeWidth="0.7" strokeDasharray="3,2" />
            <line x1={fCenterX + 2} y1={fFfeY - 4} x2={fDoorX + fDoorW - 2} y2={fDoorY + 4} stroke={theme.lineMuted} strokeWidth="0.7" strokeDasharray="3,2" />
            {/* T-Hinges */}
            {[0.14, 0.5, 0.86].map((r) => {
              const hy = fDoorY + fDoorH * r;
              return (
                <g key={r}>
                  <line x1={fDoorX} y1={hy} x2={fDoorX + 7} y2={hy} stroke={theme.highlight} strokeWidth="1.6" />
                  <line x1={fDoorX + fDoorW - 7} y1={hy} x2={fDoorX + fDoorW} y2={hy} stroke={theme.highlight} strokeWidth="1.6" />
                </g>
              );
            })}
            <circle cx={fCenterX - 3.5} cy={fDoorY + fDoorH * 0.52} r="1.5" fill={theme.highlight} />
          </g>
        ) : (
          <g>
            {/* Architectural dashed swing lines in elevation */}
            <polyline
              points={`${fDoorX},${fDoorY} ${fDoorX + fDoorW},${fDoorY + fDoorH / 2} ${fDoorX},${fFfeY}`}
              fill="none"
              stroke={theme.accentAlt}
              strokeWidth="0.8"
              strokeDasharray="3,2"
            />
            <circle cx={fDoorX + fDoorW - 5} cy={fDoorY + fDoorH * 0.52} r="1.8" fill={theme.highlight} />
          </g>
        )}
        {renderCircleTag(fCenterX, fDoorY + fDoorH * 0.28, 'D1', theme, 7.5)}
      </g>

      {/* Front Elevation Dimensions & Datums */}
      <DimLine
        orientation="horizontal"
        start={fWallLeft}
        end={fWallRight}
        linePos={274}
        anchorPos={fGradeY}
        label={`${widthFt}'-0" WIDTH`}
        theme={theme}
        fontSize={7.5}
      />
      <DimLine
        orientation="vertical"
        start={fPlateY}
        end={fFfeY}
        linePos={fWallLeft - fOhPx - 18}
        anchorPos={fWallLeft}
        label={`${wallHeightFt}'-0"`}
        theme={theme}
        fontSize={7.2}
      />

      <ElevationDatum
        xStart={metrics.isGable ? fCenterX : fWallLeft}
        xTarget={856}
        y={fPeakY}
        label="ROOF PEAK"
        elevationText={`+${formatFeetInches(metrics.peakHeightFromGradeFt)}`}
        theme={theme}
      />
      <ElevationDatum
        xStart={fWallRight}
        xTarget={856}
        y={fPlateY}
        label="T.O. PLATE"
        elevationText={`+${formatFeetInches(wallHeightFt + metrics.foundationHeightIn / 12)}`}
        theme={theme}
      />
      {fGradeY - fFfeY >= 15 ? (
        <>
          <ElevationDatum
            xStart={fWallRight}
            xTarget={856}
            y={fFfeY - 3}
            label="F.F.E."
            elevationText={`+${formatInchesToFeetInches(metrics.foundationHeightIn)}`}
            theme={theme}
          />
          <ElevationDatum
            xStart={fWallRight + 10}
            xTarget={856}
            y={fGradeY + 3}
            label="GRADE"
            elevationText={`0'-0"`}
            theme={theme}
          />
        </>
      ) : (
        <ElevationDatum
          xStart={fWallRight + 4}
          xTarget={856}
          y={fFfeY}
          label={metrics.isSlab ? 'SLAB / GRADE' : 'F.F.E. / GRADE'}
          elevationText={`+${formatInchesToFeetInches(metrics.foundationHeightIn)} / 0'-0"`}
          theme={theme}
        />
      )}

      {/* ================================================================ */}
      {/* 3. RIGHT SIDE ELEVATION                                           */}
      {/* ================================================================ */}
      <ViewHeader
        x={504}
        y={308}
        width={468}
        title="3. RIGHT SIDE ELEVATION (EAVE SIDE)"
        subtitle={`${config.roofingMaterial.toUpperCase()} · ${config.ventilation.toUpperCase()}`}
        badge={`LENGTH: ${lengthFt}'-0"`}
        theme={theme}
      />

      {/* Grade Strip */}
      <rect x="526" y={sGradeY} width="322" height="10" fill={`url(#${idPrefix}earth)`} />
      <line x1="522" y1={sGradeY} x2="852" y2={sGradeY} stroke={theme.linePrimary} strokeWidth="1.4" />

      {/* Side Foundation */}
      {metrics.isSlab ? (
        <rect
          x={sWallLeft - 4}
          y={sFfeY}
          width={sWallW + 8}
          height={sFoundH}
          fill={`url(#${idPrefix}concrete)`}
          stroke={theme.linePrimary}
          strokeWidth="1.2"
        />
      ) : (
        <g>
          {/* Pier Blocks @ 4'-0" O.C. */}
          {metrics.hasPiers &&
            metrics.pierPositionsAlongLengthFt.map((pFt, idx) => {
              const px = sWallLeft + pFt * sideElevScale;
              const pw = Math.max(6, 0.7 * sideElevScale);
              const ph = Math.max(4, (8 / 12) * sideElevScale);
              return (
                <polygon
                  key={idx}
                  points={`${px - pw / 2},${sGradeY} ${px + pw / 2},${sGradeY} ${px + pw * 0.35},${sGradeY - ph} ${px - pw * 0.35},${sGradeY - ph}`}
                  fill={`url(#${idPrefix}concrete)`}
                  stroke={theme.lineSecondary}
                  strokeWidth="0.9"
                />
              );
            })}
          {/* Continuous Skid & Rim Band */}
          <rect
            x={sWallLeft}
            y={sFfeY + Math.max(4, (6.25 / 12) * sideElevScale)}
            width={sWallW}
            height={Math.max(3.5, (3.5 / 12) * sideElevScale)}
            fill={theme.framingFill}
            stroke={theme.lineSecondary}
            strokeWidth="1"
          />
          <rect
            x={sWallLeft}
            y={sFfeY}
            width={sWallW}
            height={Math.max(4.5, (6.25 / 12) * sideElevScale)}
            fill={theme.woodFill}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Side Wall & Siding */}
      <rect
        x={sWallLeft}
        y={sPlateY}
        width={sWallW}
        height={sWallH}
        fill={getSidingPatternId(idPrefix, config.sidingType)}
        stroke={theme.linePrimary}
        strokeWidth="1.4"
      />
      <rect
        x={sWallLeft}
        y={sPlateY}
        width={sTrimW}
        height={sWallH}
        fill={theme.panelBg}
        stroke={theme.lineSecondary}
        strokeWidth="0.9"
      />
      <rect
        x={sWallRight - sTrimW}
        y={sPlateY}
        width={sTrimW}
        height={sWallH}
        fill={theme.panelBg}
        stroke={theme.lineSecondary}
        strokeWidth="0.9"
      />

      {/* Right-Wall Windows */}
      {rightWindows.map((w) => {
        const winW = (w.unitWidthIn / 12) * sideElevScale;
        const winH = (w.unitHeightIn / 12) * sideElevScale;
        const wx = sWallRight - w.centerAlongLengthFt * sideElevScale - winW / 2;
        const wy = sFfeY - ((w.sillHeightIn + w.unitHeightIn) / 12) * sideElevScale;

        return (
          <g key={w.mark}>
            <rect
              x={wx - 2}
              y={wy - 2}
              width={winW + 4}
              height={winH + 4}
              fill={theme.panelBg}
              stroke={theme.lineSecondary}
              strokeWidth="0.9"
            />
            <rect
              x={wx}
              y={wy}
              width={winW}
              height={winH}
              fill={theme.knockout}
              stroke={theme.linePrimary}
              strokeWidth="1.2"
            />
            {/* Single-hung meeting rail & sill */}
            <line
              x1={wx}
              y1={wy + winH / 2}
              x2={wx + winW}
              y2={wy + winH / 2}
              stroke={theme.linePrimary}
              strokeWidth="1.1"
            />
            <line
              x1={wx + winW * 0.25}
              y1={wy + winH * 0.35}
              x2={wx + winW * 0.45}
              y2={wy + winH * 0.15}
              stroke={theme.accentAlt}
              strokeWidth="0.7"
            />
            <line
              x1={wx - 3}
              y1={wy + winH + 2}
              x2={wx + winW + 3}
              y2={wy + winH + 2}
              stroke={theme.linePrimary}
              strokeWidth="1.4"
            />
            {renderHexTag(wx + winW / 2, wy + winH + 14, w.mark, theme, 7.5)}
          </g>
        );
      })}

      {/* Roof Slope Plane */}
      <rect
        x={sWallLeft - sOhPx}
        y={sPeakY}
        width={sWallW + 2 * sOhPx}
        height={Math.max(8, sRoofRisePx)}
        fill={getRoofPatternId(idPrefix, config.roofingMaterial)}
        stroke={theme.linePrimary}
        strokeWidth="1.5"
      />
      {/* Eave Fascia Band */}
      <rect
        x={sWallLeft - sOhPx}
        y={sPlateY - 3}
        width={sWallW + 2 * sOhPx}
        height="5.5"
        fill={theme.panelBg}
        stroke={theme.linePrimary}
        strokeWidth="1.2"
      />
      {/* Ridge Vent Strip (when selected) */}
      {config.ventilation === 'Ridge Vent' && (
        <g>
          <rect
            x={sWallLeft}
            y={sPeakY - 3.5}
            width={sWallW}
            height="3.5"
            fill={theme.highlight}
            stroke={theme.linePrimary}
            strokeWidth="0.8"
          />
          <text
            x={sCenterX}
            y={sPeakY - 6}
            fill={theme.highlight}
            fontSize="6.5"
            fontFamily={MONO_FONT}
            fontWeight="700"
            textAnchor="middle"
          >
            CONTINUOUS RIDGE VENT
          </text>
        </g>
      )}

      {/* Side Elevation Dimension & Datums */}
      <DimLine
        orientation="horizontal"
        start={sWallLeft}
        end={sWallRight}
        linePos={558}
        anchorPos={sGradeY}
        label={`${lengthFt}'-0" LENGTH`}
        theme={theme}
        fontSize={7.5}
      />

      <ElevationDatum
        xStart={sWallRight + sOhPx}
        xTarget={856}
        y={sPeakY}
        label="RIDGE / PEAK"
        elevationText={`+${formatFeetInches(metrics.peakHeightFromGradeFt)}`}
        theme={theme}
      />
      <ElevationDatum
        xStart={sWallRight + sOhPx}
        xTarget={856}
        y={sPlateY}
        label="EAVE / PLATE"
        elevationText={`+${formatFeetInches(wallHeightFt + metrics.foundationHeightIn / 12)}`}
        theme={theme}
      />
      <ElevationDatum
        xStart={sWallRight + 4}
        xTarget={856}
        y={sGradeY}
        label="GRADE"
        elevationText={`0'-0"`}
        theme={theme}
      />
    </BlueprintSheetFrame>
  );
}

/* ========================================================================== */
/* SHEET S-1: FOUNDATION & FLOOR FRAMING PLAN                                 */
/* ========================================================================== */

export function SheetS1FoundationAndFloor({
  config,
  jobInfo,
  metrics,
  theme,
  idPrefix,
  svgRef,
}: BlueprintSheetProps) {
  const { widthFt, lengthFt, isSlab, hasPiers } = metrics;

  // --- LEFT ZONE: FOUNDATION & FLOOR FRAMING PLAN (x=28..582, y=28..582) ---
  const planCenterX = 266;
  const planCenterY = 304;
  const s1Scale = Math.min(256 / widthFt, 336 / lengthFt);
  const bw = widthFt * s1Scale;
  const bh = lengthFt * s1Scale;
  const bx = planCenterX - bw / 2;
  const by = planCenterY - bh / 2;

  const skidWpx = Math.max(6, (3.5 / 12) * s1Scale);
  const rimThickPx = Math.max(3.5, (1.5 / 12) * s1Scale);
  const pierBoxSize = Math.max(10, 0.72 * s1Scale);

  // Detail 1 Fixed Right Callout Shelf Coordinates (y = 95..305, well spaced)
  const detailShelves = isSlab
    ? [
        {
          y: 95,
          tx: 668,
          ty: 112,
          ex: 794,
          label: '2x4 WALL STUD & PT SOLE PLATE',
          sublabel: 'FASTENED TO SLAB W/ WEDGE ANCHORS',
        },
        {
          y: 136,
          tx: 650,
          ty: 184,
          ex: 794,
          label: 'CLOSED-CELL SILL SEALER GASKET',
          sublabel: '5.5" POLYETHYLENE CAPILLARY BARRIER',
        },
        {
          y: 177,
          tx: 678,
          ty: 172,
          ex: 794,
          label: '1/2"×5-1/2" WEDGE ANCHOR BOLT',
          sublabel: '@ 4\'-0" O.C. MAX + CORNERS (2" WASHER)',
        },
        {
          y: 218,
          tx: 725,
          ty: 215,
          ex: 794,
          label: '4" CONCRETE SLAB (3,000 PSI)',
          sublabel: 'MONOLITHIC W/ 12"W × 8"D EDGE FOOTING',
        },
        {
          y: 259,
          tx: 735,
          ty: 244,
          ex: 794,
          label: '6-MIL POLY VAPOR BARRIER',
          sublabel: 'CONTINUOUS OVER COMPACTED SUB-BASE',
        },
        {
          y: 300,
          tx: 720,
          ty: 280,
          ex: 794,
          label: '4" COMPACTED CRUSHED GRAVEL',
          sublabel: 'OVER UNDISTURBED / COMPACTED GRADE',
        },
      ]
    : [
        {
          y: 95,
          tx: 672,
          ty: 114,
          ex: 794,
          label: '2x4 WALL STUD & SOLE PLATE',
          sublabel: '16d NAILS INTO RIM & SUBFLOOR DECK',
        },
        {
          y: 136,
          tx: 728,
          ty: 158,
          ex: 794,
          label: '3/4" T&G OSB STURD-I-FLOOR',
          sublabel: 'GLUED + 8d RING-SHANK @ 6"/12" O.C.',
        },
        {
          y: 177,
          tx: 696,
          ty: 186,
          ex: 794,
          label: `2x6 #2 PT RIM & FLOOR JOISTS`,
          sublabel: `SPACED @ ${config.joistSpacing}" O.C. W/ (2) 16d ENDS`,
        },
        {
          y: 218,
          tx: 685,
          ty: 235,
          ex: 794,
          label: '4x4 GROUND-CONTACT PT SKID',
          sublabel: `UC4A RUNNER (${metrics.skidCount} CONTINUOUS SKIDS)`,
        },
        {
          y: 259,
          tx: 695,
          ty: hasPiers ? 276 : 254,
          ex: 794,
          label: hasPiers ? 'PRECAST CONCRETE PIER BLOCK' : 'LEVEL SKID BEARING ZONE',
          sublabel: hasPiers
            ? `4-WAY NOTCH @ ~4'-0" O.C. (${metrics.totalPierBlocks} EA)`
            : 'POSITIVE SURFACE DRAINAGE AWAY FROM SHED',
        },
        {
          y: 300,
          tx: 720,
          ty: 308,
          ex: 794,
          label: 'COMPACTED CRUSHED ROCK PAD',
          sublabel: '4"–6" 3/4" DRAIN ROCK OVER LEVEL GRADE',
        },
      ];

  return (
    <BlueprintSheetFrame
      idPrefix={idPrefix}
      theme={theme}
      sheetNumber="S-1"
      sheetIndex={2}
      sheetTitle="FOUNDATION & FLOOR FRAMING PLAN"
      config={config}
      jobInfo={jobInfo}
      svgRef={svgRef}
    >
      {/* Zone Divider */}
      <line x1="588" y1="24" x2="588" y2="584" stroke={theme.borderMuted} strokeWidth="1.2" />
      <line x1="594" y1="358" x2="974" y2="358" stroke={theme.borderMuted} strokeWidth="1" />

      {/* ================================================================ */}
      {/* 1. FOUNDATION & FLOOR FRAMING PLAN                               */}
      {/* ================================================================ */}
      <ViewHeader
        x={28}
        y={28}
        width={554}
        title="1. FOUNDATION & FLOOR FRAMING PLAN"
        subtitle={
          isSlab
            ? `MONOLITHIC 4" CONCRETE SLAB · ${metrics.slabAnchorCount} WEDGE ANCHORS @ 4'-0" O.C.`
            : `${metrics.skidCount}× 4x4 PT SKIDS · ${metrics.floorJoistCount}× 2x6 PT JOISTS @ ${config.joistSpacing}" O.C.`
        }
        badge={isSlab ? 'SLAB ON GRADE' : hasPiers ? 'PIER & SKID FLOOR' : 'SKID FLOOR'}
        theme={theme}
      />

      {isSlab ? (
        <g>
          {/* Monolithic Concrete Slab */}
          <rect
            x={bx}
            y={by}
            width={bw}
            height={bh}
            fill={`url(#${idPrefix}concrete)`}
            stroke={theme.linePrimary}
            strokeWidth="2"
          />
          {/* Thickened Edge Footing Dashed Line */}
          <rect
            x={bx + 14}
            y={by + 14}
            width={bw - 28}
            height={bh - 28}
            fill="none"
            stroke={theme.dim}
            strokeWidth="1"
            strokeDasharray="6,4"
          />
          {/* Sill Sealer Perimeter Line */}
          <rect
            x={bx + 4}
            y={by + 4}
            width={bw - 8}
            height={bh - 8}
            fill="none"
            stroke={theme.highlight}
            strokeWidth="1.2"
          />
          {/* Slab Reinforcement Grid Symbol */}
          <line
            x1={bx + 26}
            y1={by + 26}
            x2={bx + bw - 26}
            y2={by + bh - 26}
            stroke={theme.lineMuted}
            strokeWidth="0.9"
            strokeDasharray="10,4,2,4"
          />
          <rect
            x={planCenterX - 78}
            y={planCenterY - 22}
            width="156"
            height="44"
            fill={theme.knockout}
            stroke={theme.borderMuted}
            strokeWidth="1"
            rx="2"
          />
          <text
            x={planCenterX}
            y={planCenterY - 6}
            fill={theme.textPrimary}
            fontSize="7.5"
            fontFamily={MONO_FONT}
            fontWeight="800"
            textAnchor="middle"
          >
            4&quot; CONCRETE SLAB (3,000 PSI)
          </text>
          <text
            x={planCenterX}
            y={planCenterY + 5}
            fill={theme.dim}
            fontSize="6.8"
            fontFamily={MONO_FONT}
            textAnchor="middle"
          >
            12&quot;W × 8&quot;D THICKENED EDGE FOOTING
          </text>
          <text
            x={planCenterX}
            y={planCenterY + 15}
            fill={theme.highlight}
            fontSize="6.5"
            fontFamily={MONO_FONT}
            fontWeight="700"
            textAnchor="middle"
          >
            6×6 W1.4×W1.4 WWF / 6-MIL VAPOR BARRIER
          </text>

          {/* Anchor Bolts */}
          {metrics.slabAnchorPoints.map((pt, idx) => (
            <g key={idx}>
              <circle
                cx={bx + pt.xFt * s1Scale}
                cy={by + pt.yFt * s1Scale}
                r="3.2"
                fill={theme.knockout}
                stroke={theme.highlight}
                strokeWidth="1.2"
              />
              <circle cx={bx + pt.xFt * s1Scale} cy={by + pt.yFt * s1Scale} r="1" fill={theme.highlight} />
            </g>
          ))}

          <LeaderCallout
            targetX={bx + bw - 0.25 * s1Scale}
            targetY={by + 0.75 * s1Scale}
            elbowX={bx + bw + 18}
            elbowY={by + 24}
            labelX={bx + bw + 26}
            label={'1/2" WEDGE ANCHORS'}
            sublabel={`@ 4'-0" O.C. (${metrics.slabAnchorCount} EA)`}
            theme={theme}
          />
        </g>
      ) : (
        <g>
          {/* Pier Blocks (beneath skids) */}
          {hasPiers &&
            metrics.skidPositionsFt.map((skidX, sIdx) =>
              metrics.pierPositionsAlongLengthFt.map((pierY, pIdx) => {
                const px = bx + skidX * s1Scale;
                const py = by + pierY * s1Scale;
                return (
                  <g key={`pier-${sIdx}-${pIdx}`}>
                    <rect
                      x={px - pierBoxSize / 2}
                      y={py - pierBoxSize / 2}
                      width={pierBoxSize}
                      height={pierBoxSize}
                      fill={`url(#${idPrefix}concrete)`}
                      stroke={theme.dim}
                      strokeWidth="1"
                      rx="1"
                    />
                    <line
                      x1={px - pierBoxSize / 2 + 2}
                      y1={py}
                      x2={px + pierBoxSize / 2 - 2}
                      y2={py}
                      stroke={theme.lineMuted}
                      strokeWidth="0.6"
                    />
                  </g>
                );
              }),
            )}

          {/* 4x4 PT Skids (Runners along Length) */}
          {metrics.skidPositionsFt.map((skidX, idx) => {
            const sx = bx + skidX * s1Scale - skidWpx / 2;
            return (
              <g key={`skid-${idx}`}>
                <rect
                  x={sx}
                  y={by - 3}
                  width={skidWpx}
                  height={bh + 6}
                  fill={theme.woodFill}
                  stroke={theme.highlight}
                  strokeWidth="1.2"
                  strokeDasharray="4,2"
                />
              </g>
            );
          })}

          {/* Staggered 4'x8' OSB Subfloor Sheathing Joint Pattern */}
          {(() => {
            const sheetW = 4 * s1Scale;
            const sheetH = 8 * s1Scale;
            const lines: React.ReactNode[] = [];
            for (let yOff = sheetH; yOff < bh - 2; yOff += sheetH) {
              lines.push(
                <line
                  key={`osb-h-${yOff}`}
                  x1={bx}
                  y1={by + yOff}
                  x2={bx + bw}
                  y2={by + yOff}
                  stroke={theme.lineMuted}
                  strokeWidth="0.7"
                  strokeDasharray="2,3"
                />,
              );
            }
            for (let xOff = sheetW; xOff < bw - 2; xOff += sheetW) {
              lines.push(
                <line
                  key={`osb-v-${xOff}`}
                  x1={bx + xOff}
                  y1={by}
                  x2={bx + xOff}
                  y2={by + bh}
                  stroke={theme.lineMuted}
                  strokeWidth="0.7"
                  strokeDasharray="2,3"
                />,
              );
            }
            return lines;
          })()}

          {/* Outer 2x6 PT Rim Joists (Band Perimeter) */}
          <rect
            x={bx}
            y={by}
            width={bw}
            height={bh}
            fill="none"
            stroke={theme.linePrimary}
            strokeWidth="2.2"
          />

          {/* 2x6 PT Floor Joists */}
          {metrics.joistPositionsFt.map((jFt, idx) => {
            const jy = by + jFt * s1Scale;
            const isEndBand = idx === 0 || idx === metrics.joistPositionsFt.length - 1;
            return (
              <rect
                key={`joist-${idx}`}
                x={bx}
                y={jy - rimThickPx / 2}
                width={bw}
                height={rimThickPx}
                fill={isEndBand ? theme.framingFill : theme.panelBg}
                stroke={theme.linePrimary}
                strokeWidth={isEndBand ? '1.2' : '0.9'}
                opacity={isEndBand ? 1 : 0.9}
              />
            );
          })}

          {/* Joist Span Direction Arrow */}
          <g>
            <rect
              x={planCenterX - 78}
              y={planCenterY - 17}
              width="156"
              height="34"
              fill={theme.knockout}
              stroke={theme.borderMuted}
              strokeWidth="1"
              rx="2"
            />
            <line
              x1={planCenterX - 66}
              y1={planCenterY - 5}
              x2={planCenterX + 66}
              y2={planCenterY - 5}
              stroke={theme.dim}
              strokeWidth="1.2"
            />
            <polygon
              points={`${planCenterX - 66},${planCenterY - 8} ${planCenterX - 72},${planCenterY - 5} ${planCenterX - 66},${planCenterY - 2}`}
              fill={theme.dim}
            />
            <polygon
              points={`${planCenterX + 66},${planCenterY - 8} ${planCenterX + 72},${planCenterY - 5} ${planCenterX + 66},${planCenterY - 2}`}
              fill={theme.dim}
            />
            <text
              x={planCenterX}
              y={planCenterY + 5}
              fill={theme.textPrimary}
              fontSize="7"
              fontFamily={MONO_FONT}
              fontWeight="800"
              textAnchor="middle"
            >
              2x6 PT JOISTS @ {config.joistSpacing}&quot; O.C. ({metrics.floorJoistCount} EA)
            </text>
            <text
              x={planCenterX}
              y={planCenterY + 14}
              fill={theme.highlight}
              fontSize="6.4"
              fontFamily={MONO_FONT}
              fontWeight="700"
              textAnchor="middle"
            >
              3/4&quot; T&amp;G OSB ({metrics.subfloorSheetsCount} SHTS)
            </text>
          </g>

          {/* Skid Centerline Dimension Chain at Top */}
          {metrics.skidPositionsFt.slice(0, -1).map((pos, idx) => {
            const nextPos = metrics.skidPositionsFt[idx + 1];
            return (
              <DimLine
                key={`skid-dim-${idx}`}
                orientation="horizontal"
                start={bx + pos * s1Scale}
                end={bx + nextPos * s1Scale}
                linePos={by - 18}
                anchorPos={by}
                label={formatFeetInches(nextPos - pos)}
                theme={theme}
                fontSize={7}
              />
            );
          })}

          {/* Callouts */}
          <LeaderCallout
            targetX={bx + metrics.skidPositionsFt[metrics.skidPositionsFt.length - 1] * s1Scale}
            targetY={by + bh + 2}
            elbowX={bx + bw - 14}
            elbowY={by + bh + 26}
            labelX={bx + bw + 8}
            label={`${metrics.skidCount}× 4x4 PT SKIDS`}
            sublabel={`FULL ${lengthFt}'-0" LENGTH`}
            theme={theme}
          />
          {hasPiers && (
            <LeaderCallout
              targetX={bx + metrics.skidPositionsFt[metrics.skidPositionsFt.length - 1] * s1Scale + pierBoxSize / 2}
              targetY={by + metrics.pierPositionsAlongLengthFt[0] * s1Scale}
              elbowX={bx + bw + 14}
              elbowY={by + 28}
              labelX={bx + bw + 20}
              label="PIER BLOCKS"
              sublabel={`${metrics.totalPierBlocks} EA @ ~4'-0" O.C.`}
              theme={theme}
            />
          )}
        </g>
      )}

      {/* Overall Plan Dimensions */}
      <DimLine
        orientation="horizontal"
        start={bx}
        end={bx + bw}
        linePos={by - (isSlab ? 24 : 42)}
        anchorPos={by}
        label={`${widthFt}'-0" OVERALL WIDTH`}
        theme={theme}
      />
      <DimLine
        orientation="vertical"
        start={by}
        end={by + bh}
        linePos={bx - 32}
        anchorPos={bx}
        label={`${lengthFt}'-0" OVERALL LENGTH`}
        theme={theme}
      />
      <DimLine
        orientation="horizontal"
        start={bx}
        end={bx + bw}
        linePos={by + bh + (isSlab ? 26 : 48)}
        anchorPos={by + bh}
        label={
          isSlab
            ? `${metrics.floorAreaSqFt} SF MONOLITHIC SLAB`
            : `${metrics.floorJoistCount}× 2x6x${widthFt}' PT JOISTS`
        }
        theme={theme}
        fontSize={7.2}
      />

      {/* ================================================================ */}
      {/* 2. DETAIL 1: FOUNDATION BEARING CROSS-SECTION                    */}
      {/* ================================================================ */}
      <ViewHeader
        x={594}
        y={28}
        width={378}
        title="2. DETAIL 1: FOUNDATION SECTION"
        subtitle="WALL-TO-FOUNDATION BEARING & ANCHORAGE"
        badge={`SCALE: 1-1/2" = 1'-0"`}
        theme={theme}
      />

      {isSlab ? (
        <g>
          {/* Compacted Gravel & Native Earth */}
          <rect x="610" y="250" width="160" height="44" fill={`url(#${idPrefix}gravel)`} stroke={theme.borderMuted} strokeWidth="0.9" />
          <rect x="610" y="294" width="160" height="32" fill={`url(#${idPrefix}earth)`} />
          {/* 6-mil Vapor Barrier */}
          <polyline
            points="612,248 648,248 648,274 712,274 712,248 768,248"
            fill="none"
            stroke={theme.accentAlt}
            strokeWidth="1.6"
            strokeDasharray="4,2"
          />
          {/* Monolithic Slab w/ Thickened Edge Footing */}
          <polygon
            points="642,202 768,202 768,246 710,246 710,272 648,272 648,246 642,246"
            fill={`url(#${idPrefix}concrete)`}
            stroke={theme.linePrimary}
            strokeWidth="1.6"
          />
          {/* Sill Sealer Gasket */}
          <rect x="646" y="196" width="42" height="5" fill={theme.accentAlt} stroke={theme.linePrimary} strokeWidth="0.8" />
          {/* PT Bottom Sole Plate */}
          <CrossBox x={646} y={176} width={42} height={20} theme={theme} fill={theme.woodFill} />
          {/* 2x4 Stud Cutaway */}
          <rect x="646" y="92" width="42" height="84" fill={theme.framingFill} stroke={theme.linePrimary} strokeWidth="1.4" />
          {/* Exterior Siding */}
          <rect x="639" y="92" width="7" height="106" fill={theme.panelBg} stroke={theme.linePrimary} strokeWidth="1.2" />
          {/* Wedge Anchor Bolt */}
          <rect x="674" y="164" width="6" height="68" fill={theme.highlight} stroke={theme.linePrimary} strokeWidth="0.8" />
          <rect x="670" y="170" width="14" height="5" fill={theme.highlight} stroke={theme.linePrimary} strokeWidth="0.8" />
          {/* Grade line */}
          <line x1="606" y1="250" x2="642" y2="250" stroke={theme.linePrimary} strokeWidth="1.4" />
          <text x="610" y="244" fill={theme.textMuted} fontSize="6.2" fontFamily={MONO_FONT}>
            EXT. GRADE
          </text>
        </g>
      ) : (
        <g>
          {/* Compacted Gravel & Earth */}
          <rect x="610" y="294" width="160" height="22" fill={`url(#${idPrefix}gravel)`} stroke={theme.borderMuted} strokeWidth="0.9" />
          <rect x="610" y="316" width="160" height="22" fill={`url(#${idPrefix}earth)`} />
          <line x1="606" y1="294" x2="774" y2="294" stroke={theme.linePrimary} strokeWidth="1.3" />
          <text x="610" y="288" fill={theme.textMuted} fontSize="6.2" fontFamily={MONO_FONT}>
            GRADE
          </text>

          {/* Optional Precast Concrete Pier Block */}
          {hasPiers && (
            <polygon
              points="642,294 714,294 704,256 652,256"
              fill={`url(#${idPrefix}concrete)`}
              stroke={theme.linePrimary}
              strokeWidth="1.4"
            />
          )}

          {/* 4x4 PT Skid */}
          <CrossBox
            x={658}
            y={hasPiers ? 216 : 254}
            width={40}
            height={40}
            theme={theme}
            fill={theme.woodFill}
          />

          {/* 2x6 PT Rim Joist + Floor Joist Span */}
          <rect
            x="646"
            y={hasPiers ? 168 : 206}
            width="122"
            height="48"
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          <CrossBox
            x={646}
            y={hasPiers ? 168 : 206}
            width={18}
            height={48}
            theme={theme}
            fill={theme.woodFill}
          />

          {/* 3/4" T&G OSB Subfloor */}
          <rect
            x="646"
            y={hasPiers ? 156 : 194}
            width="122"
            height="12"
            fill={theme.panelBg}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />

          {/* 2x4 Sole Plate & Stud */}
          <CrossBox
            x={646}
            y={hasPiers ? 136 : 174}
            width={42}
            height={20}
            theme={theme}
          />
          <rect
            x="646"
            y="84"
            width="42"
            height={hasPiers ? 52 : 90}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          {/* Exterior Siding */}
          <rect
            x="639"
            y="84"
            width="7"
            height={hasPiers ? 96 : 134}
            fill={theme.panelBg}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Evenly Spaced Leader Callouts */}
      {detailShelves.map((shelf, idx) => (
        <LeaderCallout
          key={idx}
          targetX={shelf.tx}
          targetY={shelf.ty}
          elbowX={shelf.ex}
          elbowY={shelf.y}
          labelX={800}
          label={shelf.label}
          sublabel={shelf.sublabel}
          theme={theme}
          fontSize={6.5}
        />
      ))}

      {/* ================================================================ */}
      {/* 3. FOUNDATION & FLOOR FRAMING SCHEDULE                           */}
      {/* ================================================================ */}
      <ViewHeader
        x={594}
        y={364}
        width={378}
        title="3. FOUNDATION & FLOOR SCHEDULE"
        subtitle="SPECIFIED LUMBER GRADES, SPANS & ANCHORAGE"
        theme={theme}
      />

      {(() => {
        const rows: Array<[string, string]> = isSlab
          ? [
              ['SLAB PROFILE', '4" MIN. MONOLITHIC SLAB (12"×8" PERIMETER EDGE)'],
              ['CONCRETE SPEC', '3,000 PSI AIR-ENTRAINED W/ 6×6 W1.4×W1.4 WWF'],
              ['VAPOR BARRIER', '6-MIL POLY SHEET OVER 4" COMPACTED GRAVEL'],
              ['SILL SEALER', '5.5" CLOSED-CELL FOAM GASKET UNDER PT PLATES'],
              ['ANCHORAGE', `1/2"×5-1/2" WEDGE ANCHORS @ 4'-0" O.C. (${metrics.slabAnchorCount} EA)`],
              ['SOLE PLATES', '2×4 UC3B/UC4A PRESSURE-TREATED (CUT @ DOOR)'],
            ]
          : [
              ['SKID RUNNERS', `${metrics.skidCount}× 4×4×${lengthFt}' UC4A GROUND-CONTACT PT`],
              [
                'PIER SUPPORT',
                hasPiers
                  ? `${metrics.totalPierBlocks}× PRECAST PIER BLOCKS @ ~4'-0" O.C.`
                  : 'DIRECT BEARING ON COMPACTED GRAVEL PAD',
              ],
              ['RIM JOISTS', `2× 2×6×${lengthFt}' #2 PT OUTER BAND JOISTS`],
              [
                'FLOOR JOISTS',
                `${metrics.floorJoistCount}× 2×6×${widthFt}' #2 PT @ ${config.joistSpacing}" O.C.`,
              ],
              [
                'SUBFLOOR DECK',
                `3/4" T&G OSB (${metrics.subfloorSheetsCount} SHTS) + SUBFLOOR GLUE`,
              ],
              ['DESIGN LIVE LOAD', '40 PSF RESIDENTIAL STORAGE (IRC R301.5)'],
            ];

        return (
          <g>
            <rect
              x="594"
              y="396"
              width="378"
              height="182"
              fill={theme.panelBg}
              stroke={theme.borderMuted}
              strokeWidth="1.2"
              rx="2"
            />
            {rows.map(([key, val], idx) => {
              const ry = 418 + idx * 27;
              return (
                <g key={key}>
                  {idx > 0 && (
                    <line
                      x1="600"
                      y1={ry - 15}
                      x2="966"
                      y2={ry - 15}
                      stroke={theme.borderMuted}
                      strokeWidth="0.6"
                      opacity="0.7"
                    />
                  )}
                  <text
                    x="604"
                    y={ry}
                    fill={theme.titleAccent}
                    fontSize="6.8"
                    fontFamily={MONO_FONT}
                    fontWeight="800"
                  >
                    {key}
                  </text>
                  <text
                    x="706"
                    y={ry}
                    fill={theme.textPrimary}
                    fontSize="6.8"
                    fontFamily={MONO_FONT}
                    fontWeight="600"
                  >
                    {val}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}
    </BlueprintSheetFrame>
  );
}

/* ========================================================================== */
/* SHEET S-2: WALL FRAMING ELEVATIONS & STRUCTURAL DETAILS                    */
/* ========================================================================== */

interface FramingWallSvgProps {
  x0: number;
  yBottom: number;
  wallLengthIn: number;
  wallHeightIn: number;
  studSpacingIn: number;
  openings: WallOpeningSpec[];
  scale: number;
  hasTransitBraces: boolean;
  isSlab: boolean;
  theme: BlueprintTheme;
}

function FramingWallElevation({
  x0,
  yBottom,
  wallLengthIn,
  wallHeightIn,
  studSpacingIn,
  openings,
  scale,
  hasTransitBraces,
  isSlab,
  theme,
}: FramingWallSvgProps) {
  const layout = computeWallStudLayout(wallLengthIn, studSpacingIn, openings);
  const wPx = wallLengthIn * scale;
  const hPx = wallHeightIn * scale;
  const yTop = yBottom - hPx;
  const platePx = Math.max(2.6, 1.5 * scale);
  const studWpx = Math.max(2.6, 1.5 * scale);
  const studTopY = yTop + 2 * platePx;
  const studBotY = yBottom - platePx;
  const studSpanH = studBotY - studTopY;

  // Build sole plate segments (cut cleanly across door openings)
  const doorOpenings = layout.openings.filter((o) => o.opening.kind === 'door');
  const soleSegments: Array<{ startX: number; endX: number }> = [];
  let cursorIn = 0;
  doorOpenings.forEach((og) => {
    const gapStart = og.jackLeftIn + 0.75;
    const gapEnd = og.jackRightIn - 0.75;
    if (gapStart > cursorIn) {
      soleSegments.push({ startX: cursorIn, endX: gapStart });
    }
    cursorIn = gapEnd;
  });
  if (wallLengthIn > cursorIn) {
    soleSegments.push({ startX: cursorIn, endX: wallLengthIn });
  }

  return (
    <g>
      {/* Background Framing Bay */}
      <rect x={x0} y={yTop} width={wPx} height={hPx} fill={theme.panelBg} opacity="0.45" />

      {/* Sole Plate Segments */}
      {soleSegments.map((seg, idx) => (
        <rect
          key={`sole-${idx}`}
          x={x0 + seg.startX * scale}
          y={studBotY}
          width={(seg.endX - seg.startX) * scale}
          height={platePx}
          fill={isSlab ? theme.woodFill : theme.framingFill}
          stroke={isSlab ? theme.highlight : theme.linePrimary}
          strokeWidth="1"
        />
      ))}

      {/* Double 2x4 Top Plates */}
      <rect
        x={x0}
        y={yTop}
        width={wPx}
        height={platePx}
        fill={theme.framingFill}
        stroke={theme.linePrimary}
        strokeWidth="1"
      />
      <rect
        x={x0}
        y={yTop + platePx}
        width={wPx}
        height={platePx}
        fill={theme.framingFill}
        stroke={theme.linePrimary}
        strokeWidth="1"
      />

      {/* 3-Stud Corner Assemblies (Left & Right Ends) */}
      {[0, studWpx, studWpx * 2, wPx - studWpx * 3, wPx - studWpx * 2, wPx - studWpx].map((dx, idx) => (
        <rect
          key={`corner-${idx}`}
          x={x0 + dx}
          y={studTopY}
          width={studWpx}
          height={studSpanH}
          fill={theme.framingFill}
          stroke={theme.linePrimary}
          strokeWidth="0.9"
        />
      ))}

      {/* Common O.C. Studs */}
      {layout.commonStudCentersIn.map((cxIn, idx) => (
        <rect
          key={`common-${idx}`}
          x={x0 + cxIn * scale - studWpx / 2}
          y={studTopY}
          width={studWpx}
          height={studSpanH}
          fill={theme.framingFill}
          stroke={theme.lineSecondary}
          strokeWidth="0.85"
        />
      ))}

      {/* Opening Assemblies (King, Jack, Header, Rough Sill, Cripples) */}
      {layout.openings.map((og) => {
        const op = og.opening;
        const headerY = yBottom - og.headerTopIn * scale;
        const headerH = op.headerDepthIn * scale;
        const headerLeftX = x0 + (og.jackLeftIn - 0.75) * scale;
        const headerRightX = x0 + (og.jackRightIn + 0.75) * scale;
        const jackTopY = headerY + headerH;
        const jackH = studBotY - jackTopY;
        const crippleTopH = headerY - studTopY;

        const sillY = yBottom - og.sillTopIn * scale;
        const sillH = platePx;
        const botCrippleH = studBotY - (sillY + sillH);

        return (
          <g key={op.id}>
            {/* King Studs (full height) */}
            <rect
              x={x0 + og.kingLeftIn * scale - studWpx / 2}
              y={studTopY}
              width={studWpx}
              height={studSpanH}
              fill={theme.framingFill}
              stroke={theme.linePrimary}
              strokeWidth="1"
            />
            <rect
              x={x0 + og.kingRightIn * scale - studWpx / 2}
              y={studTopY}
              width={studWpx}
              height={studSpanH}
              fill={theme.framingFill}
              stroke={theme.linePrimary}
              strokeWidth="1"
            />

            {/* Jack / Trimmer Studs */}
            <rect
              x={x0 + og.jackLeftIn * scale - studWpx / 2}
              y={jackTopY}
              width={studWpx}
              height={jackH}
              fill={theme.woodFill}
              stroke={theme.highlight}
              strokeWidth="0.95"
            />
            <rect
              x={x0 + og.jackRightIn * scale - studWpx / 2}
              y={jackTopY}
              width={studWpx}
              height={jackH}
              fill={theme.woodFill}
              stroke={theme.highlight}
              strokeWidth="0.95"
            />

            {/* Double 2x6 Structural Header (CrossBox) */}
            <CrossBox
              x={headerLeftX}
              y={headerY}
              width={headerRightX - headerLeftX}
              height={headerH}
              theme={theme}
              fill={theme.woodFill}
              stroke={theme.highlight}
              strokeWidth={1.2}
            />

            {/* Top Cripples */}
            {crippleTopH > 2 &&
              og.topCrippleCentersIn.map((cIn, idx) => (
                <rect
                  key={`tc-${idx}`}
                  x={x0 + cIn * scale - studWpx / 2}
                  y={studTopY}
                  width={studWpx}
                  height={crippleTopH}
                  fill={theme.framingFill}
                  stroke={theme.lineSecondary}
                  strokeWidth="0.85"
                />
              ))}

            {/* Window Rough Sill & Bottom Cripples */}
            {op.kind === 'window' && (
              <>
                <rect
                  x={headerLeftX}
                  y={sillY}
                  width={headerRightX - headerLeftX}
                  height={sillH}
                  fill={theme.framingFill}
                  stroke={theme.linePrimary}
                  strokeWidth="1"
                />
                {botCrippleH > 2 &&
                  og.bottomCrippleCentersIn.map((cIn, idx) => (
                    <rect
                      key={`bc-${idx}`}
                      x={x0 + cIn * scale - studWpx / 2}
                      y={sillY + sillH}
                      width={studWpx}
                      height={botCrippleH}
                      fill={theme.framingFill}
                      stroke={theme.lineSecondary}
                      strokeWidth="0.85"
                    />
                  ))}
              </>
            )}

            {/* Opening Tag */}
            <text
              x={x0 + op.centerIn * scale}
              y={
                op.kind === 'door'
                  ? yBottom - (og.headerBottomIn * scale) / 2
                  : sillY - (sillY - jackTopY) / 2 + 2
              }
              fill={theme.dim}
              fontSize="6.5"
              fontFamily={MONO_FONT}
              fontWeight="800"
              textAnchor="middle"
            >
              {op.id} R.O.
            </text>
          </g>
        );
      })}

      {/* Temporary Diagonal 2x4 Transit Braces (Shop-Built only) */}
      {hasTransitBraces && (
        <g opacity="0.85">
          <line
            x1={x0 + studWpx * 3}
            y1={studTopY + 2}
            x2={x0 + wPx * 0.34}
            y2={studBotY - 1}
            stroke={theme.highlight}
            strokeWidth="2"
            strokeDasharray="6,3"
          />
          <line
            x1={x0 + wPx - studWpx * 3}
            y1={studTopY + 2}
            x2={x0 + wPx * 0.66}
            y2={studBotY - 1}
            stroke={theme.highlight}
            strokeWidth="2"
            strokeDasharray="6,3"
          />
        </g>
      )}
    </g>
  );
}

export function SheetS2WallFraming({
  config,
  jobInfo,
  metrics,
  theme,
  idPrefix,
  svgRef,
}: BlueprintSheetProps) {
  const { widthFt, lengthFt, wallHeightFt, doorSpec, windowSpecs, hasTransitBraces, isSlab } = metrics;

  // --- LEFT TOP: FRONT WALL FRAMING ELEVATION (x=28..630, y=28..304) ---
  const frontWallIn = widthFt * 12;
  const wallHeightIn = wallHeightFt * 12;
  const frontScale = Math.min(340 / frontWallIn, 134 / wallHeightIn);
  const fwPx = frontWallIn * frontScale;
  const fhPx = wallHeightIn * frontScale;
  const fx0 = 285 - fwPx / 2;
  const fyBot = 262;
  const fyTop = fyBot - fhPx;

  const doorOpening: WallOpeningSpec = {
    id: 'D1',
    kind: 'door',
    centerIn: frontWallIn / 2,
    roWidthIn: doorSpec.roWidthIn,
    roHeightIn: doorSpec.roHeightIn,
    sillHeightIn: 0,
    headerDepthIn: 5.5,
  };
  const doorLayout = computeWallStudLayout(frontWallIn, config.studSpacing, [doorOpening]);
  const dGeom = doorLayout.openings[0];

  // --- LEFT BOTTOM: RIGHT SIDE WALL FRAMING ELEVATION (x=28..630, y=312..582) ---
  const sideWallIn = lengthFt * 12;
  const sideScale = Math.min(390 / sideWallIn, 134 / wallHeightIn);
  const swPx = sideWallIn * sideScale;
  const shPx = wallHeightIn * sideScale;
  const sx0 = 300 - swPx / 2;
  const syBot = 542;
  const syTop = syBot - shPx;

  const rightWindows = windowSpecs.filter((w) => w.wall === 'right');
  const rightOpenings: WallOpeningSpec[] = rightWindows.map((w) => ({
    id: w.mark,
    kind: 'window',
    centerIn: w.centerAlongLengthFt * 12,
    roWidthIn: w.roWidthIn,
    roHeightIn: w.roHeightIn,
    sillHeightIn: w.sillHeightIn,
    headerDepthIn: 5.5,
  }));
  const sideLayout = computeWallStudLayout(sideWallIn, config.studSpacing, rightOpenings);

  return (
    <BlueprintSheetFrame
      idPrefix={idPrefix}
      theme={theme}
      sheetNumber="S-2"
      sheetIndex={3}
      sheetTitle="WALL FRAMING ELEVATIONS & DETAILS"
      config={config}
      jobInfo={jobInfo}
      svgRef={svgRef}
    >
      {/* Zone Dividers */}
      <line x1="634" y1="24" x2="634" y2="584" stroke={theme.borderMuted} strokeWidth="1.2" />
      <line x1="28" y1="308" x2="628" y2="308" stroke={theme.borderMuted} strokeWidth="1" />
      <line x1="640" y1="238" x2="974" y2="238" stroke={theme.borderMuted} strokeWidth="1" />
      <line x1="640" y1="406" x2="974" y2="406" stroke={theme.borderMuted} strokeWidth="1" />

      {/* ================================================================ */}
      {/* 1. FRONT WALL FRAMING ELEVATION                                  */}
      {/* ================================================================ */}
      <ViewHeader
        x={28}
        y={28}
        width={600}
        title="1. FRONT WALL FRAMING ELEVATION (DOOR WALL)"
        subtitle={`2x4 STUDS (${metrics.studCutLengthLabel}) @ ${config.studSpacing}" O.C. · DBL 2x6 HEADER · ${
          hasTransitBraces ? 'DASHED TRANSIT BRACES' : 'STICK-BUILT'
        }`}
        badge={`WALL: ${widthFt}'-0" × ${wallHeightFt}'-0"`}
        theme={theme}
      />

      <FramingWallElevation
        x0={fx0}
        yBottom={fyBot}
        wallLengthIn={frontWallIn}
        wallHeightIn={wallHeightIn}
        studSpacingIn={config.studSpacing}
        openings={[doorOpening]}
        scale={frontScale}
        hasTransitBraces={hasTransitBraces}
        isSlab={isSlab}
        theme={theme}
      />

      {/* Front Wall Dimensions */}
      <DimLine
        orientation="horizontal"
        start={fx0}
        end={fx0 + fwPx}
        linePos={fyTop - 22}
        anchorPos={fyTop}
        label={`${widthFt}'-0" FRONT WALL`}
        theme={theme}
      />
      <DimLine
        orientation="horizontal"
        start={fx0 + (dGeom.jackLeftIn + 0.75) * frontScale}
        end={fx0 + (dGeom.jackRightIn - 0.75) * frontScale}
        linePos={fyBot + 22}
        anchorPos={fyBot}
        label={`R.O. ${formatInchesToFeetInches(doorSpec.roWidthIn, 1)}`}
        theme={theme}
        fontSize={7.2}
      />
      <DimLine
        orientation="vertical"
        start={fyTop}
        end={fyBot}
        linePos={fx0 - 28}
        anchorPos={fx0}
        label={`${wallHeightFt}'-0"`}
        theme={theme}
      />
      <DimLine
        orientation="vertical"
        start={fyBot - dGeom.headerBottomIn * frontScale}
        end={fyBot}
        linePos={fx0 + fwPx + 26}
        anchorPos={fx0 + fwPx}
        label={`R.O. ${formatInchesToFeetInches(doorSpec.roHeightIn, 1)}`}
        theme={theme}
        fontSize={7}
      />

      {/* Clean Callouts */}
      <LeaderCallout
        targetX={fx0 + (frontWallIn / 2) * frontScale}
        targetY={fyBot - (dGeom.headerBottomIn + 2.75) * frontScale}
        elbowX={fx0 + fwPx + 42}
        elbowY={fyTop + 28}
        labelX={fx0 + fwPx + 48}
        label="DBL 2x6 HEADER"
        sublabel={'W/ 1/2" PLY SPACER'}
        theme={theme}
        fontSize={6.5}
      />
      {hasTransitBraces && (
        <text
          x={fx0 + fwPx + 48}
          y={fyTop + 60}
          fill={theme.highlight}
          fontSize="6.4"
          fontFamily={MONO_FONT}
          fontWeight="700"
        >
          --- 2x4 TRANSIT BRACES
        </text>
      )}

      {/* ================================================================ */}
      {/* 2. RIGHT SIDE WALL FRAMING ELEVATION                             */}
      {/* ================================================================ */}
      <ViewHeader
        x={28}
        y={312}
        width={600}
        title="2. RIGHT SIDE WALL FRAMING ELEVATION"
        subtitle={`2x4 STUDS @ ${config.studSpacing}" O.C. · 3-STUD CORNERS · ${
          rightWindows.length > 0 ? `${rightWindows.length} WINDOW OPENING(S)` : 'SOLID SHEAR WALL'
        }`}
        badge={`WALL: ${lengthFt}'-0" × ${wallHeightFt}'-0"`}
        theme={theme}
      />

      <FramingWallElevation
        x0={sx0}
        yBottom={syBot}
        wallLengthIn={sideWallIn}
        wallHeightIn={wallHeightIn}
        studSpacingIn={config.studSpacing}
        openings={rightOpenings}
        scale={sideScale}
        hasTransitBraces={hasTransitBraces}
        isSlab={isSlab}
        theme={theme}
      />

      <DimLine
        orientation="horizontal"
        start={sx0}
        end={sx0 + swPx}
        linePos={syTop - 22}
        anchorPos={syTop}
        label={`${lengthFt}'-0" SIDE WALL`}
        theme={theme}
      />
      <DimLine
        orientation="vertical"
        start={syTop}
        end={syBot}
        linePos={sx0 - 28}
        anchorPos={sx0}
        label={`${wallHeightFt}'-0"`}
        theme={theme}
      />

      {sideLayout.openings.length > 0 ? (
        <>
          <DimLine
            orientation="horizontal"
            start={sx0 + (sideLayout.openings[0].jackLeftIn + 0.75) * sideScale}
            end={sx0 + (sideLayout.openings[0].jackRightIn - 0.75) * sideScale}
            linePos={syBot + 22}
            anchorPos={syBot}
            label={`${sideLayout.openings[0].opening.id} R.O. ${formatInchesToFeetInches(
              sideLayout.openings[0].opening.roWidthIn,
            )}`}
            theme={theme}
            fontSize={7}
          />
          <DimLine
            orientation="vertical"
            start={syBot - sideLayout.openings[0].sillTopIn * sideScale}
            end={syBot}
            linePos={sx0 + swPx + 26}
            anchorPos={sx0 + swPx}
            label={`SILL ${formatInchesToFeetInches(sideLayout.openings[0].opening.sillHeightIn, 1)}`}
            theme={theme}
            fontSize={6.8}
          />
        </>
      ) : (
        <text
          x={330}
          y={syBot + 24}
          fill={theme.textMuted}
          fontSize="7"
          fontFamily={MONO_FONT}
          fontWeight="700"
          textAnchor="middle"
        >
          SOLID CONTINUOUS STUD WALL — NO SIDE OPENINGS SELECTED
        </text>
      )}

      {/* ================================================================ */}
      {/* 3. DETAIL 2: ROUGH OPENING HEADER ASSEMBLY                       */}
      {/* ================================================================ */}
      <ViewHeader
        x={642}
        y={28}
        width={330}
        title="3. DETAIL 2: HEADER ASSEMBLY"
        subtitle="KING STUD, JACK STUD & DBL 2x6 HEADER"
        badge={`NTS`}
        theme={theme}
      />

      <g>
        {/* Double Top Plate */}
        <rect x="656" y="74" width="128" height="10" fill={theme.framingFill} stroke={theme.linePrimary} strokeWidth="1.2" />
        <rect x="656" y="84" width="128" height="10" fill={theme.framingFill} stroke={theme.linePrimary} strokeWidth="1.2" />

        {/* Cripple Stud */}
        <rect x="742" y="94" width="12" height="28" fill={theme.framingFill} stroke={theme.lineSecondary} strokeWidth="1" />

        {/* King Stud */}
        <rect x="668" y="94" width="14" height="132" fill={theme.framingFill} stroke={theme.linePrimary} strokeWidth="1.2" />

        {/* Jack / Trimmer Stud */}
        <rect x="682" y="164" width="14" height="62" fill={theme.woodFill} stroke={theme.highlight} strokeWidth="1.2" />

        {/* Double 2x6 Header w/ 1/2" Plywood Spacer */}
        <CrossBox x={682} y={122} width={100} height={42} theme={theme} fill={theme.woodFill} stroke={theme.highlight} strokeWidth={1.3} />
        <line x1="682" y1="143" x2="782" y2="143" stroke={theme.linePrimary} strokeWidth="0.9" strokeDasharray="3,2" />

        <LeaderCallout
          targetX={768}
          targetY={82}
          elbowX={796}
          elbowY={80}
          labelX={802}
          label="DBL 2x4 TOP PLATE"
          sublabel="OVERLAP AT CORNERS"
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={754}
          targetY={108}
          elbowX={796}
          elbowY={114}
          labelX={802}
          label="2x4 TOP CRIPPLE"
          sublabel={`@ ${config.studSpacing}" O.C. MODULE`}
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={778}
          targetY={142}
          elbowX={796}
          elbowY={148}
          labelX={802}
          label="DBL 2x6 HEADER"
          sublabel={'W/ 1/2" PLY SPACER'}
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={696}
          targetY={190}
          elbowX={796}
          elbowY={184}
          labelX={802}
          label="2x4 JACK STUD"
          sublabel="BEARS HEADER LOAD"
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={675}
          targetY={214}
          elbowX={796}
          elbowY={214}
          labelX={802}
          label="2x4 KING STUD"
          sublabel="FULL PLATE TO PLATE"
          theme={theme}
          fontSize={6.3}
        />
      </g>

      {/* ================================================================ */}
      {/* 4. DETAIL 3: 3-STUD CORNER ASSEMBLY (PLAN CUT)                   */}
      {/* ================================================================ */}
      <ViewHeader
        x={642}
        y={242}
        width={330}
        title="4. DETAIL 3: 3-STUD CORNER (PLAN)"
        subtitle="EXTERIOR WALL INTERSECTION & NAILING POCKET"
        badge="PLAN CUT"
        theme={theme}
      />

      <g>
        {/* Exterior Sheathing / Siding */}
        <polyline
          points="662,386 662,286 772,286"
          fill="none"
          stroke={theme.accentAlt}
          strokeWidth="4"
        />
        {/* 3x 2x4 Studs in California / 3-Stud Corner */}
        <CrossBox x={668} y={292} width={18} height={36} theme={theme} />
        <CrossBox x={686} y={292} width={18} height={36} theme={theme} />
        <CrossBox x={668} y={328} width={36} height={18} theme={theme} fill={theme.woodFill} stroke={theme.highlight} />
        {/* Adjacent Wall Stud */}
        <CrossBox x={742} y={292} width={18} height={36} theme={theme} />
        {/* Interior Nailer Lip */}
        <polyline
          points="704,386 704,328 772,328"
          fill="none"
          stroke={theme.lineMuted}
          strokeWidth="1.5"
          strokeDasharray="3,2"
        />

        <LeaderCallout
          targetX={662}
          targetY={300}
          elbowX={792}
          elbowY={286}
          labelX={798}
          label="EXT. SIDING / WRAP"
          sublabel="FLUSH TO CORNER TRIM"
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={695}
          targetY={310}
          elbowX={792}
          elbowY={320}
          labelX={798}
          label="3-STUD CORNER PACK"
          sublabel="2x4 STUDS NAILED 16d"
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={704}
          targetY={346}
          elbowX={792}
          elbowY={356}
          labelX={798}
          label="INTERIOR NAILER"
          sublabel={'3/4" MIN. BEARING EDGE'}
          theme={theme}
          fontSize={6.3}
        />
      </g>

      {/* ================================================================ */}
      {/* 5. WALL FRAMING SCHEDULE                                         */}
      {/* ================================================================ */}
      <ViewHeader
        x={642}
        y={410}
        width={330}
        title="5. WALL FRAMING SCHEDULE"
        subtitle="TAKEOFF QUANTITIES & LUMBER SPECS"
        theme={theme}
      />

      {(() => {
        const rows: Array<[string, string]> = [
          ['WALL STUDS', `2x4 × ${metrics.studCutLengthLabel} SPF (${metrics.finalStudsCount} EA INCL. WASTE)`],
          ['STUD SPACING', `${config.studSpacing}" O.C. · 3-STUD CORNERS (8 EA)`],
          ['WALL PLATES', `SINGLE SOLE PLATE + DBL 2x4 TOP PLATES`],
          ['HEADERS', `DBL 2x6 #2 SPF (${metrics.headerBoardCount}× 8' BLANKS)`],
          ['CLADDING', `${config.sidingType.toUpperCase()}`],
          ['INTERIOR', `${config.interiorFinish.toUpperCase()}`],
        ];

        return (
          <g>
            <rect
              x="642"
              y="440"
              width="330"
              height="138"
              fill={theme.panelBg}
              stroke={theme.borderMuted}
              strokeWidth="1.2"
              rx="2"
            />
            {rows.map(([k, v], idx) => {
              const ry = 458 + idx * 21.5;
              return (
                <g key={k}>
                  {idx > 0 && (
                    <line
                      x1="648"
                      y1={ry - 12}
                      x2="966"
                      y2={ry - 12}
                      stroke={theme.borderMuted}
                      strokeWidth="0.6"
                      opacity="0.7"
                    />
                  )}
                  <text x="650" y={ry} fill={theme.titleAccent} fontSize="6.4" fontFamily={MONO_FONT} fontWeight="800">
                    {k}
                  </text>
                  <text x="726" y={ry} fill={theme.textPrimary} fontSize="6.4" fontFamily={MONO_FONT} fontWeight="600">
                    {v}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}
    </BlueprintSheetFrame>
  );
}

/* ========================================================================== */
/* SHEET S-3: ROOF FRAMING PLAN & BUILDING CROSS-SECTION A-A                  */
/* ========================================================================== */

export function SheetS3RoofAndSection({
  config,
  jobInfo,
  metrics,
  theme,
  idPrefix,
  svgRef,
}: BlueprintSheetProps) {
  const { widthFt, lengthFt, wallHeightFt, overhangFt, pitchRatio, isGable, isSlab, hasPiers } = metrics;

  // --- LEFT ZONE: ROOF FRAMING PLAN (x=28..438, y=28..582) ---
  const totalRoofW = widthFt + 2 * overhangFt;
  const totalRoofL = lengthFt + 2 * overhangFt;
  const rScale = Math.min(216 / totalRoofW, 272 / totalRoofL);
  const rCenterX = 224;
  const rCenterY = 248;
  const rwPx = totalRoofW * rScale;
  const rlPx = totalRoofL * rScale;
  const rx0 = rCenterX - rwPx / 2;
  const ry0 = rCenterY - rlPx / 2;
  const ohPx = overhangFt * rScale;
  const wallX = rx0 + ohPx;
  const wallY = ry0 + ohPx;
  const wallWpx = widthFt * rScale;
  const wallLpx = lengthFt * rScale;

  // --- RIGHT TOP: BUILDING CROSS-SECTION A-A (x=448..972, y=28..388) ---
  const secScale = Math.min(186 / totalRoofW, 218 / metrics.peakHeightFromGradeFt);
  const secCenterX = 638;
  const secGradeY = 336;
  const secFoundH = Math.max(6, (metrics.foundationHeightIn / 12) * secScale);
  const secFfeY = secGradeY - secFoundH;
  const secWallW = widthFt * secScale;
  const secWallH = wallHeightFt * secScale;
  const secPlateY = secFfeY - secWallH;
  const secLeftX = secCenterX - secWallW / 2;
  const secRightX = secCenterX + secWallW / 2;
  const secOhPx = overhangFt * secScale;
  const secWallThick = Math.max(6, 0.35 * secScale);
  const secRisePx = metrics.roofRiseFt * secScale;
  const secPeakY = secPlateY - secRisePx;
  const secRafterThick = Math.max(5.5, (metrics.rafterMemberSize === '2x6' ? 5.5 / 12 : 3.5 / 12) * secScale);

  // Evenly spaced right-side assembly callout shelves (Section A-A)
  const rightTopEaveY = isGable ? secPlateY : secPlateY;
  const rightWallMidY = secPlateY + secWallH * 0.55;
  const rightRoofMidX = isGable ? secCenterX + secWallW * 0.25 : secCenterX + secWallW * 0.2;
  const rightRoofMidY = isGable
    ? secPeakY + secRisePx * 0.5
    : secPeakY + secRisePx * 0.7;

  const sectionCallouts = [
    {
      y: 92,
      tx: rightRoofMidX - 6,
      ty: rightRoofMidY - secRafterThick - 3,
      ex: 774,
      label: `${config.roofingMaterial.toUpperCase()}`,
      sublabel: 'SYNTH. UNDERLAYMENT + 7/16" OSB',
    },
    {
      y: 146,
      tx: rightRoofMidX + 8,
      ty: rightRoofMidY,
      ex: 774,
      label: `${metrics.rafterMemberSize} #2 SPF RAFTERS @ 24" O.C.`,
      sublabel: `CUT: ${formatFeetInches(metrics.rafterLengthFt)} (${metrics.rafterStockLengthFt}' STOCK)`,
    },
    {
      y: 200,
      tx: secRightX - 2,
      ty: rightTopEaveY,
      ex: 774,
      label: 'DBL 2x4 TOP PLATE + H2.5 TIE',
      sublabel: 'SEE DETAIL 1 / S-3 FOR BIRDSMOUTH',
    },
    {
      y: 254,
      tx: secRightX,
      ty: rightWallMidY,
      ex: 774,
      label: `2x4 WALL @ ${config.studSpacing}" O.C.`,
      sublabel: `${config.sidingType.split('(')[0].trim().toUpperCase()}`,
    },
    {
      y: 308,
      tx: secRightX - 4,
      ty: secFfeY + Math.min(6, secFoundH / 2),
      ex: 774,
      label: isSlab ? '4" MONOLITHIC CONCRETE SLAB' : '3/4" OSB + 2x6 PT JOISTS + SKIDS',
      sublabel: isSlab
        ? 'W/ SILL SEALER & 1/2" WEDGE ANCHORS'
        : `${metrics.skidCount}× 4x4 PT SKIDS${hasPiers ? ' ON PIERS' : ''}`,
    },
  ];

  return (
    <BlueprintSheetFrame
      idPrefix={idPrefix}
      theme={theme}
      sheetNumber="S-3"
      sheetIndex={4}
      sheetTitle="ROOF FRAMING PLAN & SECTION A-A"
      config={config}
      jobInfo={jobInfo}
      svgRef={svgRef}
    >
      {/* Zone Dividers */}
      <line x1="444" y1="24" x2="444" y2="584" stroke={theme.borderMuted} strokeWidth="1.2" />
      <line x1="448" y1="392" x2="974" y2="392" stroke={theme.borderMuted} strokeWidth="1" />

      {/* ================================================================ */}
      {/* 1. ROOF FRAMING PLAN                                             */}
      {/* ================================================================ */}
      <ViewHeader
        x={28}
        y={28}
        width={410}
        title="1. ROOF FRAMING PLAN"
        subtitle={`${config.roofStyle.toUpperCase()} · ${metrics.rafterMemberSize} RAFTERS @ 24" O.C. · ${config.overhang}" EAVES`}
        badge={`${metrics.rafterCount} RAFTERS`}
        theme={theme}
      />

      {/* Roof Overhang Fascia Perimeter */}
      <rect
        x={rx0}
        y={ry0}
        width={rwPx}
        height={rlPx}
        fill={theme.panelBg}
        stroke={theme.linePrimary}
        strokeWidth="1.8"
      />

      {/* Wall Plate Footprint Below (Dashed) */}
      <rect
        x={wallX}
        y={wallY}
        width={wallWpx}
        height={wallLpx}
        fill="none"
        stroke={theme.dim}
        strokeWidth="1.1"
        strokeDasharray="5,3"
      />

      {/* Rafters @ 24" O.C. plus Overhang Fly Rafters */}
      {[...metrics.rafterPositionsFt, -overhangFt, lengthFt + overhangFt].map((posFt, idx) => {
        const ry = wallY + posFt * rScale;
        const isFly = posFt < 0 || posFt > lengthFt;
        return (
          <line
            key={`rafter-${idx}`}
            x1={rx0}
            y1={ry}
            x2={rx0 + rwPx}
            y2={ry}
            stroke={isFly ? theme.lineSecondary : theme.linePrimary}
            strokeWidth={isFly ? '1.3' : '1.1'}
            strokeDasharray={isFly ? '3,2' : undefined}
          />
        );
      })}

      {/* Ridge Board (Gable) or Slope Direction (Lean-To) */}
      {isGable ? (
        <g>
          {/* Dashed Collar Ties every 48" O.C. */}
          {metrics.rafterPositionsFt
            .filter((_, idx) => idx % 2 === 1)
            .map((posFt, idx) => (
              <line
                key={`collar-${idx}`}
                x1={rCenterX - wallWpx * 0.28}
                y1={wallY + posFt * rScale}
                x2={rCenterX + wallWpx * 0.28}
                y2={wallY + posFt * rScale}
                stroke={theme.accentAlt}
                strokeWidth="1.4"
                strokeDasharray="3,2"
              />
            ))}
          {/* Center 2x6 Ridge Board */}
          <rect
            x={rCenterX - 3}
            y={ry0}
            width="6"
            height={rlPx}
            fill={theme.woodFill}
            stroke={theme.highlight}
            strokeWidth="1.4"
          />
          <rect x={rCenterX - 32} y={rCenterY - 8} width="64" height="16" fill={theme.knockout} rx="2" />
          <text
            x={rCenterX}
            y={rCenterY + 2.5}
            fill={theme.highlight}
            fontSize="6.5"
            fontFamily={MONO_FONT}
            fontWeight="800"
            textAnchor="middle"
          >
            2x6 RIDGE BD
          </text>
        </g>
      ) : (
        <g>
          <rect x={rCenterX - 50} y={rCenterY - 12} width="100" height="24" fill={theme.knockout} rx="2" />
          <line
            x1={rCenterX - 38}
            y1={rCenterY + 3}
            x2={rCenterX + 38}
            y2={rCenterY + 3}
            stroke={theme.highlight}
            strokeWidth="1.3"
          />
          <polygon
            points={`${rCenterX + 38},${rCenterY} ${rCenterX + 45},${rCenterY + 3} ${rCenterX + 38},${rCenterY + 6}`}
            fill={theme.highlight}
          />
          <text
            x={rCenterX}
            y={rCenterY - 2}
            fill={theme.highlight}
            fontSize="6.6"
            fontFamily={MONO_FONT}
            fontWeight="800"
            textAnchor="middle"
          >
            SLOPE {config.roofPitch}:12 →
          </text>
        </g>
      )}

      {/* Roof Plan Dimensions */}
      <DimLine
        orientation="horizontal"
        start={rx0}
        end={rx0 + rwPx}
        linePos={ry0 - 20}
        anchorPos={ry0}
        label={`${formatFeetInches(totalRoofW)} ROOF WIDTH`}
        theme={theme}
        fontSize={7.2}
      />
      <DimLine
        orientation="vertical"
        start={ry0}
        end={ry0 + rlPx}
        linePos={rx0 - 26}
        anchorPos={rx0}
        label={`${formatFeetInches(totalRoofL)} ROOF LEN`}
        theme={theme}
        fontSize={7.2}
      />
      <LeaderCallout
        targetX={rx0 + rwPx - ohPx / 2}
        targetY={ry0 + rlPx * 0.25}
        elbowX={rx0 + rwPx + 14}
        elbowY={ry0 + 24}
        labelX={rx0 + rwPx + 18}
        label={`${config.overhang}" TYP.`}
        sublabel="EAVE/RAKE"
        theme={theme}
        fontSize={6.2}
      />

      {/* Bottom Roof Cut & Takeoff Summary Box */}
      <ViewHeader
        x={28}
        y={422}
        width={410}
        title="ROOF CUT & TAKEOFF SUMMARY"
        subtitle="EXACT RAFTER GEOMETRY & STOCK LUMBER"
        theme={theme}
      />

      {(() => {
        const rows: Array<[string, string]> = [
          ['ROOF SYSTEM', `${config.roofStyle.toUpperCase()} (${config.roofPitch}:12 PITCH)`],
          ['RAFTERS', `${metrics.rafterCount}× ${metrics.rafterMemberSize} #2 SPF @ 24" O.C.`],
          [
            'CUT LENGTH',
            `${formatFeetInches(metrics.rafterLengthFt)} (${metrics.rafterLengthFt.toFixed(2)}') · ORDER ${metrics.rafterStockLengthFt}' STOCK`,
          ],
          [
            'RIDGE / TIES',
            isGable
              ? `1× 2x6×${metrics.ridgeStockLengthFt}' RIDGE + 2x4 COLLAR TIES @ 48" O.C.`
              : 'NONE (FULL-SPAN SINGLE SLOPE RAFTERS)',
          ],
          [
            'SHEATHING',
            `7/16" OSB DECKING — ${metrics.totalRoofAreaSqFt.toFixed(0)} SF (${metrics.roofSquares.toFixed(2)} SQS)`,
          ],
          ['COVER & VENT', `${config.roofingMaterial.toUpperCase()} · ${config.ventilation.toUpperCase()}`],
        ];
        return (
          <g>
            <rect
              x="28"
              y="452"
              width="410"
              height="126"
              fill={theme.panelBg}
              stroke={theme.borderMuted}
              strokeWidth="1.2"
              rx="2"
            />
            {rows.map(([k, v], idx) => {
              const ry = 469 + idx * 19.5;
              return (
                <g key={k}>
                  {idx > 0 && (
                    <line
                      x1="34"
                      y1={ry - 11}
                      x2="432"
                      y2={ry - 11}
                      stroke={theme.borderMuted}
                      strokeWidth="0.6"
                      opacity="0.7"
                    />
                  )}
                  <text x="36" y={ry} fill={theme.titleAccent} fontSize="6.4" fontFamily={MONO_FONT} fontWeight="800">
                    {k}
                  </text>
                  <text x="114" y={ry} fill={theme.textPrimary} fontSize="6.4" fontFamily={MONO_FONT} fontWeight="600">
                    {v}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* ================================================================ */}
      {/* 2. BUILDING CROSS-SECTION A-A                                    */}
      {/* ================================================================ */}
      <ViewHeader
        x={448}
        y={28}
        width={524}
        title="2. BUILDING CROSS-SECTION A-A"
        subtitle="FULL VERTICAL STRUCTURAL CUTAWAY (FOUNDATION TO RIDGE)"
        badge="SECTION A / A-1"
        theme={theme}
      />

      {/* Grade & Gravel Strip */}
      <rect x="520" y={secGradeY} width="236" height="10" fill={`url(#${idPrefix}earth)`} />
      <line x1="516" y1={secGradeY} x2="762" y2={secGradeY} stroke={theme.linePrimary} strokeWidth="1.4" />

      {/* Foundation Cutaway */}
      {isSlab ? (
        <polygon
          points={`${secLeftX - 4},${secFfeY} ${secRightX + 4},${secFfeY} ${secRightX + 4},${secGradeY + 6} ${secRightX - 10},${secGradeY + 6} ${secRightX - 10},${secGradeY} ${secLeftX + 10},${secGradeY} ${secLeftX + 10},${secGradeY + 6} ${secLeftX - 4},${secGradeY + 6}`}
          fill={`url(#${idPrefix}concrete)`}
          stroke={theme.linePrimary}
          strokeWidth="1.4"
        />
      ) : (
        <g>
          {/* Skids & Piers */}
          {metrics.skidPositionsFt.map((skidX, idx) => {
            const sx = secLeftX + skidX * secScale;
            const skSize = Math.max(5, 0.34 * secScale);
            const joistH = Math.max(5, (6.25 / 12) * secScale);
            return (
              <g key={idx}>
                {hasPiers && (
                  <polygon
                    points={`${sx - skSize},${secGradeY} ${sx + skSize},${secGradeY} ${sx + skSize * 0.7},${secFfeY + joistH + skSize} ${sx - skSize * 0.7},${secFfeY + joistH + skSize}`}
                    fill={`url(#${idPrefix}concrete)`}
                    stroke={theme.lineSecondary}
                    strokeWidth="0.9"
                  />
                )}
                <CrossBox
                  x={sx - skSize / 2}
                  y={secFfeY + joistH}
                  width={skSize}
                  height={skSize}
                  theme={theme}
                  fill={theme.woodFill}
                />
              </g>
            );
          })}
          {/* Floor Joist + Subfloor */}
          <rect
            x={secLeftX}
            y={secFfeY + 3}
            width={secWallW}
            height={Math.max(4.5, (5.5 / 12) * secScale)}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.2"
          />
          <rect
            x={secLeftX}
            y={secFfeY}
            width={secWallW}
            height="3.5"
            fill={theme.panelBg}
            stroke={theme.linePrimary}
            strokeWidth="1"
          />
        </g>
      )}

      {/* Left & Right Framed Wall Sections */}
      {isGable ? (
        <>
          <rect
            x={secLeftX}
            y={secPlateY}
            width={secWallThick}
            height={secWallH}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          <rect
            x={secRightX - secWallThick}
            y={secPlateY}
            width={secWallThick}
            height={secWallH}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          {/* Double Top Plates */}
          <CrossBox x={secLeftX} y={secPlateY} width={secWallThick} height={4.5} theme={theme} />
          <CrossBox x={secRightX - secWallThick} y={secPlateY} width={secWallThick} height={4.5} theme={theme} />
          {/* Exterior Siding & Interior Lining Hints */}
          <line x1={secLeftX - 2} y1={secPlateY} x2={secLeftX - 2} y2={secFfeY} stroke={theme.accentAlt} strokeWidth="1.5" />
          <line x1={secRightX + 2} y1={secPlateY} x2={secRightX + 2} y2={secFfeY} stroke={theme.accentAlt} strokeWidth="1.5" />
          {config.interiorFinish !== 'Open Studs (None)' && (
            <>
              <line x1={secLeftX + secWallThick + 1.5} y1={secPlateY + 4} x2={secLeftX + secWallThick + 1.5} y2={secFfeY} stroke={theme.highlight} strokeWidth="1.2" strokeDasharray="3,2" />
              <line x1={secRightX - secWallThick - 1.5} y1={secPlateY + 4} x2={secRightX - secWallThick - 1.5} y2={secFfeY} stroke={theme.highlight} strokeWidth="1.2" strokeDasharray="3,2" />
            </>
          )}

          {/* Gable Rafters, Ridge Board & Collar Tie */}
          <polygon
            points={`${secLeftX - secOhPx},${secPlateY + secOhPx * pitchRatio} ${secCenterX},${secPeakY} ${secRightX + secOhPx},${secPlateY + secOhPx * pitchRatio} ${secRightX + secOhPx},${secPlateY + secOhPx * pitchRatio - secRafterThick} ${secCenterX},${secPeakY - secRafterThick} ${secLeftX - secOhPx},${secPlateY + secOhPx * pitchRatio - secRafterThick}`}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.4"
          />
          {/* Ridge Board */}
          <CrossBox x={secCenterX - 3} y={secPeakY - secRafterThick} width={6} height={secRafterThick + 4} theme={theme} fill={theme.woodFill} />
          {/* Collar Tie in Upper Third */}
          {(() => {
            const collarY = secPeakY + secRisePx * 0.34;
            const halfSpan = (secWallW / 2) * 0.34;
            return (
              <rect
                x={secCenterX - halfSpan}
                y={collarY}
                width={halfSpan * 2}
                height="4"
                fill={theme.woodFill}
                stroke={theme.highlight}
                strokeWidth="1"
              />
            );
          })()}
          {/* Ridge Vent Cap */}
          {config.ventilation === 'Ridge Vent' && (
            <rect
              x={secCenterX - 9}
              y={secPeakY - secRafterThick - 4}
              width="18"
              height="3.5"
              fill={theme.highlight}
              stroke={theme.linePrimary}
              strokeWidth="0.7"
            />
          )}
          <SlopeTriangle
            x={secCenterX + 16}
            y={secPeakY - 12}
            pitch={config.roofPitch}
            direction="right"
            size={20}
            theme={theme}
          />
        </>
      ) : (
        <>
          {/* Lean-To Left High Wall & Right Low Wall */}
          <rect
            x={secLeftX}
            y={secPeakY}
            width={secWallThick}
            height={secWallH + secRisePx}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          <rect
            x={secRightX - secWallThick}
            y={secPlateY}
            width={secWallThick}
            height={secWallH}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.3"
          />
          <CrossBox x={secLeftX} y={secPeakY} width={secWallThick} height={4.5} theme={theme} />
          <CrossBox x={secRightX - secWallThick} y={secPlateY} width={secWallThick} height={4.5} theme={theme} />
          <line x1={secLeftX - 2} y1={secPeakY} x2={secLeftX - 2} y2={secFfeY} stroke={theme.accentAlt} strokeWidth="1.5" />
          <line x1={secRightX + 2} y1={secPlateY} x2={secRightX + 2} y2={secFfeY} stroke={theme.accentAlt} strokeWidth="1.5" />

          {/* Lean-To Full Span Rafter */}
          <polygon
            points={`${secLeftX - secOhPx},${secPeakY - secOhPx * pitchRatio} ${secRightX + secOhPx},${secPlateY + secOhPx * pitchRatio} ${secRightX + secOhPx},${secPlateY + secOhPx * pitchRatio - secRafterThick} ${secLeftX - secOhPx},${secPeakY - secOhPx * pitchRatio - secRafterThick}`}
            fill={theme.framingFill}
            stroke={theme.linePrimary}
            strokeWidth="1.4"
          />
          <SlopeTriangle
            x={secCenterX - 6}
            y={secPeakY + secRisePx * 0.25 - 10}
            pitch={config.roofPitch}
            direction="right"
            size={20}
            theme={theme}
          />
        </>
      )}

      {/* Detail 1 Reference Bubble on Right Eave */}
      <circle
        cx={secRightX}
        cy={secPlateY}
        r="11"
        fill="none"
        stroke={theme.highlight}
        strokeWidth="1.2"
        strokeDasharray="3,2"
      />
      <circle cx={secRightX + 18} cy={secPlateY - 14} r="8" fill={theme.knockout} stroke={theme.highlight} strokeWidth="1.1" />
      <text x={secRightX + 18} y={secPlateY - 15.5} fill={theme.highlight} fontSize="6" fontFamily={MONO_FONT} fontWeight="800" textAnchor="middle">
        1
      </text>
      <text x={secRightX + 18} y={secPlateY - 8.5} fill={theme.textPrimary} fontSize="5.2" fontFamily={MONO_FONT} fontWeight="700" textAnchor="middle">
        S-3
      </text>

      {/* Left-Side Elevation Datums */}
      <ElevationDatum
        xStart={secCenterX}
        xTarget={522}
        y={secPeakY}
        label="PEAK"
        elevationText={`+${formatFeetInches(metrics.peakHeightFromGradeFt)}`}
        align="left"
        theme={theme}
      />
      <ElevationDatum
        xStart={secLeftX}
        xTarget={522}
        y={secPlateY}
        label="PLATE"
        elevationText={`+${formatFeetInches(wallHeightFt + metrics.foundationHeightIn / 12)}`}
        align="left"
        theme={theme}
      />
      <ElevationDatum
        xStart={secLeftX}
        xTarget={522}
        y={secGradeY}
        label="GRADE"
        elevationText={`0'-0"`}
        align="left"
        theme={theme}
      />

      {/* Bottom Overall Width Dim */}
      <DimLine
        orientation="horizontal"
        start={secLeftX}
        end={secRightX}
        linePos={366}
        anchorPos={secGradeY}
        label={`${widthFt}'-0" SECTION SPAN`}
        theme={theme}
        fontSize={7.2}
      />

      {/* Fixed-Y Right-Side Assembly Callouts */}
      {sectionCallouts.map((c, idx) => (
        <LeaderCallout
          key={idx}
          targetX={c.tx}
          targetY={c.ty}
          elbowX={c.ex}
          elbowY={c.y}
          labelX={780}
          label={c.label}
          sublabel={c.sublabel}
          theme={theme}
          fontSize={6.4}
        />
      ))}

      {/* ================================================================ */}
      {/* 3. DETAIL 1: EAVE, BIRDSMOUTH & SIMPSON H2.5 HURRICANE TIE       */}
      {/* ================================================================ */}
      <ViewHeader
        x={448}
        y={396}
        width={524}
        title="3. DETAIL 1: EAVE, BIRDSMOUTH & HURRICANE TIE"
        subtitle={`BEARING SEAT CUT, ${config.overhang}" OVERHANG TAIL & UPLIFT STRAP`}
        badge={`SCALE: 3" = 1'-0"`}
        theme={theme}
      />

      <g>
        {/* Wall Stud Cutaway */}
        <rect x="528" y="516" width="38" height="60" fill={theme.framingFill} stroke={theme.linePrimary} strokeWidth="1.4" />
        {/* Exterior Siding Skin */}
        <rect x="566" y="500" width="8" height="76" fill={theme.panelBg} stroke={theme.linePrimary} strokeWidth="1.2" />
        {/* Double 2x4 Top Plates */}
        <CrossBox x={528} y={500} width={38} height={16} theme={theme} />
        <CrossBox x={528} y={484} width={38} height={16} theme={theme} />

        {/* Pitched Rafter with Explicit Birdsmouth Notch Bearing on Top Plate */}
        {/* Top plate right corner = (566, 484). Birdsmouth seat cut = (540, 484) to (566, 484), heel cut = (566, 484) to (566, 470) */}
        <polygon
          points="464,432 702,516 702,542 566,494 566,484 540,484 464,458"
          fill={theme.woodFill}
          stroke={theme.linePrimary}
          strokeWidth="1.5"
        />
        {/* Highlight Birdsmouth Seat & Heel Cuts */}
        <polyline
          points="540,484 566,484 566,494"
          fill="none"
          stroke={theme.highlight}
          strokeWidth="2.2"
        />

        {/* 7/16" OSB Roof Sheathing + Underlayment + Roof Cover */}
        <polygon
          points="464,424 710,511 702,516 464,432"
          fill={theme.panelBg}
          stroke={theme.linePrimary}
          strokeWidth="1.1"
        />
        {/* Style-D Drip Edge & 1x6 Fascia */}
        <rect x="702" y="512" width="9" height="36" fill={theme.panelBg} stroke={theme.linePrimary} strokeWidth="1.3" />
        <polyline
          points="690,502 713,510 713,522"
          fill="none"
          stroke={theme.accentAlt}
          strokeWidth="1.6"
        />

        {/* Simpson H2.5 Hurricane Tie Bracket */}
        <path
          d="M 548 464 L 560 464 L 560 510 L 548 510 Z"
          fill={theme.highlight}
          fillOpacity="0.35"
          stroke={theme.highlight}
          strokeWidth="1.5"
        />
        <circle cx="554" cy="470" r="1.5" fill={theme.highlight} />
        <circle cx="554" cy="478" r="1.5" fill={theme.highlight} />
        <circle cx="554" cy="492" r="1.5" fill={theme.highlight} />
        <circle cx="554" cy="503" r="1.5" fill={theme.highlight} />

        {/* Callouts */}
        <LeaderCallout
          targetX={612}
          targetY={478}
          elbowX={754}
          elbowY={446}
          labelX={760}
          label={'ROOFING + SYNTHETIC + 7/16" OSB'}
          sublabel={`${config.roofingMaterial.toUpperCase()}`}
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={706}
          targetY={520}
          elbowX={754}
          elbowY={482}
          labelX={760}
          label={`1x6 FASCIA & DRIP EDGE (${config.overhang}" EAVE)`}
          sublabel="STYLE-D ALUMINUM PERIMETER FLASHING"
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={553}
          targetY={484}
          elbowX={754}
          elbowY={518}
          labelX={760}
          label="BIRDSMOUTH SEAT & HEEL CUT"
          sublabel={`${metrics.rafterMemberSize} RAFTER BEARING ON TOP PLATE`}
          theme={theme}
          fontSize={6.3}
        />
        <LeaderCallout
          targetX={558}
          targetY={500}
          elbowX={754}
          elbowY={554}
          labelX={760}
          label="SIMPSON H2.5 HURRICANE TIE"
          sublabel="CONNECTS EVERY RAFTER TO DBL PLATE"
          theme={theme}
          fontSize={6.3}
        />
      </g>
    </BlueprintSheetFrame>
  );
}
