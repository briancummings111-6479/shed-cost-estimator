import React from 'react';
import { formatSiteAddress, type JobInfo, type ShedConfig } from '../lib/bidStorage';
import { truncateText } from '../lib/blueprintGeometry';

export type BlueprintThemeMode = 'blueprint' | 'blackline';

export interface BlueprintTheme {
  mode: BlueprintThemeMode;
  bg: string;
  panelBg: string;
  gridMinor: string;
  gridMajor: string;
  border: string;
  borderMuted: string;
  linePrimary: string;
  lineSecondary: string;
  lineMuted: string;
  dim: string;
  highlight: string;
  accentAlt: string;
  wallPoche: string;
  framingFill: string;
  framingStroke: string;
  concreteFill: string;
  gravelFill: string;
  woodFill: string;
  titleBarBg: string;
  titleAccent: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  knockout: string;
}

export const BLUEPRINT_THEMES: Record<BlueprintThemeMode, BlueprintTheme> = {
  blueprint: {
    mode: 'blueprint',
    bg: '#091e3a',
    panelBg: '#0c2546',
    gridMinor: '#12335c',
    gridMajor: '#1c4678',
    border: '#7dd3fc',
    borderMuted: '#275387',
    linePrimary: '#f8fafc',
    lineSecondary: '#cbd5e1',
    lineMuted: '#6488b4',
    dim: '#7dd3fc',
    highlight: '#fbbf24',
    accentAlt: '#38bdf8',
    wallPoche: '#1c4175',
    framingFill: '#14325c',
    framingStroke: '#e2e8f0',
    concreteFill: '#183761',
    gravelFill: '#0b2242',
    woodFill: '#1d3e6e',
    titleBarBg: '#06152b',
    titleAccent: '#F4B323',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#7dd3fc',
    knockout: '#091e3a',
  },
  blackline: {
    mode: 'blackline',
    bg: '#ffffff',
    panelBg: '#f8fafc',
    gridMinor: '#f1f5f9',
    gridMajor: '#e2e8f0',
    border: '#0f172a',
    borderMuted: '#cbd5e1',
    linePrimary: '#0f172a',
    lineSecondary: '#334155',
    lineMuted: '#64748b',
    dim: '#0369a1',
    highlight: '#7E1524',
    accentAlt: '#0284c7',
    wallPoche: '#cbd5e1',
    framingFill: '#fef3c7',
    framingStroke: '#334155',
    concreteFill: '#e2e8f0',
    gravelFill: '#f1f5f9',
    woodFill: '#fef3c7',
    titleBarBg: '#f8fafc',
    titleAccent: '#7E1524',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#475569',
    knockout: '#ffffff',
  },
};

export function getBlueprintTheme(mode: BlueprintThemeMode): BlueprintTheme {
  return BLUEPRINT_THEMES[mode];
}

export const MONO_FONT = `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`;
export const SANS_FONT = `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif`;

