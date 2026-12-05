import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Columns,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  FolderArchive,
  Languages,
  Layers,
  Loader2,
  Lock,
  Merge,
  Minus,
  MousePointer,
  PenTool,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Table,
  Trash2,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  containsChineseCharacters,
  exportDictionaryToCsv,
  loadTranslationDictionary,
  loadTranslationMemory,
  parseDictionaryFromCsvOrTsv,
  recordConfirmedTranslationToMemory,
  saveTranslationDictionary,
  saveTranslationMemory,
} from '../constants/waterTreatmentTranslationDictionary';
import { WATER_TREATMENT_CATEGORIES } from '../constants/waterTreatmentDictionary';
import { loadPlatformRegistry } from '../constants/platformRegistry';
import type {
  BackgroundRestorationMode,
  ImageTranslationProjectData,
  MultiChannelLocalizationApplyConfig,
  NormalizedPoint,
  RegionProtectionCategory,
  SupportedVietnameseFont,
  TranslationMemoryEntry,
  TranslationPreviewMode,
  TranslationTextRegion,
  WaterTreatmentTranslationTerm,
} from '../types/imageTranslation';
import type { DesignGroupId } from '../types/multichannel';
import type { BatchProductItem, StudioConfig } from '../types/studio';
import {
  detectAndTranslateChineseImagePipeline,
  detectAndTranslateCroppedRegion,
  getCachedTranslationProject,
  retranslateSelectedRegions,
  setCachedTranslationProject,
} from '../utils/imageTranslationEngine';
import {
  renderNonDestructiveLocalizedComposite,
  validateTranslationQuality,
} from '../utils/nonDestructiveLocalizationRenderer';
import { buildSkuSlug } from '../utils/smartExportEngine';

interface ImageTranslationEditorProps {
  config: StudioConfig;
  batchItems: BatchProductItem[];
  activeItemId: string;
  onSelectBatchItem: (id: string) => void;
  onUpdateConfig: (patch: Partial<StudioConfig>) => void;
  onApplyLocalizedToStudioAndChannels: (params: {
    localizedImageUrl: string;
    originalImageUrl: string;
    applyConfig: MultiChannelLocalizationApplyConfig;
    navigateToTab?: 'studio' | 'channels';
  }) => void;
}

const SUPPORTED_FONTS: SupportedVietnameseFont[] = [
  'Be Vietnam Pro',
  'Inter',
  'Roboto',
  'Noto Sans',
  'Arial',
];

function triggerDownloadUrl(dataUrlOrBlobUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrlOrBlobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  triggerDownloadUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}

