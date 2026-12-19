/**
 * Lazy-loaded on-device Tesseract.js OCR engine manager.
 * Dynamically imports "tesseract.js" only when the user actually triggers a photo scan
 * so the main Vite application bundle remains fast and lightweight.
 */

let cachedWorker = null;
let workerInitPromise = null;
let activeProgressHandler = null;
let activeJobToken = 0;

function formatStatusLabel(status) {
  switch (status) {
    case "loading tesseract core":
    case "initializing tesseract":
      return "Loading OCR Engine";
    case "loading language traineddata":
    case "initializing api":
      return "Preparing Receipt Language";
    case "recognizing text":
      return "Reading Receipt";
    default:
      return status || "Processing";
  }
}

async function getOrCreateWorker() {
  if (cachedWorker) return cachedWorker;
  if (workerInitPromise) return workerInitPromise;

  workerInitPromise = (async () => {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (msg) => {
        if (typeof activeProgressHandler === "function" && msg) {
          activeProgressHandler({
            status: msg.status || "processing",
            label: formatStatusLabel(msg.status),
            progress: typeof msg.progress === "number" ? Math.min(1, Math.max(0, msg.progress)) : 0,
          });
        }
      },
    });

    await worker.setParameters({
      preserve_interword_spaces: "1",
    });

    cachedWorker = worker;
    workerInitPromise = null;
    return worker;
  })().catch((err) => {
    workerInitPromise = null;
    cachedWorker = null;
    throw err;
  });

  return workerInitPromise;
}

/**
 * Runs on-device OCR on a preprocessed receipt image data URL or Blob.
 * @param {string|Blob} imageSource
 * @param {{ onProgress?: (info: { status: string, label: string, progress: number }) => void, signal?: AbortSignal }} [options]
 * @returns {Promise<{ text: string, confidence: number }>}
 */
export async function recognizeReceiptImage(imageSource, { onProgress, signal } = {}) {
  if (signal?.aborted) {
    throw new DOMException("Receipt scan cancelled.", "AbortError");
  }

  const jobToken = ++activeJobToken;
  activeProgressHandler = onProgress || null;

  const abortListener = () => {
    if (activeJobToken === jobToken) {
      terminateOcrWorker();
    }
  };
  signal?.addEventListener("abort", abortListener, { once: true });

  try {
    onProgress?.({
      status: "loading tesseract core",
      label: "Loading OCR Engine",
      progress: 0.05,
    });

    const worker = await getOrCreateWorker();

    if (signal?.aborted || activeJobToken !== jobToken) {
      throw new DOMException("Receipt scan cancelled.", "AbortError");
    }

    const result = await worker.recognize(imageSource);

    if (signal?.aborted || activeJobToken !== jobToken) {
      throw new DOMException("Receipt scan cancelled.", "AbortError");
    }

    onProgress?.({
      status: "parsing",
      label: "Parsing Items",
      progress: 1,
    });

    return {
      text: result?.data?.text || "",
      confidence: typeof result?.data?.confidence === "number" ? result.data.confidence : 0,
    };
  } finally {
    signal?.removeEventListener("abort", abortListener);
    if (activeJobToken === jobToken) {
      activeProgressHandler = null;
    }
  }
}

/**
 * Terminates any active or cached Tesseract worker cleanly (e.g. on cancel or unmount).
 */
export async function terminateOcrWorker() {
  activeJobToken += 1;
  activeProgressHandler = null;
  const worker = cachedWorker;
  cachedWorker = null;
  workerInitPromise = null;
  if (worker) {
    try {
      await worker.terminate();
    } catch {
      // Ignore worker termination errors when cancelling mid-initialization
    }
  }
}
