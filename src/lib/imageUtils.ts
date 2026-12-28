export interface NormalizedImageResult {
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  width: number;
  height: number;
  avgBrightness: number;
  imageHash: string;
  qualityWarning: string | null;
}

/**
 * Normalizes an uploaded/captured image through HTML5 Canvas:
 * - Strips EXIF/GPS metadata automatically (privacy requirement from PDF p.10)
 * - Resizes to max 1024px for fast ~2s Gemini Vision upload
 * - Checks basic brightness for quality feedback (PDF p.9)
 * - Generates a compact perceptual average hash for duplicate anti-fraud detection (PDF p.10)
 */
export async function normalizeAndCheckImage(fileOrBlob: Blob): Promise<NormalizedImageResult> {
  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImage(objectUrl);
    const maxDim = 1024;
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Không thể khởi tạo bộ tiền xử lý ảnh trên trình duyệt.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // 8x8 grayscale perceptual hash + brightness check
    const tiny = document.createElement('canvas');
    tiny.width = 8;
    tiny.height = 8;
    const tCtx = tiny.getContext('2d');
    let avgBrightness = 128;
    let imageHash = '0000000000000000';

    if (tCtx) {
      tCtx.drawImage(canvas, 0, 0, 8, 8);
      const data = tCtx.getImageData(0, 0, 8, 8).data;
      const grays: number[] = [];
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        grays.push(lum);
        sum += lum;
      }
      avgBrightness = Math.round(sum / grays.length);
      let bits = '';
      for (const g of grays) {
        bits += g >= avgBrightness ? '1' : '0';
      }
      let hex = '';
      for (let i = 0; i < 64; i += 4) {
        hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
      }
      imageHash = `ph_${hex}`;
    }

    let qualityWarning: string | null = null;
    if (avgBrightness < 42) {
      qualityWarning = 'Ảnh hơi tối. Hãy di chuyển ra nơi đủ sáng để AI nhận diện chính xác hơn.';
    } else if (avgBrightness > 235) {
      qualityWarning = 'Ảnh bị lóa sáng. Tránh chụp ngược sáng hoặc bật đèn quá sát vật phẩm.';
    }

    const previewUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = previewUrl.split(',')[1] || '';

    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl,
      width: targetW,
      height: targetH,
      avgBrightness,
      imageHash,
      qualityWarning,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    img.src = src;
  });
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateRedemptionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ECO-${suffix}`;
}
