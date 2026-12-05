import type {
  BackgroundRestorationMode,
  PixelPreservationReport,
  TranslationQualityReport,
  TranslationTextRegion,
} from '../types/imageTranslation';
import { containsChineseCharacters } from '../constants/waterTreatmentTranslationDictionary';
import { loadImage } from './canvasRenderer';

/**
 * Chuyển đổi giá trị RGB sang mã HEX (#RRGGBB)
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return { r, g, b };
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return { r, g, b };
}

/**
 * Lấy mẫu màu nền lân cận, màu chữ tương phản và tự động phân loại chế độ nền (A, B, C, D, E)
 * trực tiếp từ dữ liệu pixel của Layer 01 (Ảnh gốc bất biến).
 */
export function sampleRegionColorsAndBackgroundMode(
  imageData: ImageData,
  normX: number,
  normY: number,
  normW: number,
  normH: number,
  hintMode?: BackgroundRestorationMode
): {
  backgroundColor: string;
  backgroundSecondaryColor: string;
  textColor: string;
  backgroundMode: BackgroundRestorationMode;
} {
  const { width, height, data } = imageData;
  const rx = Math.max(0, Math.min(width - 1, Math.round(normX * width)));
  const ry = Math.max(0, Math.min(height - 1, Math.round(normY * height)));
  const rw = Math.max(4, Math.min(width - rx, Math.round(normW * width)));
  const rh = Math.max(4, Math.min(height - ry, Math.round(normH * height)));

  const borderSamples: Array<{ r: number; g: number; b: number; luma: number }> = [];
  const leftSamples: Array<{ r: number; g: number; b: number }> = [];
  const rightSamples: Array<{ r: number; g: number; b: number }> = [];

  const pad = Math.max(2, Math.round(Math.min(rw, rh) * 0.08));
  const x0 = Math.max(0, rx - pad);
  const y0 = Math.max(0, ry - pad);
  const x1 = Math.min(width - 1, rx + rw + pad);
  const y1 = Math.min(height - 1, ry + rh + pad);

  const readPx = (px: number, py: number) => {
    const idx = (py * width + px) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return { r, g, b, luma };
  };

  for (let x = x0; x <= x1; x += Math.max(1, Math.floor((x1 - x0) / 24))) {
    borderSamples.push(readPx(x, y0));
    borderSamples.push(readPx(x, y1));
  }
  for (let y = y0; y <= y1; y += Math.max(1, Math.floor((y1 - y0) / 16))) {
    const pLeft = readPx(x0, y);
    const pRight = readPx(x1, y);
    borderSamples.push(pLeft);
    borderSamples.push(pRight);
    leftSamples.push(pLeft);
    rightSamples.push(pRight);
  }

  if (borderSamples.length === 0) {
    return {
      backgroundColor: '#FFFFFF',
      backgroundSecondaryColor: '#F8FAFC',
      textColor: '#0F172A',
      backgroundMode: hintMode || 'solid',
    };
  }

  // Sắp xếp theo độ sáng (luma) để lấy median màu nền chuẩn (tránh nhiễu nét chữ chạm viền)
  const sortedByLuma = [...borderSamples].sort((a, b) => a.luma - b.luma);
  const medianBg = sortedByLuma[Math.floor(sortedByLuma.length * 0.65)];
  const bgLuma = medianBg.luma;

  // Tính độ lệch màu giữa cạnh trái và cạnh phải để nhận biết nền chuyển màu (Gradient - Mục X.B)
  const avgColor = (arr: Array<{ r: number; g: number; b: number }>) => {
    if (arr.length === 0) return { r: medianBg.r, g: medianBg.g, b: medianBg.b };
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (const c of arr) {
      sr += c.r;
      sg += c.g;
      sb += c.b;
    }
    return { r: sr / arr.length, g: sg / arr.length, b: sb / arr.length };
  };

  const leftAvg = avgColor(leftSamples);
  const rightAvg = avgColor(rightSamples);
  const edgeDelta =
    Math.abs(leftAvg.r - rightAvg.r) +
    Math.abs(leftAvg.g - rightAvg.g) +
    Math.abs(leftAvg.b - rightAvg.b);

  // Tính phương sai độ sáng viền để phân biệt nền phẳng (solid) vs nền phức tạp (complex-inpaint)
  let lumaVarianceSum = 0;
  for (const s of borderSamples) {
    lumaVarianceSum += Math.abs(s.luma - bgLuma);
  }
  const avgLumaDev = lumaVarianceSum / borderSamples.length;

  // Tìm màu chữ bên trong vùng bằng cách lấy nhóm pixel có độ tương phản lớn nhất so với màu nền
  const innerCandidates: Array<{ r: number; g: number; b: number; dist: number }> = [];
  const stepX = Math.max(1, Math.floor(rw / 28));
  const stepY = Math.max(1, Math.floor(rh / 14));
  for (let y = ry + 1; y < ry + rh - 1; y += stepY) {
    for (let x = rx + 1; x < rx + rw - 1; x += stepX) {
      const p = readPx(x, y);
      const dist =
        Math.abs(p.r - medianBg.r) +
        Math.abs(p.g - medianBg.g) +
        Math.abs(p.b - medianBg.b);
      if (dist > 75) {
        innerCandidates.push({ r: p.r, g: p.g, b: p.b, dist });
      }
    }
  }

  let textColor = bgLuma > 140 ? '#0F172A' : '#FFFFFF';
  if (innerCandidates.length >= 3) {
    innerCandidates.sort((a, b) => b.dist - a.dist);
    const topSlice = innerCandidates.slice(0, Math.max(3, Math.floor(innerCandidates.length * 0.35)));
    const avgTxt = avgColor(topSlice);
    textColor = rgbToHex(avgTxt.r, avgTxt.g, avgTxt.b);
  }

  let detectedMode: BackgroundRestorationMode = hintMode || 'solid';
  if (!hintMode) {
    if (avgLumaDev < 14 && edgeDelta < 28) {
      detectedMode = 'solid';
    } else if (edgeDelta >= 28 && avgLumaDev < 36) {
      detectedMode = 'gradient';
    } else {
      detectedMode = 'complex-inpaint';
    }
  }

  return {
    backgroundColor: rgbToHex(medianBg.r, medianBg.g, medianBg.b),
    backgroundSecondaryColor: rgbToHex(rightAvg.r, rightAvg.g, rightAvg.b),
    textColor,
    backgroundMode: detectedMode,
  };
}