export function MaterialDefs({ idPrefix, theme }: { idPrefix: string; theme: BlueprintTheme }) {
  return (
    <defs>
      {/* Engineering Grid (10px minor, 50px major) */}
      <pattern id={`${idPrefix}grid`} width="50" height="50" patternUnits="userSpaceOnUse">
        <path
          d="M 10 0 L 10 50 M 20 0 L 20 50 M 30 0 L 30 50 M 40 0 L 40 50 M 0 10 L 50 10 M 0 20 L 50 20 M 0 30 L 50 30 M 0 40 L 50 40"
          fill="none"
          stroke={theme.gridMinor}
          strokeWidth="0.5"
        />
        <path d="M 50 0 L 0 0 0 50" fill="none" stroke={theme.gridMajor} strokeWidth="0.9" />
      </pattern>

      {/* Architectural Concrete Aggregate Stipple */}
      <pattern id={`${idPrefix}concrete`} width="18" height="18" patternUnits="userSpaceOnUse">
        <rect width="18" height="18" fill={theme.concreteFill} />
        <polygon points="3,4 6,5 4,7" fill={theme.lineMuted} opacity="0.65" />
        <polygon points="12,11 15,12 13,15" fill={theme.lineMuted} opacity="0.65" />
        <circle cx="13" cy="4" r="0.7" fill={theme.lineSecondary} opacity="0.55" />
        <circle cx="5" cy="14" r="0.7" fill={theme.lineSecondary} opacity="0.55" />
        <circle cx="9" cy="9" r="0.55" fill={theme.lineMuted} opacity="0.7" />
      </pattern>

      {/* Compacted Crushed Gravel / Base Hatch */}
      <pattern id={`${idPrefix}gravel`} width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill={theme.gravelFill} />
        <circle cx="3" cy="4" r="1.1" fill="none" stroke={theme.lineMuted} strokeWidth="0.7" opacity="0.65" />
        <circle cx="10" cy="10" r="1.2" fill="none" stroke={theme.lineMuted} strokeWidth="0.7" opacity="0.65" />
        <circle cx="11" cy="3" r="0.7" fill={theme.lineMuted} opacity="0.7" />
        <circle cx="4" cy="11" r="0.7" fill={theme.lineMuted} opacity="0.7" />
      </pattern>

      {/* Earth Section Diagonal Hatch */}
      <pattern id={`${idPrefix}earth`} width="16" height="16" patternUnits="userSpaceOnUse">
        <line x1="0" y1="8" x2="8" y2="0" stroke={theme.lineMuted} strokeWidth="0.75" opacity="0.55" />
        <line x1="0" y1="14" x2="14" y2="0" stroke={theme.lineMuted} strokeWidth="0.75" opacity="0.55" />
        <line x1="8" y1="16" x2="16" y2="8" stroke={theme.lineMuted} strokeWidth="0.75" opacity="0.45" />
      </pattern>

      {/* Asphalt Shingle Courses */}
      <pattern id={`${idPrefix}shingles`} width="18" height="10" patternUnits="userSpaceOnUse">
        <line x1="0" y1="5" x2="18" y2="5" stroke={theme.lineMuted} strokeWidth="0.65" opacity="0.7" />
        <line x1="0" y1="10" x2="18" y2="10" stroke={theme.lineMuted} strokeWidth="0.65" opacity="0.7" />
        <line x1="6" y1="0" x2="6" y2="5" stroke={theme.lineMuted} strokeWidth="0.55" opacity="0.5" />
        <line x1="15" y1="5" x2="15" y2="10" stroke={theme.lineMuted} strokeWidth="0.55" opacity="0.5" />
      </pattern>

      {/* Corrugated / Ribbed Metal Roof Panels */}
      <pattern id={`${idPrefix}metal`} width="8" height="10" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="10" stroke={theme.lineSecondary} strokeWidth="0.9" opacity="0.7" />
        <line x1="4" y1="0" x2="4" y2="10" stroke={theme.lineMuted} strokeWidth="0.45" opacity="0.4" />
      </pattern>

      {/* Vertical Panel Siding (LP SmartSide / T1-11) */}
      <pattern id={`${idPrefix}siding-vert`} width="8" height="12" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="12" stroke={theme.lineMuted} strokeWidth="0.7" opacity="0.55" />
      </pattern>

      {/* Horizontal Lap Siding */}
      <pattern id={`${idPrefix}siding-lap`} width="14" height="6" patternUnits="userSpaceOnUse">
        <line x1="0" y1="6" x2="14" y2="6" stroke={theme.lineMuted} strokeWidth="0.7" opacity="0.6" />
      </pattern>
    </defs>
  );
}

interface BlueprintSheetFrameProps {
  idPrefix: string;
  theme: BlueprintTheme;
  sheetNumber: 'A-1' | 'S-1' | 'S-2' | 'S-3';
  sheetIndex: number;
  sheetTitle: string;
  config: ShedConfig;
  jobInfo: JobInfo;
  svgRef?: React.Ref<SVGSVGElement>;
  children: React.ReactNode;
}

