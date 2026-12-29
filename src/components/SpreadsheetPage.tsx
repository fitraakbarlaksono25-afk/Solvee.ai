import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  BarChart3,
  Bold,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Grid,
  Italic,
  Keyboard,
  LayoutTemplate,
  Link2,
  List,
  Lock,
  Merge,
  MessageSquarePlus,
  PaintBucket,
  Paintbrush,
  Plus,
  Printer,
  Redo2,
  RefreshCw,
  Search,
  Sigma,
  Sparkles,
  Star,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  WrapText,
  X,
} from 'lucide-react';
import {
  cellKey,
  colIndexToLetter,
  createDefaultWorkbook,
  createEmptySheet,
  evaluateWorkbookCell,
  expandRangeKeys,
  exportSheetToCsv,
  formatCellValue,
  FORMULA_REFERENCE_GUIDE,
  getConditionalStyleForCell,
  loadWorkbookFromStorage,
  parseCellRef,
  parseCsvToCells,
  parseMergeBounds,
  remapRangeRefOnInsertDelete,
  saveWorkbookToStorage,
  shiftFormulaOnInsertDelete,
  shiftFormulaRefs,
  SPREADSHEET_TEMPLATES,
  type BorderPreset,
  type CellData,
  type CellStyle,
  type ConditionalFormatRule,
  type NumberFormatType,
  type SheetData,
  type WorkbookData,
} from '../utils/spreadsheetEngine';
import { callFreeAiChatBrowser, extractJsonFromAiText } from '../utils/freeAiClient';

export interface SpreadsheetPageProps {
  defaultTitle?: string;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

const SHEET_PALETTE = [
  '#000000', '#434343', '#666666', '#999999', '#cccccc', '#efefef', '#f3f3f3', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#9900ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#d9d2e9',
  '#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#8e7cc3',
  '#065f46', '#0f9d58', '#1a73e8', '#1e3a8a', '#312e81', '#0f172a', '#1e293b', '#334155',
];

const TAB_COLORS = ['', '#0f9d58', '#1a73e8', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#475569'];

const FONT_FAMILIES = [
  { id: '', label: 'Default' },
  { id: 'Arial, sans-serif', label: 'Arial' },
  { id: 'Inter, system-ui, sans-serif', label: 'Inter' },
  { id: 'Georgia, serif', label: 'Georgia' },
  { id: '"Courier New", monospace', label: 'Courier' },
  { id: 'ui-monospace, monospace', label: 'Mono' },
];

const ZOOM_LEVELS = [50, 75, 90, 100, 110, 125, 150];
const CHART_PALETTE = ['#1a73e8', '#0f9d58', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#64748b'];

type ChartKind = 'bar' | 'line' | 'area' | 'pie';
type MenuId = 'file' | 'edit' | 'view' | 'insert' | 'format' | 'data' | 'tools' | 'help' | null;
type ToolbarPopover = 'textColor' | 'fillColor' | 'borderColor' | 'borders' | 'formats' | 'functions' | 'zoom' | 'valign' | 'align' | 'allSheets' | null;

interface AiSheetResponse {
  mode: 'create_sheet' | 'answer';
  message: string;
  sheetName?: string;
  headers?: string[];
  rows?: Array<Array<string | number>>;
  numberFormats?: Array<NumberFormatType | undefined>;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function borderStyleCss(
  preset?: BorderPreset,
  borderColor = '#1e293b',
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'double',
  borderWidth?: 1 | 2 | 3,
): React.CSSProperties {
  if (!preset || preset === 'none') return {};
  const w = borderWidth || 1;
  const st = borderStyle || 'solid';
  const base = `${st === 'double' ? Math.max(3, w) : w}px ${st} ${borderColor}`;
  const thick = `${Math.max(2, w)}px ${st === 'double' ? 'double' : st} ${borderColor}`;
  switch (preset) {
    case 'all':
    case 'outer':
      return { borderTop: base, borderRight: base, borderBottom: base, borderLeft: base };
    case 'thick_outer':
      return { borderTop: thick, borderRight: thick, borderBottom: thick, borderLeft: thick };
    case 'top':
      return { borderTop: base };
    case 'bottom':
      return { borderBottom: base };
    case 'top_bottom':
      return { borderTop: base, borderBottom: base };
    case 'left':
      return { borderLeft: base };
    case 'right':
      return { borderRight: base };
    case 'thick_bottom':
      return { borderBottom: thick };
    case 'double_bottom':
      return { borderBottom: `3px double ${borderColor}` };
    case 'dashed_all':
      return {
        borderTop: `${w}px dashed ${borderColor}`,
        borderRight: `${w}px dashed ${borderColor}`,
        borderBottom: `${w}px dashed ${borderColor}`,
        borderLeft: `${w}px dashed ${borderColor}`,
      };
    case 'dotted_all':
      return {
        borderTop: `${w}px dotted ${borderColor}`,
        borderRight: `${w}px dotted ${borderColor}`,
        borderBottom: `${w}px dotted ${borderColor}`,
        borderLeft: `${w}px dotted ${borderColor}`,
      };
    default:
      return {};
  }
}

export const SpreadsheetPage: React.FC<SpreadsheetPageProps> = ({
  defaultTitle,
  onRequestManualRefresh,
}) => {
  const [workbook, setWorkbook] = useState<WorkbookData>(() => {
    const loaded = loadWorkbookFromStorage();
    if (defaultTitle && (loaded.title === 'Solvee Trading Workbook' || loaded.title === 'BullScope Trading Workbook')) {
      return { ...loaded, title: defaultTitle };
    }
    return loaded;
  });
  const [undoStack, setUndoStack] = useState<WorkbookData[]>([]);
  const [redoStack, setRedoStack] = useState<WorkbookData[]>([]);
  const [isStarred, setIsStarred] = useState<boolean>(false);
  const [editingTitle, setEditingTitle] = useState<boolean>(false);
  const [titleDraft, setTitleDraft] = useState<string>('');
  const [savedLabel, setSavedLabel] = useState<string>('Tersimpan otomatis');

  const [selectedCell, setSelectedCell] = useState<string>('A1');
  const [rangeAnchor, setRangeAnchor] = useState<string>('A1');
  const [isDraggingSelect, setIsDraggingSelect] = useState<boolean>(false);
  const [fillDragTarget, setFillDragTarget] = useState<string | null>(null);
  const fillDraggingRef = useRef<boolean>(false);
  const fillDragTargetRef = useRef<string | null>(null);

  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [nameBoxDraft, setNameBoxDraft] = useState<string>('A1');
  const [nameBoxFocused, setNameBoxFocused] = useState<boolean>(false);
  const [showFormulas, setShowFormulas] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(100);
  const [painterStyle, setPainterStyle] = useState<CellStyle | null>(null);

  // Internal clipboard for Cut/Copy/Paste
  const [clipboard, setClipboard] = useState<{
    cells: Array<{ dr: number; dc: number; data: CellData }>;
    isCut: boolean;
    sourceKeys: string[];
    origin: { row: number; col: number };
  } | null>(null);

  // Menus & popovers (rendered with fixed viewport-clamped anchor coordinates so overflow-x-auto never clips them)
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [openPopover, setOpenPopover] = useState<ToolbarPopover>(null);
  const [sheetMenuId, setSheetMenuId] = useState<string | null>(null);
  const [anchorPos, setAnchorPos] = useState<{ left: number; top: number; bottom: number; right: number } | null>(null);
  const [filterPopoverCol, setFilterPopoverCol] = useState<number | null>(null);
  const [filterSearchDraft, setFilterSearchDraft] = useState<string>('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; cellKey: string; row: number; col: number } | null>(null);

  // Modals / Drawers
  const [showTemplates, setShowTemplates] = useState<boolean>(false);
  const [showFormulaGuide, setShowFormulaGuide] = useState<boolean>(false);
  const [showChartPanel, setShowChartPanel] = useState<boolean>(false);
  const [showAiPanel, setShowAiPanel] = useState<boolean>(false);
  const [showFindModal, setShowFindModal] = useState<boolean>(false);
  const [showCondDrawer, setShowCondDrawer] = useState<boolean>(false);
  const [showNoteModal, setShowNoteModal] = useState<boolean>(false);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [showLinkModal, setShowLinkModal] = useState<boolean>(false);
  const [linkDraft, setLinkDraft] = useState<string>('');
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);

  // Border / line styling defaults + Formula Guide filter state
  const [activeBorderColor, setActiveBorderColor] = useState<string>('#1e293b');
  const [activeBorderStyle, setActiveBorderStyle] = useState<'solid' | 'dashed' | 'dotted' | 'double'>('solid');
  const [activeBorderWidth, setActiveBorderWidth] = useState<1 | 2 | 3>(1);
  const [formulaSearch, setFormulaSearch] = useState<string>('');
  const [formulaCategory, setFormulaCategory] = useState<string>('Semua');

  // Find & Replace state
  const [findQuery, setFindQuery] = useState<string>('');
  const [replaceQuery, setReplaceQuery] = useState<string>('');
  const [findCaseSensitive, setFindCaseSensitive] = useState<boolean>(false);

  // Conditional Formatting form state
  const [cfOperator, setCfOperator] = useState<ConditionalFormatRule['operator']>('positive');
  const [cfValue, setCfValue] = useState<string>('');
  const [cfBg, setCfBg] = useState<string>('#d9ead3');
  const [cfColor, setCfColor] = useState<string>('#065f46');
  const [cfBold, setCfBold] = useState<boolean>(true);

  // Sheet rename inline state
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState<string>('');

  // Chart settings
  const [chartType, setChartType] = useState<ChartKind>('bar');
  const [chartLabelCol, setChartLabelCol] = useState<number>(0);
  const [chartValueCol, setChartValueCol] = useState<number>(6);
  const [chartMaxRows, setChartMaxRows] = useState<number>(15);

  // AI Copilot state (Gemini + Keyless Free Public AI via Server & Browser fallback)
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [aiLogs, setAiLogs] = useState<Array<{ role: 'user' | 'ai'; text: string; provider?: string }>>([
    {
      role: 'ai',
      text: 'Halo! Saya Asisten AI Spreadsheet. Ketik perintah seperti *"Buat tabel anggaran bulanan 2026"* atau *"Analisa performa jurnal trading di sheet ini"*.',
    },
  ]);

  const [notice, setNotice] = useState<string | null>(null);
  const [syncingPrices, setSyncingPrices] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);
  const cellInputRef = useRef<HTMLInputElement>(null);
  const colResizeRef = useRef<{ col: number; startX: number; startW: number } | null>(null);
  const rowResizeRef = useRef<{ row: number; startY: number; startH: number } | null>(null);

  const activeSheet = useMemo<SheetData>(
    () => workbook.sheets.find((s) => s.id === workbook.activeSheetId) || workbook.sheets[0],
    [workbook],
  );

  // Persist automatically
  useEffect(() => {
    saveWorkbookToStorage(workbook);
    setSavedLabel(`Tersimpan ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`);
  }, [workbook]);

  // Close menus on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-gs-menu]')) {
        setOpenMenu(null);
        setOpenPopover(null);
        setSheetMenuId(null);
        setFilterPopoverCol(null);
      }
      if (!target.closest('[data-gs-context]')) {
        setContextMenu(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const captureAnchor = useCallback((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setAnchorPos({ left: r.left, top: r.top, bottom: r.bottom, right: r.right });
  }, []);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const commitWorkbook = useCallback(
    (updater: (prev: WorkbookData) => WorkbookData, recordUndo = true) => {
      setWorkbook((prev) => {
        const next = updater(prev);
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-39), prev]);
          setRedoStack([]);
        }
        return { ...next, updatedAt: new Date().toISOString() };
      });
    },
    [],
  );

  const updateActiveSheet = useCallback(
    (updater: (sheet: SheetData) => SheetData, recordUndo = true) => {
      commitWorkbook(
        (prev) => ({
          ...prev,
          sheets: prev.sheets.map((s) => (s.id === prev.activeSheetId ? updater(s) : s)),
        }),
        recordUndo,
      );
    },
    [commitWorkbook],
  );

  const selectedBounds = useMemo(() => {
    const a = parseCellRef(rangeAnchor) || { row: 0, col: 0 };
    const b = parseCellRef(selectedCell) || { row: 0, col: 0 };
    return {
      r1: Math.min(a.row, b.row),
      c1: Math.min(a.col, b.col),
      r2: Math.max(a.row, b.row),
      c2: Math.max(a.col, b.col),
    };
  }, [rangeAnchor, selectedCell]);

  const selectedRangeLabel = useMemo(() => {
    const start = cellKey(selectedBounds.r1, selectedBounds.c1);
    const end = cellKey(selectedBounds.r2, selectedBounds.c2);
    return start === end ? start : `${start}:${end}`;
  }, [selectedBounds]);

  useEffect(() => {
    if (!nameBoxFocused) setNameBoxDraft(selectedRangeLabel);
  }, [selectedRangeLabel, nameBoxFocused]);

  const selectedRangeKeys = useMemo(() => expandRangeKeys(selectedRangeLabel), [selectedRangeLabel]);
  const selectedRangeKeySet = useMemo(() => new Set(selectedRangeKeys), [selectedRangeKeys]);

  const selectedCellData: CellData | undefined = activeSheet.cells[selectedCell];
  const activeStyle: CellStyle = selectedCellData?.style || {};

  // Evaluate visible sheet cells
  const evaluatedMap = useMemo(() => {
    const out: Record<string, ReturnType<typeof evaluateWorkbookCell>> = {};
    for (const key of Object.keys(activeSheet.cells)) {
      out[key] = evaluateWorkbookCell(workbook, activeSheet.id, key);
    }
    return out;
  }, [workbook, activeSheet]);

