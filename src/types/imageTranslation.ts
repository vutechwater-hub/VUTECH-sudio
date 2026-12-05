import type { WaterTreatmentCategoryId } from './recognition';
import type { DesignGroupId } from './multichannel';

export type DetectedLanguageCode =
  | 'zh-Hans' // Tiếng Trung giản thể
  | 'zh-Hant' // Tiếng Trung phồn thể
  | 'vi'      // Tiếng Việt
  | 'en'      // Tiếng Anh
  | 'numeric-tech' // Chữ số / ký hiệu kỹ thuật / model
  | 'mixed';

export type TextDirectionMode = 'horizontal' | 'vertical' | 'angled';

export type BackgroundRestorationMode =
  | 'solid'             // A. Nền trắng hoặc nền màu đồng nhất
  | 'gradient'          // B. Nền chuyển màu
  | 'complex-inpaint'   // C. Nền có họa tiết hoặc kết cấu phức tạp (Inpainting cục bộ trong mặt nạ)
  | 'product-surface'   // D. Chữ nằm trực tiếp trên bề mặt sản phẩm (Mặt nạ sát nét chữ)
  | 'technical-drawing';// E. Chữ nằm trên bản vẽ kỹ thuật (Bảo vệ đường kích thước, mũi tên, ký hiệu)

export type RegionProtectionCategory =
  | 'none'
  | 'brand-logo'       // Thương hiệu / Logo nhà sản xuất
  | 'model-sku'        // Mã Model / SKU / Serial
  | 'numeric-unit'     // Số liệu kỹ thuật & Đơn vị đo thuần túy
  | 'qr-barcode'       // Mã QR / Mã vạch
  | 'safety-legal'     // Tem nhãn pháp lý / Chứng nhận / Cảnh báo an toàn
  | 'technical-symbol';// Ký hiệu bản vẽ kỹ thuật

export type RegionTranslationStatus =
  | 'untranslated'
  | 'auto-translated'
  | 'dictionary-matched'
  | 'tm-matched'
  | 'manual-edited'
  | 'skipped'
  | 'protected';

export type SupportedVietnameseFont =
  | 'Be Vietnam Pro'
  | 'Inter'
  | 'Roboto'
  | 'Noto Sans'
  | 'Arial';

export interface NormalizedPoint {
  /** Normalized 0..1 coordinates relative to original image dimensions */
  x: number;
  y: number;
}

export interface TableCellMetadata {
  tableId: string;
  rowIndex: number;
  colIndex: number;
  isHeader?: boolean;
  technicalValue?: string;
  unit?: string;
}

export interface TranslationTextRegion {
  /** ID vùng văn bản */
  id: string;
  /** Số thứ tự hiển thị (01, 02, 03...) */
  index: number;
  /** Nội dung nguyên văn (OCR) */
  originalText: string;
  /** Ngôn ngữ phát hiện */
  detectedLanguage: DetectedLanguageCode;
  /** Nội dung bản dịch tiếng Việt */
  translatedText: string;
  /** Gợi ý bản dịch rút gọn khi không gian hẹp */
  shortSuggestion?: string;
  /** Tọa độ X chuẩn hóa (0..1) */
  x: number;
  /** Tọa độ Y chuẩn hóa (0..1) */
  y: number;
  /** Chiều rộng chuẩn hóa (0..1) */
  width: number;
  /** Chiều cao chuẩn hóa (0..1) */
  height: number;
  /** Polygon đa giác chuẩn hóa (0..1) nếu vẽ tự do hoặc xoay */
  polygon?: NormalizedPoint[];
  /** Góc xoay (-180..180 độ) */
  rotation: number;
  /** Hướng văn bản */
  direction: TextDirectionMode;
  /** Số dòng */
  lineCount: number;
  /** Kích thước chữ ước tính (px quy chiếu trên chiều cao ảnh 1000px) */
  estimatedFontSize: number;
  /** Font chữ tiếng Việt */
  fontFamily: SupportedVietnameseFont;
  /** Độ đậm ('400' | '500' | '600' | '700' | '800') */
  fontWeight: '400' | '500' | '600' | '700' | '800';
  /** Màu chữ (#HEX) */
  textColor: string;
  /** Màu nền chính (#HEX) */
  backgroundColor: string;
  /** Màu nền phụ cho vùng gradient (#HEX) */
  backgroundSecondaryColor?: string;
  /** Phương thức phục hồi nền cục bộ (Mục X: A, B, C, D, E) */
  backgroundMode: BackgroundRestorationMode;
  /** Khoảng cách chữ (px) */
  letterSpacing: number;
  /** Khoảng cách dòng (tỷ lệ 1.0 - 2.0) */
  lineHeight: number;
  /** Căn lề */
  textAlign: 'left' | 'center' | 'right';
  /** Độ trong suốt (0.1 - 1.0) */
  opacity: number;
  /** Độ tin cậy nhận diện (0..1) */
  confidence: number;
  /** Trạng thái dịch */
  translationStatus: RegionTranslationStatus;
  /** Trạng thái xác nhận của người dùng */
  confirmed: boolean;
  /** Trạng thái khóa chỉnh sửa */
  locked: boolean;
  /** Bỏ qua vùng không cần dịch */
  skipped: boolean;
  /** Phân loại bảo toàn kỹ thuật / pháp lý (Mục VI) */
  protectionCategory: RegionProtectionCategory;
  /** Thông tin ô nếu thuộc bảng thông số kỹ thuật (Mục XIII) */
  tableCell?: TableCellMetadata;
  /** Đánh dấu vùng cần người dùng kiểm tra thủ công */
  requiresManualReview?: boolean;
  /** Cảnh báo tràn khung văn bản */
  overflowWarning?: boolean;
  /** Ghi chú kiểm tra hoặc cảnh báo bảo toàn */
  reviewNote?: string;
}