export function BlueprintSheetFrame({
  idPrefix,
  theme,
  sheetNumber,
  sheetIndex,
  sheetTitle,
  config,
  jobInfo,
  svgRef,
  children,
}: BlueprintSheetFrameProps) {
  const siteAddress = formatSiteAddress(jobInfo);
  const specSummary = `${config.width}'W × ${config.length}'L × ${config.wallHeight}'H · ${
    config.roofStyle === 'Gable' ? 'GABLE' : 'LEAN-TO'
  } ${config.roofPitch}:12 · ${config.studSpacing}" O.C.`;

  const zoneColumns = ['1', '2', '3', '4', '5', '6'];
  const zoneRows = ['A', 'B', 'C', 'D'];

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 660"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`Sheet ${sheetNumber}: ${sheetTitle}`}
    >
      <MaterialDefs idPrefix={idPrefix} theme={theme} />

      {/* Sheet Background */}
      <rect x="0" y="0" width="1000" height="660" fill={theme.bg} />

      {/* Drawing Field Engineering Grid */}
      <rect x="20" y="20" width="960" height="568" fill={`url(#${idPrefix}grid)`} />

      {/* ANSI / AIA Outer & Inner Sheet Border */}
      <rect x="8" y="8" width="984" height="644" fill="none" stroke={theme.border} strokeWidth="1.2" />
      <rect x="20" y="20" width="960" height="620" fill="none" stroke={theme.border} strokeWidth="2" />

      {/* Zone Reference Ticks & Labels */}
      {zoneColumns.map((col, idx) => {
        const xStart = 20 + (idx * 960) / 6;
        const xCenter = xStart + 960 / 12;
        return (
          <g key={col}>
            {idx > 0 && (
              <>
                <line x1={xStart} y1="8" x2={xStart} y2="20" stroke={theme.border} strokeWidth="0.9" />
                <line x1={xStart} y1="640" x2={xStart} y2="652" stroke={theme.border} strokeWidth="0.9" />
              </>
            )}
            <text
              x={xCenter}
              y="16.5"
              fill={theme.textMuted}
              fontSize="7.5"
              fontFamily={MONO_FONT}
              fontWeight="600"
              textAnchor="middle"
            >
              {col}
            </text>
            <text
              x={xCenter}
              y="649"
              fill={theme.textMuted}
              fontSize="7.5"
              fontFamily={MONO_FONT}
              fontWeight="600"
              textAnchor="middle"
            >
              {col}
            </text>
          </g>
        );
      })}

      {zoneRows.map((row, idx) => {
        const yStart = 20 + (idx * 620) / 4;
        const yCenter = yStart + 620 / 8;
        return (
          <g key={row}>
            {idx > 0 && (
              <>
                <line x1="8" y1={yStart} x2="20" y2={yStart} stroke={theme.border} strokeWidth="0.9" />
                <line x1="980" y1={yStart} x2="992" y2={yStart} stroke={theme.border} strokeWidth="0.9" />
              </>
            )}
            <text
              x="14"
              y={yCenter + 2.5}
              fill={theme.textMuted}
              fontSize="7.5"
              fontFamily={MONO_FONT}
              fontWeight="600"
              textAnchor="middle"
            >
              {row}
            </text>
            <text
              x="986"
              y={yCenter + 2.5}
              fill={theme.textMuted}
              fontSize="7.5"
              fontFamily={MONO_FONT}
              fontWeight="600"
              textAnchor="middle"
            >
              {row}
            </text>
          </g>
        );
      })}

      {/* Sheet Content */}
      <g>{children}</g>

      {/* Contractor Title Block (Bottom Band y=588..640) */}
      <g>
        <rect x="20" y="588" width="960" height="52" fill={theme.titleBarBg} stroke={theme.border} strokeWidth="1.8" />
        <line x1="226" y1="588" x2="226" y2="640" stroke={theme.border} strokeWidth="1.2" />
        <line x1="472" y1="588" x2="472" y2="640" stroke={theme.border} strokeWidth="1.2" />
        <line x1="728" y1="588" x2="728" y2="640" stroke={theme.border} strokeWidth="1.2" />
        <line x1="882" y1="588" x2="882" y2="640" stroke={theme.border} strokeWidth="1.5" />

        {/* Cell 1: CHYBA Organization */}
        <rect x="26" y="594" width="4" height="40" fill={theme.titleAccent} />
        <text x="36" y="604" fill={theme.titleAccent} fontSize="8.5" fontFamily={SANS_FONT} fontWeight="800">
          CHYBA TRADES ACADEMY
        </text>
        <text x="36" y="616" fill={theme.textPrimary} fontSize="7.5" fontFamily={SANS_FONT} fontWeight="700">
          CALIFORNIA HERITAGE YOUTHBUILD
        </text>
        <text x="36" y="627" fill={theme.textSecondary} fontSize="6.8" fontFamily={MONO_FONT}>
          CONTRACTOR CONSTRUCTION DOCUMENTS
        </text>
        <text x="36" y="636" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT}>
          IRC PRESCRIPTIVE ACCESSORY BLDG
        </text>

        {/* Cell 2: Project & Site */}
        <text x="234" y="600" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT} fontWeight="700">
          CLIENT / PROJECT SITE
        </text>
        <text x="234" y="613" fill={theme.textPrimary} fontSize="8.5" fontFamily={SANS_FONT} fontWeight="700">
          {truncateText(jobInfo.customerName || 'Redding Community Project', 32)}
        </text>
        <text x="234" y="625" fill={theme.textSecondary} fontSize="7.2" fontFamily={MONO_FONT}>
          {truncateText(siteAddress || 'Redding, CA — Yard Fabrication', 36)}
        </text>
        <text x="234" y="635" fill={theme.textMuted} fontSize="6.6" fontFamily={MONO_FONT}>
          {truncateText(config.buildModel.toUpperCase(), 38)}
        </text>

        {/* Cell 3: Drawing Sheet Title & Spec */}
        <text x="480" y="600" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT} fontWeight="700">
          DRAWING SHEET TITLE
        </text>
        <text x="480" y="614" fill={theme.titleAccent} fontSize="9.5" fontFamily={SANS_FONT} fontWeight="800">
          {truncateText(sheetTitle, 36)}
        </text>
        <text x="480" y="626" fill={theme.textPrimary} fontSize="7.2" fontFamily={MONO_FONT} fontWeight="600">
          {truncateText(specSummary, 40)}
        </text>
        <text x="480" y="636" fill={theme.textSecondary} fontSize="6.5" fontFamily={MONO_FONT}>
          {truncateText(`${config.foundationType.toUpperCase()}`, 40)}
        </text>

        {/* Cell 4: Job ID / Date / Drafter */}
        <text x="736" y="601" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT}>
          JOB ID:{' '}
          <tspan fill={theme.textPrimary} fontWeight="700">
            {truncateText(jobInfo.projectId || 'CHYBA-01', 16)}
          </tspan>
        </text>
        <text x="736" y="613" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT}>
          DATE:{' '}
          <tspan fill={theme.textPrimary} fontWeight="600">
            {truncateText(jobInfo.quoteDate || '2026', 14)}
          </tspan>
        </text>
        <text x="736" y="625" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT}>
          EST:{' '}
          <tspan fill={theme.textSecondary}>
            {truncateText(jobInfo.estimatorName || 'CHYBA Crew', 18)}
          </tspan>
        </text>
        <text x="736" y="636" fill={theme.textMuted} fontSize="6.5" fontFamily={MONO_FONT}>
          REV: <tspan fill={theme.textSecondary}>A (PERMIT / BID)</tspan>
        </text>

        {/* Cell 5: Sheet Number */}
        <text x="931" y="600" fill={theme.textMuted} fontSize="6.8" fontFamily={MONO_FONT} fontWeight="700" textAnchor="middle">
          SHEET NO.
        </text>
        <text
          x="931"
          y="624"
          fill={theme.titleAccent}
          fontSize="21"
          fontFamily={MONO_FONT}
          fontWeight="800"
          textAnchor="middle"
        >
          {sheetNumber}
        </text>
        <text x="931" y="636" fill={theme.textSecondary} fontSize="6.5" fontFamily={MONO_FONT} textAnchor="middle">
          SHEET {sheetIndex} OF 4
        </text>
      </g>
    </svg>
  );
}