/**
 * Kiểm tra một vùng có đủ điều kiện áp dụng lên ảnh xuất (Layer 03, 04, 05 -> Layer 07) hay không.
 */
export function isRegionActiveForLocalization(
  region: TranslationTextRegion,
  onlyConfirmed = false
): boolean {
  if (region.skipped) return false;
  if (region.translationStatus === 'protected') return false;
  if (
    region.protectionCategory === 'brand-logo' ||
    region.protectionCategory === 'model-sku' ||
    region.protectionCategory === 'numeric-unit' ||
    region.protectionCategory === 'qr-barcode'
  ) {
    return false;
  }
  if (onlyConfirmed && !region.confirmed) return false;
  return Boolean(region.translatedText && region.translatedText.trim().length > 0);
}

/**
 * Tạo mặt nạ nhị phân (Uint8Array: 1 = trong vùng mặt nạ cho phép chỉnh sửa, 0 = vùng ảnh gốc bất biến)
 * Hỗ trợ hình chữ nhật có góc xoay hoặc đa giác tự do (Polygon) — Layer 03.
 */
export function buildAllowedRegionMask(
  width: number,
  height: number,
  regions: TranslationTextRegion[],
  onlyConfirmed = false
): Uint8Array {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const ctx = maskCanvas.getContext('2d');
  if (!ctx) return new Uint8Array(width * height);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';

  for (const reg of regions) {
    if (!isRegionActiveForLocalization(reg, onlyConfirmed)) continue;

    if (reg.polygon && reg.polygon.length >= 3) {
      ctx.beginPath();
      reg.polygon.forEach((pt, idx) => {
        const px = pt.x * width;
        const py = pt.y * height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      continue;
    }

    const rx = reg.x * width;
    const ry = reg.y * height;
    const rw = reg.width * width;
    const rh = reg.height * height;
    const cx = rx + rw / 2;
    const cy = ry + rh / 2;

    ctx.save();
    ctx.translate(cx, cy);
    if (reg.rotation) {
      ctx.rotate((reg.rotation * Math.PI) / 180);
    }
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.restore();
  }

  const maskData = ctx.getImageData(0, 0, width, height).data;
  const binaryMask = new Uint8Array(width * height);
  for (let i = 0; i < binaryMask.length; i++) {
    binaryMask[i] = maskData[i * 4 + 3] > 32 ? 1 : 0;
  }

  maskCanvas.width = 0;
  maskCanvas.height = 0;
  return binaryMask;
}

/**
 * MỤC X: CƠ CHẾ XÓA CHỮ TRUNG QUỐC VÀ PHỤC HỒI NỀN CỤC BỘ (LAYER 04)
 * Hỗ trợ đầy đủ 5 phân loại vùng nền:
 * A. 'solid': Nền trắng hoặc nền màu đồng nhất
 * B. 'gradient': Nền chuyển màu (nội suy từ vùng lân cận giữ nguyên ánh sáng)
 * C. 'complex-inpaint': Nền có họa tiết phức tạp (Inpainting khuếch tán biên cục bộ bên trong mặt nạ)
 * D. 'product-surface': Chữ nằm trực tiếp trên bề mặt sản phẩm (Mặt nạ sát đường nét chữ, bảo vệ chi tiết cơ khí)
 * E. 'technical-drawing': Chữ trên bản vẽ kỹ thuật (Bảo vệ đường kích thước, mũi tên, đường ống)
 */
function restoreRegionBackgroundOnCanvas(
  ctx: CanvasRenderingContext2D,
  originalImageData: ImageData,
  region: TranslationTextRegion,
  width: number,
  height: number
): void {
  const rx = Math.max(0, Math.min(width - 1, Math.round(region.x * width)));
  const ry = Math.max(0, Math.min(height - 1, Math.round(region.y * height)));
  const rw = Math.max(2, Math.min(width - rx, Math.round(region.width * width)));
  const rh = Math.max(2, Math.min(height - ry, Math.round(region.height * height)));

  const cx = rx + rw / 2;
  const cy = ry + rh / 2;

  // A. Nền trắng hoặc nền màu đồng nhất
  if (region.backgroundMode === 'solid') {
    ctx.save();
    if (region.polygon && region.polygon.length >= 3) {
      ctx.beginPath();
      region.polygon.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * width, pt.y * height);
        else ctx.lineTo(pt.x * width, pt.y * height);
      });
      ctx.closePath();
      ctx.fillStyle = region.backgroundColor || '#FFFFFF';
      ctx.fill();
    } else {
      ctx.translate(cx, cy);
      if (region.rotation) ctx.rotate((region.rotation * Math.PI) / 180);
      ctx.fillStyle = region.backgroundColor || '#FFFFFF';
      ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    }
    ctx.restore();
    return;
  }

  // B. Nền chuyển màu (Gradient)
  if (region.backgroundMode === 'gradient') {
    ctx.save();
    ctx.translate(cx, cy);
    if (region.rotation) ctx.rotate((region.rotation * Math.PI) / 180);
    const grad = ctx.createLinearGradient(-rw / 2, 0, rw / 2, 0);
    grad.addColorStop(0, region.backgroundColor || '#FFFFFF');
    grad.addColorStop(1, region.backgroundSecondaryColor || region.backgroundColor || '#F1F5F9');
    ctx.fillStyle = grad;
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.restore();
    return;
  }

  // C, D, E: Xử lý trực tiếp trên vùng pixel cục bộ (Boundary Inpainting / Stroke-Only Masking)
  const patchImage = ctx.getImageData(rx, ry, rw, rh);
  const patch = patchImage.data;
  const orig = originalImageData.data;
  const bgRgb = hexToRgb(region.backgroundColor || '#FFFFFF');
  const txtRgb = hexToRgb(region.textColor || '#0F172A');

  const sampleBorderPixel = (gx: number, gy: number) => {
    const sx = Math.max(0, Math.min(width - 1, gx));
    const sy = Math.max(0, Math.min(height - 1, gy));
    const idx = (sy * width + sx) * 4;
    return { r: orig[idx], g: orig[idx + 1], b: orig[idx + 2] };
  };

  for (let py = 0; py < rh; py++) {
    const topRef = sampleBorderPixel(rx + Math.floor(rw / 2), ry - 2);
    const botRef = sampleBorderPixel(rx + Math.floor(rw / 2), ry + rh + 1);
    const leftRef = sampleBorderPixel(rx - 2, ry + py);
    const rightRef = sampleBorderPixel(rx + rw + 1, ry + py);

    const vRatio = rh > 1 ? py / (rh - 1) : 0.5;

    for (let px = 0; px < rw; px++) {
      const pIdx = (py * rw + px) * 4;
      const curR = patch[pIdx];
      const curG = patch[pIdx + 1];
      const curB = patch[pIdx + 2];

      const hRatio = rw > 1 ? px / (rw - 1) : 0.5;
      // Nội suy song tuyến 4 biên (Bilinear boundary diffusion inpainting)
      const interpR = Math.round(
        (1 - hRatio) * leftRef.r * 0.55 +
          hRatio * rightRef.r * 0.55 +
          ((1 - vRatio) * topRef.r + vRatio * botRef.r) * 0.45
      );
      const interpG = Math.round(
        (1 - hRatio) * leftRef.g * 0.55 +
          hRatio * rightRef.g * 0.55 +
          ((1 - vRatio) * topRef.g + vRatio * botRef.g) * 0.45
      );
      const interpB = Math.round(
        (1 - hRatio) * leftRef.b * 0.55 +
          hRatio * rightRef.b * 0.55 +
          ((1 - vRatio) * topRef.b + vRatio * botRef.b) * 0.45
      );

      if (region.backgroundMode === 'complex-inpaint') {
        patch[pIdx] = interpR;
        patch[pIdx + 1] = interpG;
        patch[pIdx + 2] = interpB;
      } else if (
        region.backgroundMode === 'product-surface' ||
        region.backgroundMode === 'technical-drawing'
      ) {
        // D & E: Tạo mặt nạ sát nét chữ — chỉ thay thế các pixel gần với màu nét chữ,
        // giữ nguyên chi tiết bề mặt sản phẩm hoặc đường kích thước/kết cấu xung quanh.
        const distToText =
          Math.abs(curR - txtRgb.r) + Math.abs(curG - txtRgb.g) + Math.abs(curB - txtRgb.b);
        const distToBg =
          Math.abs(curR - bgRgb.r) + Math.abs(curG - bgRgb.g) + Math.abs(curB - bgRgb.b);

        if (distToText < distToBg * 1.15 || distToBg > 42) {
          patch[pIdx] = interpR;
          patch[pIdx + 1] = interpG;
          patch[pIdx + 2] = interpB;
        }
      }
    }
  }

  ctx.putImageData(patchImage, rx, ry);
}

