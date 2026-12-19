/**
 * Client-side thermal receipt image preprocessing using offscreen Canvas.
 * Runs 100% locally in the browser to improve OCR accuracy on low-contrast or shadowed paper photos.
 */

const MAX_OCR_WIDTH = 1800;
const THUMBNAIL_MAX_WIDTH = 420;

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image. Please try a PNG, JPG, or WebP receipt photo."));
    };
    img.src = objectUrl;
  });
}

function buildThumbnailDataUrl(img) {
  const scale = img.width > THUMBNAIL_MAX_WIDTH ? THUMBNAIL_MAX_WIDTH / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

/**
 * Applies grayscale luminance extraction + percentile contrast stretching
 * to make faded thermal ink pop cleanly against paper background.
 */
function applyThermalHighContrast(ctx, width, height) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const pixelCount = width * height;
  const luminance = new Uint8ClampedArray(pixelCount);
  const histogram = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const l = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    luminance[p] = l;
    histogram[l] += 1;
  }

  // Find 2nd and 95th percentile bounds to ignore isolated dust/shadows
  const lowTarget = Math.floor(pixelCount * 0.02);
  const highTarget = Math.floor(pixelCount * 0.95);
  let cumulative = 0;
  let blackPoint = 0;
  let whitePoint = 255;

  for (let level = 0; level < 256; level += 1) {
    cumulative += histogram[level];
    if (cumulative >= lowTarget) {
      blackPoint = level;
      break;
    }
  }

  cumulative = 0;
  for (let level = 0; level < 256; level += 1) {
    cumulative += histogram[level];
    if (cumulative >= highTarget) {
      whitePoint = level;
      break;
    }
  }

  const span = Math.max(24, whitePoint - blackPoint);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    let normalized = ((luminance[p] - blackPoint) * 255) / span;
    if (normalized < 0) normalized = 0;
    if (normalized > 255) normalized = 255;

    // Subtle S-curve contrast boost around mid-tones while preserving anti-aliased glyph edges
    const ratio = normalized / 255;
    const boosted =
      ratio < 0.55
        ? Math.max(0, Math.round(Math.pow(ratio / 0.55, 1.35) * 140))
        : Math.min(255, Math.round(140 + Math.pow((ratio - 0.55) / 0.45, 0.72) * 115));

    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Prepares a receipt image File/Blob for Tesseract OCR and UI preview.
 * @param {Blob|File} file
 * @param {{ highContrast?: boolean }} [options]
 * @returns {Promise<{ ocrDataUrl: string, thumbnailUrl: string, width: number, height: number }>}
 */
export async function preprocessReceiptImage(file, { highContrast = true } = {}) {
  if (!file || !(file instanceof Blob)) {
    throw new Error("Please select or paste a valid image file.");
  }

  const img = await loadImageFromFile(file);
  const scale = img.width > MAX_OCR_WIDTH ? MAX_OCR_WIDTH / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: highContrast });

  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable in this browser.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  if (highContrast) {
    applyThermalHighContrast(ctx, width, height);
  }

  const thumbnailUrl = buildThumbnailDataUrl(img);
  const ocrDataUrl = canvas.toDataURL("image/png");

  return {
    ocrDataUrl,
    thumbnailUrl,
    width,
    height,
  };
}