interface ViewHeaderProps {
  x: number;
  y: number;
  width: number;
  title: string;
  subtitle: string;
  badge?: string;
  theme: BlueprintTheme;
}

export function ViewHeader({ x, y, width, title, subtitle, badge, theme }: ViewHeaderProps) {
  return (
    <g>
      <text x={x} y={y + 11} fill={theme.titleAccent} fontSize="9.5" fontFamily={SANS_FONT} fontWeight="800">
        {title}
      </text>
      <text x={x} y={y + 21} fill={theme.textMuted} fontSize="7" fontFamily={MONO_FONT}>
        {subtitle}
      </text>
      {badge && (
        <text
          x={x + width}
          y={y + 11}
          fill={theme.dim}
          fontSize="7.2"
          fontFamily={MONO_FONT}
          fontWeight="700"
          textAnchor="end"
        >
          {badge}
        </text>
      )}
      <line x1={x} y1={y + 25} x2={x + width} y2={y + 25} stroke={theme.borderMuted} strokeWidth="1" />
    </g>
  );
}

interface DimLineProps {
  orientation: 'horizontal' | 'vertical';
  start: number;
  end: number;
  linePos: number;
  anchorPos: number;
  label: string;
  theme: BlueprintTheme;
  color?: string;
  fontSize?: number;
}