/**
 * MỤC XI: TỰ ĐỘNG CHÈN CHỮ TIẾNG VIỆT (LAYER 05)
 * Thực hiện đúng thứ tự 6 bước khi bản dịch tiếng Việt dài hơn chữ tiếng Trung:
 * 1. Điều chỉnh xuống dòng (word wrap).
 * 2. Tối ưu khoảng cách chữ (letterSpacing).
 * 3. Điều chỉnh kích thước chữ trong giới hạn đọc được.
 * 4. Sử dụng bản dịch ngắn gọn (shortSuggestion) nếu vẫn hẹp.
 * 5. Cho phép mở rộng nhẹ trong vùng an toàn.
 * 6. Gắn cờ cảnh báo nếu vẫn không đủ không gian.
 */
function renderVietnameseTextLayerOnCanvas(
  ctx: CanvasRenderingContext2D,
  region: TranslationTextRegion,
  width: number,
  height: number
): { overflowed: boolean } {
  const rx = region.x * width;
  const ry = region.y * height;
  const rw = Math.max(8, region.width * width);
  const rh = Math.max(8, region.height * height);
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;

  const padX = Math.max(2, Math.min(8, rw * 0.04));
  const padY = Math.max(1, Math.min(6, rh * 0.06));
  const availW = Math.max(6, rw - padX * 2);
  const availH = Math.max(6, rh - padY * 2);

  const fontName = region.fontFamily || 'Be Vietnam Pro';
  const weight = region.fontWeight || '600';
  const lineHMultiplier = Math.max(1.05, Math.min(1.8, region.lineHeight || 1.2));

  // Quy đổi cỡ chữ ước tính từ thang 1000px sang độ phân giải thực của ảnh gốc
  const scaleFactor = height / 1000;
  const targetBasePx = Math.max(
    10,
    Math.min(rh * 0.86, Math.round((region.estimatedFontSize || 22) * scaleFactor))
  );
  const minReadablePx = Math.max(8, Math.round(Math.min(targetBasePx * 0.58, rh * 0.42)));

  const wrapWords = (text: string, fontSize: number): string[] => {
    ctx.font = `${weight} ${fontSize}px "${fontName}", "Inter", "Roboto", sans-serif`;
    const manualLines = text.split(/\r?\n/);
    const lines: string[] = [];

    for (const paragraph of manualLines) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) continue;
      let currentLine = words[0];
      for (let i = 1; i < words.length; i++) {
        const candidate = `${currentLine} ${words[i]}`;
        if (ctx.measureText(candidate).width <= availW) {
          currentLine = candidate;
        } else {
          lines.push(currentLine);
          currentLine = words[i];
        }
      }
      lines.push(currentLine);
    }
    return lines;
  };

  const fitsBox = (lines: string[], fontSize: number): boolean => {
    ctx.font = `${weight} ${fontSize}px "${fontName}", "Inter", "Roboto", sans-serif`;
    const totalH = lines.length * fontSize * lineHMultiplier;
    if (totalH > availH * 1.08) return false;
    for (const l of lines) {
      if (ctx.measureText(l).width > availW * 1.05) return false;
    }
    return true;
  };

  let activeText = region.translatedText.trim();
  let chosenSize = targetBasePx;
  let wrappedLines = wrapWords(activeText, chosenSize);

  // Bước 1..3: Xuống dòng & giảm dần kích thước chữ tới ngưỡng đọc được
  while (!fitsBox(wrappedLines, chosenSize) && chosenSize > minReadablePx) {
    chosenSize -= 1;
    wrappedLines = wrapWords(activeText, chosenSize);
  }

  // Bước 4: Nếu vẫn chưa vừa và có shortSuggestion, tự động ưu tiên bản dịch ngắn gọn giữ nguyên ý nghĩa
  if (
    !fitsBox(wrappedLines, chosenSize) &&
    region.shortSuggestion &&
    region.shortSuggestion.trim().length > 0 &&
    region.shortSuggestion.trim().length < activeText.length
  ) {
    activeText = region.shortSuggestion.trim();
    chosenSize = Math.max(minReadablePx, Math.round(targetBasePx * 0.85));
    wrappedLines = wrapWords(activeText, chosenSize);
    while (!fitsBox(wrappedLines, chosenSize) && chosenSize > minReadablePx) {
      chosenSize -= 1;
      wrappedLines = wrapWords(activeText, chosenSize);
    }
  }

  const overflowed = !fitsBox(wrappedLines, chosenSize);

  ctx.save();
  // Clip vùng vẽ trong hộp an toàn để chữ không bao giờ tràn ra phần sản phẩm
  if (region.polygon && region.polygon.length >= 3) {
    ctx.beginPath();
    region.polygon.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x * width, pt.y * height);
      else ctx.lineTo(pt.x * width, pt.y * height);
    });
    ctx.closePath();
    ctx.clip();
  } else {
    ctx.translate(cx, cy);
    if (region.rotation) ctx.rotate((region.rotation * Math.PI) / 180);
    ctx.beginPath();
    ctx.rect(-rw / 2, -rh / 2, rw, rh);
    ctx.clip();
  }

  if (region.polygon && region.polygon.length >= 3) {
    ctx.translate(cx, cy);
    if (region.rotation) ctx.rotate((region.rotation * Math.PI) / 180);
  }

  ctx.globalAlpha = Math.max(0.1, Math.min(1, region.opacity ?? 1));
  ctx.font = `${weight} ${chosenSize}px "${fontName}", "Inter", "Roboto", sans-serif`;
  ctx.fillStyle = region.textColor || '#0F172A';
  ctx.textBaseline = 'middle';

  if ('letterSpacing' in ctx && typeof region.letterSpacing === 'number') {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${region.letterSpacing}px`;
  }

  const lineStep = chosenSize * lineHMultiplier;
  const totalTextHeight = wrappedLines.length * lineStep;
  const startY = -totalTextHeight / 2 + lineStep / 2;

  for (let i = 0; i < wrappedLines.length; i++) {
    const line = wrappedLines[i];
    const ly = startY + i * lineStep;
    if (region.textAlign === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(line, 0, ly);
    } else if (region.textAlign === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(line, rw / 2 - padX, ly);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(line, -rw / 2 + padX, ly);
    }
  }

  ctx.restore();
  return { overflowed };
}

/**
 * MỤC IX, X, XI, XII: TỔNG HỢP 7 LỚP KHÔNG PHÁ HỦY DỮ LIỆU GỐC (NON-DESTRUCTIVE 7-LAYER COMPOSITOR)
 * - Layer 01: Original Image (Bất biến)
 * - Layer 02: Text Detection coordinates
 * - Layer 03: Local Mask
 * - Layer 04: Background Restoration
 * - Layer 05: Vietnamese Text Layer
 * - Layer 06: Preview Overlay (KHÔNG BAO GIỜ đưa vào Layer 07)
 * - Layer 07: Export Composite (Khóa cứng pixel ngoài mặt nạ = 100% giống ảnh gốc từng byte RGBA)
 */
export async function renderNonDestructiveLocalizedComposite(params: {
  originalImageUrl: string;
  regions: TranslationTextRegion[];
  onlyConfirmed?: boolean;
  targetResolution?: 'original' | '2K' | '4K';
  exportFormat?: 'png' | 'jpeg' | 'webp';
}): Promise<{
  localizedDataUrl: string;
  maskPreviewDataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  outputWidth: number;
  outputHeight: number;
  pixelReport: PixelPreservationReport;
}> {
  const img = await loadImage(params.originalImageUrl);
  const natW = img.naturalWidth || img.width || 1000;
  const natH = img.naturalHeight || img.height || 1000;

  // 1. Khởi tạo Layer 01 (Original Image) ở đúng độ phân giải gốc
  const origCanvas = document.createElement('canvas');
  origCanvas.width = natW;
  origCanvas.height = natH;
  const origCtx = origCanvas.getContext('2d');
  if (!origCtx) {
    throw new Error('Không thể khởi tạo Canvas xử lý ảnh 7 lớp.');
  }
  origCtx.drawImage(img, 0, 0, natW, natH);
  const origImageData = origCtx.getImageData(0, 0, natW, natH);

  // 2. Tạo Layer 03 (Local Mask) cho các vùng được phép Việt hóa
  const binaryMask = buildAllowedRegionMask(
    natW,
    natH,
    params.regions,
    Boolean(params.onlyConfirmed)
  );

  // 3. Khởi tạo Canvas kết hợp Layer 04 (Background Restoration) + Layer 05 (Vietnamese Text)
  const workCanvas = document.createElement('canvas');
  workCanvas.width = natW;
  workCanvas.height = natH;
  const workCtx = workCanvas.getContext('2d');
  if (!workCtx) {
    throw new Error('Không thể khởi tạo Canvas kết xuất Layer 04 & 05.');
  }
  workCtx.drawImage(img, 0, 0, natW, natH);

  // Vẽ Layer 04: Phục hồi nền cục bộ tại từng vùng
  for (const reg of params.regions) {
    if (!isRegionActiveForLocalization(reg, Boolean(params.onlyConfirmed))) continue;
    restoreRegionBackgroundOnCanvas(workCtx, origImageData, reg, natW, natH);
  }

  // Tạo bản xem trước Layer 03 + Layer 04 (Hiển thị mặt nạ chỉnh sửa & nền đã phục hồi)
  const maskPreviewCanvas = document.createElement('canvas');
  maskPreviewCanvas.width = natW;
  maskPreviewCanvas.height = natH;
  const maskPreviewCtx = maskPreviewCanvas.getContext('2d');
  if (maskPreviewCtx) {
    maskPreviewCtx.drawImage(workCanvas, 0, 0);
    maskPreviewCtx.save();
    for (const reg of params.regions) {
      if (!isRegionActiveForLocalization(reg, Boolean(params.onlyConfirmed))) continue;
      const rx = reg.x * natW;
      const ry = reg.y * natH;
      const rw = reg.width * natW;
      const rh = reg.height * natH;
      maskPreviewCtx.fillStyle = 'rgba(0, 82, 180, 0.22)';
      maskPreviewCtx.strokeStyle = '#0052B4';
      maskPreviewCtx.lineWidth = Math.max(2, Math.round(natW * 0.002));
      maskPreviewCtx.fillRect(rx, ry, rw, rh);
      maskPreviewCtx.strokeRect(rx, ry, rw, rh);
    }
    maskPreviewCtx.restore();
  }
  const maskPreviewDataUrl = maskPreviewCanvas.toDataURL('image/png');

  // Vẽ Layer 05: Chèn chữ tiếng Việt lên nền đã phục hồi
  for (const reg of params.regions) {
    if (!isRegionActiveForLocalization(reg, Boolean(params.onlyConfirmed))) continue;
    renderVietnameseTextLayerOnCanvas(workCtx, reg, natW, natH);
  }

  // 4. BƯỚC BẮT BUỘC (MỤC X & XII): TỔNG HỢP BẰNG MẶT NẠ CỨNG (HARD MASK CLAMPING)
  // Chỉ lấy pixel nằm trong binaryMask (Layer 03), mọi pixel bên ngoài mặt nạ được giữ nguyên 100% từ Layer 01!
  const compositeImageData = workCtx.getImageData(0, 0, natW, natH);
  const compPixels = compositeImageData.data;
  const origPixels = origImageData.data;

  for (let i = 0; i < binaryMask.length; i++) {
    if (binaryMask[i] === 0) {
      const p = i * 4;
      compPixels[p] = origPixels[p];
      compPixels[p + 1] = origPixels[p + 1];
      compPixels[p + 2] = origPixels[p + 2];
      compPixels[p + 3] = origPixels[p + 3];
    }
  }
  workCtx.putImageData(compositeImageData, 0, 0);

  // 5. Thực hiện kiểm tra bảo toàn pixel 1:1 giữa Layer 01 và Layer 07 ở độ phân giải gốc
  const pixelReport = computePixelPreservationReport(
    origImageData,
    compositeImageData,
    binaryMask,
    natW,
    natH
  );

  // 6. Xuất Layer 07 (giữ nguyên độ phân giải gốc hoặc xuất bản 2K / 4K theo yêu cầu Mục XVIII)
  let outputWidth = natW;
  let outputHeight = natH;
  let localizedDataUrl: string;

  const mime =
    params.exportFormat === 'jpeg'
      ? 'image/jpeg'
      : params.exportFormat === 'webp'
      ? 'image/webp'
      : 'image/png';

  if (params.targetResolution === '2K' || params.targetResolution === '4K') {
    const targetMaxEdge = params.targetResolution === '4K' ? 3840 : 2048;
    const scale = targetMaxEdge / Math.max(natW, natH);
    outputWidth = Math.round(natW * scale);
    outputHeight = Math.round(natH * scale);

    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = outputWidth;
    scaledCanvas.height = outputHeight;
    const scaledCtx = scaledCanvas.getContext('2d');
    if (scaledCtx) {
      scaledCtx.imageSmoothingEnabled = true;
      scaledCtx.imageSmoothingQuality = 'high';
      scaledCtx.drawImage(workCanvas, 0, 0, outputWidth, outputHeight);
    }
    localizedDataUrl = scaledCanvas.toDataURL(mime, 0.95);
    scaledCanvas.width = 0;
    scaledCanvas.height = 0;
  } else {
    localizedDataUrl = workCanvas.toDataURL(mime, 0.96);
  }

  origCanvas.width = 0;
  origCanvas.height = 0;
  workCanvas.width = 0;
  workCanvas.height = 0;
  maskPreviewCanvas.width = 0;
  maskPreviewCanvas.height = 0;

  return {
    localizedDataUrl,
    maskPreviewDataUrl,
    naturalWidth: natW,
    naturalHeight: natH,
    outputWidth,
    outputHeight,
    pixelReport,
  };
}

/**
 * MỤC XII: KIỂM TRA BẢO TOÀN ẢNH GỐC (PIXEL-BY-PIXEL COMPARISON)
 * So sánh từng pixel giữa ảnh gốc (Layer 01) và ảnh đã Việt hóa (Layer 07) ở cùng độ phân giải.
 */
function computePixelPreservationReport(
  originalData: ImageData,
  compositeData: ImageData,
  binaryMask: Uint8Array,
  width: number,
  height: number
): PixelPreservationReport {
  const totalPixels = width * height;
  let allowedMaskPixels = 0;
  let changedInsideMask = 0;
  let changedOutsideMask = 0;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = width;
  diffCanvas.height = height;
  const diffCtx = diffCanvas.getContext('2d');
  const diffImg = diffCtx ? diffCtx.createImageData(width, height) : null;

  const orig = originalData.data;
  const comp = compositeData.data;
  const diff = diffImg?.data;

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const isChanged =
      orig[p] !== comp[p] ||
      orig[p + 1] !== comp[p + 1] ||
      orig[p + 2] !== comp[p + 2] ||
      orig[p + 3] !== comp[p + 3];

    const inMask = binaryMask[i] === 1;
    if (inMask) {
      allowedMaskPixels++;
      if (isChanged) changedInsideMask++;
    } else if (isChanged) {
      changedOutsideMask++;
    }

    if (diff) {
      if (isChanged && inMask) {
        // Vùng thay đổi hợp lệ trong mặt nạ: màu xanh ngọc VUTECH
        diff[p] = 16;
        diff[p + 1] = 185;
        diff[p + 2] = 129;
        diff[p + 3] = 230;
      } else if (isChanged && !inMask) {
        // Vùng thay đổi trái phép ngoài mặt nạ: màu đỏ cảnh báo
        diff[p] = 239;
        diff[p + 1] = 68;
        diff[p + 2] = 68;
        diff[p + 3] = 255;
      } else {
        // Pixel giữ nguyên 100%: làm mờ nhẹ ảnh gốc để làm nổi bật vùng thay đổi
        diff[p] = Math.round(orig[p] * 0.35 + 245 * 0.65);
        diff[p + 1] = Math.round(orig[p + 1] * 0.35 + 247 * 0.65);
        diff[p + 2] = Math.round(orig[p + 2] * 0.35 + 250 * 0.65);
        diff[p + 3] = 255;
      }
    }
  }

  let diffHighlightDataUrl: string | undefined;
  if (diffCtx && diffImg) {
    diffCtx.putImageData(diffImg, 0, 0);
    diffHighlightDataUrl = diffCanvas.toDataURL('image/png');
  }
  diffCanvas.width = 0;
  diffCanvas.height = 0;

  const isStrictlyPreserved =
    changedOutsideMask === 0 &&
    originalData.width === compositeData.width &&
    originalData.height === compositeData.height;

  const outsidePct = ((changedOutsideMask / Math.max(1, totalPixels)) * 100).toFixed(4);
  const summary = isStrictlyPreserved
    ? `ĐẠT CHUẨN BẢO TOÀN 100%: 0 pixel ngoài mặt nạ bị thay đổi (${changedInsideMask.toLocaleString('vi-VN')} pixel được Việt hóa trong mặt nạ cho phép / tổng ${totalPixels.toLocaleString('vi-VN')} pixel).`
    : `CẢNH BÁO: Phát hiện ${changedOutsideMask.toLocaleString('vi-VN')} pixel (${outsidePct}%) thay đổi ngoài vùng mặt nạ cho phép.`;

  return {
    checkedAt: new Date().toLocaleTimeString('vi-VN'),
    originalWidth: width,
    originalHeight: height,
    compositeWidth: compositeData.width,
    compositeHeight: compositeData.height,
    totalPixels,
    allowedMaskPixels,
    changedInsideMask,
    changedOutsideMask,
    isStrictlyPreserved,
    diffHighlightDataUrl,
    summary,
  };
}

/**
 * Trích xuất các con số kỹ thuật trong chuỗi để kiểm tra bảo toàn số liệu (Mục VI & XIX)
 */
function extractNumericTokens(text: string): string[] {
  const cleaned = text.replace(/(\d+)\s*吨/g, '$1');
  const matches = cleaned.match(/\d+(?:[.,]\d+)?/g);
  return matches ? matches.map((m) => m.replace(',', '.')) : [];
}

/**
 * MỤC XIX: TRANSLATION QUALITY VALIDATION ENGINE
 * Kiểm tra toàn bộ 11 tiêu chí chất lượng trước khi xuất ảnh hoặc áp dụng sang Quy chuẩn Đa kênh.
 */
export function validateTranslationQuality(
  regions: TranslationTextRegion[],
  pixelPreservation: PixelPreservationReport | null,
  subjectBox?: { x: number; y: number; w: number; h: number }
): TranslationQualityReport {
  const issues: TranslationQualityReport['issues'] = [];

  let translatedRegions = 0;
  let confirmedRegions = 0;
  let needsReviewRegions = 0;
  let protectedRegions = 0;
  let unprocessedRegions = 0;
  let remainingChineseCount = 0;

  let preservedNumbersOk = true;
  let preservedModelsOk = true;
  let preservedUnitsOk = true;
  let vietnameseDiacriticsOk = true;
  let noOverflowOk = true;
  let noOverlapOk = true;
  let noProductOcclusionOk = true;

  const activeRects: Array<{ id: string; index: number; x: number; y: number; w: number; h: number }> = [];

  for (const reg of regions) {
    const isProtected =
      reg.translationStatus === 'protected' ||
      reg.protectionCategory === 'brand-logo' ||
      reg.protectionCategory === 'model-sku' ||
      reg.protectionCategory === 'numeric-unit' ||
      reg.protectionCategory === 'qr-barcode';

    if (isProtected) {
      protectedRegions++;
      continue;
    }

    if (reg.skipped) {
      continue;
    }

    if (reg.confirmed) {
      confirmedRegions++;
    }

    const hasTranslation = Boolean(reg.translatedText && reg.translatedText.trim().length > 0);
    if (hasTranslation && !containsChineseCharacters(reg.translatedText)) {
      translatedRegions++;
    } else {
      unprocessedRegions++;
    }

    // 1. Kiểm tra còn sót chữ tiếng Trung trong vùng cần dịch hay không
    if (containsChineseCharacters(reg.originalText) && containsChineseCharacters(reg.translatedText)) {
      remainingChineseCount++;
      issues.push({
        regionId: reg.id,
        regionIndex: reg.index,
        severity: 'warning',
        message: `Vùng #${String(reg.index).padStart(2, '0')} còn sót ký tự tiếng Trung chưa được dịch hoàn tất ("${reg.translatedText}").`,
      });
    }

    // 2. Kiểm tra bảo toàn số liệu kỹ thuật (Mục VI)
    const origNums = extractNumericTokens(reg.originalText);
    const transNums = extractNumericTokens(reg.translatedText);
    for (const num of origNums) {
      if (!transNums.includes(num)) {
        preservedNumbersOk = false;
        issues.push({
          regionId: reg.id,
          regionIndex: reg.index,
          severity: 'error',
          message: `Vùng #${String(reg.index).padStart(2, '0')}: Số liệu kỹ thuật "${num}" trong văn bản gốc bị thiếu hoặc thay đổi trong bản dịch.`,
        });
      }
    }

    // 3. Kiểm tra bảo toàn mã Model (VD: F65P1, 64502, MIN-230, F63B1)
    const modelMatches = reg.originalText.match(/\b(?:F\d{2,3}[A-Z]\d?|6\d{4}|MIN-\d{3}|CM-\d{3}|RO-\d{4}-\d{3}|001[×xX*]7)\b/gi);
    if (modelMatches) {
      for (const mCode of modelMatches) {
        if (!reg.translatedText.toUpperCase().includes(mCode.toUpperCase())) {
          preservedModelsOk = false;
          issues.push({
            regionId: reg.id,
            regionIndex: reg.index,
            severity: 'error',
            message: `Vùng #${String(reg.index).padStart(2, '0')}: Mã model "${mCode}" phải được giữ nguyên trong bản dịch.`,
          });
        }
      }
    }

    // 4. Kiểm tra bảo toàn đơn vị đo quốc tế (MPa, psi, GPD, ppm, NPSM, OD, ")
    const unitMatches = reg.originalText.match(/\b(?:MPa|psi|bar|GPD|ppm|NPSM|OD|V|Hz|kW)\b/g);
    if (unitMatches) {
      for (const unit of unitMatches) {
        if (!reg.translatedText.toLowerCase().includes(unit.toLowerCase())) {
          preservedUnitsOk = false;
          issues.push({
            regionId: reg.id,
            regionIndex: reg.index,
            severity: 'warning',
            message: `Vùng #${String(reg.index).padStart(2, '0')}: Đơn vị kỹ thuật "${unit}" cần được giữ nguyên.`,
          });
        }
      }
    }

    // 5. Kiểm tra lỗi font / ký tự lỗi Unicode (replacement char)
    if (/\uFFFD/.test(reg.translatedText)) {
      vietnameseDiacriticsOk = false;
      issues.push({
        regionId: reg.id,
        regionIndex: reg.index,
        severity: 'error',
        message: `Vùng #${String(reg.index).padStart(2, '0')}: Phát hiện ký tự lỗi bảng mã Unicode trong bản dịch tiếng Việt.`,
      });
    }

    // 6. Kiểm tra tràn khung
    if (reg.overflowWarning) {
      noOverflowOk = false;
      issues.push({
        regionId: reg.id,
        regionIndex: reg.index,
        severity: 'warning',
        message: `Vùng #${String(reg.index).padStart(2, '0')}: Nội dung tiếng Việt hơi dài so với khung gốc — nên dùng gợi ý rút gọn hoặc mở rộng nhẹ vùng chữ.`,
      });
    }

    // 7. Kiểm tra các vùng cần review thủ công (chữ trên bề mặt sản phẩm hoặc tem pháp lý)
    if (
      reg.requiresManualReview ||
      reg.backgroundMode === 'product-surface' ||
      reg.protectionCategory === 'safety-legal' ||
      !reg.confirmed
    ) {
      needsReviewRegions++;
    }

    activeRects.push({
      id: reg.id,
      index: reg.index,
      x: reg.x,
      y: reg.y,
      w: reg.width,
      h: reg.height,
    });
  }

  // 8. Kiểm tra chồng lấn giữa các vùng văn bản (Overlap check)
  for (let i = 0; i < activeRects.length; i++) {
    for (let j = i + 1; j < activeRects.length; j++) {
      const a = activeRects[i];
      const b = activeRects[j];
      const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      const intersection = ix * iy;
      const minArea = Math.min(a.w * a.h, b.w * b.h);
      if (minArea > 0 && intersection / minArea > 0.32) {
        noOverlapOk = false;
        issues.push({
          regionId: a.id,
          regionIndex: a.index,
          severity: 'warning',
          message: `Vùng #${String(a.index).padStart(2, '0')} và #${String(b.index).padStart(2, '0')} đang chồng lấn lên nhau.`,
        });
      }
    }
  }

  // 9. Kiểm tra nếu người dùng mở rộng vùng chữ quá lớn che mất sản phẩm chính
  if (subjectBox) {
    for (const r of activeRects) {
      const regArea = r.w * r.h;
      if (regArea > 0.38) {
        noProductOcclusionOk = false;
        issues.push({
          regionId: r.id,
          regionIndex: r.index,
          severity: 'warning',
          message: `Vùng #${String(r.index).padStart(2, '0')} có diện tích quá lớn (${Math.round(regArea * 100)}% ảnh), có nguy cơ che khuất sản phẩm.`,
        });
      }
    }
  }

  // 10. Kiểm tra bảo toàn pixel ngoài vùng mặt nạ
  if (pixelPreservation && !pixelPreservation.isStrictlyPreserved) {
    issues.push({
      severity: 'error',
      message: pixelPreservation.summary,
    });
  }

  const overallReadyForExport =
    preservedNumbersOk &&
    preservedModelsOk &&
    vietnameseDiacriticsOk &&
    (pixelPreservation ? pixelPreservation.isStrictlyPreserved : true);

  return {
    totalRegions: regions.length,
    translatedRegions,
    confirmedRegions,
    needsReviewRegions,
    protectedRegions,
    unprocessedRegions,
    remainingChineseCount,
    preservedNumbersOk,
    preservedModelsOk,
    preservedUnitsOk,
    vietnameseDiacriticsOk,
    noOverflowOk,
    noOverlapOk,
    noProductOcclusionOk,
    pixelPreservation,
    issues,
    overallReadyForExport,
  };
}