  // Live selection summary stats (like Google Sheets bottom-right)
  const selectionStats = useMemo(() => {
    const nums: number[] = [];
    let nonEmpty = 0;
    for (const k of selectedRangeKeys) {
      const val = evaluatedMap[k];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        nonEmpty++;
        if (typeof val === 'number' && Number.isFinite(val)) nums.push(val);
      }
    }
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      count: nonEmpty,
      numCount: nums.length,
      sum,
      avg: nums.length ? sum / nums.length : 0,
      min: nums.length ? Math.min(...nums) : 0,
      max: nums.length ? Math.max(...nums) : 0,
    };
  }, [selectedRangeKeys, evaluatedMap]);

  // Merge map lookup
  const mergeInfo = useMemo(() => {
    const origins = new Map<string, { rowSpan: number; colSpan: number; ref: string }>();
    const covered = new Set<string>();
    for (const ref of activeSheet.merges || []) {
      const b = parseMergeBounds(ref);
      if (!b) continue;
      const origin = cellKey(b.r1, b.c1);
      origins.set(origin, { rowSpan: b.r2 - b.r1 + 1, colSpan: b.c2 - b.c1 + 1, ref: b.ref });
      for (let r = b.r1; r <= b.r2; r++) {
        for (let c = b.c1; c <= b.c2; c++) {
          const k = cellKey(r, c);
          if (k !== origin) covered.add(k);
        }
      }
    }
    return { origins, covered };
  }, [activeSheet.merges]);

  // Formula autocomplete suggestions
  const formulaSuggestions = useMemo(() => {
    const val = editingCell ? editValue : selectedCellData?.raw || '';
    if (!editingCell || !val.startsWith('=')) return [];
    const match = val.match(/(?:^|[+\-*/^=(,&;])([A-Za-z]+)$/);
    if (!match) return [];
    const prefix = match[1].toUpperCase();
    return FORMULA_REFERENCE_GUIDE.filter((f) => f.name.startsWith(prefix)).slice(0, 7);
  }, [editingCell, editValue, selectedCellData]);

  // Commit edited cell value
  const commitEdit = useCallback(
    (moveDir?: 'down' | 'right' | 'up' | 'left', explicitKey?: string, explicitVal?: string) => {
      const key = explicitKey || editingCell;
      if (!key) return;
      const val = explicitVal !== undefined ? explicitVal : editValue;
      updateActiveSheet((sheet) => {
        const nextCells = { ...sheet.cells };
        const existing = nextCells[key];
        if (val === '' && !existing?.style) {
          delete nextCells[key];
        } else {
          nextCells[key] = { ...existing, raw: val };
        }
        return { ...sheet, cells: nextCells };
      });
      setEditingCell(null);
      if (moveDir) {
        const ref = parseCellRef(key);
        if (ref) {
          const nr = Math.max(0, Math.min(activeSheet.rowCount - 1, ref.row + (moveDir === 'down' ? 1 : moveDir === 'up' ? -1 : 0)));
          const nc = Math.max(0, Math.min(activeSheet.colCount - 1, ref.col + (moveDir === 'right' ? 1 : moveDir === 'left' ? -1 : 0)));
          const nk = cellKey(nr, nc);
          setSelectedCell(nk);
          setRangeAnchor(nk);
        }
      }
    },
    [editingCell, editValue, updateActiveSheet, activeSheet.rowCount, activeSheet.colCount],
  );

  const startEditing = useCallback(
    (key: string, initialValue?: string) => {
      if (activeSheet.cells[key]?.style?.locked) {
        flashNotice('Sel ini terkunci dan diproteksi.');
        return;
      }
      setEditingCell(key);
      setEditValue(initialValue !== undefined ? initialValue : activeSheet.cells[key]?.raw || '');
      window.setTimeout(() => cellInputRef.current?.focus(), 0);
    },
    [activeSheet.cells, flashNotice],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (!prev.length) return prev;
      const target = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-39), workbook]);
      setWorkbook(target);
      return prev.slice(0, -1);
    });
  }, [workbook]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (!prev.length) return prev;
      const target = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-39), workbook]);
      setWorkbook(target);
      return prev.slice(0, -1);
    });
  }, [workbook]);

  const applyStyle = useCallback(
    (patch: Partial<CellStyle>) => {
      updateActiveSheet((sheet) => {
        const nextCells = { ...sheet.cells };
        for (const k of selectedRangeKeys) {
          const existing = nextCells[k] || { raw: '' };
          nextCells[k] = {
            ...existing,
            style: { ...(existing.style || {}), ...patch },
          };
        }
        return { ...sheet, cells: nextCells };
      });
    },
    [updateActiveSheet, selectedRangeKeys],
  );

  const handleClearValues = useCallback(() => {
    let lockedCount = 0;
    updateActiveSheet((sheet) => {
      const nextCells = { ...sheet.cells };
      for (const k of selectedRangeKeys) {
        if (nextCells[k]?.style?.locked) {
          lockedCount++;
          continue;
        }
        if (nextCells[k]) {
          nextCells[k] = { ...nextCells[k], raw: '' };
        }
      }
      return { ...sheet, cells: nextCells };
    });
    if (lockedCount > 0) {
      flashNotice(`${lockedCount} sel terlindungi/terkunci tidak dapat dihapus.`);
    }
  }, [updateActiveSheet, selectedRangeKeys, flashNotice]);

  const handleClearFormat = useCallback(() => {
    updateActiveSheet((sheet) => {
      const nextCells = { ...sheet.cells };
      for (const k of selectedRangeKeys) {
        if (nextCells[k]) {
          nextCells[k] = { raw: nextCells[k].raw };
        }
      }
      return { ...sheet, cells: nextCells };
    });
    flashNotice('Format sel dibersihkan.');
  }, [updateActiveSheet, selectedRangeKeys, flashNotice]);

  // Copy / Cut / Paste
  const handleCopy = useCallback(
    (isCut = false) => {
      const items: Array<{ dr: number; dc: number; data: CellData }> = [];
      for (let r = selectedBounds.r1; r <= selectedBounds.r2; r++) {
        for (let c = selectedBounds.c1; c <= selectedBounds.c2; c++) {
          const k = cellKey(r, c);
          if (activeSheet.cells[k]) {
            items.push({
              dr: r - selectedBounds.r1,
              dc: c - selectedBounds.c1,
              data: JSON.parse(JSON.stringify(activeSheet.cells[k])) as CellData,
            });
          }
        }
      }
      setClipboard({
        cells: items,
        isCut,
        sourceKeys: selectedRangeKeys,
        origin: { row: selectedBounds.r1, col: selectedBounds.c1 },
      });
      // Write TSV to system clipboard
      const rows: string[] = [];
      for (let r = selectedBounds.r1; r <= selectedBounds.r2; r++) {
        const cols: string[] = [];
        for (let c = selectedBounds.c1; c <= selectedBounds.c2; c++) {
          const val = evaluatedMap[cellKey(r, c)];
          cols.push(val === null || val === undefined ? '' : String(val));
        }
        rows.push(cols.join('\t'));
      }
      navigator.clipboard?.writeText(rows.join('\n')).catch(() => {});
      flashNotice(isCut ? `Cut ${selectedRangeKeys.length} sel` : `Salin ${selectedRangeKeys.length} sel`);
    },
    [selectedBounds, activeSheet.cells, selectedRangeKeys, evaluatedMap, flashNotice],
  );

  const handleCopyTsv = useCallback(() => {
    const rows: string[] = [];
    for (let r = selectedBounds.r1; r <= selectedBounds.r2; r++) {
      const cols: string[] = [];
      for (let c = selectedBounds.c1; c <= selectedBounds.c2; c++) {
        const val = evaluatedMap[cellKey(r, c)];
        cols.push(val === null || val === undefined ? '' : String(val));
      }
      rows.push(cols.join('\t'));
    }
    const tsvContent = rows.join('\n');
    navigator.clipboard?.writeText(tsvContent).then(() => {
      flashNotice(`Format TSV (${selectedRangeKeys.length} sel) siap ditempel ke Google Sheets.`);
    }).catch(() => {
      flashNotice('Gagal menyalin format TSV.');
    });
  }, [selectedBounds, evaluatedMap, selectedRangeKeys.length, flashNotice]);

  const handlePaste = useCallback(async () => {
    const dest = parseCellRef(selectedCell) || { row: 0, col: 0 };
    if (clipboard) {
      let lockedIgnored = 0;
      updateActiveSheet((sheet) => {
        const nextCells = { ...sheet.cells };
        if (clipboard.isCut) {
          for (const sk of clipboard.sourceKeys) {
            if (!nextCells[sk]?.style?.locked) delete nextCells[sk];
          }
        }
        const dRow = dest.row - clipboard.origin.row;
        const dCol = dest.col - clipboard.origin.col;
        for (const item of clipboard.cells) {
          const tr = dest.row + item.dr;
          const tc = dest.col + item.dc;
          if (tr >= 0 && tr < sheet.rowCount && tc >= 0 && tc < sheet.colCount) {
            const k = cellKey(tr, tc);
            if (nextCells[k]?.style?.locked) {
              lockedIgnored++;
              continue;
            }
            const raw = clipboard.isCut ? item.data.raw : shiftFormulaRefs(item.data.raw, dRow, dCol);
            nextCells[k] = { ...item.data, raw };
          }
        }
        return { ...sheet, cells: nextCells };
      });
      if (clipboard.isCut) setClipboard(null);
      flashNotice(lockedIgnored > 0 ? `Data ditempel (${lockedIgnored} sel terkunci dilewati).` : 'Data berhasil ditempel.');
      return;
    }

    // Fallback to OS/Browser system clipboard (Excel/Sheets TSV or plain text)
    try {
      const sysText = await navigator.clipboard?.readText();
      if (!sysText) return;
      const lines = sysText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
      if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
      let lockedIgnored = 0;
      updateActiveSheet((sheet) => {
        const nextCells = { ...sheet.cells };
        lines.forEach((line, rOff) => {
          const cols = line.split('\t');
          cols.forEach((val, cOff) => {
            const tr = dest.row + rOff;
            const tc = dest.col + cOff;
            if (tr >= 0 && tr < sheet.rowCount && tc >= 0 && tc < sheet.colCount) {
              const k = cellKey(tr, tc);
              if (nextCells[k]?.style?.locked) {
                lockedIgnored++;
                return;
              }
              nextCells[k] = { ...(nextCells[k] || {}), raw: val };
            }
          });
        });
        return { ...sheet, cells: nextCells };
      });
      flashNotice(lockedIgnored > 0 ? `Data ditempel (${lockedIgnored} sel terkunci dilewati).` : 'Data dari clipboard berhasil ditempel.');
    } catch {
      flashNotice('Gunakan Ctrl+C lalu Ctrl+V pada sel yang ingin disalin.');
    }
  }, [clipboard, selectedCell, updateActiveSheet, flashNotice]);

  // Fill Handle auto-fill (supports Down, Up, Right, Left + numeric sequences + shifted formulas)
  const applyFillToTarget = useCallback(
    (targetKey: string) => {
      const targetRef = parseCellRef(targetKey);
      if (!targetRef) return;
      const { r1, c1, r2, c2 } = selectedBounds;
      let applied = false;
      updateActiveSheet((sheet) => {
        const nextCells = { ...sheet.cells };
        if (targetRef.row > r2) {
          applied = true;
          for (let c = c1; c <= c2; c++) {
            const src = sheet.cells[cellKey(r2, c)];
            if (!src) continue;
            const prevSrc = r2 > r1 ? sheet.cells[cellKey(r2 - 1, c)] : undefined;
            const nCurr = Number(src.raw);
            const nPrev = prevSrc ? Number(prevSrc.raw) : NaN;
            const isSeq = !src.raw.startsWith('=') && src.raw.trim() !== '' && prevSrc?.raw.trim() !== '' && Number.isFinite(nCurr) && Number.isFinite(nPrev);
            const step = isSeq ? nCurr - nPrev : 0;
            for (let r = r2 + 1; r <= targetRef.row; r++) {
              const raw = src.raw.startsWith('=')
                ? shiftFormulaRefs(src.raw, r - r2, 0)
                : isSeq
                  ? String(Number((nCurr + step * (r - r2)).toFixed(6)))
                  : src.raw;
              nextCells[cellKey(r, c)] = { raw, style: src.style ? { ...src.style } : undefined };
            }
          }
        } else if (targetRef.row < r1) {
          applied = true;
          for (let c = c1; c <= c2; c++) {
            const src = sheet.cells[cellKey(r1, c)];
            if (!src) continue;
            const nextSrc = r2 > r1 ? sheet.cells[cellKey(r1 + 1, c)] : undefined;
            const nCurr = Number(src.raw);
            const nNext = nextSrc ? Number(nextSrc.raw) : NaN;
            const isSeq = !src.raw.startsWith('=') && src.raw.trim() !== '' && nextSrc?.raw.trim() !== '' && Number.isFinite(nCurr) && Number.isFinite(nNext);
            const step = isSeq ? nNext - nCurr : 0;
            for (let r = r1 - 1; r >= targetRef.row; r--) {
              const raw = src.raw.startsWith('=')
                ? shiftFormulaRefs(src.raw, r - r1, 0)
                : isSeq
                  ? String(Number((nCurr - step * (r1 - r)).toFixed(6)))
                  : src.raw;
              nextCells[cellKey(r, c)] = { raw, style: src.style ? { ...src.style } : undefined };
            }
          }
        } else if (targetRef.col > c2) {
          applied = true;
          for (let r = r1; r <= r2; r++) {
            const src = sheet.cells[cellKey(r, c2)];
            if (!src) continue;
            const prevSrc = c2 > c1 ? sheet.cells[cellKey(r, c2 - 1)] : undefined;
            const nCurr = Number(src.raw);
            const nPrev = prevSrc ? Number(prevSrc.raw) : NaN;
            const isSeq = !src.raw.startsWith('=') && src.raw.trim() !== '' && prevSrc?.raw.trim() !== '' && Number.isFinite(nCurr) && Number.isFinite(nPrev);
            const step = isSeq ? nCurr - nPrev : 0;
            for (let c = c2 + 1; c <= targetRef.col; c++) {
              const raw = src.raw.startsWith('=')
                ? shiftFormulaRefs(src.raw, 0, c - c2)
                : isSeq
                  ? String(Number((nCurr + step * (c - c2)).toFixed(6)))
                  : src.raw;
              nextCells[cellKey(r, c)] = { raw, style: src.style ? { ...src.style } : undefined };
            }
          }
        } else if (targetRef.col < c1) {
          applied = true;
          for (let r = r1; r <= r2; r++) {
            const src = sheet.cells[cellKey(r, c1)];
            if (!src) continue;
            const nextSrc = c2 > c1 ? sheet.cells[cellKey(r, c1 + 1)] : undefined;
            const nCurr = Number(src.raw);
            const nNext = nextSrc ? Number(nextSrc.raw) : NaN;
            const isSeq = !src.raw.startsWith('=') && src.raw.trim() !== '' && nextSrc?.raw.trim() !== '' && Number.isFinite(nCurr) && Number.isFinite(nNext);
            const step = isSeq ? nNext - nCurr : 0;
            for (let c = c1 - 1; c >= targetRef.col; c--) {
              const raw = src.raw.startsWith('=')
                ? shiftFormulaRefs(src.raw, 0, c - c1)
                : isSeq
                  ? String(Number((nCurr - step * (c1 - c)).toFixed(6)))
                  : src.raw;
              nextCells[cellKey(r, c)] = { raw, style: src.style ? { ...src.style } : undefined };
            }
          }
        }
        return { ...sheet, cells: nextCells };
      });
      if (applied) {
        if (targetRef.row > r2) setSelectedCell(cellKey(targetRef.row, c2));
        else if (targetRef.row < r1) setRangeAnchor(cellKey(targetRef.row, c1));
        else if (targetRef.col > c2) setSelectedCell(cellKey(r2, targetRef.col));
        else if (targetRef.col < c1) setRangeAnchor(cellKey(r1, targetRef.col));
        flashNotice('Auto-fill rumus & data berhasil diterapkan.');
      }
    },
    [selectedBounds, updateActiveSheet, flashNotice],
  );

  // Fill preview cells set during drag
  const fillPreviewSet = useMemo(() => {
    const out = new Set<string>();
    if (!fillDragTarget) return out;
    const t = parseCellRef(fillDragTarget);
    if (!t) return out;
    const { r1, c1, r2, c2 } = selectedBounds;
    if (t.row > r2) {
      for (let r = r2 + 1; r <= t.row; r++) for (let c = c1; c <= c2; c++) out.add(cellKey(r, c));
    } else if (t.row < r1) {
      for (let r = t.row; r < r1; r++) for (let c = c1; c <= c2; c++) out.add(cellKey(r, c));
    } else if (t.col > c2) {
      for (let r = r1; r <= r2; r++) for (let c = c2 + 1; c <= t.col; c++) out.add(cellKey(r, c));
    } else if (t.col < c1) {
      for (let r = r1; r <= r2; r++) for (let c = t.col; c < c1; c++) out.add(cellKey(r, c));
    }
    return out;
  }, [fillDragTarget, selectedBounds]);

  // Keep latest applyFillToTarget ref so mouseup listener stays stable
  const applyFillRef = useRef(applyFillToTarget);
  applyFillRef.current = applyFillToTarget;

  // Column & Row Resize Listeners + Drag Finish
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (colResizeRef.current) {
        const { col, startX, startW } = colResizeRef.current;
        const nextW = Math.max(48, Math.min(480, startW + (e.clientX - startX)));
        updateActiveSheet(
          (sheet) => ({ ...sheet, colWidths: { ...sheet.colWidths, [col]: nextW } }),
          false,
        );
      } else if (rowResizeRef.current) {
        const { row, startY, startH } = rowResizeRef.current;
        const nextH = Math.max(20, Math.min(180, startH + (e.clientY - startY)));
        updateActiveSheet(
          (sheet) => ({
            ...sheet,
            rowHeights: { ...(sheet.rowHeights || {}), [row]: nextH },
          }),
          false,
        );
      }
    };
    const onUp = () => {
      colResizeRef.current = null;
      rowResizeRef.current = null;
      setIsDraggingSelect(false);
      if (fillDraggingRef.current && fillDragTargetRef.current) {
        applyFillRef.current(fillDragTargetRef.current);
      }
      fillDraggingRef.current = false;
      fillDragTargetRef.current = null;
      setFillDragTarget(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [updateActiveSheet]);

  // Global keyboard shortcuts inside spreadsheet
  const handleContainerKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    const isTypingInput =
      target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setShowFindModal(true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      setShowFindModal(true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === '/') {
      e.preventDefault();
      setShowShortcutsModal(true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      handleCopyTsv();
      return;
    }
    if (isTypingInput || editingCell) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyStyle({ bold: !activeStyle.bold });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyStyle({ italic: !activeStyle.italic });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      applyStyle({ underline: !activeStyle.underline });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      handleCopy(false);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      handleCopy(true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      void handlePaste();
      return;
    }
    if (e.key === 'Escape') {
      if (painterStyle) setPainterStyle(null);
      setOpenMenu(null);
      setOpenPopover(null);
      setSheetMenuId(null);
      setFilterPopoverCol(null);
      setContextMenu(null);
      return;
    }

    const ref = parseCellRef(selectedCell) || { row: 0, col: 0 };
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      const dc = e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey) ? 1 : e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 0;
      const nr = Math.max(0, Math.min(activeSheet.rowCount - 1, ref.row + dr));
      const nc = Math.max(0, Math.min(activeSheet.colCount - 1, ref.col + dc));
      const nk = cellKey(nr, nc);
      setSelectedCell(nk);
      if (!e.shiftKey) setRangeAnchor(nk);
      return;
    }
    if (e.key === ' ' && selectedCellData?.style?.checkbox) {
      e.preventDefault();
      const nextVal = String(selectedCellData.raw || '').toUpperCase() === 'TRUE' ? 'FALSE' : 'TRUE';
      updateActiveSheet((sheet) => ({
        ...sheet,
        cells: { ...sheet.cells, [selectedCell]: { ...sheet.cells[selectedCell], raw: nextVal } },
      }));
      return;
    }
    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      startEditing(selectedCell);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      handleClearValues();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startEditing(selectedCell, e.key);
    }
  };

  // Insert / Delete Rows & Columns (remaps formulas, merges, conditional rules, dimensions, hidden/filter state)
  const insertRowAt = (rowIdx: number) => {
    updateActiveSheet((sheet) => {
      const nextCells: Record<string, CellData> = {};
      for (const [k, data] of Object.entries(sheet.cells)) {
        const ref = parseCellRef(k);
        if (!ref) continue;
        const shiftedRaw = shiftFormulaOnInsertDelete(data.raw, 'row', rowIdx, 1);
        const targetRow = ref.row >= rowIdx ? ref.row + 1 : ref.row;
        nextCells[cellKey(targetRow, ref.col)] = { ...data, raw: shiftedRaw };
      }
      const nextHeights: Record<number, number> = {};
      for (const [rStr, h] of Object.entries(sheet.rowHeights || {})) {
        const r = Number(rStr);
        nextHeights[r >= rowIdx ? r + 1 : r] = h;
      }
      return {
        ...sheet,
        rowCount: sheet.rowCount + 1,
        cells: nextCells,
        rowHeights: nextHeights,
        hiddenRows: (sheet.hiddenRows || []).map((r) => (r >= rowIdx ? r + 1 : r)),
        merges: (sheet.merges || [])
          .map((m) => remapRangeRefOnInsertDelete(m, 'row', rowIdx, 1))
          .filter((x): x is string => Boolean(x)),
        conditionalRules: (sheet.conditionalRules || []).map((cr) => ({
          ...cr,
          range: remapRangeRefOnInsertDelete(cr.range, 'row', rowIdx, 1) || cr.range,
        })),
      };
    });
    flashNotice(`Baris disisipkan pada baris ${rowIdx + 1}.`);
  };

  const deleteRowAt = (rowIdx: number) => {
    updateActiveSheet((sheet) => {
      if (sheet.rowCount <= 2) return sheet;
      const nextCells: Record<string, CellData> = {};
      for (const [k, data] of Object.entries(sheet.cells)) {
        const ref = parseCellRef(k);
        if (!ref || ref.row === rowIdx) continue;
        const shiftedRaw = shiftFormulaOnInsertDelete(data.raw, 'row', rowIdx, -1);
        const targetRow = ref.row > rowIdx ? ref.row - 1 : ref.row;
        nextCells[cellKey(targetRow, ref.col)] = { ...data, raw: shiftedRaw };
      }
      const nextHeights: Record<number, number> = {};
      for (const [rStr, h] of Object.entries(sheet.rowHeights || {})) {
        const r = Number(rStr);
        if (r === rowIdx) continue;
        nextHeights[r > rowIdx ? r - 1 : r] = h;
      }
      return {
        ...sheet,
        rowCount: sheet.rowCount - 1,
        cells: nextCells,
        rowHeights: nextHeights,
        hiddenRows: (sheet.hiddenRows || [])
          .filter((r) => r !== rowIdx)
          .map((r) => (r > rowIdx ? r - 1 : r)),
        merges: (sheet.merges || [])
          .map((m) => remapRangeRefOnInsertDelete(m, 'row', rowIdx, -1))
          .filter((x): x is string => Boolean(x)),
        conditionalRules: (sheet.conditionalRules || [])
          .map((cr) => {
            const remapped = remapRangeRefOnInsertDelete(cr.range, 'row', rowIdx, -1);
            return remapped ? { ...cr, range: remapped } : null;
          })
          .filter((x): x is ConditionalFormatRule => Boolean(x)),
      };
    });
    flashNotice(`Baris ${rowIdx + 1} dihapus.`);
  };

  const insertColAt = (colIdx: number) => {
    updateActiveSheet((sheet) => {
      if (sheet.colCount >= 26) return sheet;
      const nextCells: Record<string, CellData> = {};
      for (const [k, data] of Object.entries(sheet.cells)) {
        const ref = parseCellRef(k);
        if (!ref) continue;
        const shiftedRaw = shiftFormulaOnInsertDelete(data.raw, 'col', colIdx, 1);
        const targetCol = ref.col >= colIdx ? ref.col + 1 : ref.col;
        nextCells[cellKey(ref.row, targetCol)] = { ...data, raw: shiftedRaw };
      }
      const nextWidths: Record<number, number> = {};
      for (const [cStr, w] of Object.entries(sheet.colWidths)) {
        const c = Number(cStr);
        nextWidths[c >= colIdx ? c + 1 : c] = w;
      }
      const nextColFilters: Record<number, string[]> = {};
      for (const [cStr, vals] of Object.entries(sheet.columnFilters || {})) {
        const c = Number(cStr);
        nextColFilters[c >= colIdx ? c + 1 : c] = vals;
      }
      return {
        ...sheet,
        colCount: Math.min(26, sheet.colCount + 1),
        cells: nextCells,
        colWidths: nextWidths,
        columnFilters: nextColFilters,
        hiddenCols: (sheet.hiddenCols || []).map((c) => (c >= colIdx ? c + 1 : c)),
        merges: (sheet.merges || [])
          .map((m) => remapRangeRefOnInsertDelete(m, 'col', colIdx, 1))
          .filter((x): x is string => Boolean(x)),
        conditionalRules: (sheet.conditionalRules || []).map((cr) => ({
          ...cr,
          range: remapRangeRefOnInsertDelete(cr.range, 'col', colIdx, 1) || cr.range,
        })),
      };
    });
    flashNotice(`Kolom disisipkan pada ${colIndexToLetter(colIdx)}.`);
  };

  const deleteColAt = (colIdx: number) => {
    updateActiveSheet((sheet) => {
      if (sheet.colCount <= 2) return sheet;
      const nextCells: Record<string, CellData> = {};
      for (const [k, data] of Object.entries(sheet.cells)) {
        const ref = parseCellRef(k);
        if (!ref || ref.col === colIdx) continue;
        const shiftedRaw = shiftFormulaOnInsertDelete(data.raw, 'col', colIdx, -1);
        const targetCol = ref.col > colIdx ? ref.col - 1 : ref.col;
        nextCells[cellKey(ref.row, targetCol)] = { ...data, raw: shiftedRaw };
      }
      const nextWidths: Record<number, number> = {};
      for (const [cStr, w] of Object.entries(sheet.colWidths)) {
        const c = Number(cStr);
        if (c === colIdx) continue;
        nextWidths[c > colIdx ? c - 1 : c] = w;
      }
      const nextColFilters: Record<number, string[]> = {};
      for (const [cStr, vals] of Object.entries(sheet.columnFilters || {})) {
        const c = Number(cStr);
        if (c === colIdx) continue;
        nextColFilters[c > colIdx ? c - 1 : c] = vals;
      }
      return {
        ...sheet,
        colCount: sheet.colCount - 1,
        cells: nextCells,
        colWidths: nextWidths,
        columnFilters: nextColFilters,
        hiddenCols: (sheet.hiddenCols || [])
          .filter((c) => c !== colIdx)
          .map((c) => (c > colIdx ? c - 1 : c)),
        merges: (sheet.merges || [])
          .map((m) => remapRangeRefOnInsertDelete(m, 'col', colIdx, -1))
          .filter((x): x is string => Boolean(x)),
        conditionalRules: (sheet.conditionalRules || [])
          .map((cr) => {
            const remapped = remapRangeRefOnInsertDelete(cr.range, 'col', colIdx, -1);
            return remapped ? { ...cr, range: remapped } : null;
          })
          .filter((x): x is ConditionalFormatRule => Boolean(x)),
      };
    });
    flashNotice(`Kolom ${colIndexToLetter(colIdx)} dihapus.`);
  };

  const toggleMergeSelection = () => {
    const ref = selectedRangeLabel;
    if (!ref.includes(':')) {
      flashNotice('Pilih minimal 2 sel untuk menggabungkan (merge).');
      return;
    }
    updateActiveSheet((sheet) => {
      const current = sheet.merges || [];
      const exists = current.includes(ref);
      const nextMerges = exists
        ? current.filter((m) => m !== ref)
        : [...current.filter((m) => {
            const b = parseMergeBounds(m);
            if (!b) return false;
            return (
              b.r2 < selectedBounds.r1 ||
              b.r1 > selectedBounds.r2 ||
              b.c2 < selectedBounds.c1 ||
              b.c1 > selectedBounds.c2
            );
          }), ref];
      return { ...sheet, merges: nextMerges };
    });
    flashNotice('Merge/Unmerge sel diperbarui.');
  };

  const handleSortByCol = (colIdx: number, asc: boolean) => {
    updateActiveSheet((sheet) => {
      const rows: Array<{ r: number; cells: Record<number, CellData>; sortVal: string | number }> = [];
      let lastRow = 0;
      for (let r = 1; r < sheet.rowCount; r++) {
        const rowCells: Record<number, CellData> = {};
        let hasAny = false;
        for (let c = 0; c < sheet.colCount; c++) {
          const data = sheet.cells[cellKey(r, c)];
          if (data && data.raw !== '') {
            hasAny = true;
            rowCells[c] = data;
          }
        }
        if (hasAny) {
          lastRow = r;
          const ev = evaluateWorkbookCell(workbook, sheet.id, cellKey(r, colIdx));
          rows.push({
            r,
            cells: rowCells,
            sortVal: typeof ev === 'number' ? ev : String(ev ?? ''),
          });
        }
      }
      rows.sort((a, b) => {
        if (typeof a.sortVal === 'number' && typeof b.sortVal === 'number') {
          return asc ? a.sortVal - b.sortVal : b.sortVal - a.sortVal;
        }
        const sa = String(a.sortVal);
        const sb = String(b.sortVal);
        return asc ? sa.localeCompare(sb) : sb.localeCompare(sa);
      });
      const nextCells: Record<string, CellData> = {};
      for (let c = 0; c < sheet.colCount; c++) {
        const h = sheet.cells[cellKey(0, c)];
        if (h) nextCells[cellKey(0, c)] = h;
      }
      rows.forEach((rowObj, idx) => {
        const newRow = idx + 1;
        const dRow = newRow - rowObj.r;
        for (const [cStr, cell] of Object.entries(rowObj.cells)) {
          nextCells[cellKey(newRow, Number(cStr))] = {
            ...cell,
            raw: dRow !== 0 ? shiftFormulaRefs(cell.raw, dRow, 0) : cell.raw,
          };
        }
      });
      // Keep rows after lastRow if styled
      for (let r = lastRow + 1; r < sheet.rowCount; r++) {
        for (let c = 0; c < sheet.colCount; c++) {
          const k = cellKey(r, c);
          if (sheet.cells[k] && !nextCells[k]) nextCells[k] = sheet.cells[k];
        }
      }
      return { ...sheet, cells: nextCells };
    });
    flashNotice(`Kolom ${colIndexToLetter(colIdx)} diurutkan (${asc ? 'A→Z' : 'Z→A'}).`);
  };

  const handleDecimalChange = (delta: number) => {
    const curr = activeStyle.decimals ?? 2;
    const next = Math.max(0, Math.min(8, curr + delta));
    applyStyle({ decimals: next });
  };

  const insertFormulaPreset = (fnName: string) => {
    const range = selectedRangeLabel.includes(':') ? selectedRangeLabel : `A2:A10`;
    const syntax =
      fnName === 'IF'
        ? `=IF(${selectedCell}>0,"WIN","LOSS")`
        : fnName === 'VLOOKUP'
          ? `=VLOOKUP("BTC/USDT",B2:G7,6)`
          : fnName === 'RISK'
            ? `=RISK(1000,0.02)`
            : fnName === 'POSIZE'
              ? `=POSIZE(1000,0.02,100,95)`
              : fnName === 'RR'
                ? `=RR(100,95,115)`
                : fnName === 'PNL'
                  ? `=PNL(100,115,10)`
                  : `=${fnName}(${range})`;
    startEditing(selectedCell, syntax);
    setOpenPopover(null);
  };

  // Find & Replace
  const handleFindReplace = (replaceAll: boolean) => {
    const q = findQuery;
    if (!q) return;
    let count = 0;
    updateActiveSheet((sheet) => {
      const nextCells = { ...sheet.cells };
      for (const [k, data] of Object.entries(nextCells)) {
        const hay = findCaseSensitive ? data.raw : data.raw.toLowerCase();
        const needle = findCaseSensitive ? q : q.toLowerCase();
        if (hay.includes(needle)) {
          if (replaceAll) {
            const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), findCaseSensitive ? 'g' : 'gi');
            nextCells[k] = { ...data, raw: data.raw.replace(re, replaceQuery) };
            count++;
          } else {
            setSelectedCell(k);
            setRangeAnchor(k);
            count = 1;
            break;
          }
        }
      }
      return { ...sheet, cells: nextCells };
    });
    flashNotice(
      replaceAll
        ? `${count} sel berhasil diganti.`
        : count
          ? `Ditemukan "${q}".`
          : `"${q}" tidak ditemukan.`,
    );
  };

  // Add Conditional Formatting Rule
  const handleAddConditionalRule = () => {
    const newRule: ConditionalFormatRule = {
      id: `cf_${Date.now()}`,
      range: selectedRangeLabel,
      operator: cfOperator,
      value: cfValue,
      bg: cfBg,
      color: cfColor,
      bold: cfBold,
    };
    updateActiveSheet((sheet) => ({
      ...sheet,
      conditionalRules: [...(sheet.conditionalRules || []), newRule],
    }));
    flashNotice(`Aturan format bersyarat ditambahkan ke ${selectedRangeLabel}.`);
  };

  // Sync Live Multi-Asset Market Prices (/api/market-pulse returns { items })
  const handleSyncLivePrices = async () => {
    let extraHeaders: Record<string, string> = {};
    if (onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    setSyncingPrices(true);
    try {
      const res = await fetch('/api/market-pulse', { cache: 'no-store', headers: extraHeaders });
      const data = await res.json();
      const rows = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.tickers)
          ? data.tickers
          : [];
      if (!rows.length) {
        flashNotice('Data harga live sementara kosong.');
        return;
      }
      const hdr: CellStyle = { bold: true, bg: '#0f9d58', color: '#ffffff', align: 'center' };
      const cells: Record<string, CellData> = {
        A1: { raw: 'Simbol', style: hdr },
        B1: { raw: 'Nama / Label', style: hdr },
        C1: { raw: 'Harga Live', style: hdr },
        D1: { raw: 'Perubahan 24j', style: hdr },
        E1: { raw: 'Sinyal Cepat', style: hdr },
      };
      rows.slice(0, 20).forEach((t: any, idx: number) => {
        const r = idx + 2;
        const chg = Number(t.change24h ?? t.changePct ?? 0);
        const fmt: NumberFormatType = String(t.currency || '').toUpperCase() === 'IDR' ? 'idr' : 'usd';
        cells[`A${r}`] = { raw: String(t.symbol || ''), style: { bold: true } };
        cells[`B${r}`] = { raw: String(t.name || t.label || t.symbol || '') };
        cells[`C${r}`] = { raw: String(t.price ?? 0), style: { format: fmt, align: 'right' } };
        cells[`D${r}`] = { raw: String(chg / 100), style: { format: 'percent', align: 'right', color: chg >= 0 ? '#065f46' : '#991b1b', bold: true } };
        cells[`E${r}`] = { raw: `=IF(D${r}>0,"BULLISH","BEARISH")`, style: { align: 'center', bold: true } };
      });
      const newSheet: SheetData = {
        id: `sheet_live_${Date.now()}`,
        name: 'Harga Live',
        rowCount: 28,
        colCount: 10,
        colWidths: { 0: 120, 1: 160, 2: 140, 3: 130, 4: 120 },
        frozenRows: 1,
        tabColor: '#0f9d58',
        cells,
      };
      commitWorkbook((prev) => ({
        ...prev,
        activeSheetId: newSheet.id,
        sheets: [...prev.sheets, newSheet],
      }));
      flashNotice('Sheet "Harga Live" berhasil dibuat dari data pasar real-time!');
    } catch {
      flashNotice('Gagal mengambil harga live saat ini.');
    } finally {
      setSyncingPrices(false);
    }
  };

  // Import / Export
  const handleExportCsv = () => {
    const csv = exportSheetToCsv(workbook, activeSheet.id);
    downloadFile(`${activeSheet.name.replace(/\s+/g, '_')}.csv`, csv, 'text/csv;charset=utf-8;');
    flashNotice('Sheet diekspor ke CSV.');
  };

  const handleExportJson = () => {
    downloadFile(
      `${workbook.title.replace(/\s+/g, '_')}.json`,
      JSON.stringify(workbook, null, 2),
      'application/json',
    );
    flashNotice('Workbook diekspor ke JSON.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text) as WorkbookData;
          if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
            commitWorkbook(() => parsed);
            flashNotice('Workbook JSON berhasil diimpor.');
            return;
          }
        } catch {
          flashNotice('Format JSON tidak valid.');
          return;
        }
      }
      const imported = parseCsvToCells(text);
      const newSheet: SheetData = {
        id: `sheet_imp_${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 20) || 'Import CSV',
        rowCount: imported.rowCount,
        colCount: imported.colCount,
        colWidths: {},
        frozenRows: 1,
        cells: imported.cells,
      };
      commitWorkbook((prev) => ({
        ...prev,
        activeSheetId: newSheet.id,
        sheets: [...prev.sheets, newSheet],
      }));
      flashNotice(`CSV "${file.name}" berhasil diimpor.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Sheet Tab Management
  const addNewSheet = () => {
    const id = `sheet_${Date.now()}`;
    const name = `Sheet${workbook.sheets.length + 1}`;
    const newSheet = createEmptySheet(id, name);
    commitWorkbook((prev) => ({
      ...prev,
      activeSheetId: id,
      sheets: [...prev.sheets, newSheet],
    }));
  };

  const duplicateSheet = (sheetId: string) => {
    const orig = workbook.sheets.find((s) => s.id === sheetId);
    if (!orig) return;
    const copy: SheetData = {
      ...(JSON.parse(JSON.stringify(orig)) as SheetData),
      id: `sheet_${Date.now()}`,
      name: `${orig.name} (Salinan)`.slice(0, 26),
    };
    commitWorkbook((prev) => ({
      ...prev,
      activeSheetId: copy.id,
      sheets: [...prev.sheets, copy],
    }));
    setSheetMenuId(null);
  };

  const deleteSheet = (sheetId: string) => {
    if (workbook.sheets.length <= 1) {
      flashNotice('Minimal harus ada 1 sheet.');
      return;
    }
    commitWorkbook((prev) => {
      const remaining = prev.sheets.filter((s) => s.id !== sheetId);
      return {
        ...prev,
        activeSheetId: prev.activeSheetId === sheetId ? remaining[0].id : prev.activeSheetId,
        sheets: remaining,
      };
    });
    setSheetMenuId(null);
  };

  // AI Spreadsheet Copilot (Calls reliable server endpoint first, with graceful fallback)
  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiPrompt.trim();
    if (!prompt || aiBusy) return;
    setAiPrompt('');
    setAiBusy(true);
    setAiLogs((prev) => [...prev, { role: 'user', text: prompt }]);

    try {
      const sampleCsv = exportSheetToCsv(workbook, activeSheet.id).split('\n').slice(0, 18).join('\n');
      let parsed: AiSheetResponse | null = null;
      let providerLabel = 'Gemini AI';

      try {
        const srvRes = await fetch('/api/spreadsheet/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            sheetName: activeSheet.name,
            sampleCsv,
          }),
        });
        if (srvRes.ok) {
          const json = await srvRes.json();
          parsed = json as AiSheetResponse;
          if (json?.provider) providerLabel = String(json.provider);
        }
      } catch {
        parsed = null;
      }

      if (!parsed) {
        const systemPrompt = `Anda adalah Asisten Ahli Spreadsheet ala Google Sheets di Solvee.
Jawab HANYA dengan JSON valid:
Jika user meminta MEMBUAT tabel/sheet/laporan/kalkulator baru:
{"mode":"create_sheet","message":"penjelasan singkat","sheetName":"Nama Sheet","headers":["Kol1","Kol2"],"rows":[["val1",123]],"numberFormats":["general","usd"]}
Jika user meminta ANALISA / JAWABAN rumus atas data sheet aktif:
{"mode":"answer","message":"jawaban rapi bahasa Indonesia"}`;

        const aiRes = await callFreeAiChatBrowser({
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Sheet aktif: "${activeSheet.name}"\nCuplikan data:\n${sampleCsv || '(kosong)'}\n\nPermintaan user: ${prompt}`,
            },
          ],
          preferredProvider: 'auto',
          jsonMode: true,
        });
        providerLabel = aiRes.providerLabel;
        try {
          parsed = extractJsonFromAiText(aiRes.text) as AiSheetResponse;
        } catch {
          parsed = { mode: 'answer', message: aiRes.text };
        }
      }

      if (parsed && parsed.mode === 'create_sheet' && Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
        const hdrStyle: CellStyle = { bold: true, bg: '#0f9d58', color: '#ffffff', align: 'center' };
        const cells: Record<string, CellData> = {};
        const colWidths: Record<number, number> = {};
        parsed.headers.forEach((h, cIdx) => {
          cells[cellKey(0, cIdx)] = { raw: String(h), style: hdrStyle };
          colWidths[cIdx] = Math.max(115, Math.min(220, String(h).length * 10 + 40));
        });
        parsed.rows.forEach((rowArr, rIdx) => {
          if (!Array.isArray(rowArr)) return;
          rowArr.forEach((val, cIdx) => {
            const fmt = parsed?.numberFormats?.[cIdx];
            cells[cellKey(rIdx + 1, cIdx)] = {
              raw: val === null || val === undefined ? '' : String(val),
              style: fmt && fmt !== 'general' ? { format: fmt, align: 'right' } : undefined,
            };
          });
        });
        const newSheet: SheetData = {
          id: `sheet_ai_${Date.now()}`,
          name: (parsed.sheetName || 'AI Sheet').slice(0, 22),
          rowCount: Math.max(30, parsed.rows.length + 12),
          colCount: Math.max(10, parsed.headers.length + 2),
          colWidths,
          frozenRows: 1,
          tabColor: '#1a73e8',
          cells,
        };
        commitWorkbook((prev) => ({
          ...prev,
          activeSheetId: newSheet.id,
          sheets: [...prev.sheets, newSheet],
        }));
        setAiLogs((prev) => [
          ...prev,
          { role: 'ai', text: parsed?.message || `Sheet "${newSheet.name}" berhasil dibuat!`, provider: providerLabel },
        ]);
      } else {
        setAiLogs((prev) => [
          ...prev,
          { role: 'ai', text: parsed?.message || 'Permintaan berhasil diproses.', provider: providerLabel },
        ]);
      }
    } catch (err: any) {
      setAiLogs((prev) => [
        ...prev,
        { role: 'ai', text: `Maaf, asisten AI sementara sibuk (${err?.message || 'coba lagi'}).` },
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  // Auto-select valid chart columns whenever opening Chart panel if current columns produce 0 points
  const openChartModal = useCallback(() => {
    const countPoints = (lblCol: number, valCol: number) => {
      let count = 0;
      for (let r = 1; r < Math.min(activeSheet.rowCount, 30); r++) {
        const lbl = evaluatedMap[cellKey(r, lblCol)];
        const val = evaluatedMap[cellKey(r, valCol)];
        const num = typeof val === 'number' ? val : Number(String(val || '').replace(/[^0-9.-]/g, ''));
        if (lbl !== null && lbl !== undefined && String(lbl).trim() !== '' && Number.isFinite(num)) {
          count++;
        }
      }
      return count;
    };

    if (countPoints(chartLabelCol, chartValueCol) === 0) {
      let bestTextCol = 0;
      let bestNumCol = -1;
      for (let c = 0; c < activeSheet.colCount; c++) {
        let numHits = 0;
        let textHits = 0;
        for (let r = 1; r < Math.min(activeSheet.rowCount, 20); r++) {
          const val = evaluatedMap[cellKey(r, c)];
          if (typeof val === 'number' && Number.isFinite(val)) numHits++;
          else if (typeof val === 'string' && val.trim() !== '' && !val.startsWith('#')) textHits++;
        }
        if (textHits > 0 && bestTextCol === 0 && c === 0) bestTextCol = c;
        if (numHits >= 2) bestNumCol = c;
      }
      if (bestNumCol >= 0) {
        setChartLabelCol(bestTextCol);
        setChartValueCol(bestNumCol);
      }
    }
    setShowChartPanel(true);
  }, [activeSheet.rowCount, activeSheet.colCount, evaluatedMap, chartLabelCol, chartValueCol]);

  // Chart Data Preparation
  const chartData = useMemo(() => {
    const points: Array<{ label: string; value: number }> = [];
    for (let r = 1; r <= Math.min(activeSheet.rowCount - 1, chartMaxRows); r++) {
      const lblRaw = evaluatedMap[cellKey(r, chartLabelCol)];
      const valRaw = evaluatedMap[cellKey(r, chartValueCol)];
      if (lblRaw === null || lblRaw === undefined || String(lblRaw).trim() === '') continue;
      const num = typeof valRaw === 'number' ? valRaw : Number(String(valRaw || '').replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(num)) continue;
      points.push({ label: String(lblRaw).slice(0, 14), value: num });
    }
    return points;
  }, [activeSheet.rowCount, evaluatedMap, chartLabelCol, chartValueCol, chartMaxRows]);

  const frozenRows = activeSheet.frozenRows ?? (activeSheet.freezeHeader ? 1 : 0);
  const frozenCols = activeSheet.frozenCols ?? 0;
  const showGridlines = activeSheet.showGridlines ?? true;
  const hiddenRowsSet = useMemo(() => new Set(activeSheet.hiddenRows || []), [activeSheet.hiddenRows]);
  const hiddenColsSet = useMemo(() => new Set(activeSheet.hiddenCols || []), [activeSheet.hiddenCols]);

  // Non-destructive column filter matching rows >= 1
  const filterHiddenRowsSet = useMemo(() => {
    const hidden = new Set<number>();
    const filters = activeSheet.columnFilters;
    if (!activeSheet.filterActive || !filters) return hidden;
    const activeEntries = Object.entries(filters).filter(([, vals]) => Array.isArray(vals));
    if (activeEntries.length === 0) return hidden;
    for (let r = 1; r < activeSheet.rowCount; r++) {
      let rowHasAnyContent = false;
      for (let c = 0; c < activeSheet.colCount; c++) {
        if (activeSheet.cells[cellKey(r, c)]?.raw) {
          rowHasAnyContent = true;
          break;
        }
      }
      if (!rowHasAnyContent) continue;
      for (const [colStr, allowedVals] of activeEntries) {
        const c = Number(colStr);
        const k = cellKey(r, c);
        const ev = evaluatedMap[k];
        const formatted = formatCellValue(ev, activeSheet.cells[k]?.style?.format || 'general', activeSheet.cells[k]?.style?.decimals) || '(Kosong)';
        if (!allowedVals.includes(formatted)) {
          hidden.add(r);
          break;
        }
      }
    }
    return hidden;
  }, [activeSheet.filterActive, activeSheet.columnFilters, activeSheet.rowCount, activeSheet.colCount, activeSheet.cells, evaluatedMap]);

  const rowHeaderWidth = 46;
  const getColWidth = (c: number) => activeSheet.colWidths[c] || 108;
  const getRowHeight = (r: number) => activeSheet.rowHeights?.[r] || 24;

  // Compute sticky left offsets for frozen cols (respecting zoom)
  const frozenColOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = rowHeaderWidth;
    for (let c = 0; c < frozenCols; c++) {
      offsets[c] = acc;
      if (!hiddenColsSet.has(c)) acc += Math.round((getColWidth(c) * zoom) / 100);
    }
    return offsets;
  }, [frozenCols, activeSheet.colWidths, hiddenColsSet, zoom]);

  // Compute cumulative sticky top offsets for frozen rows (respecting rowHeights & zoom)
  const frozenRowOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 24; // sticky thead height
    for (let r = 0; r < frozenRows; r++) {
      offsets[r] = acc;
      if (!hiddenRowsSet.has(r) && !filterHiddenRowsSet.has(r)) {
        acc += Math.round((getRowHeight(r) * zoom) / 100);
      }
    }
    return offsets;
  }, [frozenRows, activeSheet.rowHeights, hiddenRowsSet, filterHiddenRowsSet, zoom]);

  const menuDefs: Array<{ id: Exclude<MenuId, null>; label: string }> = [
    { id: 'file', label: 'File' },
    { id: 'edit', label: 'Edit' },
    { id: 'view', label: 'Tampilan' },
    { id: 'insert', label: 'Sisipkan' },
    { id: 'format', label: 'Format' },
    { id: 'data', label: 'Data' },
    { id: 'tools', label: 'Alat' },
    { id: 'help', label: 'Bantuan' },
  ];

  const menuItemBtn = (label: string, onClick: () => void, shortcut?: string, danger?: boolean) => (
    <button
      key={label}
      type="button"
      onClick={() => {
        setOpenMenu(null);
        onClick();
      }}
      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-6 transition-colors cursor-pointer ${
        danger
          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <span className="whitespace-nowrap">{label}</span>
      {shortcut && <span className="text-[10px] text-slate-400 font-mono">{shortcut}</span>}
    </button>
  );

  const selectedRef = parseCellRef(selectedCell) || { row: 0, col: 0 };

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      className="flex flex-col h-[calc(100vh-8rem)] min-h-[600px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs outline-none text-slate-900 dark:text-slate-100"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* 1. GOOGLE SHEETS TOP HEADER & MENU BAR */}
      <div className="px-3 pt-2 pb-1 bg-[#f9fbfd] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0f9d58] text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {editingTitle ? (
                  <input
                    autoFocus
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={() => {
                      const next = titleDraft.trim() || 'Spreadsheet Tanpa Judul';
                      commitWorkbook((prev) => ({ ...prev, title: next }));
                      setEditingTitle(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setEditingTitle(false);
                    }}
                    className="px-1.5 py-0.5 text-base font-medium border border-[#1a73e8] rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(workbook.title);
                      setEditingTitle(true);
                    }}
                    title="Klik untuk mengganti nama file"
                    className="text-base font-medium tracking-tight text-slate-800 dark:text-slate-100 hover:border-slate-300 border border-transparent rounded px-1 truncate max-w-[260px] sm:max-w-md cursor-text"
                  >
                    {workbook.title}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsStarred((s) => !s)}
                  title="Tandai bintang"
                  className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                </button>
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 ml-1 whitespace-nowrap">
                  <Check className="w-3 h-3 text-emerald-600" />
                  {savedLabel}
                </span>
              </div>

              {/* Classic Google Sheets Menu Bar */}
              <div className="flex items-center gap-0.5 -ml-1 relative overflow-x-auto no-scrollbar" data-gs-menu>
                {menuDefs.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(e) => {
                      captureAnchor(e.currentTarget);
                      setOpenPopover(null);
                      setSheetMenuId(null);
                      setFilterPopoverCol(null);
                      setOpenMenu(openMenu === m.id ? null : m.id);
                    }}
                    onMouseEnter={(e) => {
                      if (openMenu && openMenu !== m.id) {
                        captureAnchor(e.currentTarget);
                        setOpenMenu(m.id);
                      }
                    }}
                    className={`px-2 py-0.5 text-xs rounded transition-colors whitespace-nowrap cursor-pointer ${
                      openMenu === m.id
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Fixed Menu Dropdown Portal (never clipped by overflow-x-auto) */}
              {openMenu && anchorPos && (
                <div
                  data-gs-menu
                  style={{
                    left: Math.min(anchorPos.left, window.innerWidth - 236),
                    top: anchorPos.bottom + 4,
                  }}
                  className="fixed z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl py-1.5"
                >
                  {openMenu === 'file' && (
                    <>
                      {menuItemBtn('Sheet Baru', addNewSheet)}
                      {menuItemBtn('Galeri Template…', () => setShowTemplates(true))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Impor CSV / JSON…', () => fileInputRef.current?.click())}
                      {menuItemBtn('Download CSV (.csv)', handleExportCsv)}
                      {menuItemBtn('Download Workbook (.json)', handleExportJson)}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <a
                        href="https://sheets.new"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpenMenu(null)}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <ExternalLink className="w-3.5 h-3.5 text-[#0f9d58]" />
                          <span>Buka Google Sheets</span>
                        </span>
                        <span className="text-[10px] text-slate-400">sheets.new</span>
                      </a>
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Cetak (Print)', () => window.print(), 'Ctrl+P')}
                      {menuItemBtn('Reset ke Workbook Default', () => {
                        commitWorkbook(() => createDefaultWorkbook());
                        flashNotice('Workbook dikembalikan ke default.');
                      }, undefined, true)}
                    </>
                  )}
                  {openMenu === 'edit' && (
                    <>
                      {menuItemBtn('Urungkan (Undo)', handleUndo, 'Ctrl+Z')}
                      {menuItemBtn('Ulangi (Redo)', handleRedo, 'Ctrl+Y')}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Potong (Cut)', () => handleCopy(true), 'Ctrl+X')}
                      {menuItemBtn('Salin (Copy)', () => handleCopy(false), 'Ctrl+C')}
                      {menuItemBtn('Salin TSV (Google Sheets)', handleCopyTsv, 'Ctrl+Shift+C')}
                      {menuItemBtn('Tempel (Paste)', () => { void handlePaste(); }, 'Ctrl+V')}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Cari & Ganti…', () => setShowFindModal(true), 'Ctrl+H')}
                      {menuItemBtn('Hapus Nilai Sel', handleClearValues, 'Del')}
                      {menuItemBtn('Hapus Format Sel', handleClearFormat)}
                    </>
                  )}
                  {openMenu === 'view' && (
                    <>
                      {menuItemBtn(`${showGridlines ? '✓ ' : ''}Garis Kisi (Gridlines)`, () => updateActiveSheet((s) => ({ ...s, showGridlines: !showGridlines })))}
                      {menuItemBtn(`${showFormulas ? '✓ ' : ''}Tampilkan Rumus`, () => setShowFormulas((v) => !v))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase text-slate-400">Bekukan (Freeze)</div>
                      {menuItemBtn('Jangan Bekukan', () => updateActiveSheet((s) => ({ ...s, frozenRows: 0, frozenCols: 0, freezeHeader: false })))}
                      {menuItemBtn('Bekukan 1 Baris', () => updateActiveSheet((s) => ({ ...s, frozenRows: 1, freezeHeader: true })))}
                      {menuItemBtn('Bekukan 2 Baris', () => updateActiveSheet((s) => ({ ...s, frozenRows: 2, freezeHeader: true })))}
                      {menuItemBtn('Bekukan 1 Kolom', () => updateActiveSheet((s) => ({ ...s, frozenCols: 1 })))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Tampilkan Semua Baris/Kolom', () => updateActiveSheet((s) => ({ ...s, hiddenRows: [], hiddenCols: [], columnFilters: {} })))}
                    </>
                  )}
                  {openMenu === 'insert' && (
                    <>
                      {menuItemBtn('Sisipkan Baris di Atas', () => insertRowAt(selectedRef.row))}
                      {menuItemBtn('Sisipkan Baris di Bawah', () => insertRowAt(selectedRef.row + 1))}
                      {menuItemBtn('Sisipkan Kolom di Kiri', () => insertColAt(selectedRef.col))}
                      {menuItemBtn('Sisipkan Kolom di Kanan', () => insertColAt(selectedRef.col + 1))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Diagram / Chart…', openChartModal)}
                      {menuItemBtn('Kotak Centang (Checkbox)', () => applyStyle({ checkbox: !activeStyle.checkbox, align: 'center' }))}
                      {menuItemBtn('Catatan Sel (Note)…', () => {
                        setNoteDraft(activeStyle.note || '');
                        setShowNoteModal(true);
                      })}
                      {menuItemBtn('Tautan (Link)…', () => {
                        setLinkDraft(activeStyle.link || '');
                        setShowLinkModal(true);
                      })}
                    </>
                  )}
                  {openMenu === 'format' && (
                    <>
                      {menuItemBtn('Tebal (Bold)', () => applyStyle({ bold: !activeStyle.bold }), 'Ctrl+B')}
                      {menuItemBtn('Miring (Italic)', () => applyStyle({ italic: !activeStyle.italic }), 'Ctrl+I')}
                      {menuItemBtn('Garis Bawah (Underline)', () => applyStyle({ underline: !activeStyle.underline }), 'Ctrl+U')}
                      {menuItemBtn('Coret (Strikethrough)', () => applyStyle({ strikethrough: !activeStyle.strikethrough }))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Gabung / Pisah Sel', toggleMergeSelection)}
                      {menuItemBtn('Bungkus Teks (Wrap)', () => applyStyle({ wrap: !activeStyle.wrap }))}
                      {menuItemBtn('Format Bersyarat…', () => setShowCondDrawer(true))}
                      {menuItemBtn(activeStyle.locked ? 'Buka Proteksi Sel (Unlock)' : 'Kunci & Proteksi Sel (Lock)', () => applyStyle({ locked: !activeStyle.locked }))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn('Format USD ($)', () => applyStyle({ format: 'usd' }))}
                      {menuItemBtn('Format Rupiah (Rp)', () => applyStyle({ format: 'idr' }))}
                      {menuItemBtn('Format Persen (%)', () => applyStyle({ format: 'percent' }))}
                      {menuItemBtn('Format Angka (0.00)', () => applyStyle({ format: 'number' }))}
                    </>
                  )}
                  {openMenu === 'data' && (
                    <>
                      {menuItemBtn(`Urutkan Kolom ${colIndexToLetter(selectedRef.col)} (A → Z)`, () => handleSortByCol(selectedRef.col, true))}
                      {menuItemBtn(`Urutkan Kolom ${colIndexToLetter(selectedRef.col)} (Z → A)`, () => handleSortByCol(selectedRef.col, false))}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      {menuItemBtn(`${activeSheet.filterActive ? '✓ ' : ''}Buat Filter Header`, () => updateActiveSheet((s) => ({ ...s, filterActive: !s.filterActive, columnFilters: !s.filterActive ? s.columnFilters : {} })))}
                      {menuItemBtn('Sembunyikan Baris Ini', () => updateActiveSheet((s) => ({ ...s, hiddenRows: Array.from(new Set([...(s.hiddenRows || []), selectedRef.row])) })))}
                      {menuItemBtn('Sembunyikan Kolom Ini', () => updateActiveSheet((s) => ({ ...s, hiddenCols: Array.from(new Set([...(s.hiddenCols || []), selectedRef.col])) })))}
                      {menuItemBtn('Hapus Baris Ini', () => deleteRowAt(selectedRef.row), undefined, true)}
                      {menuItemBtn('Hapus Kolom Ini', () => deleteColAt(selectedRef.col), undefined, true)}
                      {menuItemBtn('Tarik Harga Pasar Live', () => void handleSyncLivePrices())}
                    </>
                  )}
                  {openMenu === 'tools' && (
                    <>
                      {menuItemBtn('Asisten AI Spreadsheet…', () => setShowAiPanel(true))}
                      {menuItemBtn('Format Bersyarat…', () => setShowCondDrawer(true))}
                      {menuItemBtn('Galeri Template…', () => setShowTemplates(true))}
                      {menuItemBtn('Buat Diagram / Chart…', openChartModal)}
                    </>
                  )}
                  {openMenu === 'help' && (
                    <>
                      {menuItemBtn('Panduan Rumus & Fungsi', () => setShowFormulaGuide(true))}
                      {menuItemBtn('Pintasan Keyboard (Shortcuts)', () => setShowShortcutsModal(true), 'Ctrl+/')}
                      {menuItemBtn('Cari & Ganti', () => setShowFindModal(true), 'Ctrl+H')}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="https://sheets.new"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border border-emerald-300/70 dark:border-emerald-700/70 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap cursor-pointer"
              title="Buka Google Sheets resmi di tab baru"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#0f9d58]" />
              <span>Google Sheets</span>
            </a>
            <button
              type="button"
              onClick={() => void handleSyncLivePrices()}
              disabled={syncingPrices}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0f9d58] ${syncingPrices ? 'animate-spin' : ''}`} />
              <span>Live</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Template</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAiPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showAiPanel
                  ? 'bg-[#1a73e8] text-white'
                  : 'bg-[#e8f0fe] dark:bg-indigo-950/60 text-[#1967d2] dark:text-indigo-300 hover:bg-[#d2e3fc]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c2e7ff] hover:bg-[#a9d9fa] text-[#001d35] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ekspor</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notice toast strip */}
      {notice && (
        <div className="px-3 py-1 bg-[#1e293b] text-white text-xs flex items-center justify-between shrink-0">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. AUTHENTIC GOOGLE SHEETS TOOLBAR */}
      <div
        data-gs-menu
        className="mx-2 my-1.5 px-2.5 py-1 rounded-full bg-[#edf2fa] dark:bg-slate-800/90 flex items-center gap-0.5 overflow-x-auto no-scrollbar shrink-0 text-slate-700 dark:text-slate-200"
      >
        <button type="button" onClick={handleUndo} disabled={!undoStack.length} title="Undo (Ctrl+Z)" className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer shrink-0">
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={handleRedo} disabled={!redoStack.length} title="Redo (Ctrl+Y)" className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer shrink-0">
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => window.print()} title="Print" className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0">
          <Printer className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (painterStyle) {
              setPainterStyle(null);
              flashNotice('Paint format dimatikan.');
            } else {
              setPainterStyle({ ...activeStyle });
              flashNotice('Paint format aktif: klik sel tujuan untuk menyalin gaya.');
            }
          }}
          title="Salin Format (Paint Format)"
          className={`p-1.5 rounded cursor-pointer shrink-0 ${painterStyle ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}
        >
          <Paintbrush className="w-3.5 h-3.5" />
        </button>

        {/* Zoom selector */}
        <select
          aria-label="Zoom"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="px-1.5 py-1 text-xs rounded bg-transparent hover:bg-slate-200/80 dark:hover:bg-slate-700 font-medium outline-none cursor-pointer shrink-0"
        >
          {ZOOM_LEVELS.map((z) => (
            <option key={z} value={z} className="bg-white dark:bg-slate-900">
              {z}%
            </option>
          ))}
        </select>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1 shrink-0" />

        {/* Number format quick buttons */}
        <button type="button" onClick={() => applyStyle({ format: 'usd' })} title="Format Dolar ($)" className={`px-1.5 py-1 text-xs font-semibold rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0 ${activeStyle.format === 'usd' ? 'bg-[#d3e3fd] text-[#041e49]' : ''}`}>
          $
        </button>
        <button type="button" onClick={() => applyStyle({ format: 'idr' })} title="Format Rupiah (Rp)" className={`px-1.5 py-1 text-[11px] font-semibold rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0 ${activeStyle.format === 'idr' ? 'bg-[#d3e3fd] text-[#041e49]' : ''}`}>
          Rp
        </button>
        <button type="button" onClick={() => applyStyle({ format: 'percent' })} title="Format Persen (%)" className={`px-1.5 py-1 text-xs font-semibold rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0 ${activeStyle.format === 'percent' ? 'bg-[#d3e3fd] text-[#041e49]' : ''}`}>
          %
        </button>
        <button type="button" onClick={() => handleDecimalChange(-1)} title="Kurangi Desimal" className="px-1.5 py-1 text-[11px] font-mono rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0">
          .0←
        </button>
        <button type="button" onClick={() => handleDecimalChange(1)} title="Tambah Desimal" className="px-1.5 py-1 text-[11px] font-mono rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0">
          .00→
        </button>
        <select
          aria-label="Format angka"
          value={activeStyle.format || 'general'}
          onChange={(e) => applyStyle({ format: e.target.value as NumberFormatType })}
          className="px-1.5 py-1 text-[11px] font-medium rounded bg-transparent hover:bg-slate-200/80 dark:hover:bg-slate-700 outline-none cursor-pointer shrink-0"
        >
          <option value="general" className="bg-white dark:bg-slate-900">123</option>
          <option value="number" className="bg-white dark:bg-slate-900">Angka</option>
          <option value="integer" className="bg-white dark:bg-slate-900">Bulat</option>
          <option value="usd" className="bg-white dark:bg-slate-900">USD</option>
          <option value="idr" className="bg-white dark:bg-slate-900">IDR</option>
          <option value="percent" className="bg-white dark:bg-slate-900">Persen</option>
          <option value="scientific" className="bg-white dark:bg-slate-900">Ilmiah</option>
          <option value="date" className="bg-white dark:bg-slate-900">Tanggal</option>
          <option value="text" className="bg-white dark:bg-slate-900">Teks</option>
        </select>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1 shrink-0" />

        {/* Font family & size */}
        <select
          aria-label="Font"
          value={activeStyle.fontFamily || ''}
          onChange={(e) => applyStyle({ fontFamily: e.target.value })}
          className="px-1.5 py-1 text-xs rounded bg-transparent hover:bg-slate-200/80 dark:hover:bg-slate-700 outline-none cursor-pointer max-w-[82px] shrink-0"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.label} value={f.id} className="bg-white dark:bg-slate-900">
              {f.label}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center shrink-0">
          <button
            type="button"
            onClick={() => applyStyle({ fontSize: Math.max(8, (activeStyle.fontSize || 12) - 1) })}
            className="px-1.5 py-0.5 text-xs rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer"
          >
            −
          </button>
          <span className="w-6 text-center text-[11px] font-mono tabular-nums">
            {activeStyle.fontSize || 12}
          </span>
          <button
            type="button"
            onClick={() => applyStyle({ fontSize: Math.min(28, (activeStyle.fontSize || 12) + 1) })}
            className="px-1.5 py-0.5 text-xs rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer"
          >
            +
          </button>
        </div>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1 shrink-0" />

        {/* B I U S */}
        <button type="button" onClick={() => applyStyle({ bold: !activeStyle.bold })} title="Bold (Ctrl+B)" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.bold ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => applyStyle({ italic: !activeStyle.italic })} title="Italic (Ctrl+I)" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.italic ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => applyStyle({ underline: !activeStyle.underline })} title="Underline (Ctrl+U)" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.underline ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => applyStyle({ strikethrough: !activeStyle.strikethrough })} title="Strikethrough" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.strikethrough ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        {/* Text Color */}
        <button
          type="button"
          onClick={(e) => {
            captureAnchor(e.currentTarget);
            setOpenMenu(null);
            setFilterPopoverCol(null);
            setOpenPopover(openPopover === 'textColor' ? null : 'textColor');
          }}
          title="Warna Teks"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 flex flex-col items-center cursor-pointer shrink-0"
        >
          <Type className="w-3.5 h-3.5" />
          <span className="w-3.5 h-0.5 rounded-full -mt-0.5" style={{ backgroundColor: activeStyle.color || '#000000' }} />
        </button>

        {/* Fill Color */}
        <button
          type="button"
          onClick={(e) => {
            captureAnchor(e.currentTarget);
            setOpenMenu(null);
            setFilterPopoverCol(null);
            setOpenPopover(openPopover === 'fillColor' ? null : 'fillColor');
          }}
          title="Warna Latar Sel"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 flex flex-col items-center cursor-pointer shrink-0"
        >
          <PaintBucket className="w-3.5 h-3.5" />
          <span className="w-3.5 h-0.5 rounded-full -mt-0.5" style={{ backgroundColor: activeStyle.bg || '#0f9d58' }} />
        </button>

        {/* Borders */}
        <button
          type="button"
          onClick={(e) => {
            captureAnchor(e.currentTarget);
            setOpenMenu(null);
            setFilterPopoverCol(null);
            setOpenPopover(openPopover === 'borders' ? null : 'borders');
          }}
          title="Garis Batas, Warna & Gaya Garis (Border)"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 flex flex-col items-center cursor-pointer shrink-0"
        >
          <Grid className="w-3.5 h-3.5" />
          <span className="w-3.5 h-0.5 rounded-full -mt-0.5" style={{ backgroundColor: activeStyle.borderColor || activeBorderColor }} />
        </button>

        {/* Quick Border Color Picker */}
        <button
          type="button"
          onClick={(e) => {
            captureAnchor(e.currentTarget);
            setOpenMenu(null);
            setFilterPopoverCol(null);
            setOpenPopover(openPopover === 'borderColor' ? null : 'borderColor');
          }}
          title="Warna Garis Batas (Border Color)"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 flex items-center gap-0.5 cursor-pointer shrink-0"
        >
          <span
            className="w-3.5 h-3.5 rounded-sm border-2 bg-transparent"
            style={{ borderColor: activeStyle.borderColor || activeBorderColor }}
          />
          <ChevronDown className="w-2.5 h-2.5 opacity-60" />
        </button>

        {/* Merge Cells */}
        <button
          type="button"
          onClick={toggleMergeSelection}
          title="Gabungkan / Pisahkan Sel (Merge)"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <Merge className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1 shrink-0" />

        {/* Alignment & Wrap */}
        <button type="button" onClick={() => applyStyle({ align: 'left' })} title="Rata Kiri" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.align === 'left' ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => applyStyle({ align: 'center' })} title="Rata Tengah" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.align === 'center' ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => applyStyle({ align: 'right' })} title="Rata Kanan" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.align === 'right' ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => applyStyle({ valign: activeStyle.valign === 'top' ? 'middle' : activeStyle.valign === 'middle' ? 'bottom' : 'top' })}
          title="Perataan Vertikal"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          {activeStyle.valign === 'top' ? (
            <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
          ) : activeStyle.valign === 'bottom' ? (
            <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />
          ) : (
            <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
          )}
        </button>
        <button type="button" onClick={() => applyStyle({ wrap: !activeStyle.wrap })} title="Bungkus Teks (Text Wrap)" className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.wrap ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}>
          <WrapText className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1 shrink-0" />

        {/* Insert Tools */}
        <button
          type="button"
          onClick={() => {
            setLinkDraft(activeStyle.link || '');
            setShowLinkModal(true);
          }}
          title="Sisipkan Tautan"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setNoteDraft(activeStyle.note || '');
            setShowNoteModal(true);
          }}
          title="Sisipkan Catatan"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => applyStyle({ checkbox: !activeStyle.checkbox, align: 'center' })}
          title="Sisipkan Checkbox"
          className={`p-1.5 rounded cursor-pointer shrink-0 ${activeStyle.checkbox ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={openChartModal}
          title="Sisipkan Diagram"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <BarChart3 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => updateActiveSheet((s) => ({ ...s, filterActive: !s.filterActive, columnFilters: !s.filterActive ? s.columnFilters : {} }))}
          title="Aktifkan Filter Header"
          className={`p-1.5 rounded cursor-pointer shrink-0 ${activeSheet.filterActive ? 'bg-[#d3e3fd] text-[#041e49]' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}
        >
          <Filter className="w-3.5 h-3.5" />
        </button>

        {/* Functions Σ Menu */}
        <button
          type="button"
          onClick={(e) => {
            captureAnchor(e.currentTarget);
            setOpenMenu(null);
            setFilterPopoverCol(null);
            setOpenPopover(openPopover === 'functions' ? null : 'functions');
          }}
          title="Sisipkan Rumus (Σ)"
          className="p-1.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <Sigma className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Fixed Toolbar Popovers (never clipped by overflow-x-auto) */}
      {(openPopover === 'textColor' || openPopover === 'fillColor') && anchorPos && (
        <div
          data-gs-menu
          style={{
            left: Math.min(anchorPos.left, window.innerWidth - 224),
            top: anchorPos.bottom + 4,
          }}
          className="fixed z-50 w-52 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        >
          <div className="grid grid-cols-8 gap-1">
            {SHEET_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  applyStyle(openPopover === 'textColor' ? { color: c } : { bg: c });
                  setOpenPopover(null);
                }}
                className="w-5 h-5 rounded-sm border border-slate-200 dark:border-slate-700 cursor-pointer hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              applyStyle(openPopover === 'textColor' ? { color: undefined } : { bg: undefined });
              setOpenPopover(null);
            }}
            className="mt-2 w-full py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {openPopover === 'textColor' ? 'Reset warna teks' : 'Reset warna latar'}
          </button>
        </div>
      )}

      {openPopover === 'borderColor' && anchorPos && (
        <div
          data-gs-menu
          style={{
            left: Math.min(anchorPos.left, window.innerWidth - 236),
            top: anchorPos.bottom + 4,
          }}
          className="fixed z-50 w-56 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl space-y-2"
        >
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Warna Garis / Batas</div>
          <div className="grid grid-cols-8 gap-1">
            {SHEET_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setActiveBorderColor(c);
                  applyStyle({
                    border: activeStyle.border && activeStyle.border !== 'none' ? activeStyle.border : 'all',
                    borderColor: c,
                    borderStyle: activeStyle.borderStyle || activeBorderStyle,
                    borderWidth: activeStyle.borderWidth || activeBorderWidth,
                  });
                  setOpenPopover(null);
                }}
                className={`w-5 h-5 rounded-sm border cursor-pointer hover:scale-110 transition-transform ${
                  (activeStyle.borderColor || activeBorderColor).toLowerCase() === c.toLowerCase()
                    ? 'border-[#1a73e8] ring-1 ring-[#1a73e8]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span>Warna Kustom</span>
            <input
              type="color"
              value={activeStyle.borderColor || activeBorderColor}
              onChange={(e) => {
                const hex = e.target.value;
                setActiveBorderColor(hex);
                applyStyle({
                  border: activeStyle.border && activeStyle.border !== 'none' ? activeStyle.border : 'all',
                  borderColor: hex,
                  borderStyle: activeStyle.borderStyle || activeBorderStyle,
                  borderWidth: activeStyle.borderWidth || activeBorderWidth,
                });
              }}
              className="w-8 h-6 rounded border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent p-0"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setActiveBorderColor('#1e293b');
              applyStyle({ borderColor: '#1e293b' });
              setOpenPopover(null);
            }}
            className="w-full py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Reset ke default gelap
          </button>
        </div>
      )}

      {openPopover === 'borders' && anchorPos && (
        <div
          data-gs-menu
          style={{
            left: Math.min(anchorPos.left, window.innerWidth - 280),
            top: anchorPos.bottom + 4,
          }}
          className="fixed z-50 w-68 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl space-y-2.5 text-xs"
        >
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">Pola Batas</div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['all', 'Semua Garis'],
                  ['outer', 'Kotak Luar'],
                  ['thick_outer', 'Luar Tebal'],
                  ['top', 'Garis Atas'],
                  ['bottom', 'Garis Bawah'],
                  ['top_bottom', 'Atas & Bawah'],
                  ['thick_bottom', 'Bawah Tebal'],
                  ['double_bottom', 'Bawah Ganda'],
                  ['left', 'Garis Kiri'],
                  ['right', 'Garis Kanan'],
                  ['dashed_all', 'Putus-putus'],
                  ['dotted_all', 'Titik-titik'],
                  ['none', 'Hapus Garis'],
                ] as Array<[BorderPreset, string]>
              ).map(([preset, lbl]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    if (preset === 'none') {
                      applyStyle({ border: 'none', borderColor: undefined, borderStyle: undefined, borderWidth: undefined });
                    } else {
                      applyStyle({
                        border: preset,
                        borderColor: activeBorderColor,
                        borderStyle:
                          preset === 'dashed_all'
                            ? 'dashed'
                            : preset === 'dotted_all'
                              ? 'dotted'
                              : preset === 'double_bottom'
                                ? 'double'
                                : activeBorderStyle,
                        borderWidth: preset === 'thick_outer' || preset === 'thick_bottom' ? 2 : activeBorderWidth,
                      });
                    }
                    setOpenPopover(null);
                  }}
                  className={`px-2 py-1 text-left rounded border cursor-pointer transition-colors ${
                    activeStyle.border === preset
                      ? 'border-[#1a73e8] bg-[#d3e3fd]/40 dark:bg-blue-950/50 text-[#041e49] dark:text-blue-200 font-semibold'
                      : 'border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Gaya & Ketebalan Garis</div>
            <div className="flex items-center gap-1">
              {(
                [
                  ['solid', 'Lurus'],
                  ['dashed', 'Putus'],
                  ['dotted', 'Titik'],
                  ['double', 'Ganda'],
                ] as Array<['solid' | 'dashed' | 'dotted' | 'double', string]>
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setActiveBorderStyle(st);
                    if (activeStyle.border && activeStyle.border !== 'none') {
                      applyStyle({ borderStyle: st, borderColor: activeBorderColor });
                    }
                  }}
                  className={`flex-1 py-1 rounded border text-[10px] cursor-pointer ${
                    activeBorderStyle === st
                      ? 'border-[#1a73e8] bg-[#d3e3fd]/50 dark:bg-blue-950/60 font-bold'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {([1, 2, 3] as Array<1 | 2 | 3>).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setActiveBorderWidth(w);
                    if (activeStyle.border && activeStyle.border !== 'none') {
                      applyStyle({ borderWidth: w, borderColor: activeBorderColor });
                    }
                  }}
                  className={`flex-1 py-1 rounded border text-[10px] flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeBorderWidth === w
                      ? 'border-[#1a73e8] bg-[#d3e3fd]/50 dark:bg-blue-950/60 font-bold'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="w-5 inline-block rounded-full" style={{ height: `${w}px`, backgroundColor: activeBorderColor }} />
                  <span>{w}px</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Warna Garis</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-slate-500">{activeBorderColor}</span>
                <input
                  type="color"
                  value={activeBorderColor}
                  onChange={(e) => {
                    const hex = e.target.value;
                    setActiveBorderColor(hex);
                    applyStyle({
                      border: activeStyle.border && activeStyle.border !== 'none' ? activeStyle.border : 'all',
                      borderColor: hex,
                      borderStyle: activeBorderStyle,
                      borderWidth: activeBorderWidth,
                    });
                  }}
                  className="w-6 h-5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent p-0"
                  title="Pilih warna garis bebas"
                />
              </div>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {SHEET_PALETTE.slice(0, 24).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setActiveBorderColor(c);
                    applyStyle({
                      border: activeStyle.border && activeStyle.border !== 'none' ? activeStyle.border : 'all',
                      borderColor: c,
                      borderStyle: activeBorderStyle,
                      borderWidth: activeBorderWidth,
                    });
                  }}
                  className={`w-5 h-5 rounded-sm border cursor-pointer hover:scale-110 transition-transform ${
                    activeBorderColor.toLowerCase() === c.toLowerCase()
                      ? 'border-[#1a73e8] ring-1 ring-[#1a73e8]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                applyStyle({
                  border: activeStyle.border && activeStyle.border !== 'none' ? activeStyle.border : 'all',
                  borderColor: activeBorderColor,
                  borderStyle: activeBorderStyle,
                  borderWidth: activeBorderWidth,
                });
                setOpenPopover(null);
              }}
              className="w-full py-1.5 rounded bg-[#1a73e8] hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
            >
              Terapkan ke Sel Terpilih
            </button>
          </div>
        </div>
      )}

      {openPopover === 'functions' && anchorPos && (
        <div
          data-gs-menu
          style={{
            left: Math.min(anchorPos.left, window.innerWidth - 205),
            top: anchorPos.bottom + 4,
          }}
          className="fixed z-50 w-48 max-h-80 overflow-y-auto py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl text-xs"
        >
          {[
            'SUM', 'AVERAGE', 'COUNT', 'COUNTA', 'MAX', 'MIN', 'MEDIAN', 'STDEV',
            'IF', 'IFS', 'VLOOKUP', 'XLOOKUP', 'SUMIF', 'COUNTIF',
            'RISK', 'POSIZE', 'RR', 'PNL', 'SHARPE', 'WINRATE', 'PROFITFACTOR', 'EXPECTANCY', 'DRAWDOWN', 'KELLY',
            'ROI', 'MARGIN', 'CAGR', 'NPV', 'IRR', 'PMT', 'RATE', 'RULE72',
          ].map((fn) => (
            <button
              key={fn}
              type="button"
              onClick={() => insertFormulaPreset(fn)}
              className="w-full px-3 py-1.5 text-left font-mono hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {fn}
            </button>
          ))}
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <button
            type="button"
            onClick={() => {
              setOpenPopover(null);
              setShowFormulaGuide(true);
            }}
            className="w-full px-3 py-1.5 text-left text-[#1a73e8] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Lihat Semua Fungsi…
          </button>
        </div>
      )}

      {/* 3. NAME BOX + fx FORMULA BAR */}
      <div className="relative px-2 py-1 border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0">
        <input
          type="text"
          aria-label="Name Box"
          value={nameBoxDraft}
          onFocus={() => setNameBoxFocused(true)}
          onBlur={() => setNameBoxFocused(false)}
          onChange={(e) => setNameBoxDraft(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const parts = nameBoxDraft.trim().split(':');
              const a = parseCellRef(parts[0]);
              const b = parts[1] ? parseCellRef(parts[1]) : a;
              if (a && b) {
                setRangeAnchor(cellKey(Math.min(a.row, activeSheet.rowCount - 1), Math.min(a.col, activeSheet.colCount - 1)));
                setSelectedCell(cellKey(Math.min(b.row, activeSheet.rowCount - 1), Math.min(b.col, activeSheet.colCount - 1)));
              }
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="w-20 sm:w-24 px-2 py-0.5 text-xs font-mono font-medium text-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:border-[#1a73e8] outline-none shrink-0"
        />
        <span className="text-slate-400 font-serif italic text-sm font-semibold select-none shrink-0">fx</span>
        {selectedCellData?.style?.locked ? (
          <div className="flex-1 min-w-0 px-2 py-0.5 text-xs font-mono flex items-center gap-1.5 text-amber-700 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/30 rounded border border-amber-200/50 dark:border-amber-800/50 select-none">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Sel {selectedCell} terkunci & diproteksi — buka kunci di menu Format</span>
          </div>
        ) : (
          <input
            ref={formulaInputRef}
            type="text"
            aria-label="Formula Bar"
            value={editingCell === selectedCell ? editValue : selectedCellData?.raw || ''}
            onFocus={() => {
              if (editingCell !== selectedCell) {
                setEditingCell(selectedCell);
                setEditValue(selectedCellData?.raw || '');
              }
            }}
            onChange={(e) => {
              setEditingCell(selectedCell);
              setEditValue(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitEdit('down');
              } else if (e.key === 'Escape') {
                setEditingCell(null);
              }
            }}
            placeholder="Ketik nilai atau rumus (contoh: =SUM(A1:A10))"
            className="flex-1 min-w-0 px-2 py-0.5 text-xs font-mono bg-transparent outline-none text-slate-900 dark:text-slate-100"
          />
        )}

        {/* Formula Autocomplete Dropdown */}
        {formulaSuggestions.length > 0 && (
          <div className="absolute left-28 top-full mt-0.5 z-50 w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1">
            {formulaSuggestions.map((f) => (
              <button
                key={f.name}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setEditValue((prev) => prev.replace(/([A-Za-z]+)$/, `${f.name}(`));
                  formulaInputRef.current?.focus();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#e8f0fe] dark:hover:bg-slate-800 cursor-pointer"
              >
                <div className="text-xs font-mono font-bold text-[#1a73e8]">{f.name}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{f.description}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. MAIN WORKSPACE: GRID + OPTIONAL RIGHT DRAWERS */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Scrollable Spreadsheet Grid */}
        <div
          className="flex-1 overflow-auto bg-[#f8f9fa] dark:bg-slate-950 select-none"
          style={{ fontSize: `${Math.max(9, Math.round((12 * zoom) / 100))}px` }}
        >
          <table className="border-collapse table-fixed bg-white dark:bg-slate-900">
            <colgroup>
              <col style={{ width: `${rowHeaderWidth}px` }} />
              {Array.from({ length: activeSheet.colCount }).map((_, c) =>
                hiddenColsSet.has(c) ? null : (
                  <col key={c} style={{ width: `${Math.round((getColWidth(c) * zoom) / 100)}px` }} />
                ),
              )}
            </colgroup>

            <thead className="sticky top-0 z-20">
              <tr>
                {/* Select All corner */}
                <th
                  onClick={() => {
                    setRangeAnchor('A1');
                    setSelectedCell(cellKey(activeSheet.rowCount - 1, activeSheet.colCount - 1));
                  }}
                  className="sticky left-0 z-30 h-6 bg-[#f8f9fa] dark:bg-slate-800 border-b border-r border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                  title="Pilih semua sel"
                />
                {Array.from({ length: activeSheet.colCount }).map((_, c) => {
                  if (hiddenColsSet.has(c)) return null;
                  const isColSelected = c >= selectedBounds.c1 && c <= selectedBounds.c2;
                  const isFrozenCol = c < frozenCols;
                  return (
                    <th
                      key={c}
                      onClick={() => {
                        setRangeAnchor(cellKey(0, c));
                        setSelectedCell(cellKey(activeSheet.rowCount - 1, c));
                      }}
                      style={isFrozenCol ? { left: `${frozenColOffsets[c]}px` } : undefined}
                      className={`relative h-6 border-b border-r border-slate-300 dark:border-slate-700 text-[11px] font-medium cursor-pointer select-none ${
                        isFrozenCol ? 'sticky z-30' : ''
                      } ${
                        isColSelected
                          ? 'bg-[#d3e3fd] dark:bg-blue-900/50 text-[#041e49] dark:text-blue-200 font-semibold'
                          : 'bg-[#f8f9fa] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 px-1">
                        <span>{colIndexToLetter(c)}</span>
                        {activeSheet.filterActive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              captureAnchor(e.currentTarget);
                              setOpenMenu(null);
                              setOpenPopover(null);
                              setFilterSearchDraft('');
                              setFilterPopoverCol(filterPopoverCol === c ? null : c);
                            }}
                            title={`Filter / Urutkan kolom ${colIndexToLetter(c)}`}
                            className={`p-0.5 rounded hover:bg-slate-300/70 dark:hover:bg-slate-700 cursor-pointer ${
                              activeSheet.columnFilters?.[c] ? 'text-[#1a73e8] bg-[#d3e3fd]' : ''
                            }`}
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {/* Column Resize Handle */}
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          colResizeRef.current = {
                            col: c,
                            startX: e.clientX,
                            startW: getColWidth(c),
                          };
                        }}
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[#1a73e8]"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {Array.from({ length: activeSheet.rowCount }).map((_, r) => {
                if (hiddenRowsSet.has(r) || filterHiddenRowsSet.has(r)) return null;
                const isRowSelected = r >= selectedBounds.r1 && r <= selectedBounds.r2;
                const isFrozenRow = r < frozenRows;
                const rowH = Math.round((getRowHeight(r) * zoom) / 100);
                const stickyTopPx = isFrozenRow ? frozenRowOffsets[r] : undefined;

                return (
                  <tr key={r} style={{ height: `${rowH}px` }}>
                    {/* Row Header */}
                    <td
                      onClick={() => {
                        setRangeAnchor(cellKey(r, 0));
                        setSelectedCell(cellKey(r, activeSheet.colCount - 1));
                      }}
                      style={isFrozenRow ? { top: `${stickyTopPx}px` } : undefined}
                      className={`sticky left-0 ${isFrozenRow ? 'z-30' : 'z-10'} border-b border-r border-slate-300 dark:border-slate-700 text-center text-[11px] font-mono select-none cursor-pointer relative ${
                        isRowSelected
                          ? 'bg-[#d3e3fd] dark:bg-blue-900/50 text-[#041e49] dark:text-blue-200 font-semibold'
                          : 'bg-[#f8f9fa] dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {r + 1}
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          rowResizeRef.current = {
                            row: r,
                            startY: e.clientY,
                            startH: getRowHeight(r),
                          };
                        }}
                        className="absolute bottom-0 left-0 right-0 h-1 cursor-row-resize hover:bg-[#1a73e8]"
                      />
                    </td>

                    {Array.from({ length: activeSheet.colCount }).map((__, c) => {
                      if (hiddenColsSet.has(c)) return null;
                      const k = cellKey(r, c);
                      if (mergeInfo.covered.has(k)) return null;
                      const merge = mergeInfo.origins.get(k);

                      const cell = activeSheet.cells[k];
                      const style: CellStyle = cell?.style || {};
                      const evalVal = evaluatedMap[k];
                      const condStyle = getConditionalStyleForCell(activeSheet.conditionalRules, r, c, evalVal);

                      const isActive = selectedCell === k;
                      const isInRange = selectedRangeKeySet.has(k);
                      const isEditing = editingCell === k;
                      const isFillHandleCorner = r === selectedBounds.r2 && c === selectedBounds.c2;
                      const isFrozenCol = c < frozenCols;

                      const displayVal = showFormulas && cell?.raw
                        ? cell.raw
                        : formatCellValue(evalVal, style.format || 'general', style.decimals);

                      const isError = typeof evalVal === 'string' && evalVal.startsWith('#');
                      const isNum = typeof evalVal === 'number';
                      const textAlign = style.align || (isNum ? 'right' : 'left');
                      const verticalAlign =
                        style.valign === 'top' ? 'top' : style.valign === 'bottom' ? 'bottom' : 'middle';

                      const bgColor = condStyle?.bg || style.bg;
                      const textColor = isError ? '#dc2626' : condStyle?.color || style.color;

                      const isFindMatch =
                        findQuery &&
                        cell?.raw &&
                        (findCaseSensitive
                          ? cell.raw.includes(findQuery)
                          : cell.raw.toLowerCase().includes(findQuery.toLowerCase()));

                      return (
                        <td
                          key={k}
                          colSpan={merge?.colSpan}
                          rowSpan={merge?.rowSpan}
                          onMouseDown={(e) => {
                            if (e.button === 2) return;
                            if (editingCell && editingCell !== k) commitEdit();
                            if (painterStyle) {
                              updateActiveSheet((sheet) => {
                                const prev = sheet.cells[k] || { raw: '' };
                                return { ...sheet, cells: { ...sheet.cells, [k]: { ...prev, style: { ...painterStyle } } } };
                              });
                              setPainterStyle(null);
                              return;
                            }
                            setSelectedCell(k);
                            if (!e.shiftKey) {
                              setRangeAnchor(k);
                              setIsDraggingSelect(true);
                            }
                          }}
                          onMouseEnter={() => {
                            if (fillDraggingRef.current) {
                              fillDragTargetRef.current = k;
                              setFillDragTarget(k);
                              return;
                            }
                            if (isDraggingSelect) {
                              setSelectedCell(k);
                            }
                          }}
                          onDoubleClick={() => startEditing(k)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            if (!selectedRangeKeySet.has(k)) {
                              setSelectedCell(k);
                              setRangeAnchor(k);
                            }
                            setContextMenu({ x: e.clientX, y: e.clientY, cellKey: k, row: r, col: c });
                          }}
                          title={style.note || undefined}
                          style={{
                            backgroundColor: isFindMatch ? '#fef08a' : bgColor,
                            color: textColor,
                            fontFamily: style.fontFamily,
                            fontSize: style.fontSize ? `${Math.round((style.fontSize * zoom) / 100)}px` : undefined,
                            textAlign,
                            verticalAlign,
                            left: isFrozenCol ? `${frozenColOffsets[c]}px` : undefined,
                            top: isFrozenRow ? `${stickyTopPx}px` : undefined,
                            ...borderStyleCss(style.border, style.borderColor, style.borderStyle, style.borderWidth),
                          }}
                          className={`relative px-1.5 py-0 ${
                            isFrozenRow && isFrozenCol
                              ? 'sticky z-25'
                              : isFrozenRow || isFrozenCol
                                ? 'sticky z-10'
                                : ''
                          } ${
                            showGridlines
                              ? 'border-b border-r border-slate-200 dark:border-slate-800'
                              : 'border-b border-r border-transparent'
                          } ${isActive ? 'outline outline-2 outline-[#1a73e8] -outline-offset-2 z-15' : ''} ${
                            isInRange && !isActive ? 'after:absolute after:inset-0 after:bg-[#1a73e8]/12 after:pointer-events-none' : ''
                          } ${fillPreviewSet.has(k) ? 'outline outline-1 outline-dashed outline-[#1a73e8] -outline-offset-1 bg-[#1a73e8]/10' : ''} ${style.wrap ? 'whitespace-normal break-words' : 'whitespace-nowrap overflow-hidden text-ellipsis'} ${
                            style.bold || condStyle?.bold ? 'font-bold' : ''
                          } ${style.italic ? 'italic' : ''} ${
                            style.underline && style.strikethrough
                              ? 'underline line-through'
                              : style.underline
                                ? 'underline'
                                : style.strikethrough
                                  ? 'line-through'
                                  : ''
                          }`}
                        >
                          {isEditing ? (
                            <input
                              ref={cellInputRef}
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={(e) => {
                                if (e.relatedTarget === formulaInputRef.current) return;
                                commitEdit();
                              }}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === 'Enter') commitEdit(e.shiftKey ? 'up' : 'down');
                                else if (e.key === 'Tab') {
                                  e.preventDefault();
                                  commitEdit(e.shiftKey ? 'left' : 'right');
                                } else if (e.key === 'Escape') {
                                  setEditingCell(null);
                                }
                              }}
                              className="absolute inset-0 w-full h-full px-1.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono outline-none z-20"
                            />
                          ) : style.checkbox ? (
                            <div className="flex items-center justify-center h-full">
                              <input
                                type="checkbox"
                                checked={String(cell?.raw || '').toUpperCase() === 'TRUE'}
                                onChange={(e) => {
                                  const nextVal = e.target.checked ? 'TRUE' : 'FALSE';
                                  updateActiveSheet((sheet) => ({
                                    ...sheet,
                                    cells: {
                                      ...sheet.cells,
                                      [k]: { ...sheet.cells[k], raw: nextVal },
                                    },
                                  }));
                                }}
                                className="w-3.5 h-3.5 accent-[#1a73e8] cursor-pointer"
                              />
                            </div>
                          ) : style.link ? (
                            <a
                              href={/^https?:\/\//i.test(style.link) ? style.link : `https://${style.link}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#1a73e8] underline inline-flex items-center gap-1"
                            >
                              <span>{displayVal || style.link}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </a>
                          ) : (
                            <span className={isNum ? 'tabular-nums font-mono' : ''}>{displayVal}</span>
                          )}

                          {/* Google Sheets Cell Note Corner Triangle */}
                          {style.note && (
                            <span
                              className="absolute top-0 right-0 w-0 h-0 border-t-[6px] border-t-amber-500 border-l-[6px] border-l-transparent pointer-events-none"
                              aria-label="Catatan sel"
                            />
                          )}

                          {/* Cell Lock Protection Indicator */}
                          {style.locked && (
                            <span
                              className="absolute bottom-0 right-0.5 pointer-events-none text-[9px] text-slate-400 dark:text-slate-500 select-none opacity-80"
                              title="Sel diproteksi/terkunci"
                            >
                              🔒
                            </span>
                          )}

                          {/* Blue Fill Handle Square */}
                          {isFillHandleCorner && !isEditing && (
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                fillDraggingRef.current = true;
                                fillDragTargetRef.current = k;
                                setFillDragTarget(k);
                              }}
                              title="Tarik ke bawah/kanan/atas/kiri untuk auto-fill rumus"
                              className="absolute -bottom-[4px] -right-[4px] w-2.5 h-2.5 bg-[#1a73e8] border border-white cursor-crosshair z-30"
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right Drawer: AI Spreadsheet Copilot (Keyless Free Public AI) */}
        {showAiPanel && (
          <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col">
            <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1a73e8]" />
                <span className="text-xs font-bold">AI Spreadsheet Copilot</span>
              </div>
              <button type="button" onClick={() => setShowAiPanel(false)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
              {aiLogs.map((m, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-lg leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#e8f0fe] dark:bg-blue-950/50 text-slate-900 dark:text-blue-100 ml-4'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-2'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.provider && <div className="mt-1 text-[10px] text-slate-400">{m.provider}</div>}
                </div>
              ))}
              {aiBusy && <div className="text-slate-400 text-[11px] italic">Memproses dengan AI publik gratis…</div>}
            </div>
            <form onSubmit={handleRunAi} className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex gap-1.5">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Minta buat tabel atau rumus…"
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 outline-none"
              />
              <button type="submit" disabled={aiBusy} className="px-3 py-1.5 rounded-lg bg-[#1a73e8] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                Kirim
              </button>
            </form>
          </aside>
        )}

        {/* Right Drawer: Conditional Formatting */}
        {showCondDrawer && (
          <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col">
            <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold">Format Bersyarat</span>
              <button type="button" onClick={() => setShowCondDrawer(false)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              <div className="space-y-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <div className="text-[11px] font-semibold">Rentang: <span className="font-mono text-[#1a73e8]">{selectedRangeLabel}</span></div>
                <select
                  value={cfOperator}
                  onChange={(e) => setCfOperator(e.target.value as ConditionalFormatRule['operator'])}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="positive">Nilai Positif (&gt; 0)</option>
                  <option value="negative">Nilai Negatif (&lt; 0)</option>
                  <option value="gt">Lebih besar dari</option>
                  <option value="gte">Lebih besar atau sama</option>
                  <option value="lt">Lebih kecil dari</option>
                  <option value="lte">Lebih kecil atau sama</option>
                  <option value="eq">Sama dengan</option>
                  <option value="contains">Teks mengandung</option>
                </select>
                {cfOperator !== 'positive' && cfOperator !== 'negative' && (
                  <input
                    type="text"
                    value={cfValue}
                    onChange={(e) => setCfValue(e.target.value)}
                    placeholder="Nilai pembanding"
                    className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                )}
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5">
                    <span>Latar</span>
                    <input type="color" value={cfBg} onChange={(e) => setCfBg(e.target.value)} className="w-6 h-6 rounded cursor-pointer" />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Teks</span>
                    <input type="color" value={cfColor} onChange={(e) => setCfColor(e.target.value)} className="w-6 h-6 rounded cursor-pointer" />
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={cfBold} onChange={(e) => setCfBold(e.target.checked)} />
                    <span>Bold</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleAddConditionalRule}
                  className="w-full py-1.5 rounded bg-[#0f9d58] text-white font-semibold cursor-pointer"
                >
                  Tambah Aturan
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-500">Aturan Aktif ({(activeSheet.conditionalRules || []).length})</div>
                {(activeSheet.conditionalRules || []).map((rule) => (
                  <div key={rule.id} className="p-2 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-bold truncate">{rule.range}</div>
                      <div className="text-[11px] text-slate-500">
                        {rule.operator} {rule.value}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded border border-slate-300" style={{ backgroundColor: rule.bg }} />
                      <button
                        type="button"
                        onClick={() => updateActiveSheet((s) => ({ ...s, conditionalRules: (s.conditionalRules || []).filter((x) => x.id !== rule.id) }))}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* 5. GOOGLE SHEETS BOTTOM TAB BAR + LIVE STATS */}
      <div
        data-gs-menu
        className="h-9 px-2 bg-[#f1f3f4] dark:bg-slate-900 border-t border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={addNewSheet}
            title="Tambah Sheet"
            className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>

          {/* All Sheets Menu */}
          <button
            type="button"
            onClick={(e) => {
              captureAnchor(e.currentTarget);
              setOpenMenu(null);
              setSheetMenuId(null);
              setFilterPopoverCol(null);
              setOpenPopover(openPopover === 'allSheets' ? null : 'allSheets');
            }}
            title="Semua Sheet"
            className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <List className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-0.5 ml-1">
            {workbook.sheets.map((s) => {
              const isAct = s.id === activeSheet.id;
              return (
                <div
                  key={s.id}
                  onDoubleClick={() => {
                    setRenamingSheetId(s.id);
                    setRenameText(s.name);
                  }}
                  style={s.tabColor ? { borderBottomColor: s.tabColor, borderBottomWidth: '3px' } : undefined}
                  className={`relative group flex items-center gap-1 px-3 h-8 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isAct
                      ? 'bg-[#e1e9f8] dark:bg-slate-800 text-[#0b57d0] dark:text-blue-300 font-semibold border-b-[#0b57d0]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 border-b-transparent'
                  }`}
                  onClick={() => commitWorkbook((prev) => ({ ...prev, activeSheetId: s.id }), false)}
                >
                  {renamingSheetId === s.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={renameText}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameText(e.target.value)}
                      onBlur={() => {
                        const nm = renameText.trim() || s.name;
                        commitWorkbook((prev) => ({
                          ...prev,
                          sheets: prev.sheets.map((sh) => (sh.id === s.id ? { ...sh, name: nm } : sh)),
                        }));
                        setRenamingSheetId(null);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        if (e.key === 'Escape') setRenamingSheetId(null);
                      }}
                      className="w-24 px-1 bg-white dark:bg-slate-900 border border-[#1a73e8] rounded outline-none"
                    />
                  ) : (
                    <span>{s.name}</span>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      captureAnchor(e.currentTarget);
                      setOpenMenu(null);
                      setOpenPopover(null);
                      setFilterPopoverCol(null);
                      setSheetMenuId(sheetMenuId === s.id ? null : s.id);
                    }}
                    className="p-0.5 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fixed All-Sheets Popover (never clipped by overflow-x-auto) */}
        {openPopover === 'allSheets' && anchorPos && (
          <div
            data-gs-menu
            style={{
              left: Math.min(anchorPos.left, window.innerWidth - 208),
              bottom: Math.max(12, window.innerHeight - anchorPos.top + 4),
            }}
            className="fixed z-50 w-48 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl text-xs max-h-64 overflow-y-auto"
          >
            {workbook.sheets.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  commitWorkbook((prev) => ({ ...prev, activeSheetId: s.id }), false);
                  setOpenPopover(null);
                }}
                className={`w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                  s.id === activeSheet.id ? 'font-bold text-[#1a73e8]' : ''
                }`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.tabColor || '#0f9d58' }} />
                <span className="truncate">{s.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Fixed Sheet Tab Menu Popover (never clipped by overflow-x-auto) */}
        {sheetMenuId && anchorPos && (() => {
          const targetSheet = workbook.sheets.find((s) => s.id === sheetMenuId);
          if (!targetSheet) return null;
          return (
            <div
              data-gs-menu
              style={{
                left: Math.min(anchorPos.left, window.innerWidth - 190),
                bottom: Math.max(12, window.innerHeight - anchorPos.top + 4),
              }}
              className="fixed z-50 w-44 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl text-xs text-slate-700 dark:text-slate-200"
            >
              <button
                type="button"
                onClick={() => {
                  setRenamingSheetId(targetSheet.id);
                  setRenameText(targetSheet.name);
                  setSheetMenuId(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Ganti Nama
              </button>
              <button
                type="button"
                onClick={() => duplicateSheet(targetSheet.id)}
                className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Duplikat Sheet
              </button>
              <div className="px-3 py-1.5">
                <div className="text-[10px] text-slate-400 mb-1">Warna Tab</div>
                <div className="flex items-center gap-1">
                  {TAB_COLORS.map((tc) => (
                    <button
                      key={tc || 'none'}
                      type="button"
                      onClick={() => {
                        commitWorkbook((prev) => ({
                          ...prev,
                          sheets: prev.sheets.map((sh) => (sh.id === targetSheet.id ? { ...sh, tabColor: tc || undefined } : sh)),
                        }));
                        setSheetMenuId(null);
                      }}
                      className="w-3.5 h-3.5 rounded-full border border-slate-300 cursor-pointer"
                      style={{ backgroundColor: tc || '#f1f5f9' }}
                    />
                  ))}
                </div>
              </div>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => deleteSheet(targetSheet.id)}
                className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                Hapus Sheet
              </button>
            </div>
          );
        })()}

        {/* Fixed Column Filter & Sort Popover */}
        {filterPopoverCol !== null && anchorPos && (() => {
          const colIdx = filterPopoverCol;
          const uniqueValsMap = new Map<string, number>();
          for (let r = 1; r < activeSheet.rowCount; r++) {
            let hasRowData = false;
            for (let c = 0; c < activeSheet.colCount; c++) {
              if (activeSheet.cells[cellKey(r, c)]?.raw) {
                hasRowData = true;
                break;
              }
            }
            if (!hasRowData) continue;
            const k = cellKey(r, colIdx);
            const ev = evaluatedMap[k];
            const fmtVal =
              formatCellValue(ev, activeSheet.cells[k]?.style?.format || 'general', activeSheet.cells[k]?.style?.decimals) ||
              '(Kosong)';
            uniqueValsMap.set(fmtVal, (uniqueValsMap.get(fmtVal) || 0) + 1);
          }
          const allUnique = Array.from(uniqueValsMap.keys()).filter((v) =>
            filterSearchDraft ? v.toLowerCase().includes(filterSearchDraft.toLowerCase()) : true,
          );
          const currentAllowed = activeSheet.columnFilters?.[colIdx];

          return (
            <div
              data-gs-menu
              style={{
                left: Math.min(anchorPos.left, window.innerWidth - 240),
                top: Math.min(anchorPos.bottom + 4, window.innerHeight - 320),
              }}
              className="fixed z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-2 space-y-2 text-xs"
            >
              <div className="font-bold text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>Filter Kolom {colIndexToLetter(colIdx)}</span>
                <button type="button" onClick={() => setFilterPopoverCol(null)} className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    handleSortByCol(colIdx, true);
                    setFilterPopoverCol(null);
                  }}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                >
                  Urutkan A → Z
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSortByCol(colIdx, false);
                    setFilterPopoverCol(null);
                  }}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                >
                  Urutkan Z → A
                </button>
              </div>
              <input
                type="text"
                value={filterSearchDraft}
                onChange={(e) => setFilterSearchDraft(e.target.value)}
                placeholder="Cari nilai filter…"
                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] outline-none"
              />
              <div className="max-h-36 overflow-y-auto space-y-1 border border-slate-100 dark:border-slate-800 rounded p-1.5">
                {allUnique.length === 0 ? (
                  <div className="text-[11px] text-slate-400 text-center py-2">Tidak ada nilai</div>
                ) : (
                  allUnique.map((val) => {
                    const checked = !currentAllowed || currentAllowed.includes(val);
                    return (
                      <label key={val} className="flex items-center justify-between gap-2 text-[11px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 px-1 py-0.5 rounded">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const baseList = currentAllowed ? [...currentAllowed] : Array.from(uniqueValsMap.keys());
                              const nextList = checked
                                ? baseList.filter((x) => x !== val)
                                : Array.from(new Set([...baseList, val]));
                              updateActiveSheet((s) => {
                                const nextFilters = { ...(s.columnFilters || {}) };
                                if (nextList.length >= uniqueValsMap.size) {
                                  delete nextFilters[colIdx];
                                } else {
                                  nextFilters[colIdx] = nextList;
                                }
                                return { ...s, columnFilters: nextFilters };
                              });
                            }}
                          />
                          <span className="truncate">{val}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">{uniqueValsMap.get(val)}</span>
                      </label>
                    );
                  })
                )}
              </div>
              <div className="flex items-center justify-between gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    updateActiveSheet((s) => {
                      const nextFilters = { ...(s.columnFilters || {}) };
                      delete nextFilters[colIdx];
                      return { ...s, columnFilters: nextFilters };
                    });
                    setFilterPopoverCol(null);
                  }}
                  className="px-2 py-1 rounded text-[11px] text-[#1a73e8] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Pilih Semua / Reset
                </button>
                <button
                  type="button"
                  onClick={() => setFilterPopoverCol(null)}
                  className="px-2.5 py-1 rounded bg-[#1a73e8] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          );
        })()}

        {/* Live Calculation Summary Bar (Bottom Right) */}
        {selectionStats.count > 1 && (
          <div className="hidden sm:flex items-center gap-3 px-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
            <span>Count: <strong>{selectionStats.count}</strong></span>
            {selectionStats.numCount > 0 && (
              <>
                <span>Sum: <strong className="text-[#0f9d58]">{selectionStats.sum.toLocaleString('id-ID', { maximumFractionDigits: 2 })}</strong></span>
                <span>Avg: <strong>{selectionStats.avg.toLocaleString('id-ID', { maximumFractionDigits: 2 })}</strong></span>
                <span>Min: <strong>{selectionStats.min.toLocaleString('id-ID', { maximumFractionDigits: 2 })}</strong></span>
                <span>Max: <strong>{selectionStats.max.toLocaleString('id-ID', { maximumFractionDigits: 2 })}</strong></span>
              </>
            )}
          </div>
        )}
      </div>

      {/* RIGHT-CLICK CONTEXT MENU */}
      {contextMenu && (
        <div
          data-gs-context
          style={{ left: Math.min(contextMenu.x, window.innerWidth - 210), top: Math.min(contextMenu.y, window.innerHeight - 300) }}
          className="fixed z-50 w-52 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl text-xs"
        >
          <button type="button" onClick={() => { handleCopy(true); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex justify-between"><span>Potong</span><span className="text-[10px] text-slate-400">Ctrl+X</span></button>
          <button type="button" onClick={() => { handleCopy(false); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex justify-between"><span>Salin</span><span className="text-[10px] text-slate-400">Ctrl+C</span></button>
          <button type="button" onClick={() => { void handlePaste(); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex justify-between"><span>Tempel</span><span className="text-[10px] text-slate-400">Ctrl+V</span></button>
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <button type="button" onClick={() => { insertRowAt(contextMenu.row); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Sisipkan 1 Baris di Atas</button>
          <button type="button" onClick={() => { insertColAt(contextMenu.col); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Sisipkan 1 Kolom di Kiri</button>
          <button type="button" onClick={() => { deleteRowAt(contextMenu.row); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Hapus Baris {contextMenu.row + 1}</button>
          <button type="button" onClick={() => { deleteColAt(contextMenu.col); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Hapus Kolom {colIndexToLetter(contextMenu.col)}</button>
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <button type="button" onClick={() => { handleSortByCol(contextMenu.col, true); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Urutkan A → Z</button>
          <button type="button" onClick={() => { handleSortByCol(contextMenu.col, false); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Urutkan Z → A</button>
          <button type="button" onClick={() => { setNoteDraft(activeStyle.note || ''); setShowNoteModal(true); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Sisipkan Catatan</button>
          <button type="button" onClick={() => { setShowCondDrawer(true); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Format Bersyarat</button>
          <button type="button" onClick={() => { handleClearValues(); setContextMenu(null); }} className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer">Hapus Isi Sel</button>
        </div>
      )}

      {/* FIND & REPLACE MODAL */}
      {showFindModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Search className="w-4 h-4 text-[#1a73e8]" /> Cari dan Ganti
              </div>
              <button type="button" onClick={() => setShowFindModal(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input type="text" placeholder="Cari teks atau rumus…" value={findQuery} onChange={(e) => setFindQuery(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="text" placeholder="Ganti dengan…" value={replaceQuery} onChange={(e) => setReplaceQuery(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={findCaseSensitive} onChange={(e) => setFindCaseSensitive(e.target.checked)} />
              <span>Cocokkan huruf besar/kecil</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => handleFindReplace(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">Cari</button>
              <button type="button" onClick={() => handleFindReplace(true)} className="px-3 py-1.5 rounded-lg bg-[#1a73e8] text-white text-xs font-semibold cursor-pointer">Ganti Semua</button>
            </div>
          </div>
        </div>
      )}

      {/* NOTE MODAL */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>Catatan untuk Sel {selectedCell}</span>
              <button type="button" onClick={() => setShowNoteModal(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={3} value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Tulis catatan atau alasan analisa…" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { applyStyle({ note: undefined }); setShowNoteModal(false); }} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs cursor-pointer">Hapus</button>
              <button type="button" onClick={() => { applyStyle({ note: noteDraft.trim() || undefined }); setShowNoteModal(false); }} className="px-3 py-1.5 rounded-lg bg-[#0f9d58] text-white text-xs font-semibold cursor-pointer">Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* LINK MODAL */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>Sisipkan Tautan di {selectedCell}</span>
              <button type="button" onClick={() => setShowLinkModal(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input type="url" value={linkDraft} onChange={(e) => setLinkDraft(e.target.value)} placeholder="https://contoh.com" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { applyStyle({ link: undefined }); setShowLinkModal(false); }} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs cursor-pointer">Hapus</button>
              <button type="button" onClick={() => { applyStyle({ link: linkDraft.trim() || undefined }); setShowLinkModal(false); }} className="px-3 py-1.5 rounded-lg bg-[#1a73e8] text-white text-xs font-semibold cursor-pointer">Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATE GALLERY MODAL */}
      {showTemplates && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="font-bold text-base">Galeri Template Spreadsheet</div>
              <button type="button" onClick={() => setShowTemplates(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SPREADSHEET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    const sheet = { ...tpl.build(), id: `sheet_${Date.now()}` };
                    commitWorkbook((prev) => ({ ...prev, activeSheetId: sheet.id, sheets: [...prev.sheets, sheet] }));
                    setShowTemplates(false);
                    flashNotice(`Template "${tpl.name}" ditambahkan sebagai sheet baru.`);
                  }}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0f9d58] text-left space-y-1 transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#0f9d58]">{tpl.category}</div>
                  <div className="text-sm font-bold">{tpl.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{tpl.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FORMULA REFERENCE GUIDE MODAL */}
      {showFormulaGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-base flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0f9d58]" />
                <span>Daftar Lengkap Rumus</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  {FORMULA_REFERENCE_GUIDE.length} rumus
                </span>
              </div>
              <button type="button" onClick={() => setShowFormulaGuide(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={formulaSearch}
                  onChange={(e) => setFormulaSearch(e.target.value)}
                  placeholder="Cari nama rumus atau fungsi (mis. SHARPE, ROI, VLOOKUP)..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Semua', 'Trading', 'Keuangan', 'Statistik', 'Math', 'Logika', 'Pencarian', 'Teks'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFormulaCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    formulaCategory === cat
                      ? 'bg-[#0f9d58] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs flex-1 min-h-0">
              {FORMULA_REFERENCE_GUIDE.filter((f) => {
                const matchCat = formulaCategory === 'Semua' || f.category === formulaCategory;
                const q = formulaSearch.trim().toLowerCase();
                const matchQ = !q || f.name.toLowerCase().includes(q) || f.syntax.toLowerCase().includes(q) || f.description.toLowerCase().includes(q);
                return matchCat && matchQ;
              }).map((f) => (
                <div key={f.name} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#1a73e8]">{f.syntax}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {f.category}
                      </span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{f.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      startEditing(selectedCell, f.syntax);
                      setShowFormulaGuide(false);
                    }}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium shrink-0 cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LIVE SVG CHART MODAL */}
      {showChartPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="font-bold text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#1a73e8]" /> Diagram Otomatis — {activeSheet.name}
              </div>
              <button type="button" onClick={() => setShowChartPanel(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select value={chartType} onChange={(e) => setChartType(e.target.value as ChartKind)} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <option value="bar">Batang (Bar)</option>
                <option value="line">Garis (Line)</option>
                <option value="area">Area</option>
                <option value="pie">Lingkaran (Pie)</option>
              </select>
              <label className="flex items-center gap-1.5">
                <span>Label</span>
                <select value={chartLabelCol} onChange={(e) => setChartLabelCol(Number(e.target.value))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  {Array.from({ length: activeSheet.colCount }).map((_, i) => <option key={i} value={i}>Kolom {colIndexToLetter(i)}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span>Nilai</span>
                <select value={chartValueCol} onChange={(e) => setChartValueCol(Number(e.target.value))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  {Array.from({ length: activeSheet.colCount }).map((_, i) => <option key={i} value={i}>Kolom {colIndexToLetter(i)}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span>Maks Baris</span>
                <input type="number" min={2} max={50} value={chartMaxRows} onChange={(e) => setChartMaxRows(Math.max(2, Number(e.target.value)))} className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              </label>
            </div>

            <div className="h-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-center">
              {chartData.length === 0 ? (
                <div className="text-xs text-slate-400">Tidak ada data numerik pada kombinasi kolom ini.</div>
              ) : chartType === 'bar' ? (
                <svg viewBox="0 0 560 220" className="w-full h-full">
                  {(() => {
                    const maxAbs = Math.max(1, ...chartData.map((d) => Math.abs(d.value)));
                    const bw = Math.max(12, Math.min(54, 480 / chartData.length - 8));
                    return chartData.map((d, i) => {
                      const x = 40 + i * (500 / chartData.length);
                      const h = (Math.abs(d.value) / maxAbs) * 150;
                      const y = d.value >= 0 ? 170 - h : 170;
                      return (
                        <g key={i}>
                          <rect x={x} y={y} width={bw} height={Math.max(2, h)} rx={3} fill={d.value >= 0 ? '#1a73e8' : '#e11d48'} />
                          <text x={x + bw / 2} y={200} textAnchor="middle" fontSize="9" fill="currentColor" className="fill-slate-500">{d.label.slice(0, 8)}</text>
                        </g>
                      );
                    });
                  })()}
                </svg>
              ) : chartType === 'line' || chartType === 'area' ? (
                <svg viewBox="0 0 560 220" className="w-full h-full">
                  {(() => {
                    const vals = chartData.map((d) => d.value);
                    const minV = Math.min(...vals);
                    const maxV = Math.max(...vals);
                    const span = Math.max(1, maxV - minV);
                    const pts = chartData.map((d, i) => {
                      const x = 40 + (i / Math.max(1, chartData.length - 1)) * 490;
                      const y = 180 - ((d.value - minV) / span) * 145;
                      return { x, y, label: d.label };
                    });
                    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
                    const areaPath = `${linePath} L${pts[pts.length - 1].x},180 L${pts[0].x},180 Z`;
                    return (
                      <>
                        {chartType === 'area' && <path d={areaPath} fill="#1a73e8" fillOpacity={0.18} />}
                        <path d={linePath} fill="none" stroke="#1a73e8" strokeWidth={2.5} />
                        {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#1a73e8" />)}
                      </>
                    );
                  })()}
                </svg>
              ) : (
                <svg viewBox="0 0 360 220" className="w-full h-full">
                  {(() => {
                    const positive = chartData.map((d) => ({ ...d, v: Math.abs(d.value) }));
                    const total = Math.max(1, positive.reduce((a, b) => a + b.v, 0));
                    let angle = 0;
                    return positive.map((d, i) => {
                      const slice = (d.v / total) * Math.PI * 2;
                      const x1 = 110 + Math.cos(angle) * 80;
                      const y1 = 110 + Math.sin(angle) * 80;
                      angle += slice;
                      const x2 = 110 + Math.cos(angle) * 80;
                      const y2 = 110 + Math.sin(angle) * 80;
                      const large = slice > Math.PI ? 1 : 0;
                      const col = CHART_PALETTE[i % CHART_PALETTE.length];
                      return (
                        <g key={i}>
                          <path d={`M110,110 L${x1},${y1} A80,80 0 ${large},1 ${x2},${y2} Z`} fill={col} />
                          <rect x={215} y={24 + i * 20} width={10} height={10} rx={2} fill={col} />
                          <text x={230} y={33 + i * 20} fontSize="10" className="fill-slate-600 dark:fill-slate-300">
                            {d.label} ({((d.v / total) * 100).toFixed(0)}%)
                          </text>
                        </g>
                      );
                    });
                  })()}
                </svg>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS MODAL (Ctrl+/) */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="font-bold text-base flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[#1a73e8]" /> Pintasan Keyboard (Google Sheets Parity)
              </div>
              <button type="button" onClick={() => setShowShortcutsModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-3 text-xs divide-y divide-slate-100 dark:divide-slate-800 pr-1">
              <div className="pt-2">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Umum & Navigasi</div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Buka panduan pintasan keyboard ini</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + /</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Cari & Ganti</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + H / Ctrl + F</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Edit sel yang dipilih</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">F2 / Enter</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Batal / Tutup menu</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Esc</kbd></div>
                </div>
              </div>
              <div className="pt-2">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Clipboard & Ekspor Google Sheets</div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Salin TSV khusus Google Sheets</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + Shift + C</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Salin sel standar</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + C</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Potong sel</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + X</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Tempel sel (mendukung TSV Sheets)</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + V</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Urungkan / Ulangi</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + Z / Ctrl + Y</kbd></div>
                </div>
              </div>
              <div className="pt-2">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Format Teks & Sel</div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Tebal (Bold)</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + B</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Miring (Italic)</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + I</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Garis Bawah (Underline)</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Ctrl + U</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Toggle Kotak Centang</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Spacebar</kbd></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-300">Hapus isi sel</span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-800 dark:text-slate-200">Delete / Backspace</kbd></div>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