/**
 * Architectural dimension line with 4px extension-line gap, 6px overshoot,
 * 45-degree architectural slash ticks, and background knockout behind text.
 */
export function DimLine({
  orientation,
  start,
  end,
  linePos,
  anchorPos,
  label,
  theme,
  color,
  fontSize = 8,
}: DimLineProps) {
  const strokeColor = color || theme.dim;
  const tickHalf = 4;
  const gap = 4;
  const overshoot = 6;
  const dir = linePos >= anchorPos ? 1 : -1;
  const textWidth = Math.max(24, label.length * fontSize * 0.62 + 8);
  const textHeight = fontSize + 4;

  if (orientation === 'horizontal') {
    const extStart = anchorPos + dir * gap;
    const extEnd = linePos + dir * overshoot;
    const midX = (start + end) / 2;

    return (
      <g>
        {/* Extension lines */}
        <line x1={start} y1={extStart} x2={start} y2={extEnd} stroke={strokeColor} strokeWidth="0.8" opacity="0.85" />
        <line x1={end} y1={extStart} x2={end} y2={extEnd} stroke={strokeColor} strokeWidth="0.8" opacity="0.85" />
        {/* Dimension line */}
        <line x1={start - 4} y1={linePos} x2={end + 4} y2={linePos} stroke={strokeColor} strokeWidth="0.95" />
        {/* 45° Architectural Slashes */}
        <line
          x1={start - tickHalf}
          y1={linePos + tickHalf}
          x2={start + tickHalf}
          y2={linePos - tickHalf}
          stroke={strokeColor}
          strokeWidth="1.8"
        />
        <line
          x1={end - tickHalf}
          y1={linePos + tickHalf}
          x2={end + tickHalf}
          y2={linePos - tickHalf}
          stroke={strokeColor}
          strokeWidth="1.8"
        />
        {/* Knockout & Text */}
        <rect
          x={midX - textWidth / 2}
          y={linePos - textHeight / 2}
          width={textWidth}
          height={textHeight}
          fill={theme.knockout}
          rx="1.5"
        />
        <text
          x={midX}
          y={linePos + fontSize * 0.35}
          fill={strokeColor}
          fontSize={fontSize}
          fontFamily={MONO_FONT}
          fontWeight="700"
          textAnchor="middle"
        >
          {label}
        </text>
      </g>
    );
  }

  // Vertical dimension
  const extStart = anchorPos + dir * gap;
  const extEnd = linePos + dir * overshoot;
  const midY = (start + end) / 2;

  return (
    <g>
      <line x1={extStart} y1={start} x2={extEnd} y2={start} stroke={strokeColor} strokeWidth="0.8" opacity="0.85" />
      <line x1={extStart} y1={end} x2={extEnd} y2={end} stroke={strokeColor} strokeWidth="0.8" opacity="0.85" />
      <line x1={linePos} y1={start - 4} x2={linePos} y2={end + 4} stroke={strokeColor} strokeWidth="0.95" />
      <line
        x1={linePos - tickHalf}
        y1={start + tickHalf}
        x2={linePos + tickHalf}
        y2={start - tickHalf}
        stroke={strokeColor}
        strokeWidth="1.8"
      />
      <line
        x1={linePos - tickHalf}
        y1={end + tickHalf}
        x2={linePos + tickHalf}
        y2={end - tickHalf}
        stroke={strokeColor}
        strokeWidth="1.8"
      />
      <g transform={`translate(${linePos}, ${midY}) rotate(-90)`}>
        <rect
          x={-textWidth / 2}
          y={-textHeight / 2}
          width={textWidth}
          height={textHeight}
          fill={theme.knockout}
          rx="1.5"
        />
        <text
          x="0"
          y={fontSize * 0.35}
          fill={strokeColor}
          fontSize={fontSize}
          fontFamily={MONO_FONT}
          fontWeight="700"
          textAnchor="middle"
        >
          {label}
        </text>
      </g>
    </g>
  );
}