export function ImageTranslationEditor({
  config,
  batchItems,
  activeItemId,
  onSelectBatchItem,
  onApplyLocalizedToStudioAndChannels,
}: ImageTranslationEditorProps) {
  // Per-item translation project state (Never overwrites original image or cross-contaminates batch items)
  const [projectsByItemId, setProjectsByItemId] = useState<
    Record<string, ImageTranslationProjectData>
  >({});
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([]);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<TranslationPreviewMode>('localized');
  const [beforeAfterSplitPct, setBeforeAfterSplitPct] = useState<number>(50);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Interactive Canvas Tools (Select / Draw Rect / Draw Polygon)
  const [activeTool, setActiveTool] = useState<'select' | 'draw-rect' | 'draw-polygon'>('select');
  const [drawingRect, setDrawingRect] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [polygonDraft, setPolygonDraft] = useState<NormalizedPoint[]>([]);
  const [draggingRegionState, setDraggingRegionState] = useState<{
    regionId: string;
    mode: 'move' | 'resize-br';
    startClientX: number;
    startClientY: number;
    initX: number;
    initY: number;
    initW: number;
    initH: number;
  } | null>(null);

  // Copy/Paste style clipboard & Find/Replace
  const [copiedStyle, setCopiedStyle] = useState<Pick<
    TranslationTextRegion,
    | 'fontFamily'
    | 'fontWeight'
    | 'estimatedFontSize'
    | 'textColor'
    | 'backgroundColor'
    | 'backgroundMode'
    | 'textAlign'
    | 'letterSpacing'
    | 'lineHeight'
  > | null>(null);
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [showFindReplaceBar, setShowFindReplaceBar] = useState(false);

  // Sub-modals: Table Editor (Section XIII), Dictionary & TM Manager (Section V & XV), Quality & 20 Tests (Section XIX & XX), Apply to Multi-Channel (Section XVII), Download Hub (Section XVIII)
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'table' | 'dictionary' | 'quality' | 'multichannel' | 'download'
  >('none');

  const [dictionary, setDictionary] = useState<WaterTreatmentTranslationTerm[]>(() =>
    loadTranslationDictionary()
  );
  const [translationMemory, setTranslationMemory] = useState<TranslationMemoryEntry[]>(() =>
    loadTranslationMemory()
  );
  const [dictSearch, setDictSearch] = useState('');
  const [newTermSimp, setNewTermSimp] = useState('');
  const [newTermTrad, setNewTermTrad] = useState('');
  const [newTermVi, setNewTermVi] = useState('');
  const [newTermShortVi, setNewTermShortVi] = useState('');
  const [newTermCat, setNewTermCat] = useState<WaterTreatmentTranslationTerm['categoryId']>('all');

  // Multi-channel apply settings (Section XVII)
  const allGroups = useMemo(() => loadPlatformRegistry(), []);
  const [mcApplyConfig, setMcApplyConfig] = useState<MultiChannelLocalizationApplyConfig>({
    mode: 'use-localized',
    targetScope: 'all-groups',
    selectedGroupIds: allGroups.map((g) => g.id),
  });

  // Loading & Status flags
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [isBatchTranslating, setIsBatchTranslating] = useState(false);
  const [isCroppedRecognizing, setIsCroppedRecognizing] = useState(false);
  const [isRetranslating, setIsRetranslating] = useState(false);
  const [isRenderingComposite, setIsRenderingComposite] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const imageFrameRef = useRef<HTMLDivElement | null>(null);
  const dictImportFileRef = useRef<HTMLInputElement | null>(null);
  const projectImportFileRef = useRef<HTMLInputElement | null>(null);

  const currentProject = projectsByItemId[activeItemId];
  const regions = currentProject?.regions ?? [];
  const activeRegion =
    regions.find((r) => r.id === activeRegionId) ??
    regions.find((r) => selectedRegionIds.includes(r.id)) ??
    regions[0] ??
    null;

  // Re-composite Layer 07 whenever regions change
  const recompositeProject = useCallback(
    async (
      targetItemId: string,
      baseProj: ImageTranslationProjectData,
      nextRegions: TranslationTextRegion[],
      pushUndo = true
    ) => {
      setIsRenderingComposite(true);
      try {
        const rendered = await renderNonDestructiveLocalizedComposite({
          originalImageUrl: baseProj.originalImageUrl,
          regions: nextRegions,
          onlyConfirmed: false,
          targetResolution: 'original',
          exportFormat: 'png',
        });

        const updatedProj: ImageTranslationProjectData = {
          ...baseProj,
          regions: nextRegions,
          localizedImageDataUrl: rendered.localizedDataUrl,
          maskPreviewDataUrl: rendered.maskPreviewDataUrl,
          pixelReport: rendered.pixelReport,
          undoStack: pushUndo
            ? [...baseProj.undoStack.slice(-19), baseProj.regions]
            : baseProj.undoStack,
          redoStack: pushUndo ? [] : baseProj.redoStack,
          updatedAt: new Date().toISOString(),
        };

        setCachedTranslationProject(baseProj.originalImageUrl, updatedProj);
        setProjectsByItemId((prev) => ({
          ...prev,
          [targetItemId]: updatedProj,
        }));
      } finally {
        setIsRenderingComposite(false);
      }
    },
    []
  );

  // Automatically load cached project or run detection when switching activeItemId
  const runScanForActiveItem = useCallback(
    async (bypassCache = false) => {
      setIsScanningImage(true);
      setStatusBanner('Đang quét OCR tọa độ vùng chữ tiếng Trung & đối chiếu Từ điển xử lý nước VUTECH...');
      try {
        const project = await detectAndTranslateChineseImagePipeline({
          itemId: activeItemId,
          config,
          bypassCache,
          onStageChange: (_stage, msg) => setStatusBanner(msg),
        });
        setProjectsByItemId((prev) => ({
          ...prev,
          [activeItemId]: project,
        }));
        if (project.regions.length > 0) {
          const firstEditable =
            project.regions.find((r) => r.translationStatus !== 'protected') ??
            project.regions[0];
          setActiveRegionId(firstEditable.id);
          setSelectedRegionIds([firstEditable.id]);
        }
        setStatusBanner(project.stageMessage || 'Đã hoàn tất nhận diện & Việt hóa.');
      } catch (err) {
        setStatusBanner(
          err instanceof Error
            ? err.message
            : 'Lỗi khi nhận diện văn bản trên ảnh. Bạn vẫn có thể vẽ vùng và dịch thủ công.'
        );
      } finally {
        setIsScanningImage(false);
      }
    },
    [activeItemId, config]
  );

  useEffect(() => {
    const existing = projectsByItemId[activeItemId];
    if (existing && existing.originalImageUrl === config.sourceImageUrl) {
      return;
    }
    const cached = getCachedTranslationProject(config.sourceImageUrl);
    if (cached) {
      setProjectsByItemId((prev) => ({
        ...prev,
        [activeItemId]: { ...cached, itemId: activeItemId },
      }));
      if (cached.regions.length > 0 && !activeRegionId) {
        setActiveRegionId(cached.regions[0].id);
        setSelectedRegionIds([cached.regions[0].id]);
      }
      return;
    }
    void runScanForActiveItem(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItemId, config.sourceImageUrl]);

  // Batch Translate All Images (Section XIV: 1–5 images)
  const handleTranslateAllBatchItems = async () => {
    if (isBatchTranslating) return;
    setIsBatchTranslating(true);
    try {
      for (let i = 0; i < batchItems.length; i++) {
        const item = batchItems[i];
        setStatusBanner(
          `Đang dịch đợt ảnh (${i + 1}/${batchItems.length}): ${item.config.productName || item.config.sourceImageName}...`
        );
        try {
          const proj = await detectAndTranslateChineseImagePipeline({
            itemId: item.id,
            config: item.config,
            bypassCache: false,
          });
          setProjectsByItemId((prev) => ({
            ...prev,
            [item.id]: proj,
          }));
        } catch {
          // Tiếp tục xử lý các ảnh còn lại khi một ảnh gặp lỗi (Mục XIV)
        }
      }
      setStatusBanner(`Đã hoàn tất nhận diện và Việt hóa toàn bộ ${batchItems.length} ảnh trong đợt.`);
    } finally {
      setIsBatchTranslating(false);
    }
  };

  // Update a single region independently (Section VII: editing region #03 only updates region #03)
  const handleUpdateRegion = useCallback(
    async (regionId: string, patch: Partial<TranslationTextRegion>, recordUndo = true) => {
      if (!currentProject) return;
      const nextRegions = currentProject.regions.map((r) =>
        r.id === regionId ? { ...r, ...patch } : r
      );
      await recompositeProject(activeItemId, currentProject, nextRegions, recordUndo);
    },
    [activeItemId, currentProject, recompositeProject]
  );

  // Confirm region & save to Translation Memory (Section XV)
  const handleConfirmRegion = async (region: TranslationTextRegion) => {
    if (!currentProject) return;
    const updatedTm = recordConfirmedTranslationToMemory({
      sourceChinese: region.originalText,
      targetVietnamese: region.translatedText,
      categoryId: currentProject.categoryId,
      brand: config.recognitionRecord?.brand,
      context: `${config.productName} (${config.modelCode})`,
    });
    setTranslationMemory(updatedTm);
    await handleUpdateRegion(region.id, {
      confirmed: true,
      requiresManualReview: false,
    });
    setStatusBanner(
      `Đã áp dụng & lưu bản dịch vùng #${String(region.index).padStart(2, '0')} vào Bộ nhớ dịch thuật (Translation Memory).`
    );
  };

  // Undo & Redo (Section VIII.13)
  const handleUndo = async () => {
    if (!currentProject || currentProject.undoStack.length === 0) return;
    const previousRegions = currentProject.undoStack[currentProject.undoStack.length - 1];
    const nextUndo = currentProject.undoStack.slice(0, -1);
    const nextRedo = [currentProject.regions, ...currentProject.redoStack.slice(0, 19)];
    const baseProj: ImageTranslationProjectData = {
      ...currentProject,
      undoStack: nextUndo,
      redoStack: nextRedo,
    };
    await recompositeProject(activeItemId, baseProj, previousRegions, false);
  };

  const handleRedo = async () => {
    if (!currentProject || currentProject.redoStack.length === 0) return;
    const nextRegions = currentProject.redoStack[0];
    const nextRedo = currentProject.redoStack.slice(1);
    const nextUndo = [...currentProject.undoStack.slice(-19), currentProject.regions];
    const baseProj: ImageTranslationProjectData = {
      ...currentProject,
      undoStack: nextUndo,
      redoStack: nextRedo,
    };
    await recompositeProject(activeItemId, baseProj, nextRegions, false);
  };

  // Tool 4: Split 1 region into 2 regions (Section VIII.4)
  const handleSplitSelectedRegion = async () => {
    if (!currentProject || !activeRegion || activeRegion.locked) return;
    const halfW = activeRegion.width / 2;
    const leftPart: TranslationTextRegion = {
      ...activeRegion,
      width: Math.max(0.02, halfW - 0.004),
      confirmed: false,
    };
    const rightPart: TranslationTextRegion = {
      ...activeRegion,
      id: `reg-split-${Date.now()}`,
      index: currentProject.regions.length + 1,
      x: Math.min(0.95, activeRegion.x + halfW + 0.004),
      width: Math.max(0.02, halfW - 0.004),
      confirmed: false,
    };
    const nextRegions: TranslationTextRegion[] = [];
    for (const r of currentProject.regions) {
      if (r.id === activeRegion.id) {
        nextRegions.push(leftPart, rightPart);
      } else {
        nextRegions.push(r);
      }
    }
    const reindexed = nextRegions.map((r, i) => ({ ...r, index: i + 1 }));
    await recompositeProject(activeItemId, currentProject, reindexed, true);
    setStatusBanner(`Đã tách vùng #${String(activeRegion.index).padStart(2, '0')} thành 2 vùng độc lập.`);
  };

  // Tool 5: Merge multiple selected regions into 1 region (Section VIII.5)
  const handleMergeSelectedRegions = async () => {
    if (!currentProject || selectedRegionIds.length < 2) {
      setStatusBanner('Hãy giữ phím Shift hoặc tích chọn từ 2 vùng trở lên ở cột trái để gộp vùng.');
      return;
    }
    const toMerge = currentProject.regions.filter(
      (r) => selectedRegionIds.includes(r.id) && !r.locked
    );
    if (toMerge.length < 2) return;

    const minX = Math.min(...toMerge.map((r) => r.x));
    const minY = Math.min(...toMerge.map((r) => r.y));
    const maxX = Math.max(...toMerge.map((r) => r.x + r.width));
    const maxY = Math.max(...toMerge.map((r) => r.y + r.height));

    const first = toMerge[0];
    const mergedRegion: TranslationTextRegion = {
      ...first,
      originalText: toMerge.map((r) => r.originalText).join(' '),
      translatedText: toMerge.map((r) => r.translatedText).join(' '),
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      polygon: undefined,
      confirmed: false,
    };

    const mergedSet = new Set(toMerge.slice(1).map((r) => r.id));
    const nextRegions = currentProject.regions
      .filter((r) => !mergedSet.has(r.id))
      .map((r) => (r.id === first.id ? mergedRegion : r))
      .map((r, i) => ({ ...r, index: i + 1 }));

    setSelectedRegionIds([first.id]);
    setActiveRegionId(first.id);
    await recompositeProject(activeItemId, currentProject, nextRegions, true);
    setStatusBanner(`Đã gộp ${toMerge.length} vùng văn bản thành 1 vùng.`);
  };

  // Tool 6: Delete selected region (Section VIII.6)
  const handleDeleteRegion = async (regionId: string) => {
    if (!currentProject) return;
    const target = currentProject.regions.find((r) => r.id === regionId);
    if (target?.locked) {
      setStatusBanner('Vùng này đang khóa bảo vệ. Hãy mở khóa trước khi xóa.');
      return;
    }
    const nextRegions = currentProject.regions
      .filter((r) => r.id !== regionId)
      .map((r, idx) => ({ ...r, index: idx + 1 }));
    await recompositeProject(activeItemId, currentProject, nextRegions, true);
    if (activeRegionId === regionId) {
      setActiveRegionId(nextRegions[0]?.id ?? null);
    }
  };

  // Tool 7: "AI nhận diện vùng này" — Cropped region OCR & translation (Section VIII)
  const handleRecognizeCroppedRegion = async (region: TranslationTextRegion) => {
    if (!currentProject || isCroppedRecognizing) return;
    setIsCroppedRecognizing(true);
    setStatusBanner(
      `Đang cắt vùng #${String(region.index).padStart(2, '0')} và gửi riêng vùng chọn tới AI OCR & Dịch thuật...`
    );
    try {
      const patch = await detectAndTranslateCroppedRegion({
        originalImageUrl: currentProject.originalImageUrl,
        region,
        config,
      });
      await handleUpdateRegion(region.id, patch, true);
      setStatusBanner(
        `Đã nhận diện & dịch vùng #${String(region.index).padStart(2, '0')}: "${patch.originalText || region.originalText}" → "${patch.translatedText || ''}".`
      );
    } finally {
      setIsCroppedRecognizing(false);
    }
  };

  // Tool 8: Retranslate single region without touching confirmed regions (Section VII & VIII.8)
  const handleRetranslateSingleRegion = async (region: TranslationTextRegion) => {
    if (!currentProject || isRetranslating || region.locked) return;
    setIsRetranslating(true);
    try {
      const map = await retranslateSelectedRegions({
        regions: [region],
        config,
      });
      const res = map[region.id];
      if (res) {
        await handleUpdateRegion(region.id, {
          translatedText: res.translatedText,
          shortSuggestion: res.shortSuggestion,
          translationStatus: res.status,
          confirmed: true,
        });
        setStatusBanner(
          `Đã dịch lại vùng #${String(region.index).padStart(2, '0')} theo từ điển & ngữ cảnh ngành xử lý nước.`
        );
      }
    } finally {
      setIsRetranslating(false);
    }
  };

  // Tool 12: Restore single region or entire image back to original Chinese (Section VIII.12 & XX.12-13)
  const handleRestoreAllToOriginal = async () => {
    if (!currentProject) return;
    const nextRegions = currentProject.regions.map((r) =>
      r.locked ? r : { ...r, skipped: true }
    );
    await recompositeProject(activeItemId, currentProject, nextRegions, true);
    setStatusBanner('Đã khôi phục toàn bộ ảnh về trạng thái chữ gốc.');
  };

  const handleEnableAllTranslations = async () => {
    if (!currentProject) return;
    const nextRegions = currentProject.regions.map((r) =>
      r.translationStatus === 'protected' ? r : { ...r, skipped: false, confirmed: true }
    );
    await recompositeProject(activeItemId, currentProject, nextRegions, true);
    setStatusBanner('Đã kích hoạt Việt hóa cho toàn bộ vùng văn bản.');
  };

  // Tool 15: Find and Replace terminology across all unlocked regions in image (Section VIII.15)
  const handleFindAndReplaceAll = async () => {
    if (!currentProject || !findTerm.trim()) return;
    let count = 0;
    const nextRegions = currentProject.regions.map((r) => {
      if (r.locked) return r;
      if (r.translatedText.includes(findTerm)) {
        count++;
        return {
          ...r,
          translatedText: r.translatedText.split(findTerm).join(replaceTerm),
          translationStatus: 'manual-edited' as const,
        };
      }
      return r;
    });
    if (count > 0) {
      await recompositeProject(activeItemId, currentProject, nextRegions, true);
      setStatusBanner(`Đã thay thế "${findTerm}" bằng "${replaceTerm}" tại ${count} vùng văn bản.`);
    } else {
      setStatusBanner(`Không tìm thấy cụm từ "${findTerm}" trong các vùng bản dịch đang mở.`);
    }
  };

  // Canvas Mouse Handlers for Drawing Rect / Polygon & Dragging/Resizing regions
  const getNormalizedPointFromEvent = (
    e: React.MouseEvent<HTMLDivElement>
  ): NormalizedPoint | null => {
    const frame = imageFrameRef.current;
    if (!frame) return null;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = getNormalizedPointFromEvent(e);
    if (!pt || !currentProject) return;

    if (activeTool === 'draw-rect') {
      setDrawingRect({
        startX: pt.x,
        startY: pt.y,
        curX: pt.x,
        curY: pt.y,
      });
    } else if (activeTool === 'draw-polygon') {
      setPolygonDraft((prev) => [...prev, pt]);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (drawingRect) {
      const pt = getNormalizedPointFromEvent(e);
      if (!pt) return;
      setDrawingRect((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }

    if (draggingRegionState && currentProject) {
      const frame = imageFrameRef.current;
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      const dx = (e.clientX - draggingRegionState.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - draggingRegionState.startClientY) / Math.max(1, rect.height);

      setProjectsByItemId((prev) => {
        const proj = prev[activeItemId];
        if (!proj) return prev;
        const updatedRegions = proj.regions.map((r) => {
          if (r.id !== draggingRegionState.regionId || r.locked) return r;
          if (draggingRegionState.mode === 'move') {
            return {
              ...r,
              x: Math.max(0, Math.min(1 - r.width, draggingRegionState.initX + dx)),
              y: Math.max(0, Math.min(1 - r.height, draggingRegionState.initY + dy)),
            };
          }
          return {
            ...r,
            width: Math.max(0.02, Math.min(1 - r.x, draggingRegionState.initW + dx)),
            height: Math.max(0.015, Math.min(1 - r.y, draggingRegionState.initH + dy)),
          };
        });
        return {
          ...prev,
          [activeItemId]: { ...proj, regions: updatedRegions },
        };
      });
    }
  };

  const handleCanvasMouseUp = async () => {
    if (drawingRect && currentProject) {
      const minX = Math.min(drawingRect.startX, drawingRect.curX);
      const minY = Math.min(drawingRect.startY, drawingRect.curY);
      const w = Math.abs(drawingRect.curX - drawingRect.startX);
      const h = Math.abs(drawingRect.curY - drawingRect.startY);
      setDrawingRect(null);

      if (w >= 0.018 && h >= 0.014) {
        const nextIndex = currentProject.regions.length + 1;
        const newReg: TranslationTextRegion = {
          id: `reg-manual-${Date.now()}`,
          index: nextIndex,
          originalText: ' vùng chữ mới ',
          detectedLanguage: 'zh-Hans',
          translatedText: 'Nhập nội dung tiếng Việt hoặc bấm AI nhận diện vùng này',
          x: minX,
          y: minY,
          width: w,
          height: h,
          rotation: 0,
          direction: 'horizontal',
          lineCount: 1,
          estimatedFontSize: Math.max(14, Math.min(36, Math.round(h * 1000 * 0.55))),
          fontFamily: 'Be Vietnam Pro',
          fontWeight: '700',
          textColor: '#0F172A',
          backgroundColor: '#FFFFFF',
          backgroundMode: 'solid',
          letterSpacing: 0,
          lineHeight: 1.2,
          textAlign: 'left',
          opacity: 1,
          confidence: 1,
          translationStatus: 'manual-edited',
          confirmed: true,
          locked: false,
          skipped: false,
          protectionCategory: 'none',
        };
        const nextRegions = [...currentProject.regions, newReg];
        setActiveRegionId(newReg.id);
        setSelectedRegionIds([newReg.id]);
        setActiveTool('select');
        await recompositeProject(activeItemId, currentProject, nextRegions, true);
        setStatusBanner(
          `Đã tạo vùng #${String(nextIndex).padStart(2, '0')}. Bạn có thể nhấn "AI nhận diện vùng này" hoặc nhập trực tiếp bản dịch.`
        );
      }
      return;
    }

    if (draggingRegionState && currentProject) {
      const finishedRegions = currentProject.regions;
      setDraggingRegionState(null);
      await recompositeProject(activeItemId, currentProject, finishedRegions, true);
    }
  };

  const handleFinishPolygonDraft = async () => {
    if (!currentProject || polygonDraft.length < 3) {
      setPolygonDraft([]);
      setActiveTool('select');
      return;
    }
    const xs = polygonDraft.map((p) => p.x);
    const ys = polygonDraft.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const nextIndex = currentProject.regions.length + 1;
    const newReg: TranslationTextRegion = {
      id: `reg-poly-${Date.now()}`,
      index: nextIndex,
      originalText: 'Vùng đa giác tự do',
      detectedLanguage: 'zh-Hans',
      translatedText: 'Bản dịch vùng đa giác',
      x: minX,
      y: minY,
      width: Math.max(0.02, maxX - minX),
      height: Math.max(0.018, maxY - minY),
      polygon: polygonDraft,
      rotation: 0,
      direction: 'horizontal',
      lineCount: 1,
      estimatedFontSize: 20,
      fontFamily: 'Be Vietnam Pro',
      fontWeight: '700',
      textColor: '#0F172A',
      backgroundColor: '#FFFFFF',
      backgroundMode: 'solid',
      letterSpacing: 0,
      lineHeight: 1.2,
      textAlign: 'center',
      opacity: 1,
      confidence: 1,
      translationStatus: 'manual-edited',
      confirmed: true,
      locked: false,
      skipped: false,
      protectionCategory: 'none',
    };

    setPolygonDraft([]);
    setActiveTool('select');
    setActiveRegionId(newReg.id);
    setSelectedRegionIds([newReg.id]);
    await recompositeProject(
      activeItemId,
      currentProject,
      [...currentProject.regions, newReg],
      true
    );
  };

  // Quality Validation Report (Section XIX)
  const qualityReport = useMemo(() => {
    if (!currentProject) return null;
    return validateTranslationQuality(
      currentProject.regions,
      currentProject.pixelReport ?? null,
      config.subjectBox
    );
  }, [currentProject, config.subjectBox]);

  // Download Handlers (Section XVIII: A, B, C, D, E, F, G)
  const skuCode = useMemo(() => buildSkuSlug(config), [config]);

  const handleDownloadOption = async (
    option: 'A_ORIGINAL' | 'B_VIET_HOA' | 'C_2K' | 'D_4K' | 'E_JSON' | 'F_ZIP' | 'G_PROJECT'
  ) => {
    if (!currentProject) return;

    if (option === 'A_ORIGINAL') {
      const blob = await dataUrlToBlob(currentProject.originalImageUrl);
      triggerDownloadBlob(blob, `VUTECH_${skuCode}_ORIGINAL.png`);
      return;
    }

    if (option === 'B_VIET_HOA') {
      const rendered = await renderNonDestructiveLocalizedComposite({
        originalImageUrl: currentProject.originalImageUrl,
        regions: currentProject.regions,
        onlyConfirmed: false,
        targetResolution: 'original',
        exportFormat: 'png',
      });
      triggerDownloadUrl(rendered.localizedDataUrl, `VUTECH_${skuCode}_VIET-HOA.png`);
      return;
    }

    if (option === 'C_2K' || option === 'D_4K') {
      const resTarget = option === 'D_4K' ? '4K' : '2K';
      const rendered = await renderNonDestructiveLocalizedComposite({
        originalImageUrl: currentProject.originalImageUrl,
        regions: currentProject.regions,
        onlyConfirmed: false,
        targetResolution: resTarget,
        exportFormat: 'png',
      });
      triggerDownloadUrl(
        rendered.localizedDataUrl,
        `VUTECH_${skuCode}_VIET-HOA_${resTarget}.png`
      );
      setStatusBanner(
        `Đã xuất phiên bản thay đổi kích thước ${resTarget} (${rendered.outputWidth}×${rendered.outputHeight} px). Lưu ý: Чтобы bảo toàn pixel tuyệt đối 1:1 với ảnh gốc, hãy dùng bản VUTECH_${skuCode}_VIET-HOA.png.`
      );
      return;
    }

    if (option === 'E_JSON') {
      const payload = {
        sku: skuCode,
        productName: config.productName,
        modelCode: config.modelCode,
        exportedAt: new Date().toISOString(),
        totalRegions: currentProject.regions.length,
        pixelPreservationSummary: currentProject.pixelReport?.summary,
        translations: currentProject.regions.map((r) => ({
          index: r.index,
          originalText: r.originalText,
          translatedText: r.translatedText,
          detectedLanguage: r.detectedLanguage,
          protectionCategory: r.protectionCategory,
          coordinates: { x: r.x, y: r.y, width: r.width, height: r.height },
          tableCell: r.tableCell,
          confirmed: r.confirmed,
        })),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      triggerDownloadBlob(blob, `VUTECH_${skuCode}_TRANSLATION.json`);
      return;
    }

    if (option === 'F_ZIP') {
      const zip = new JSZip();
      const origBlob = await dataUrlToBlob(currentProject.originalImageUrl);
      zip.file(`VUTECH_${skuCode}_ORIGINAL.png`, origBlob);

      if (currentProject.localizedImageDataUrl) {
        const locBlob = await dataUrlToBlob(currentProject.localizedImageDataUrl);
        zip.file(`VUTECH_${skuCode}_VIET-HOA.png`, locBlob);
      }

      const translationReport = {
        sku: skuCode,
        productName: config.productName,
        modelCode: config.modelCode,
        pixelPreservation: currentProject.pixelReport,
        regions: currentProject.regions,
      };
      zip.file(
        `VUTECH_${skuCode}_TRANSLATION.json`,
        JSON.stringify(translationReport, null, 2)
      );

      const content = await zip.generateAsync({ type: 'blob' });
      triggerDownloadBlob(content, `VUTECH_${skuCode}_VIET-HOA_BUNDLE.zip`);
      return;
    }

    if (option === 'G_PROJECT') {
      const blob = new Blob([JSON.stringify(currentProject, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      triggerDownloadBlob(blob, `VUTECH_${skuCode}_PROJECT_3.0.json`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Navigation Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Languages className="w-5 h-5 text-[#0052B4]" />
            <h2 className="text-base font-bold text-slate-900">
              AI Dịch &amp; Việt Hóa Ảnh Sản Phẩm (Engine 3.0 – 7-Layer Non-Destructive)
            </h2>
            {currentProject?.pixelReport?.isStrictlyPreserved && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Bảo toàn 100% pixel ngoài mặt nạ</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            Tự động nhận diện tọa độ chữ tiếng Trung giản thể/phồn thể, dịch chuẩn thuật ngữ ngành xử lý nước VUTECH, bảo toàn mã Model &amp; thông số kỹ thuật, không vẽ lại ảnh gốc.
          </p>
        </div>

        {/* Top Specialized Module Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'table' ? 'none' : 'table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              activeDrawer === 'table'
                ? 'bg-[#0052B4] text-white border-[#0052B4]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Bảng thông số ({regions.filter((r) => r.tableCell || r.originalText.includes(':')).length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'dictionary' ? 'none' : 'dictionary')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              activeDrawer === 'dictionary'
                ? 'bg-[#0052B4] text-white border-[#0052B4]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Từ điển &amp; Bộ nhớ TM ({dictionary.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'quality' ? 'none' : 'quality')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              activeDrawer === 'quality'
                ? 'bg-[#0052B4] text-white border-[#0052B4]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Kiểm tra bảo toàn ảnh gốc</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'download' ? 'none' : 'download')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              activeDrawer === 'download'
                ? 'bg-[#0052B4] text-white border-[#0052B4]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh Việt hóa (A–G)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'multichannel' ? 'none' : 'multichannel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Áp dụng ảnh Việt hóa vào thiết kế</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div className="bg-slate-900 text-white px-4 py-2.5 rounded-lg text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(isScanningImage || isBatchTranslating || isCroppedRecognizing || isRenderingComposite) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />
            )}
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white text-[11px] font-semibold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* SPECIALIZED DRAWERS (Table Editor / Dictionary & TM / Quality & Pixel Report / Multi-Channel Apply / Download A-G) */}
      {activeDrawer === 'table' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Mục XIII: Cửa Sổ Chỉnh Sửa Bảng Thông Số Kỹ Thuật Tiếng Trung → Tiếng Việt
              </h3>
              <p className="text-xs text-slate-500">
                Giữ nguyên 100% số liệu, đơn vị đo, thứ tự hàng cột và đường viền bảng thông số trên ảnh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const textRows = regions
                    .map(
                      (r) =>
                        `${r.index}\t${r.originalText}\t${r.translatedText}\t${r.tableCell?.technicalValue || ''}\t${r.tableCell?.unit || ''}`
                    )
                    .join('\n');
                  void navigator.clipboard?.writeText(textRows);
                  setStatusBanner('Đã sao chép bảng thông số đã dịch vào Clipboard.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Sao chép bảng đã dịch</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const headers = ['STT', 'Vi_Tri_XY', 'Noi_Dung_Goc', 'Noi_Dung_Tieng_Viet', 'Gia_Tri_Ky_Thuat', 'Don_Vi', 'Trang_Thai'];
                  const rows = regions.map((r) =>
                    [
                      r.index,
                      `X:${Math.round(r.x * 100)}% Y:${Math.round(r.y * 100)}%`,
                      r.originalText,
                      r.translatedText,
                      r.tableCell?.technicalValue || '',
                      r.tableCell?.unit || '',
                      r.confirmed ? 'Da_Xac_Nhan' : 'Cho_Kiem_Tra',
                    ]
                      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
                      .join(',')
                  );
                  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
                  triggerDownloadBlob(
                    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                    `VUTECH_${skuCode}_SPEC_TABLE.csv`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0052B4] bg-[#0052B4]/10 hover:bg-[#0052B4]/15 rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Xuất CSV / Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-2.5 px-3 w-14">STT</th>
                  <th className="py-2.5 px-3 w-28">Vị trí</th>
                  <th className="py-2.5 px-3">Nội dung gốc (Tiếng Trung)</th>
                  <th className="py-2.5 px-3">Nội dung tiếng Việt (Chỉnh sửa trực tiếp)</th>
                  <th className="py-2.5 px-3 w-36">Giá trị kỹ thuật</th>
                  <th className="py-2.5 px-3 w-24">Đơn vị</th>
                  <th className="py-2.5 px-3 w-28">Xác nhận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {regions.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-mono font-bold text-[#0052B4]">
                      #{String(r.index).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {r.tableCell
                        ? `Hàng ${r.tableCell.rowIndex} · Cột ${r.tableCell.colIndex}`
                        : `${Math.round(r.x * 100)}%, ${Math.round(r.y * 100)}%`}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-800">{r.originalText}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={r.translatedText}
                        disabled={r.locked}
                        onChange={(e) =>
                          void handleUpdateRegion(r.id, {
                            translatedText: e.target.value,
                            translationStatus: 'manual-edited',
                          })
                        }
                        className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:border-[#0052B4] disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700">
                      {r.tableCell?.technicalValue || '—'}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600">
                      {r.tableCell?.unit || '—'}
                    </td>
                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => void handleConfirmRegion(r)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          r.confirmed
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>{r.confirmed ? 'Đã xác nhận' : 'Xác nhận'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeDrawer === 'dictionary' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Mục V &amp; XV: Từ Điển Chuyên Ngành Xử Lý Nước ({dictionary.length} thuật ngữ) &amp; Bộ Nhớ Dịch Thuật ({translationMemory.length} bản ghi)
              </h3>
              <p className="text-xs text-slate-500">
                Thêm/sửa/xóa thuật ngữ theo nhóm sản phẩm, nhập/xuất Excel (CSV) và tái sử dụng bản dịch đã xác nhận không tốn phí API.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={dictImportFileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const updated = parseDictionaryFromCsvOrTsv(
                      String(reader.result || ''),
                      dictionary
                    );
                    setDictionary(updated);
                    setStatusBanner(`Đã nhập từ điển thành công (Tổng ${updated.length} thuật ngữ).`);
                  };
                  reader.readAsText(file, 'utf-8');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => dictImportFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Nhập từ điển CSV/Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const csv = exportDictionaryToCsv(dictionary);
                  triggerDownloadBlob(
                    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                    'VUTECH_WATER_TRANSLATION_DICTIONARY.csv'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0052B4] bg-[#0052B4]/10 hover:bg-[#0052B4]/15 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất từ điển CSV</span>
              </button>
            </div>
          </div>

          {/* Add New Term Form */}
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <input
              type="text"
              value={newTermSimp}
              onChange={(e) => setNewTermSimp(e.target.value)}
              placeholder="Tiếng Trung giản thể (VD: 反渗透膜)"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newTermTrad}
              onChange={(e) => setNewTermTrad(e.target.value)}
              placeholder="Phồn thể (tùy chọn)"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newTermVi}
              onChange={(e) => setNewTermVi(e.target.value)}
              placeholder="Nghĩa tiếng Việt chuẩn"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              value={newTermShortVi}
              onChange={(e) => setNewTermShortVi(e.target.value)}
              placeholder="Bản rút gọn (tùy chọn)"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <select
              value={newTermCat}
              onChange={(e) =>
                setNewTermCat(e.target.value as WaterTreatmentTranslationTerm['categoryId'])
              }
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            >
              <option value="all">Tất cả nhóm sản phẩm</option>
              {WATER_TREATMENT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newTermSimp.trim() || !newTermVi.trim()) return;
                const added: WaterTreatmentTranslationTerm = {
                  id: `term-${Date.now()}`,
                  chineseSimplified: newTermSimp.trim(),
                  chineseTraditional: newTermTrad.trim() || undefined,
                  vietnamese: newTermVi.trim(),
                  shortVietnamese: newTermShortVi.trim() || undefined,
                  categoryId: newTermCat,
                  isBuiltIn: false,
                  updatedAt: new Date().toISOString().slice(0, 10),
                };
                const next = [added, ...dictionary];
                setDictionary(next);
                saveTranslationDictionary(next);
                setNewTermSimp('');
                setNewTermTrad('');
                setNewTermVi('');
                setNewTermShortVi('');
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm thuật ngữ</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={dictSearch}
              onChange={(e) => setDictSearch(e.target.value)}
              placeholder="Tìm kiếm thuật ngữ tiếng Trung hoặc tiếng Việt..."
              className="w-full max-w-md px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                  <th className="py-2 px-3">Tiếng Trung (Giản thể / Phồn thể)</th>
                  <th className="py-2 px-3">Thuật ngữ Tiếng Việt chuẩn</th>
                  <th className="py-2 px-3">Bản rút gọn</th>
                  <th className="py-2 px-3">Nhóm sản phẩm</th>
                  <th className="py-2 px-3 w-20">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dictionary
                  .filter((t) => {
                    if (!dictSearch.trim()) return true;
                    const q = dictSearch.toLowerCase();
                    return (
                      t.chineseSimplified.toLowerCase().includes(q) ||
                      (t.chineseTraditional || '').toLowerCase().includes(q) ||
                      t.vietnamese.toLowerCase().includes(q)
                    );
                  })
                  .map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 font-mono font-semibold text-slate-900">
                        {t.chineseSimplified}
                        {t.chineseTraditional && t.chineseTraditional !== t.chineseSimplified
                          ? ` (${t.chineseTraditional})`
                          : ''}
                      </td>
                      <td className="py-1.5 px-3 text-slate-800 font-medium">{t.vietnamese}</td>
                      <td className="py-1.5 px-3 text-slate-500">{t.shortVietnamese || '—'}</td>
                      <td className="py-1.5 px-3 text-slate-500 font-mono text-[11px]">
                        {t.categoryId}
                      </td>
                      <td className="py-1.5 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            const next = dictionary.filter((x) => x.id !== t.id);
                            setDictionary(next);
                            saveTranslationDictionary(next);
                          }}
                          className="text-red-600 hover:underline text-[11px] font-semibold cursor-pointer"
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeDrawer === 'quality' && qualityReport && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Mục XII &amp; XIX: Báo Cáo Kiểm Tra Chất Lượng Dịch Thuật &amp; Bảo Toàn Pixel Ảnh Gốc
              </h3>
              <p className="text-xs text-slate-500">
                So sánh pixel 1:1 giữa Layer 01 (Ảnh gốc) và Layer 07 (Ảnh thành phẩm) ở cùng độ phân giải {currentProject?.naturalWidth}×{currentProject?.naturalHeight} px.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewMode('pixel-diff')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0052B4] bg-[#0052B4]/10 hover:bg-[#0052B4]/15 rounded-lg cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Xem bản đồ Pixel thay đổi trên Canvas</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Tổng vùng nhận diện</div>
              <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                {qualityReport.totalRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <div className="text-emerald-800">Số vùng đã dịch</div>
              <div className="text-lg font-bold font-mono text-emerald-900 mt-0.5">
                {qualityReport.translatedRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200">
              <div className="text-sky-800">Đã xác nhận</div>
              <div className="text-lg font-bold font-mono text-sky-900 mt-0.5">
                {qualityReport.confirmedRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200">
              <div className="text-indigo-800">Vùng bảo vệ (Logo/Model)</div>
              <div className="text-lg font-bold font-mono text-indigo-900 mt-0.5">
                {qualityReport.protectedRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
              <div className="text-amber-800">Cần kiểm tra</div>
              <div className="text-lg font-bold font-mono text-amber-900 mt-0.5">
                {qualityReport.needsReviewRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-600">Chưa xử lý</div>
              <div className="text-lg font-bold font-mono text-slate-800 mt-0.5">
                {qualityReport.unprocessedRegions}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300">
              <div className="text-emerald-800">Pixel ngoài mặt nạ bị đổi</div>
              <div className="text-lg font-bold font-mono text-emerald-900 mt-0.5">
                {qualityReport.pixelPreservation?.changedOutsideMask ?? 0} px (0%)
              </div>
            </div>
          </div>

          {qualityReport.pixelPreservation && (
            <div className="p-3.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-950 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{qualityReport.pixelPreservation.summary}</span>
            </div>
          )}

          {qualityReport.issues.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-800">Chi tiết các điểm lưu ý:</div>
              {qualityReport.issues.map((iss, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                    iss.severity === 'error'
                      ? 'bg-red-50 text-red-900 border border-red-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  <span>{iss.message}</span>
                  {iss.regionId && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRegionId(iss.regionId!);
                        setSelectedRegionIds([iss.regionId!]);
                      }}
                      className="font-semibold underline shrink-0 cursor-pointer"
                    >
                      Mở vùng #{String(iss.regionIndex || 1).padStart(2, '0')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeDrawer === 'download' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Mục XVIII: Quy Chuẩn Download Ảnh Đã Việt Hóa (A – G)
              </h3>
              <p className="text-xs text-slate-500">
                Ưu tiên định dạng PNG không nén mất dữ liệu để bảo toàn tuyệt đối 100% pixel ngoài vùng mặt nạ chỉnh sửa.
              </p>
            </div>
            <div>
              <input
                ref={projectImportFileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const loaded = JSON.parse(
                        String(reader.result || '')
                      ) as ImageTranslationProjectData;
                      if (loaded && Array.isArray(loaded.regions)) {
                        setProjectsByItemId((prev) => ({
                          ...prev,
                          [activeItemId]: { ...loaded, itemId: activeItemId },
                        }));
                        setStatusBanner(`Đã nạp lại dự án chỉnh sửa "${file.name}" thành công.`);
                      }
                    } catch {
                      setStatusBanner('File dự án JSON không hợp lệ.');
                    }
                  };
                  reader.readAsText(file, 'utf-8');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => projectImportFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Mở file dự án đã lưu (.json)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <button
              type="button"
              onClick={() => void handleDownloadOption('A_ORIGINAL')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900">A. Tải ảnh gốc (Layer 01)</div>
              <div className="font-mono text-[11px] text-slate-500">
                VUTECH_{skuCode}_ORIGINAL.png
              </div>
              <div className="text-[11px] text-slate-600">
                Ảnh gốc bất biến ({currentProject?.naturalWidth}×{currentProject?.naturalHeight} px)
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('B_VIET_HOA')}
              className="p-3.5 rounded-xl border-2 border-[#0052B4] bg-[#0052B4]/5 text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-[#0052B4]">
                B. Tải ảnh Việt hóa giữ nguyên độ phân giải (Khuyên dùng)
              </div>
              <div className="font-mono text-[11px] text-slate-700">
                VUTECH_{skuCode}_VIET-HOA.png
              </div>
              <div className="text-[11px] text-emerald-700 font-medium">
                Bảo toàn 100% pixel ngoài mặt nạ ({currentProject?.naturalWidth}×{currentProject?.naturalHeight} px)
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('C_2K')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900">C. Tải ảnh Việt hóa 2K (Upscale)</div>
              <div className="font-mono text-[11px] text-slate-500">
                VUTECH_{skuCode}_VIET-HOA_2K.png
              </div>
              <div className="text-[11px] text-amber-700">
                Phiên bản thay đổi kích thước (2048px)
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('D_4K')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900">D. Tải ảnh Việt hóa 4K (Upscale)</div>
              <div className="font-mono text-[11px] text-slate-500">
                VUTECH_{skuCode}_VIET-HOA_4K.png
              </div>
              <div className="text-[11px] text-amber-700">
                Phiên bản thay đổi kích thước (3840px)
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('E_JSON')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <FileJson className="w-3.5 h-3.5 text-[#0052B4]" />
                <span>E. Tải bản dịch văn bản</span>
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                VUTECH_{skuCode}_TRANSLATION.json
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('F_ZIP')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <FolderArchive className="w-3.5 h-3.5 text-[#0052B4]" />
                <span>F. Tải trọn bộ Gốc + Việt hóa (ZIP)</span>
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                VUTECH_{skuCode}_VIET-HOA_BUNDLE.zip
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadOption('G_PROJECT')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0052B4] bg-white text-left space-y-1 cursor-pointer sm:col-span-2"
            >
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0052B4]" />
                <span>G. Tải dữ liệu dự án 7 lớp có thể chỉnh sửa lại</span>
              </div>
              <div className="text-[11px] text-slate-600">
                Lưu toàn bộ tọa độ vùng, mặt nạ, màu nền và lịch sử chỉnh sửa để mở lại bất cứ lúc nào.
              </div>
            </button>
          </div>
        </div>
      )}

      {activeDrawer === 'multichannel' && currentProject && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Mục XVII: Áp Dụng Ảnh Việt Hóa Vào Thiết Kế &amp; 7 Nhóm Quy Chuẩn Đa Kênh
              </h3>
              <p className="text-xs text-slate-500">
                Đồng bộ trực tiếp ảnh đã Việt hóa sang Ảnh Bìa Shopee, Ảnh Thông Số Shopee, Chuẩn Web Sạch, Quảng Cáo Facebook, Kỹ Thuật Công Nghiệp, Tối Giản Cao Cấp và Đóng Dấu Bản Quyền mà không cần nhận diện lại.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {(
              [
                {
                  id: 'use-localized',
                  title: 'Sử dụng ảnh đã Việt hóa',
                  desc: 'Đưa ảnh sản phẩm đã thay thế chữ tiếng Việt sang thiết kế Studio & Đa kênh (Ảnh gốc vẫn được bảo lưu).',
                },
                {
                  id: 'use-original',
                  title: 'Sử dụng ảnh gốc nguyên bản',
                  desc: 'Khôi phục và sử dụng ảnh gốc chưa Việt hóa cho các nhóm thiết kế.',
                },
                {
                  id: 'use-both',
                  title: 'Sử dụng cả hai phiên bản',
                  desc: 'Áp dụng ảnh đã Việt hóa cho thiết kế chính và giữ bản gốc trong đợt để xuất song song.',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMcApplyConfig((prev) => ({ ...prev, mode: opt.id }))}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  mcApplyConfig.mode === opt.id
                    ? 'border-[#0052B4] bg-[#0052B4]/6'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-slate-900">{opt.title}</div>
                <div className="text-[11px] text-slate-600 mt-1">{opt.desc}</div>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">
              Chọn nhóm quy chuẩn áp dụng ({mcApplyConfig.selectedGroupIds.length}/7 nhóm):
            </div>
            <div className="flex flex-wrap gap-2">
              {allGroups.map((grp) => {
                const checked = mcApplyConfig.selectedGroupIds.includes(grp.id);
                return (
                  <label
                    key={grp.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      checked
                        ? 'border-[#0052B4] bg-[#0052B4]/8 text-[#0052B4]'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setMcApplyConfig((prev) => {
                          const exists = prev.selectedGroupIds.includes(grp.id);
                          const nextIds: DesignGroupId[] = exists
                            ? prev.selectedGroupIds.filter((id) => id !== grp.id)
                            : [...prev.selectedGroupIds, grp.id];
                          return {
                            ...prev,
                            targetScope:
                              nextIds.length === allGroups.length
                                ? 'all-groups'
                                : 'selected-groups',
                            selectedGroupIds: nextIds,
                          };
                        });
                      }}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-[#0052B4]"
                    />
                    <span>{grp.shortName}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                if (!currentProject.localizedImageDataUrl) return;
                onApplyLocalizedToStudioAndChannels({
                  localizedImageUrl: currentProject.localizedImageDataUrl,
                  originalImageUrl: currentProject.originalImageUrl,
                  applyConfig: mcApplyConfig,
                  navigateToTab: 'studio',
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0052B4] bg-[#0052B4]/10 hover:bg-[#0052B4]/15 rounded-lg cursor-pointer"
            >
              <span>Áp dụng &amp; Mở trong Tab Thiết kế Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!currentProject.localizedImageDataUrl) return;
                onApplyLocalizedToStudioAndChannels({
                  localizedImageUrl: currentProject.localizedImageDataUrl,
                  originalImageUrl: currentProject.originalImageUrl,
                  applyConfig: mcApplyConfig,
                  navigateToTab: 'channels',
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded-lg cursor-pointer"
            >
              <span>Áp dụng &amp; Chuyển tới 7 Nhóm Quy Chuẩn Đa Kênh</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MỤC VII: BỐ CỤC DESKTOP 3 KHU VỰC (TRÁI: DANH SÁCH VÙNG | GIỮA: CANVAS | PHẢI: CHI TIẾT VÙNG) */}
      {/* ============================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* KHU VỰC BÊN TRÁI (3 cols): Danh sách ảnh đợt 1-5 + Danh sách vùng văn bản */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[780px]">
          {/* Batch Images Strip (Section XIV: Dịch 1-5 ảnh cùng lúc) */}
          <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                Ảnh trong đợt ({batchItems.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isScanningImage}
                  onClick={() => void runScanForActiveItem(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0052B4] bg-[#0052B4]/10 hover:bg-[#0052B4]/15 rounded cursor-pointer"
                  title="Quét nhận diện lại ảnh đang chọn"
                >
                  <RefreshCw className={`w-3 h-3 ${isScanningImage ? 'animate-spin' : ''}`} />
                  <span>Quét lại</span>
                </button>
                {batchItems.length > 1 && (
                  <button
                    type="button"
                    disabled={isBatchTranslating}
                    onClick={() => void handleTranslateAllBatchItems()}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Dịch cả đợt</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {batchItems.map((item, idx) => {
                const isSelected = item.id === activeItemId;
                const itemProj = projectsByItemId[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectBatchItem(item.id)}
                    className={`flex items-center gap-2 p-1.5 rounded-lg border text-left shrink-0 cursor-pointer ${
                      isSelected
                        ? 'border-[#0052B4] bg-[#0052B4]/8'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={itemProj?.localizedImageDataUrl || item.config.sourceImageUrl}
                      alt={item.config.productName}
                      className="w-9 h-9 rounded object-cover bg-slate-100 border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 pr-1">
                      <div className="text-[11px] font-bold text-slate-900 truncate max-w-[110px]">
                        #{idx + 1} · {item.config.productName}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {itemProj
                          ? `${itemProj.regions.length} vùng · Đã Việt hóa`
                          : 'Chờ quét'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Region List Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Vùng văn bản ({regions.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('draw-rect');
                  setStatusBanner('Kéo chuột trên ảnh ở khung giữa để vẽ vùng chữ mới.');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm vùng</span>
              </button>
            </div>
          </div>

          {/* Ordered List of Regions (#01, #02, #03...) */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {regions.length === 0 ? (
              <div className="p-6 text-center space-y-2 text-xs text-slate-500">
                <p className="font-semibold text-slate-700">Chưa có vùng văn bản nào</p>
                <p>
                  Nhấn &quot;Quét lại&quot; hoặc dùng công cụ &quot;+ Thêm vùng&quot; để khoanh vùng chữ tiếng Trung trên ảnh.
                </p>
              </div>
            ) : (
              regions.map((reg) => {
                const isCurrent = reg.id === activeRegion?.id;
                const isChecked = selectedRegionIds.includes(reg.id);
                const isProtected = reg.translationStatus === 'protected';

                return (
                  <div
                    key={reg.id}
                    onClick={() => {
                      setActiveRegionId(reg.id);
                      setSelectedRegionIds([reg.id]);
                    }}
                    className={`p-3 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0052B4]/8 border-l-4 border-l-[#0052B4]'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRegionIds((prev) =>
                                prev.includes(reg.id) ? prev : [...prev, reg.id]
                              );
                            } else {
                              setSelectedRegionIds((prev) =>
                                prev.filter((id) => id !== reg.id)
                              );
                            }
                          }}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-[#0052B4]"
                        />
                        <span className="font-mono text-xs font-bold text-[#0052B4]">
                          #{String(reg.index).padStart(2, '0')}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {Math.round(reg.confidence * 100)}%
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {isProtected ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Bảo toàn gốc
                          </span>
                        ) : reg.skipped ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                            Bỏ qua
                          </span>
                        ) : reg.confirmed ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                            Đã dịch
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                            Chờ duyệt
                          </span>
                        )}
                        {reg.locked && <Lock className="w-3 h-3 text-slate-500" />}
                      </div>
                    </div>

                    <div className="mt-1.5 space-y-1 pl-5">
                      <div className="text-xs font-mono text-slate-600 truncate" title={reg.originalText}>
                        Gốc: {reg.originalText}
                      </div>
                      <div
                        className="text-xs font-semibold text-slate-900 truncate"
                        title={reg.translatedText}
                      >
                        Việt: {reg.translatedText}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Left Footer Bulk Controls */}
          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => void handleEnableAllTranslations()}
              className="font-semibold text-[#0052B4] hover:underline cursor-pointer"
            >
              Áp dụng tất cả
            </button>
            <button
              type="button"
              onClick={() => void handleRestoreAllToOriginal()}
              className="font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
            >
              Khôi phục ảnh gốc
            </button>
          </div>
        </div>

        {/* KHU VỰC TRUNG TÂM (5 cols): Interactive Canvas + 15 Tools + 9 Preview Modes + Zoom 25%-500% */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          {/* Top Tool Strip (15 Editing Tools from Section VIII) */}
          <div className="p-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTool('select')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  activeTool === 'select'
                    ? 'bg-[#0052B4] text-white'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
                title="Chọn và di chuyển khung vùng văn bản"
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Chọn</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTool('draw-rect')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  activeTool === 'draw-rect'
                    ? 'bg-[#0052B4] text-white'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
                title="1. Vẽ vùng nhận diện mới bằng hình chữ nhật"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Vẽ khung chữ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeTool === 'draw-polygon' && polygonDraft.length >= 3) {
                    void handleFinishPolygonDraft();
                  } else {
                    setPolygonDraft([]);
                    setActiveTool('draw-polygon');
                  }
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  activeTool === 'draw-polygon'
                    ? 'bg-[#0052B4] text-white'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
                title="2. Vẽ vùng tự do bằng đa giác (Polygon)"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>
                  {activeTool === 'draw-polygon' && polygonDraft.length >= 3
                    ? 'Hoàn tất đa giác'
                    : 'Đa giác'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleSplitSelectedRegion()}
                disabled={!activeRegion || activeRegion.locked}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded cursor-pointer"
                title="4. Tách 1 vùng thành 2 vùng"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Tách</span>
              </button>

              <button
                type="button"
                onClick={() => void handleMergeSelectedRegions()}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                title="5. Gộp nhiều vùng đã chọn thành 1 vùng"
              >
                <Merge className="w-3.5 h-3.5" />
                <span>Gộp</span>
              </button>

              <button
                type="button"
                onClick={() => void handleUndo()}
                disabled={!currentProject || currentProject.undoStack.length === 0}
                className="p-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded cursor-pointer"
                title="13. Hoàn tác (Undo)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void handleRedo()}
                disabled={!currentProject || currentProject.redoStack.length === 0}
                className="p-1.5 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded cursor-pointer"
                title="13. Làm lại (Redo)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowFindReplaceBar((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  showFindReplaceBar
                    ? 'bg-[#0052B4] text-white'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
                title="15. Tìm và thay thế thuật ngữ trong toàn bộ ảnh"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Tìm/Thay</span>
              </button>
            </div>

            {/* Zoom 25% to 500% */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(25, z - 25))}
                className="p-1 text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                aria-label="Thu nhỏ"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <select
                value={zoomPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setZoomPct(val);
                  if (val === 100) setPanOffset({ x: 0, y: 0 });
                }}
                aria-label="Mức thu phóng"
                className="px-1.5 py-1 text-xs font-mono font-bold bg-white border border-slate-200 rounded"
              >
                {[25, 50, 75, 100, 125, 150, 200, 300, 400, 500].map((z) => (
                  <option key={z} value={z}>
                    {z}%
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(500, z + 25))}
                className="p-1 text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                aria-label="Phóng to"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Find & Replace Terminology Bar (Section VIII.15) */}
          {showFindReplaceBar && (
            <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={findTerm}
                onChange={(e) => setFindTerm(e.target.value)}
                placeholder="Tìm từ trong bản dịch..."
                className="px-2.5 py-1 bg-white border border-slate-300 rounded text-xs"
              />
              <input
                type="text"
                value={replaceTerm}
                onChange={(e) => setReplaceTerm(e.target.value)}
                placeholder="Thay thế bằng..."
                className="px-2.5 py-1 bg-white border border-slate-300 rounded text-xs"
              />
              <button
                type="button"
                onClick={() => void handleFindAndReplaceAll()}
                className="px-3 py-1 font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded cursor-pointer"
              >
                Thay thế toàn ảnh
              </button>
            </div>
          )}

          {/* 9 Preview Modes Switcher (Section XII) */}
          <div className="px-3 py-2 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto text-[11px]">
            {(
              [
                { id: 'localized', label: 'Ảnh đã Việt hóa' },
                { id: 'original', label: 'Ảnh gốc' },
                { id: 'detected-regions', label: 'Khung vùng chữ' },
                { id: 'before-after', label: 'Kéo Before/After' },
                { id: 'side-by-side', label: 'Song song 2 bên' },
                { id: 'edit-mask', label: 'Mặt nạ nền (Layer 03/04)' },
                { id: 'untranslated-only', label: 'Vùng chưa dịch' },
                { id: 'needs-review-only', label: 'Vùng cần kiểm tra' },
                { id: 'pixel-diff', label: 'Vùng ảnh thay đổi' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  previewMode === m.id
                    ? 'bg-[#0052B4] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Center Interactive Canvas Stage */}
          <div
            ref={stageContainerRef}
            className="studio-grid-bg relative flex-1 min-h-[510px] max-h-[640px] overflow-auto flex items-center justify-center p-5 select-none"
          >
            {previewMode === 'side-by-side' ? (
              <div className="grid grid-cols-2 gap-3 w-full items-center">
                <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-xs text-center space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600">
                    Layer 01 – Ảnh gốc tiếng Trung
                  </div>
                  <img
                    src={currentProject?.originalImageUrl || config.sourceImageUrl}
                    alt="Ảnh gốc"
                    className="max-h-[420px] w-auto mx-auto object-contain rounded"
                  />
                </div>
                <div className="bg-white p-2 rounded-lg border border-[#0052B4] shadow-xs text-center space-y-1.5">
                  <div className="text-[11px] font-bold text-[#0052B4]">
                    Layer 07 – Ảnh đã Việt hóa
                  </div>
                  <img
                    src={
                      currentProject?.localizedImageDataUrl ||
                      currentProject?.originalImageUrl ||
                      config.sourceImageUrl
                    }
                    alt="Ảnh đã Việt hóa"
                    className="max-h-[420px] w-auto mx-auto object-contain rounded"
                  />
                </div>
              </div>
            ) : (
              <div
                ref={imageFrameRef}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={() => void handleCanvasMouseUp()}
                style={{
                  transform: `scale(${zoomPct / 100}) translate(${panOffset.x}px, ${panOffset.y}px)`,
                  transformOrigin: 'center center',
                }}
                className={`relative inline-block shadow-lg border border-slate-300 bg-white ${
                  activeTool !== 'select' ? 'cursor-crosshair' : 'cursor-default'
                }`}
              >
                {/* Base Image according to selected Preview Mode */}
                <img
                  src={
                    previewMode === 'original' ||
                    previewMode === 'detected-regions' ||
                    previewMode === 'untranslated-only'
                      ? currentProject?.originalImageUrl || config.sourceImageUrl
                      : previewMode === 'edit-mask'
                      ? currentProject?.maskPreviewDataUrl ||
                        currentProject?.localizedImageDataUrl ||
                        config.sourceImageUrl
                      : previewMode === 'pixel-diff'
                      ? currentProject?.pixelReport?.diffHighlightDataUrl ||
                        currentProject?.localizedImageDataUrl ||
                        config.sourceImageUrl
                      : currentProject?.localizedImageDataUrl ||
                        currentProject?.originalImageUrl ||
                        config.sourceImageUrl
                  }
                  alt="Canvas Việt hóa sản phẩm"
                  draggable={false}
                  className="block max-h-[490px] w-auto object-contain select-none"
                />

                {/* Before / After Interactive Slider Overlay (Section XII) */}
                {previewMode === 'before-after' && currentProject && (
                  <div
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - beforeAfterSplitPct}% 0 0)` }}
                  >
                    <img
                      src={currentProject.originalImageUrl}
                      alt="Before Original"
                      draggable={false}
                      className="block w-full h-full object-contain"
                    />
                  </div>
                )}

                {previewMode === 'before-after' && (
                  <div
                    style={{ left: `${beforeAfterSplitPct}%` }}
                    className="absolute inset-y-0 w-0.5 bg-[#0052B4] shadow-md pointer-events-none"
                  >
                    <div className="absolute top-2 -left-14 bg-slate-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      Gốc
                    </div>
                    <div className="absolute top-2 left-2 bg-[#0052B4] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      Việt hóa
                    </div>
                  </div>
                )}

                {/* Layer 06 – Interactive Preview Overlay (NEVER baked into Export Layer 07) */}
                {regions.map((reg) => {
                  if (
                    previewMode === 'untranslated-only' &&
                    !containsChineseCharacters(reg.translatedText) &&
                    !reg.skipped
                  ) {
                    return null;
                  }
                  if (
                    previewMode === 'needs-review-only' &&
                    !reg.requiresManualReview &&
                    reg.confirmed
                  ) {
                    return null;
                  }

                  const isCurrent = reg.id === activeRegion?.id;
                  const isProt = reg.translationStatus === 'protected';

                  return (
                    <div
                      key={reg.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveRegionId(reg.id);
                        setSelectedRegionIds([reg.id]);
                      }}
                      onMouseDown={(e) => {
                        if (activeTool !== 'select' || reg.locked) return;
                        e.stopPropagation();
                        setActiveRegionId(reg.id);
                        setSelectedRegionIds([reg.id]);
                        setDraggingRegionState({
                          regionId: reg.id,
                          mode: 'move',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          initX: reg.x,
                          initY: reg.y,
                          initW: reg.width,
                          initH: reg.height,
                        });
                      }}
                      style={{
                        left: `${reg.x * 100}%`,
                        top: `${reg.y * 100}%`,
                        width: `${reg.width * 100}%`,
                        height: `${reg.height * 100}%`,
                        transform: reg.rotation ? `rotate(${reg.rotation}deg)` : undefined,
                      }}
                      className={`absolute transition-shadow ${
                        isCurrent
                          ? 'border-2 border-[#0052B4] ring-2 ring-[#0052B4]/30 z-20'
                          : isProt
                          ? 'border border-dashed border-indigo-500/80 hover:border-indigo-600 z-10'
                          : 'border border-emerald-500/75 hover:border-[#0052B4] z-10'
                      }`}
                      title={`Vùng #${String(reg.index).padStart(2, '0')}: ${reg.originalText} → ${reg.translatedText}`}
                    >
                      {/* Number Badge #01, #02, #03... */}
                      <span
                        className={`absolute -top-5 left-0 px-1.5 py-0.2 text-[10px] font-mono font-bold rounded-t shadow-xs whitespace-nowrap ${
                          isCurrent
                            ? 'bg-[#0052B4] text-white'
                            : isProt
                            ? 'bg-indigo-600 text-white'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {String(reg.index).padStart(2, '0')}
                      </span>

                      {/* Bottom-right resize handle when selected */}
                      {isCurrent && !reg.locked && (
                        <div
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setDraggingRegionState({
                              regionId: reg.id,
                              mode: 'resize-br',
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              initX: reg.x,
                              initY: reg.y,
                              initW: reg.width,
                              initH: reg.height,
                            });
                          }}
                          className="absolute -right-1.5 -bottom-1.5 w-3 h-3 bg-[#0052B4] border border-white rounded-xs cursor-se-resize"
                        />
                      )}
                    </div>
                  );
                })}

                {/* Active Drawing Rect Overlay */}
                {drawingRect && (
                  <div
                    style={{
                      left: `${Math.min(drawingRect.startX, drawingRect.curX) * 100}%`,
                      top: `${Math.min(drawingRect.startY, drawingRect.curY) * 100}%`,
                      width: `${Math.abs(drawingRect.curX - drawingRect.startX) * 100}%`,
                      height: `${Math.abs(drawingRect.curY - drawingRect.startY) * 100}%`,
                    }}
                    className="absolute border-2 border-dashed border-[#0052B4] bg-[#0052B4]/15 pointer-events-none"
                  />
                )}
              </div>
            )}
          </div>

          {/* Before/After Slider Control when in before-after mode */}
          {previewMode === 'before-after' && (
            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700 shrink-0">
                Thanh kéo so sánh Before / After:
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={beforeAfterSplitPct}
                onChange={(e) => setBeforeAfterSplitPct(Number(e.target.value))}
                className="flex-1 accent-[#0052B4]"
              />
              <span className="font-mono text-slate-600 w-10 text-right">
                {beforeAfterSplitPct}%
              </span>
            </div>
          )}
        </div>

        {/* KHU VỰC BÊN PHẢI (4 cols): Cửa sổ chỉnh sửa chi tiết vùng đang chọn (VD: vùng số #03) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4 max-h-[780px] overflow-y-auto">
          {!activeRegion ? (
            <div className="py-12 text-center text-xs text-slate-500 space-y-2">
              <SlidersHorizontal className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="font-bold text-slate-800">Chưa chọn vùng văn bản</p>
              <p>
                Nhấn vào một vùng đánh số (01, 02, 03...) trên ảnh hoặc ở danh sách bên trái để mở cửa sổ chỉnh sửa chi tiết.
              </p>
            </div>
          ) : (
            <>
              {/* Region Header + Quick Lock / Skip / Delete */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#0052B4] text-white font-mono text-xs font-bold">
                      Vùng #{String(activeRegion.index).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      Chi tiết &amp; Định dạng Việt hóa
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Ngôn ngữ gốc: <strong className="text-slate-700">{activeRegion.detectedLanguage}</strong> · Độ tin cậy:{' '}
                    <strong className="text-slate-700">{Math.round(activeRegion.confidence * 100)}%</strong>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdateRegion(activeRegion.id, { locked: !activeRegion.locked })
                    }
                    className={`p-1.5 rounded border text-xs cursor-pointer ${
                      activeRegion.locked
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                    title={activeRegion.locked ? 'Mở khóa chỉnh sửa' : '11. Khóa vùng đã xác nhận'}
                  >
                    {activeRegion.locked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdateRegion(activeRegion.id, { skipped: !activeRegion.skipped })
                    }
                    className={`p-1.5 rounded border text-xs cursor-pointer ${
                      activeRegion.skipped
                        ? 'bg-slate-200 border-slate-300 text-slate-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                    title="10. Bỏ qua vùng không cần dịch (Giữ nguyên ảnh gốc tại vùng này)"
                  >
                    {activeRegion.skipped ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteRegion(activeRegion.id)}
                    className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    title="6. Xóa vùng nhận diện sai"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 1. Original Chinese Text & OCR Correction + "AI nhận diện vùng này" */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Nội dung nguyên văn tiếng Trung (OCR)
                  </label>
                  <button
                    type="button"
                    disabled={isCroppedRecognizing || activeRegion.locked}
                    onClick={() => void handleRecognizeCroppedRegion(activeRegion)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052B4] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {isCroppedRecognizing ? 'Đang cắt vùng gửi AI...' : 'AI nhận diện vùng này'}
                    </span>
                  </button>
                </div>
                <input
                  type="text"
                  value={activeRegion.originalText}
                  disabled={activeRegion.locked}
                  onChange={(e) =>
                    void handleUpdateRegion(activeRegion.id, { originalText: e.target.value })
                  }
                  className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0052B4]"
                />
              </div>

              {/* 2. Vietnamese Translation Text + Retranslate Button + Short Suggestion */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Nội dung dịch tiếng Việt (Chỉ cập nhật vùng #{String(activeRegion.index).padStart(2, '0')})
                  </label>
                  <button
                    type="button"
                    disabled={isRetranslating || activeRegion.locked}
                    onClick={() => void handleRetranslateSingleRegion(activeRegion)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052B4] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRetranslating ? 'animate-spin' : ''}`} />
                    <span>Dịch lại vùng này</span>
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={activeRegion.translatedText}
                  disabled={activeRegion.locked}
                  onChange={(e) =>
                    void handleUpdateRegion(activeRegion.id, {
                      translatedText: e.target.value,
                      translationStatus: 'manual-edited',
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0052B4]/20 focus:border-[#0052B4]"
                />

                {activeRegion.shortSuggestion &&
                  activeRegion.shortSuggestion !== activeRegion.translatedText && (
                    <div className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200 text-[11px]">
                      <span className="text-slate-600 truncate">
                        Gợi ý ngắn gọn: <strong>{activeRegion.shortSuggestion}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={activeRegion.locked}
                        onClick={() =>
                          void handleUpdateRegion(activeRegion.id, {
                            translatedText: activeRegion.shortSuggestion!,
                            translationStatus: 'manual-edited',
                          })
                        }
                        className="text-[#0052B4] font-semibold hover:underline shrink-0 cursor-pointer"
                      >
                        Dùng bản ngắn
                      </button>
                    </div>
                  )}
              </div>

              {/* 3. Technical Protection Rule Classification (Section VI) */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800">
                  Quy tắc bảo toàn kỹ thuật &amp; pháp lý (Mục VI)
                </label>
                <select
                  value={activeRegion.protectionCategory}
                  disabled={activeRegion.locked}
                  onChange={(e) => {
                    const cat = e.target.value as RegionProtectionCategory;
                    const shouldProtect =
                      cat === 'brand-logo' ||
                      cat === 'model-sku' ||
                      cat === 'numeric-unit' ||
                      cat === 'qr-barcode';
                    void handleUpdateRegion(activeRegion.id, {
                      protectionCategory: cat,
                      translationStatus: shouldProtect ? 'protected' : 'manual-edited',
                      skipped: shouldProtect,
                    });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="none">Văn bản thông số / mô tả (Cho phép dịch sang tiếng Việt)</option>
                  <option value="brand-logo">Thương hiệu / Logo nhà sản xuất (Bảo toàn nguyên gốc)</option>
                  <option value="model-sku">Mã Model / SKU / Serial thuần túy (Bảo toàn nguyên gốc)</option>
                  <option value="numeric-unit">Số liệu kỹ thuật &amp; Đơn vị đo thuần túy (Bảo toàn)</option>
                  <option value="safety-legal">Tem pháp lý / Chứng nhận an toàn (Cần xác nhận trước khi xuất)</option>
                  <option value="technical-symbol">Ký hiệu bản vẽ kỹ thuật (Bảo toàn ký hiệu)</option>
                </select>
              </div>

              {/* 4. Typography Controls (Font, Size, Weight, Color, Align, Spacing) */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Định dạng chữ tiếng Việt</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCopiedStyle({
                          fontFamily: activeRegion.fontFamily,
                          fontWeight: activeRegion.fontWeight,
                          estimatedFontSize: activeRegion.estimatedFontSize,
                          textColor: activeRegion.textColor,
                          backgroundColor: activeRegion.backgroundColor,
                          backgroundMode: activeRegion.backgroundMode,
                          textAlign: activeRegion.textAlign,
                          letterSpacing: activeRegion.letterSpacing,
                          lineHeight: activeRegion.lineHeight,
                        });
                        setStatusBanner(
                          `Đã sao chép định dạng chữ của vùng #${String(activeRegion.index).padStart(2, '0')}.`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                      title="14. Sao chép định dạng chữ giữa các vùng"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy kiểu chữ</span>
                    </button>
                    {copiedStyle && (
                      <button
                        type="button"
                        disabled={activeRegion.locked}
                        onClick={() => void handleUpdateRegion(activeRegion.id, copiedStyle)}
                        className="px-2 py-0.5 text-[11px] font-semibold text-[#0052B4] bg-[#0052B4]/10 rounded cursor-pointer"
                      >
                        Dán kiểu chữ
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Font chữ</label>
                    <select
                      value={activeRegion.fontFamily}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          fontFamily: e.target.value as SupportedVietnameseFont,
                        })
                      }
                      className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                    >
                      {SUPPORTED_FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">Cỡ chữ</label>
                      <input
                        type="number"
                        min={8}
                        max={96}
                        value={activeRegion.estimatedFontSize}
                        disabled={activeRegion.locked}
                        onChange={(e) =>
                          void handleUpdateRegion(activeRegion.id, {
                            estimatedFontSize: Number(e.target.value) || 18,
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">Độ đậm</label>
                      <select
                        value={activeRegion.fontWeight}
                        disabled={activeRegion.locked}
                        onChange={(e) =>
                          void handleUpdateRegion(activeRegion.id, {
                            fontWeight: e.target.value as TranslationTextRegion['fontWeight'],
                          })
                        }
                        className="w-full px-1.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      >
                        <option value="400">Thường</option>
                        <option value="500">Vừa</option>
                        <option value="600">Bán đậm</option>
                        <option value="700">Đậm</option>
                        <option value="800">Rất đậm</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Màu chữ</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={activeRegion.textColor}
                        disabled={activeRegion.locked}
                        onChange={(e) =>
                          void handleUpdateRegion(activeRegion.id, { textColor: e.target.value })
                        }
                        className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-slate-700">
                        {activeRegion.textColor}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Căn lề</label>
                    <div className="inline-flex rounded border border-slate-300 overflow-hidden">
                      {(
                        [
                          { id: 'left', icon: AlignLeft },
                          { id: 'center', icon: AlignCenter },
                          { id: 'right', icon: AlignRight },
                        ] as const
                      ).map((al) => {
                        const Icon = al.icon;
                        return (
                          <button
                            key={al.id}
                            type="button"
                            disabled={activeRegion.locked}
                            onClick={() =>
                              void handleUpdateRegion(activeRegion.id, { textAlign: al.id })
                            }
                            className={`p-1.5 cursor-pointer ${
                              activeRegion.textAlign === al.id
                                ? 'bg-[#0052B4] text-white'
                                : 'bg-white text-slate-600'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">
                      Giãn dòng ({activeRegion.lineHeight})
                    </label>
                    <input
                      type="number"
                      step={0.05}
                      min={1}
                      max={2}
                      value={activeRegion.lineHeight}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          lineHeight: Number(e.target.value) || 1.2,
                        })
                      }
                      className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Background Restoration Mode (Section X: A, B, C, D, E) */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <label className="block text-xs font-bold text-slate-800">
                  Phương thức xóa chữ Trung &amp; phục hồi nền cục bộ (Layer 04)
                </label>
                <div className="grid grid-cols-3 gap-2 items-center">
                  <select
                    value={activeRegion.backgroundMode}
                    disabled={activeRegion.locked}
                    onChange={(e) =>
                      void handleUpdateRegion(activeRegion.id, {
                        backgroundMode: e.target.value as BackgroundRestorationMode,
                      })
                    }
                    className="col-span-2 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="solid">A. Nền trắng / Màu phẳng đồng nhất</option>
                    <option value="gradient">B. Nền chuyển màu (Gradient)</option>
                    <option value="complex-inpaint">C. Inpainting cục bộ trong mặt nạ</option>
                    <option value="product-surface">D. Bề mặt sản phẩm (Mặt nạ sát nét chữ)</option>
                    <option value="technical-drawing">E. Bản vẽ kỹ thuật (Bảo vệ đường kẻ)</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={activeRegion.backgroundColor}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          backgroundColor: e.target.value,
                        })
                      }
                      className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-slate-600">
                      {activeRegion.backgroundColor}
                    </span>
                  </div>
                </div>
              </div>

              {/* 6. Normalized Coordinates X, Y, Width, Height, Rotation, Opacity */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <span className="block text-xs font-bold text-slate-800">
                  Tọa độ chuẩn hóa &amp; Kích thước vùng (%)
                </span>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-500">Tọa độ X (%)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={98}
                      value={Math.round(activeRegion.x * 1000) / 10}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          x: Math.max(0, Math.min(0.98, Number(e.target.value) / 100)),
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Tọa độ Y (%)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={98}
                      value={Math.round(activeRegion.y * 1000) / 10}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          y: Math.max(0, Math.min(0.98, Number(e.target.value) / 100)),
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Góc xoay (°)</label>
                    <input
                      type="number"
                      step={1}
                      min={-180}
                      max={180}
                      value={activeRegion.rotation}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          rotation: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Chiều rộng (%)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={2}
                      max={100}
                      value={Math.round(activeRegion.width * 1000) / 10}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          width: Math.max(0.02, Math.min(1, Number(e.target.value) / 100)),
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Chiều cao (%)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={1.5}
                      max={100}
                      value={Math.round(activeRegion.height * 1000) / 10}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          height: Math.max(0.015, Math.min(1, Number(e.target.value) / 100)),
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Độ rõ (%)</label>
                    <input
                      type="number"
                      step={5}
                      min={10}
                      max={100}
                      value={Math.round((activeRegion.opacity ?? 1) * 100)}
                      disabled={activeRegion.locked}
                      onChange={(e) =>
                        void handleUpdateRegion(activeRegion.id, {
                          opacity: Math.max(0.1, Math.min(1, Number(e.target.value) / 100)),
                        })
                      }
                      className="w-full px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                </div>
              </div>

              {/* 7. Bottom Region Action Buttons: Áp dụng | Khôi phục | Khóa nội dung */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={activeRegion.locked}
                  onClick={() =>
                    void handleUpdateRegion(activeRegion.id, {
                      translatedText: activeRegion.originalText,
                      skipped: true,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục chữ Trung</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleConfirmRegion(activeRegion)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0052B4] hover:bg-[#072A5E] rounded-lg cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Áp dụng &amp; Xác nhận vùng #{String(activeRegion.index).padStart(2, '0')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
