import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  CheckCircle2,
  Download,
  FileText,
  Grid2x2,
  Layers,
  Maximize2,
  Moon,
  Printer,
  Ruler,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { formatSiteAddress, type JobInfo, type ShedConfig } from '../lib/bidStorage';
import {
  computeBlueprintMetrics,
  formatFeetInches,
  formatInchesToFeetInches,
} from '../lib/blueprintGeometry';
import { getBlueprintTheme, type BlueprintThemeMode } from './BlueprintPrimitives';
import {
  SheetA1FloorAndElevations,
  SheetS1FoundationAndFloor,
  SheetS2WallFraming,
  SheetS3RoofAndSection,
} from './BlueprintSheets';

type ActiveSheetKey = 'A-1' | 'S-1' | 'S-2' | 'S-3' | 'all';

interface BlueprintSchematicPanelProps {
  config: ShedConfig;
  jobInfo: JobInfo;
  onBackToTakeoff: () => void;
}

const SHEET_OPTIONS: Array<{ key: ActiveSheetKey; shortLabel: string; fullTitle: string }> = [
  { key: 'A-1', shortLabel: 'A-1 Floor & Elevations', fullTitle: 'Sheet A-1: Floor Plan & Exterior Elevations' },
  { key: 'S-1', shortLabel: 'S-1 Foundation & Floor', fullTitle: 'Sheet S-1: Foundation & Floor Framing Plan' },
  { key: 'S-2', shortLabel: 'S-2 Wall Framing', fullTitle: 'Sheet S-2: Wall Framing Elevations & Details' },
  { key: 'S-3', shortLabel: 'S-3 Roof & Section A-A', fullTitle: 'Sheet S-3: Roof Framing Plan & Section A-A' },
  { key: 'all', shortLabel: 'All 4 Sheets', fullTitle: 'Complete 4-Sheet Construction Drawing Set' },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function BlueprintSchematicPanel({
  config,
  jobInfo,
  onBackToTakeoff,
}: BlueprintSchematicPanelProps) {
  const [activeSheet, setActiveSheet] = useState<ActiveSheetKey>('A-1');
  const [themeMode, setThemeMode] = useState<BlueprintThemeMode>('blueprint');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const activeSvgRef = useRef<SVGSVGElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const metrics = useMemo(() => computeBlueprintMetrics(config), [config]);
  const theme = useMemo(() => getBlueprintTheme(themeMode), [themeMode]);

  const showExportNotice = (message: string) => {
    setExportNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setExportNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  const safeProjectId = (jobInfo.projectId || 'CHYBA_Shed').replace(/[^a-zA-Z0-9_-]/g, '_');

  const triggerFileDownload = (content: string, mimeType: string, filename: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadActiveSvg = () => {
    if (activeSheet === 'all') {
      handlePrintOrDownloadBlueprintSet();
      return;
    }
    const svgEl = activeSvgRef.current;
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    let svgMarkup = serializer.serializeToString(svgEl);
    if (!svgMarkup.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svgMarkup = svgMarkup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
    const filename = `${safeProjectId}_Sheet_${activeSheet}.svg`;
    triggerFileDownload(`${xmlHeader}${svgMarkup}`, 'image/svg+xml;charset=utf-8', filename);
    showExportNotice(`Downloaded vector blueprint ${filename}`);
  };

  const handlePrintOrDownloadBlueprintSet = () => {
    const blacklineTheme = getBlueprintTheme('blackline');
    const container = document.createElement('div');
    const root = createRoot(container);
    let svgsMarkup: string[] = [];

    try {
      flushSync(() => {
        root.render(
          <div>
            <SheetA1FloorAndElevations
              config={config}
              jobInfo={jobInfo}
              metrics={metrics}
              theme={blacklineTheme}
              idPrefix="print-a1-"
            />
            <SheetS1FoundationAndFloor
              config={config}
              jobInfo={jobInfo}
              metrics={metrics}
              theme={blacklineTheme}
              idPrefix="print-s1-"
            />
            <SheetS2WallFraming
              config={config}
              jobInfo={jobInfo}
              metrics={metrics}
              theme={blacklineTheme}
              idPrefix="print-s2-"
            />
            <SheetS3RoofAndSection
              config={config}
              jobInfo={jobInfo}
              metrics={metrics}
              theme={blacklineTheme}
              idPrefix="print-s3-"
            />
          </div>,
        );
      });

      const serializer = new XMLSerializer();
      svgsMarkup = Array.from(container.querySelectorAll('svg')).map((svg) =>
        serializer.serializeToString(svg),
      );
    } finally {
      root.unmount();
    }

    const siteAddr = formatSiteAddress(jobInfo) || 'Redding, CA — CHYBA Yard Build';
    const doorRow = metrics.doorSpec;
    const windowRowsHtml = metrics.windowSpecs
      .map(
        (w) => `
        <tr>
          <td><strong>${escapeHtml(w.mark)}</strong></td>
          <td>24" × 36" Single-Hung Vinyl Shed Window (${escapeHtml(w.wall.toUpperCase())} WALL)</td>
          <td>${w.unitWidthIn}" × ${w.unitHeightIn}"</td>
          <td>${w.roWidthIn}" × ${w.roHeightIn}" (Sill @ ${w.sillHeightIn}" A.F.F.)</td>
          <td>${escapeHtml(w.headerSpec)}</td>
          <td>${escapeHtml(w.sillNote)}</td>
        </tr>`,
      )
      .join('');

    const notesHtml = metrics.generalNotes
      .map((note, idx) => `<li><strong>${idx + 1}.</strong> ${escapeHtml(note)}</li>`)
      .join('');

    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(jobInfo.projectId)} - CHYBA Contractor Blueprint Set</title>
  <style>
    @page { size: landscape; margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      margin: 0;
      padding: 12px;
      color: #0f172a;
      background: #f1f5f9;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #7E1524;
      color: #fff;
      padding: 10px 16px;
      border-radius: 6px;
      margin-bottom: 12px;
      border-bottom: 3px solid #F4B323;
    }
    .toolbar button {
      background: #F4B323;
      color: #4A0B14;
      border: none;
      padding: 8px 16px;
      font-weight: 800;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    .sheet-page {
      background: #fff;
      padding: 6px;
      margin: 0 auto 14px auto;
      border: 1px solid #cbd5e1;
      max-width: 1120px;
      page-break-after: always;
      break-after: page;
    }
    .sheet-page svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .schedules-page {
      background: #fff;
      padding: 20px 24px;
      margin: 0 auto;
      border: 1.5px solid #0f172a;
      max-width: 1120px;
    }
    h1 { font-size: 16px; margin: 0 0 4px 0; color: #7E1524; text-transform: uppercase; }
    h2 { font-size: 12px; margin: 14px 0 6px 0; text-transform: uppercase; border-bottom: 1.5px solid #0f172a; padding-bottom: 3px; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      font-size: 11px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
      margin-bottom: 12px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 10px; }
    th, td { border: 1px solid #334155; padding: 5px 7px; text-align: left; }
    th { background: #e2e8f0; text-transform: uppercase; font-size: 9.5px; }
    ul.notes { margin: 0; padding-left: 16px; font-size: 10px; line-height: 1.45; }
    ul.notes li { margin-bottom: 4px; list-style: none; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet-page { border: none; padding: 0; margin: 0; max-width: none; }
      .sheet-page svg { max-height: 186mm; }
      .schedules-page { border: none; padding: 4mm; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>CHYBA CONTRACTOR BLUEPRINT SET (4 SHEETS + SCHEDULES)</strong>
      <div style="font-size:11px;opacity:0.9;">Job ${escapeHtml(jobInfo.projectId)} · ${config.width}'W × ${config.length}'L × ${config.wallHeight}'H ${escapeHtml(config.roofStyle)} (${config.roofPitch}:12)</div>
    </div>
    <button onclick="window.print()">PRINT BLUEPRINT SET (CTRL+P)</button>
  </div>

  ${svgsMarkup
    .map(
      (svg) => `<div class="sheet-page">${svg}</div>`,
    )
    .join('\n')}

  <div class="schedules-page">
    <h1>CHYBA Construction Specifications, Schedules &amp; IRC Prescriptive Notes</h1>
    <div style="font-size:11px;color:#475569;margin-bottom:10px;">
      California Heritage YouthBuild Academy · Contractor Reference Document (Sheet 5 of 5)
    </div>

    <div class="meta-grid">
      <div><strong>JOB CODE:</strong><br/>${escapeHtml(jobInfo.projectId)}</div>
      <div><strong>CLIENT / SITE:</strong><br/>${escapeHtml(jobInfo.customerName)}<br/>${escapeHtml(siteAddr)}</div>
      <div><strong>BUILDING SPEC:</strong><br/>${config.width}'W × ${config.length}'L × ${config.wallHeight}'H (${metrics.floorAreaSqFt} SF)</div>
      <div><strong>ESTIMATOR / DATE:</strong><br/>${escapeHtml(jobInfo.estimatorName)}<br/>${escapeHtml(jobInfo.quoteDate)}</div>
    </div>

    <h2>1. Structural Framing &amp; Cut Summary</h2>
    <table>
      <thead>
        <tr>
          <th>Assembly</th>
          <th>Primary Members &amp; Spacing</th>
          <th>Calculated Cut / Geometry</th>
          <th>Envelope &amp; Fastening Spec</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Foundation</strong></td>
          <td>${metrics.isSlab ? '4" Concrete Slab (3,000 PSI)' : `${metrics.skidCount}× 4×4×${config.length}' PT Skids`}</td>
          <td>${metrics.isSlab ? `${metrics.slabAnchorCount}× Wedge Anchors @ 4'-0" O.C.` : metrics.hasPiers ? `${metrics.totalPierBlocks}× Pier Blocks @ ~4'-0" O.C.` : 'Compacted Gravel Bearing Pad'}</td>
          <td>${metrics.isSlab ? '5.5" Sill Sealer + 6-Mil Vapor Barrier' : 'UC4A Ground Contact Pressure Treated'}</td>
        </tr>
        <tr>
          <td><strong>Floor Framing</strong></td>
          <td>${metrics.isSlab ? 'Monolithic Thickened Edge (12"×8")' : `${metrics.floorJoistCount}× 2×6×${config.width}' PT @ ${config.joistSpacing}" O.C.`}</td>
          <td>${metrics.isSlab ? 'N/A (Concrete Slab)' : `2× 2×6×${config.length}' PT Rim Joists`}</td>
          <td>${metrics.isSlab ? '6×6 W1.4×W1.4 WWF Reinforcing' : `3/4" T&G OSB (${metrics.subfloorSheetsCount} Shts) + Subfloor Glue`}</td>
        </tr>
        <tr>
          <td><strong>Wall Framing</strong></td>
          <td>${metrics.finalStudsCount}× 2×4 SPF Studs @ ${config.studSpacing}" O.C.</td>
          <td>${metrics.studCutLengthLabel} Pre-Cut Studs · ${metrics.headerBoardCount}× 8' Headers</td>
          <td>${escapeHtml(config.sidingType)} · Interior: ${escapeHtml(config.interiorFinish)}</td>
        </tr>
        <tr>
          <td><strong>Roof Framing</strong></td>
          <td>${metrics.rafterCount}× ${metrics.rafterMemberSize} #2 SPF @ 24" O.C.</td>
          <td>Cut: ${formatFeetInches(metrics.rafterLengthFt)} (${metrics.rafterLengthFt.toFixed(2)}') · ${metrics.rafterStockLengthFt}' Stock</td>
          <td>7/16" OSB (${metrics.totalRoofAreaSqFt.toFixed(0)} SF) · ${escapeHtml(config.roofingMaterial)} · ${escapeHtml(config.ventilation)}</td>
        </tr>
      </tbody>
    </table>

    <h2>2. Door &amp; Window Schedule</h2>
    <table>
      <thead>
        <tr>
          <th>Mark</th>
          <th>Unit Description</th>
          <th>Unit Size</th>
          <th>Rough Opening (R.O.)</th>
          <th>Header</th>
          <th>Hardware / Sill Note</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${doorRow.mark}</strong></td>
          <td>${escapeHtml(doorRow.label)} (Front Entry Wall)</td>
          <td>${doorRow.unitWidthIn}" × ${doorRow.unitHeightIn}"</td>
          <td>${doorRow.roWidthIn}" × ${doorRow.roHeightIn}"</td>
          <td>${escapeHtml(doorRow.headerSpec)}</td>
          <td>${escapeHtml(doorRow.hardware)}</td>
        </tr>
        ${windowRowsHtml || '<tr><td colspan="6"><em>No windows configured in current shed specification.</em></td></tr>'}
      </tbody>
    </table>

    <h2>3. General Construction &amp; IRC Prescriptive Notes</h2>
    <ul class="notes">${notesHtml}</ul>
  </div>
</body>
</html>`;

    const filename = `${safeProjectId}_CHYBA_Blueprint_Set.html`;
    triggerFileDownload(htmlDoc, 'text/html;charset=utf-8', filename);
    showExportNotice(`Downloaded 4-sheet printable Blueprint Set (${filename}) — open in browser and press Ctrl+P to print or Save as PDF!`);
  };

  const renderSingleSheet = (sheet: Exclude<ActiveSheetKey, 'all'>, prefix: string, ref?: React.Ref<SVGSVGElement>) => {
    const props = { config, jobInfo, metrics, theme, idPrefix: prefix, svgRef: ref };
    if (sheet === 'A-1') return <SheetA1FloorAndElevations {...props} />;
    if (sheet === 'S-1') return <SheetS1FoundationAndFloor {...props} />;
    if (sheet === 'S-2') return <SheetS2WallFraming {...props} />;
    return <SheetS3RoofAndSection {...props} />;
  };

  return (
    <div className="no-print space-y-5">
      {/* Main Blueprint Viewer Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[#7E1524]" />
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Contractor Blueprint Set &amp; Framing Schematics
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {config.width}&apos;W × {config.length}&apos;L × {config.wallHeight}&apos;H {config.roofStyle} ·{' '}
              {config.roofPitch}:12 Pitch · {config.foundationType} · 4-Sheet IRC Construction Package
            </p>
          </div>
          <button
            onClick={onBackToTakeoff}
            className="text-xs text-[#7E1524] font-semibold hover:underline cursor-pointer"
          >
            Back to Takeoff Table &rarr;
          </button>
        </div>

        {/* Sheet Selector + Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Sheet Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {SHEET_OPTIONS.map((opt) => {
              const isActive = activeSheet === opt.key;
              return (
                <button
                  key={opt.key}
                  onClick={() => setActiveSheet(opt.key)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    isActive
                      ? 'bg-[#7E1524] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  title={opt.fullTitle}
                >
                  {opt.key === 'all' && <Grid2x2 className="w-3.5 h-3.5" />}
                  <span>{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Drafting Tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setThemeMode((prev) => (prev === 'blueprint' ? 'blackline' : 'blueprint'))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              title="Toggle between Classic Cyanotype Blueprint and CAD White Print Linework"
            >
              {themeMode === 'blueprint' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>CAD White</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-700" />
                  <span>Classic Blueprint</span>
                </>
              )}
            </button>

            <button
              onClick={() => setIsExpanded(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              title="Open fullscreen blueprint light-table view"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
              <span>Expand</span>
            </button>

            <button
              onClick={handleDownloadActiveSvg}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              title={activeSheet === 'all' ? 'Download complete 4-sheet HTML package' : `Download Sheet ${activeSheet} as scalable SVG`}
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>{activeSheet === 'all' ? 'Export Set' : `SVG (${activeSheet})`}</span>
            </button>

            <button
              onClick={handlePrintOrDownloadBlueprintSet}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Generate printable 4-sheet landscape CAD Blueprint Set + Schedules HTML/PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#7E1524]" />
              <span>Print / Save Blueprint Set</span>
            </button>
          </div>
        </div>

        {/* Export Feedback Banner */}
        {exportNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{exportNotice}</span>
            </div>
            <button onClick={() => setExportNotice(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Sheet Viewport */}
        {activeSheet === 'all' ? (
          <div className="grid grid-cols-1 gap-4">
            {(['A-1', 'S-1', 'S-2', 'S-3'] as const).map((sheetKey) => {
              const meta = SHEET_OPTIONS.find((s) => s.key === sheetKey);
              return (
                <div
                  key={sheetKey}
                  className="rounded-lg overflow-hidden border border-slate-300 shadow-sm bg-slate-900"
                >
                  <div className="bg-slate-800 text-slate-200 px-3 py-1.5 text-[0.6875rem] font-mono font-bold flex items-center justify-between">
                    <span>{meta?.fullTitle}</span>
                    <button
                      onClick={() => setActiveSheet(sheetKey)}
                      className="text-amber-300 hover:underline cursor-pointer"
                    >
                      Focus Sheet {sheetKey} &rarr;
                    </button>
                  </div>
                  {renderSingleSheet(sheetKey, `all-${sheetKey}-${themeMode}-`)}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg overflow-hidden border border-slate-300 shadow-sm">
            {renderSingleSheet(activeSheet, `main-${activeSheet}-${themeMode}-`, activeSvgRef)}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* CONTRACTOR REFERENCE SCHEDULES & CUT SUMMARY                     */}
      {/* ================================================================ */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-5">
        {/* 1. Structural Framing & Cut Summary Grid */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#7E1524] flex items-center gap-1.5 mb-3">
            <Layers className="w-4 h-4 text-[#F4B323]" />
            Structural Framing &amp; Cut Summary
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[0.6875rem] font-bold uppercase text-slate-500">Footprint &amp; Elevations</div>
              <div className="font-bold text-slate-900 font-mono mt-1">
                {config.width}&apos;-0&quot; × {config.length}&apos;-0&quot; ({metrics.floorAreaSqFt} SF)
              </div>
              <div className="text-slate-600 mt-1 space-y-0.5">
                <div>Plate Height: {config.wallHeight}&apos;-0&quot;</div>
                <div>Ridge / Peak (Grade): {formatFeetInches(metrics.peakHeightFromGradeFt)}</div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[0.6875rem] font-bold uppercase text-slate-500">Foundation &amp; Floor</div>
              <div className="font-bold text-slate-900 font-mono mt-1">
                {metrics.isSlab ? '4" Monolithic Slab' : `${metrics.skidCount}× 4×4 PT Skids`}
              </div>
              <div className="text-slate-600 mt-1 space-y-0.5">
                {metrics.isSlab ? (
                  <>
                    <div>{metrics.slabAnchorCount}× 1/2&quot; Wedge Anchors @ 4&apos; O.C.</div>
                    <div>12&quot;×8&quot; Edge Footing + Sill Sealer</div>
                  </>
                ) : (
                  <>
                    <div>
                      {metrics.floorJoistCount}× 2×6 PT Joists @ {config.joistSpacing}&quot; O.C.
                    </div>
                    <div>
                      3/4&quot; T&amp;G OSB ({metrics.subfloorSheetsCount} Shts)
                      {metrics.hasPiers ? ` · ${metrics.totalPierBlocks} Piers` : ''}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[0.6875rem] font-bold uppercase text-slate-500">Wall Framing</div>
              <div className="font-bold text-slate-900 font-mono mt-1">
                {metrics.finalStudsCount}× 2×4 ({metrics.studCutLengthLabel})
              </div>
              <div className="text-slate-600 mt-1 space-y-0.5">
                <div>Spacing: {config.studSpacing}&quot; O.C. · Dbl Top Plate</div>
                <div>
                  Headers: {metrics.headerBoardCount}× 2×6×8&apos;
                  {metrics.hasTransitBraces ? ' · +4 Transit Braces' : ''}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[0.6875rem] font-bold uppercase text-slate-500">Roof Framing &amp; Cut Length</div>
              <div className="font-bold text-slate-900 font-mono mt-1">
                {metrics.rafterCount}× {metrics.rafterMemberSize} @ 24&quot; O.C.
              </div>
              <div className="text-slate-600 mt-1 space-y-0.5">
                <div>
                  Cut: {formatFeetInches(metrics.rafterLengthFt)} ({metrics.rafterLengthFt.toFixed(2)}&apos;) ·{' '}
                  {metrics.rafterStockLengthFt}&apos; Stock
                </div>
                <div>
                  Roof Area: {metrics.totalRoofAreaSqFt.toFixed(0)} SF ({metrics.roofSquares.toFixed(2)} Sqs)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Door & Window Schedule */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#7E1524] flex items-center gap-1.5 mb-2.5">
            <FileText className="w-4 h-4 text-[#F4B323]" />
            Door &amp; Window Schedule
          </h4>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[0.6875rem] uppercase">
                  <th className="py-2 px-3 font-bold">Mark</th>
                  <th className="py-2 px-3 font-bold">Description</th>
                  <th className="py-2 px-3 font-bold">Unit Size</th>
                  <th className="py-2 px-3 font-bold">Rough Opening</th>
                  <th className="py-2 px-3 font-bold">Header</th>
                  <th className="py-2 px-3 font-bold">Hardware / Sill Spec</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono font-bold text-[#7E1524]">{metrics.doorSpec.mark}</td>
                  <td className="py-2 px-3 font-medium text-slate-900">
                    {metrics.doorSpec.label} <span className="text-slate-500">(Front Entry)</span>
                  </td>
                  <td className="py-2 px-3 font-mono">
                    {metrics.doorSpec.unitWidthIn}&quot; × {metrics.doorSpec.unitHeightIn}&quot;
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-sky-800">
                    {metrics.doorSpec.roWidthIn}&quot; × {metrics.doorSpec.roHeightIn}&quot;
                  </td>
                  <td className="py-2 px-3 font-mono text-[0.6875rem]">{metrics.doorSpec.headerSpec}</td>
                  <td className="py-2 px-3 text-slate-600">{metrics.doorSpec.hardware}</td>
                </tr>
                {metrics.windowSpecs.map((win) => (
                  <tr key={win.mark} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono font-bold text-[#7E1524]">{win.mark}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      24&quot; × 36&quot; Single-Hung Vinyl Window{' '}
                      <span className="text-slate-500">
                        ({win.wall === 'right' ? 'Right' : 'Left'} Wall @ {formatFeetInches(win.centerAlongLengthFt)})
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {win.unitWidthIn}&quot; × {win.unitHeightIn}&quot;
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-sky-800">
                      {win.roWidthIn}&quot; × {win.roHeightIn}&quot;{' '}
                      <span className="text-slate-500">(Sill {win.sillHeightIn}&quot;)</span>
                    </td>
                    <td className="py-2 px-3 font-mono text-[0.6875rem]">{win.headerSpec}</td>
                    <td className="py-2 px-3 text-slate-600">{win.sillNote}</td>
                  </tr>
                ))}
                {metrics.windowSpecs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-2.5 px-3 text-slate-500 italic">
                      No side-wall windows selected in current configuration.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. General Construction & IRC Prescriptive Notes */}
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7E1524]">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            General Construction &amp; IRC Prescriptive Notes
          </div>
          <ol className="space-y-1.5 text-[0.72rem] text-slate-700 leading-relaxed">
            {metrics.generalNotes.map((note, idx) => (
              <li key={idx} className="font-mono">
                <span className="font-bold text-slate-900">{idx + 1}. </span>
                {note}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* ================================================================ */}
      {/* FULLSCREEN LIGHT-TABLE MODAL                                     */}
      {/* ================================================================ */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Blueprint Light Table"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white px-4 py-2.5 rounded-t-xl border border-slate-700">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['A-1', 'S-1', 'S-2', 'S-3'] as const).map((sheetKey) => {
                const currentSheet = activeSheet === 'all' ? 'A-1' : activeSheet;
                const isSelected = currentSheet === sheetKey;
                return (
                  <button
                    key={sheetKey}
                    onClick={() => setActiveSheet(sheetKey)}
                    className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                      isSelected
                        ? 'bg-[#F4B323] text-[#4A0B14]'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Sheet {sheetKey}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setThemeMode((prev) => (prev === 'blueprint' ? 'blackline' : 'blueprint'))}
                className="px-2.5 py-1 rounded text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                {themeMode === 'blueprint' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                    <span>CAD White</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                    <span>Classic Blueprint</span>
                  </>
                )}
              </button>

              <button
                onClick={handlePrintOrDownloadBlueprintSet}
                className="px-2.5 py-1 rounded text-xs font-bold bg-[#F4B323] hover:bg-[#e0a218] text-[#4A0B14] flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Set</span>
              </button>

              <button
                onClick={() => setIsExpanded(false)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Close expanded view (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-950 border-x border-b border-slate-700 rounded-b-xl p-3 sm:p-4 flex items-center justify-center">
            <div className="w-full max-w-6xl shadow-2xl rounded overflow-hidden border border-slate-700">
              {renderSingleSheet(
                activeSheet === 'all' ? 'A-1' : activeSheet,
                `modal-${activeSheet}-${themeMode}-`,
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
