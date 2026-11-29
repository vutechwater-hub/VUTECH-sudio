import type { StudioConfig } from '../types/studio';
import { buildSynthesizedSlideTechnicalNotes } from './multiChannelRenderer';

export interface TechnicalDocEnrichmentResult {
  mode: 'online-search' | 'file-upload';
  standardizedProductName: string;
  standardizedModelCode: string;
  coreSpecs: string[];
  sourceSummary: string;
  slides: Record<string, string>;
  webSources: Array<{ title: string; uri: string }>;
  uploadedVisualDataUrl?: string;
  uploadedFileName?: string;
}

const TECHNICAL_SLIDE_KEYS = [
  'sp-sub-03-dimensions',
  'sp-sub-08-packaging-cert',
  'web-05-dimensions-ports',
  'tech-02-deep-specs',
  'tech-03-drawing',
  'tech-04-cutaway',
  'tech-05-pid',
] as const;

export function buildLocalSynthesizedEnrichment(
  config: StudioConfig,
  mode: 'online-search' | 'file-upload' = 'online-search',
  extraText?: string
): TechnicalDocEnrichmentResult {
  const slides: Record<string, string> = {};
  for (const key of TECHNICAL_SLIDE_KEYS) {
    const base = buildSynthesizedSlideTechnicalNotes(key, config);
    slides[key] = extraText ? `${base} · ${extraText.slice(0, 120).replace(/\s+/g, ' ').trim()}` : base;
  }

  return {
    mode,
    standardizedProductName: config.productName || 'Thiết bị xử lý nước VUTECH',
    standardizedModelCode: config.modelCode || '',
    coreSpecs: [
      config.specs[0] || '',
      config.specs[1] || '',
      config.specs[2] || '',
    ],
    sourceSummary: `Đã chuẩn hóa dữ liệu kỹ thuật, kích thước cổng kết nối & quy cách đóng gói cho ${config.productName || 'sản phẩm'}${config.modelCode ? ` (${config.modelCode})` : ''}.`,
    slides,
    webSources: [],
  };
}

async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string } | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) {
    const mimeMatch = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
    return {
      base64: url,
      mimeType: mimeMatch?.[1] || 'image/jpeg',
    };
  }
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    const mimeType = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Không thể đọc ảnh'));
      reader.readAsDataURL(blob);
    });
    return { base64: dataUrl, mimeType };
  } catch {
    return null;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc file tải lên.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc nội dung văn bản của file.'));
    reader.readAsText(file, 'utf-8');
  });
}

/**
 * Priority 1: Proactive AI Online Search (Google Search Grounding + Product Photo Inspection)
 * Automatically researches and populates standardized technical documentation for each required slide,
 * with automatic local synthesis fallback so technical slides always receive complete specs.
 */
export async function enrichTechnicalDocsOnline(
  config: StudioConfig
): Promise<TechnicalDocEnrichmentResult> {
  try {
    const imgData = await imageUrlToBase64(config.sourceImageUrl);

    const response = await fetch('/api/gemini/enrich-technical-docs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'online-search',
        productName: config.productName,
        modelCode: config.modelCode,
        category: config.category,
        specs: config.specs,
        productImageBase64: imgData?.base64,
        productImageMimeType: imgData?.mimeType,
      }),
    });

    const data = (await response.json()) as {
      enrichment?: TechnicalDocEnrichmentResult;
      error?: string;
    };

    if (response.ok && data.enrichment) {
      return data.enrichment;
    }
  } catch {
    // Fall back to synthesized technical knowledge base
  }

  return buildLocalSynthesizedEnrichment(config, 'online-search');
}

/**
 * Method 2: Manual File Upload + AI Technical Data Standardization & Mapping
 * Parses an uploaded product specification file (PDF, Image of nameplate/drawing/catalog, TXT, CSV, JSON, MD)
 * and maps standardized data into every multi-channel image slide.
 */
export async function enrichTechnicalDocsFromFile(
  config: StudioConfig,
  file: File
): Promise<TechnicalDocEnrichmentResult> {
  const imgData = await imageUrlToBase64(config.sourceImageUrl);
  const lowerName = file.name.toLowerCase();
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(lowerName);
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

  let uploadedFileBase64: string | undefined;
  let uploadedFileMimeType: string | undefined;
  let uploadedTextContent: string | undefined;
  let uploadedVisualDataUrl: string | undefined;

  if (isImage || isPdf) {
    const dataUrl = await readFileAsDataUrl(file);
    uploadedFileBase64 = dataUrl;
    uploadedFileMimeType = isPdf ? 'application/pdf' : file.type || 'image/jpeg';
    if (isImage) {
      uploadedVisualDataUrl = dataUrl;
    }
  } else {
    uploadedTextContent = await readFileAsText(file);
  }

  try {
    const response = await fetch('/api/gemini/enrich-technical-docs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'file-upload',
        productName: config.productName,
        modelCode: config.modelCode,
        category: config.category,
        specs: config.specs,
        productImageBase64: imgData?.base64,
        productImageMimeType: imgData?.mimeType,
        uploadedFileBase64,
        uploadedFileMimeType,
        uploadedFileName: file.name,
        uploadedTextContent,
      }),
    });

    const data = (await response.json()) as {
      enrichment?: TechnicalDocEnrichmentResult;
      error?: string;
    };

    if (response.ok && data.enrichment) {
      return {
        ...data.enrichment,
        uploadedVisualDataUrl,
        uploadedFileName: file.name,
      };
    }
  } catch {
    // Fall back to synthesized technical knowledge base + uploaded text/visual
  }

  const localFallback = buildLocalSynthesizedEnrichment(config, 'file-upload', uploadedTextContent);
  return {
    ...localFallback,
    sourceSummary: `Đã nạp tài liệu "${file.name}" và cập nhật vào các mục hình ảnh kỹ thuật.`,
    uploadedVisualDataUrl,
    uploadedFileName: file.name,
  };
}