export type TranslationPipelineStage =
  | 'idle'
  | 'detecting'             // Đang nhận diện
  | 'extracting'            // Đang trích xuất văn bản
  | 'translating'           // Đang dịch
  | 'awaiting-confirmation' // Đang chờ xác nhận
  | 'restoring-bg'          // Đang phục hồi nền
  | 'rendering-text'        // Đang chèn chữ
  | 'localized'             // Đã Việt hóa
  | 'needs-review'          // Cần kiểm tra
  | 'failed';               // Thất bại

export type TranslationPreviewMode =
  | 'original'          // Ảnh gốc (Layer 01)
  | 'localized'         // Ảnh đã Việt hóa (Layer 07)
  | 'detected-regions'  // Hiển thị vùng nhận diện (Layer 01 + Layer 02 + Layer 06)
  | 'edit-mask'         // Hiển thị mặt nạ chỉnh sửa (Layer 03 + Layer 04)
  | 'side-by-side'      // So sánh song song
  | 'before-after'      // So sánh Before/After bằng thanh kéo
  | 'untranslated-only' // Hiển thị các vùng chưa dịch
  | 'needs-review-only' // Hiển thị các vùng cần kiểm tra
  | 'pixel-diff';       // Hiển thị vùng ảnh bị thay đổi

export interface PixelPreservationReport {
  checkedAt: string;
  originalWidth: number;
  originalHeight: number;
  compositeWidth: number;
  compositeHeight: number;
  totalPixels: number;
  allowedMaskPixels: number;
  changedInsideMask: number;
  changedOutsideMask: number;
  /** True when 0 pixels outside approved masks were modified and resolution matches 100% */
  isStrictlyPreserved: boolean;
  diffHighlightDataUrl?: string;
  summary: string;
}

export interface TranslationQualityReport {
  totalRegions: number;
  translatedRegions: number;
  confirmedRegions: number;
  needsReviewRegions: number;
  protectedRegions: number;
  unprocessedRegions: number;
  remainingChineseCount: number;
  preservedNumbersOk: boolean;
  preservedModelsOk: boolean;
  preservedUnitsOk: boolean;
  vietnameseDiacriticsOk: boolean;
  noOverflowOk: boolean;
  noOverlapOk: boolean;
  noProductOcclusionOk: boolean;
  pixelPreservation: PixelPreservationReport | null;
  issues: Array<{
    regionId?: string;
    regionIndex?: number;
    severity: 'error' | 'warning' | 'info';
    message: string;
  }>;
  overallReadyForExport: boolean;
}

export interface ImageTranslationProjectData {
  version: '3.0';
  itemId: string;
  sku: string;
  productName: string;
  modelCode: string;
  categoryId: WaterTreatmentCategoryId;
  /** Layer 01: Immutable Original Image DataURL/URL */
  originalImageUrl: string;
  originalFileName: string;
  naturalWidth: number;
  naturalHeight: number;
  /** Detection state */
  hasChineseText: boolean;
  detectedChineseSamples: string[];
  userPromptDismissed?: boolean;
  stage: TranslationPipelineStage;
  stageMessage?: string;
  /** Layer 02..05: Region definitions & non-destructive layer parameters */
  regions: TranslationTextRegion[];
  /** Layer 07: Export Composite PNG DataURL (same resolution as original) */
  localizedImageDataUrl?: string;
  /** Layer 03+04 Preview DataURL (Mask & Background Restoration preview) */
  maskPreviewDataUrl?: string;
  /** Pixel preservation report */
  pixelReport?: PixelPreservationReport;
  /** Undo/Redo stacks of regions */
  undoStack: TranslationTextRegion[][];
  redoStack: TranslationTextRegion[][];
  updatedAt: string;
}

export interface WaterTreatmentTranslationTerm {
  id: string;
  chineseSimplified: string;
  chineseTraditional?: string;
  vietnamese: string;
  shortVietnamese?: string;
  categoryId: WaterTreatmentCategoryId | 'all';
  notes?: string;
  isBuiltIn?: boolean;
  updatedAt: string;
}

export interface TranslationMemoryEntry {
  id: string;
  sourceChinese: string;
  targetVietnamese: string;
  categoryId: WaterTreatmentCategoryId | 'all';
  brand?: string;
  context: string;
  dataSource: 'USER_CONFIRMED' | 'ADMIN_DICTIONARY' | 'AI_VERIFIED';
  confirmedBy: string;
  confirmedAt: string;
  version: number;
}

export type MultiChannelLocalizationApplyMode =
  | 'use-original'
  | 'use-localized'
  | 'use-both';

export interface MultiChannelLocalizationApplyConfig {
  mode: MultiChannelLocalizationApplyMode;
  targetScope: 'all-groups' | 'selected-groups';
  selectedGroupIds: DesignGroupId[];
}