interface LeaderCalloutProps {
  targetX: number;
  targetY: number;
  elbowX: number;
  elbowY: number;
  labelX: number;
  label: string;
  sublabel?: string;
  align?: 'start' | 'end';
  theme: BlueprintTheme;
  color?: string;
  fontSize?: number;
}

export function LeaderCallout({
  targetX,
  targetY,
  elbowX,
  elbowY,
  labelX,
  label,
  sublabel,
  align = 'start',
  theme,
  color,
  fontSize = 7,
}: LeaderCalloutProps) {
  const strokeColor = color || theme.textSecondary;
  const textX = align === 'start' ? labelX + 4 : labelX - 4;

  return (
    <g>
      <polyline
        points={`${targetX},${targetY} ${elbowX},${elbowY} ${labelX},${elbowY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth="0.9"
      />
      <circle cx={targetX} cy={targetY} r="2.2" fill={theme.highlight} stroke={strokeColor} strokeWidth="0.6" />
      <text
        x={textX}
        y={sublabel ? elbowY - 1.5 : elbowY + 2.5}
        fill={theme.textPrimary}
        fontSize={fontSize}
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor={align}
      >
        {label}
      </text>
      {sublabel && (
        <text
          x={textX}
          y={elbowY + fontSize + 1}
          fill={theme.textMuted}
          fontSize={fontSize - 0.6}
          fontFamily={MONO_FONT}
          textAnchor={align}
        >
          {sublabel}
        </text>
      )}
    </g>
  );
}

interface SlopeTriangleProps {
  x: number;
  y: number;
  pitch: number;
  direction: 'left' | 'right';
  size?: number;
  theme: BlueprintTheme;
}

/**
 * Standard architectural roof pitch triangle (12 horizontal, pitch vertical).
 */
export function SlopeTriangle({
  x,
  y,
  pitch,
  direction,
  size = 24,
  theme,
}: SlopeTriangleProps) {
  const rise = (size * pitch) / 12;
  const dirSign = direction === 'right' ? 1 : -1;
  const xRun = x + dirSign * size;
  const yRise = y + rise;

  return (
    <g>
      <polygon
        points={`${x},${y} ${xRun},${y} ${xRun},${yRise}`}
        fill="none"
        stroke={theme.highlight}
        strokeWidth="1.1"
      />
      <text
        x={x + (dirSign * size) / 2}
        y={y - 3}
        fill={theme.highlight}
        fontSize="7"
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor="middle"
      >
        12
      </text>
      <text
        x={xRun + dirSign * 4}
        y={y + rise / 2 + 2.5}
        fill={theme.highlight}
        fontSize="7"
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor={direction === 'right' ? 'start' : 'end'}
      >
        {pitch}
      </text>
    </g>
  );
}

interface SectionCutMarkerProps {
  x1: number;
  x2: number;
  y: number;
  sectionLetter?: string;
  targetSheet?: string;
  theme: BlueprintTheme;
}

/**
 * Architectural cutting plane line with section bubbles and directional view arrows.
 */
export function SectionCutMarker({
  x1,
  x2,
  y,
  sectionLetter = 'A',
  targetSheet = 'S-3',
  theme,
}: SectionCutMarkerProps) {
  const r = 10;
  const leftBubbleX = x1 - 12;
  const rightBubbleX = x2 + 12;

  return (
    <g>
      {/* Cutting Plane Line (Long-Short-Short Dash) */}
      <line
        x1={leftBubbleX + r}
        y1={y}
        x2={rightBubbleX - r}
        y2={y}
        stroke={theme.highlight}
        strokeWidth="1.4"
        strokeDasharray="12,3,2,3"
      />

      {/* Left Callout Bubble & View Arrow (Looking Up / North) */}
      <polygon
        points={`${leftBubbleX - r},${y - 3} ${leftBubbleX},${y - r - 7} ${leftBubbleX + r},${y - 3}`}
        fill={theme.highlight}
      />
      <circle cx={leftBubbleX} cy={y} r={r} fill={theme.knockout} stroke={theme.highlight} strokeWidth="1.5" />
      <line x1={leftBubbleX - r} y1={y} x2={leftBubbleX + r} y2={y} stroke={theme.highlight} strokeWidth="1" />
      <text
        x={leftBubbleX}
        y={y - 2}
        fill={theme.highlight}
        fontSize="7.5"
        fontFamily={MONO_FONT}
        fontWeight="800"
        textAnchor="middle"
      >
        {sectionLetter}
      </text>
      <text
        x={leftBubbleX}
        y={y + 7.5}
        fill={theme.textPrimary}
        fontSize="6.2"
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor="middle"
      >
        {targetSheet}
      </text>

      {/* Right Callout Bubble & View Arrow */}
      <polygon
        points={`${rightBubbleX - r},${y - 3} ${rightBubbleX},${y - r - 7} ${rightBubbleX + r},${y - 3}`}
        fill={theme.highlight}
      />
      <circle cx={rightBubbleX} cy={y} r={r} fill={theme.knockout} stroke={theme.highlight} strokeWidth="1.5" />
      <line x1={rightBubbleX - r} y1={y} x2={rightBubbleX + r} y2={y} stroke={theme.highlight} strokeWidth="1" />
      <text
        x={rightBubbleX}
        y={y - 2}
        fill={theme.highlight}
        fontSize="7.5"
        fontFamily={MONO_FONT}
        fontWeight="800"
        textAnchor="middle"
      >
        {sectionLetter}
      </text>
      <text
        x={rightBubbleX}
        y={y + 7.5}
        fill={theme.textPrimary}
        fontSize="6.2"
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor="middle"
      >
        {targetSheet}
      </text>
    </g>
  );
}

interface ElevationDatumProps {
  xStart: number;
  xTarget: number;
  y: number;
  label: string;
  elevationText: string;
  align?: 'left' | 'right';
  theme: BlueprintTheme;
}

/**
 * Architectural elevation datum target circle + horizontal reference line.
 */
export function ElevationDatum({
  xStart,
  xTarget,
  y,
  label,
  elevationText,
  align = 'right',
  theme,
}: ElevationDatumProps) {
  const r = 4.5;
  const cx = align === 'right' ? xTarget + 6 : xTarget - 6;

  return (
    <g>
      <line
        x1={xStart}
        y1={y}
        x2={xTarget}
        y2={y}
        stroke={theme.dim}
        strokeWidth="0.7"
        strokeDasharray="4,3"
        opacity="0.85"
      />
      <circle cx={cx} cy={y} r={r} fill={theme.knockout} stroke={theme.dim} strokeWidth="1" />
      <path d={`M ${cx} ${y - r} A ${r} ${r} 0 0 1 ${cx + r} ${y} L ${cx} ${y} Z`} fill={theme.dim} />
      <path d={`M ${cx} ${y + r} A ${r} ${r} 0 0 1 ${cx - r} ${y} L ${cx} ${y} Z`} fill={theme.dim} />
      <text
        x={align === 'right' ? cx + 8 : cx - 8}
        y={y - 1.5}
        fill={theme.textPrimary}
        fontSize="6.6"
        fontFamily={MONO_FONT}
        fontWeight="700"
        textAnchor={align === 'right' ? 'start' : 'end'}
      >
        {label}
      </text>
      <text
        x={align === 'right' ? cx + 8 : cx - 8}
        y={y + 6.5}
        fill={theme.dim}
        fontSize="6.5"
        fontFamily={MONO_FONT}
        fontWeight="600"
        textAnchor={align === 'right' ? 'start' : 'end'}
      >
        {elevationText}
      </text>
    </g>
  );
}

export function NorthArrow({ x, y, theme }: { x: number; y: number; theme: BlueprintTheme }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle cx="0" cy="0" r="14" fill={theme.knockout} stroke={theme.border} strokeWidth="1.2" />
      <polygon points="0,-11 4.5,4 0,1 -4.5,4" fill={theme.titleAccent} />
      <polygon points="0,-11 0,1 -4.5,4" fill={theme.linePrimary} opacity="0.85" />
      <text x="0" y="11" fill={theme.textPrimary} fontSize="6.5" fontFamily={MONO_FONT} fontWeight="800" textAnchor="middle">
        PLAN N
      </text>
    </g>
  );
}

export function GraphicScaleBar({
  x,
  y,
  pxPerFt,
  theme,
}: {
  x: number;
  y: number;
  pxPerFt: number;
  theme: BlueprintTheme;
}) {
  const stepFt = pxPerFt >= 19 ? 2 : 4;
  const segCount = 2; // 0', 2', 4' or 0', 4', 8' — guaranteed compact fit
  const segPx = stepFt * pxPerFt;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <text x="0" y="-4" fill={theme.textMuted} fontSize="6.2" fontFamily={MONO_FONT} fontWeight="700">
        GRAPHIC SCALE (FEET)
      </text>
      {Array.from({ length: segCount }).map((_, idx) => (
        <rect
          key={idx}
          x={idx * segPx}
          y="0"
          width={segPx}
          height="5"
          fill={idx % 2 === 0 ? theme.linePrimary : theme.knockout}
          stroke={theme.linePrimary}
          strokeWidth="0.9"
        />
      ))}
      {Array.from({ length: segCount + 1 }).map((_, idx) => (
        <text
          key={idx}
          x={idx * segPx}
          y="13"
          fill={theme.textSecondary}
          fontSize="6.2"
          fontFamily={MONO_FONT}
          textAnchor="middle"
        >
          {idx * stepFt}&apos;
        </text>
      ))}
    </g>
  );
}

interface CrossBoxProps {
  x: number;
  y: number;
  width: number;
  height: number;
  theme: BlueprintTheme;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

/**
 * Standard architectural cut-lumber symbol (rectangle with diagonal cross lines).
 */
export function CrossBox({
  x,
  y,
  width,
  height,
  theme,
  fill,
  stroke,
  strokeWidth = 1.1,
}: CrossBoxProps) {
  const boxFill = fill || theme.framingFill;
  const boxStroke = stroke || theme.linePrimary;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={boxFill} stroke={boxStroke} strokeWidth={strokeWidth} />
      <line x1={x} y1={y} x2={x + width} y2={y + height} stroke={boxStroke} strokeWidth="0.7" opacity="0.85" />
      <line x1={x + width} y1={y} x2={x} y2={y + height} stroke={boxStroke} strokeWidth="0.7" opacity="0.85" />
    </g>
  );
}
