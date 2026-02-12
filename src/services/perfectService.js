import axios from "axios";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import dotenv from "dotenv";
dotenv.config();

const API_BASE = "https://yce-api-01.makeupar.com/s2s/v2.0";
const API_KEY = process.env.PERFECT_CORP_API_KEY;

const SKIN_CONCERNS_SD = [
  "skin_type",
  "redness",
  "acne",
  "moisture",
  "oiliness",
  "texture",
  "pore",
  "firmness",
  "dark_circle_v2",
  "wrinkle",
  "radiance",
];

const PERFECT_CORP_ERRORS = {
  error_below_min_image_size: {
    code: "IMAGE_TOO_SMALL",
    message: "Image resolution is too low. Use a photo at least 1080px wide.",
    retryable: false,
  },
  error_src_face_out_of_bound: {
    code: "FACE_OUT_OF_FRAME",
    message:
      "Your face is partially outside the frame. Center your face in the photo.",
    retryable: true,
  },
  error_src_face_too_small: {
    code: "FACE_TOO_SMALL",
    message: "Your face is too far from the camera. Take a closer selfie.",
    retryable: true,
  },
  error_no_face_detected: {
    code: "NO_FACE",
    message:
      "No face detected. Use a clear, front-facing photo with good lighting.",
    retryable: true,
  },
  error_multiple_faces: {
    code: "MULTIPLE_FACES",
    message: "Multiple faces detected. Only one person should be in the photo.",
    retryable: false,
  },
  error_large_face_angle: {
    code: "FACE_ANGLE",
    message: "Face angle is too large. Try a front-facing photo.",
    retryable: true,
  },
};

export class SkinAnalysisError extends Error {
  constructor(code, message, detail) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}

const authHeaders = () => ({
  Authorization: `Bearer ${API_KEY}`,
  "Content-Type": "application/json",
});

async function createFileEntry(imagePath) {
  const stat = fs.statSync(imagePath);
  const ext = path.extname(imagePath).slice(1).toLowerCase();
  const contentType = `image/${ext === "jpg" ? "jpeg" : ext}`;
  const fileName = path.basename(imagePath);

  const res = await axios.post(
    `${API_BASE}/file/skin-analysis`,
    {
      files: [
        {
          content_type: contentType,
          file_name: fileName,
          file_size: stat.size,
        },
      ],
    },
    { headers: authHeaders() },
  );

  const fileData = res.data.data.files[0];
  return {
    fileId: fileData.file_id,
    uploadUrl: fileData.requests[0].url,
    uploadHeaders: fileData.requests[0].headers,
  };
}

async function uploadImage(imagePath, uploadUrl, uploadHeaders) {
  const imageBuffer = fs.readFileSync(imagePath);
  await axios.put(uploadUrl, imageBuffer, {
    headers: uploadHeaders,
    maxBodyLength: Infinity,
  });
}

async function runSkinTask(fileId) {
  const res = await axios.post(
    `${API_BASE}/task/skin-analysis`,
    {
      src_file_id: fileId,
      dst_actions: SKIN_CONCERNS_SD,
      format: "json",
    },
    { headers: authHeaders() },
  );

  return res.data.data.task_id;
}

async function pollTaskResult(taskId, maxAttempts = 30, intervalMs = 2000) {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await axios.get(`${API_BASE}/task/skin-analysis/${taskId}`, {
      headers: authHeaders(),
    });

    const { task_status, error: taskError } = res.data.data;

    if (task_status === "success") return res.data.data;

    if (task_status === "error") {
      console.error(
        "[ALCHEMIST] Perfect Corp error:",
        taskError,
        "| Full data:",
        JSON.stringify(res.data.data),
      );
      const mapped = PERFECT_CORP_ERRORS[taskError];
      if (mapped) {
        const err = new SkinAnalysisError(
          mapped.code,
          mapped.message,
          taskError,
        );
        err.retryable = mapped.retryable;
        throw err;
      }
      const err = new SkinAnalysisError(
        "ANALYSIS_FAILED",
        "Skin analysis failed. Please try a different photo.",
        taskError || "unknown",
      );
      err.retryable = true;
      throw err;
    }

    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new SkinAnalysisError(
    "TIMEOUT",
    "Analysis is taking too long. Please try again.",
    "polling_timeout",
  );
}

export async function getSkinAnalysis(imagePath) {
  // Preprocess before Perfect Corp — ensure face is large enough to pass validation
  const processedPath = await preprocessForPerfectCorp(imagePath);
  const cleanup = processedPath !== imagePath;

  try {
    console.log("[ALCHEMIST] Step 1/4: Registering file with Perfect Corp...");
    const { fileId, uploadUrl, uploadHeaders } = await createFileEntry(processedPath);

    console.log("[ALCHEMIST] Step 2/4: Uploading image to pre-signed URL...");
    await uploadImage(processedPath, uploadUrl, uploadHeaders);

    console.log("[ALCHEMIST] Step 3/4: Running skin analysis task...");
    const taskId = await runSkinTask(fileId);

    console.log(`[ALCHEMIST] Step 4/4: Polling for results (task: ${taskId})...`);
    const result = await pollTaskResult(taskId);
    return result;
  } finally {
    if (cleanup) {
      try { fs.unlinkSync(processedPath); } catch (_) {}
    }
  }
}

/**
 * Preprocesses a selfie image to maximise Perfect Corp compatibility:
 *  1. Ensures minimum 1080px width (upscales if needed)
 *  2. Crops landscape images to portrait (3:4)
 *  3. Crops very tall images to zoom in on the face region (upper-center 3:4 window)
 *  4. Re-encodes as high-quality JPEG
 */
async function preprocessForPerfectCorp(imagePath) {
  const meta = await sharp(imagePath).metadata();
  const { width: w, height: h } = meta;

  let pipeline = sharp(imagePath);
  let cw = w;
  let ch = h;

  // ── Step 1: upscale if too small ──────────────────────────────────
  const MIN_WIDTH = 1080;
  if (w < MIN_WIDTH) {
    const scale = MIN_WIDTH / w;
    cw = MIN_WIDTH;
    ch = Math.round(h * scale);
    pipeline = pipeline.resize(cw, ch, { fit: 'fill' });
    console.log(`[PREPROCESS] Upscaled ${w}x${h} → ${cw}x${ch}`);
  }

  // ── Step 2: crop to portrait 3:4 so face fills the frame ─────────
  // Target aspect: 3 wide : 4 tall
  const targetAspect = 3 / 4;
  const currentAspect = cw / ch;

  if (currentAspect > targetAspect) {
    // Image is wider than portrait → crop sides, keep center
    const cropW = Math.floor(ch * targetAspect);
    const left = Math.floor((cw - cropW) / 2);
    pipeline = pipeline.extract({ left, top: 0, width: cropW, height: ch });
    console.log(`[PREPROCESS] Landscape→portrait crop: ${cw}x${ch} → ${cropW}x${ch}`);
    cw = cropW;
  } else if (currentAspect < targetAspect * 0.6) {
    // Image is much taller than portrait (9:16 selfie) — zoom into upper-center
    // Face in a selfie is typically in the top 55% of the frame
    const cropH = Math.floor(cw / targetAspect);
    const top = Math.floor(ch * 0.08); // start 8% from top to include forehead
    const clampedTop = Math.min(top, ch - cropH);
    pipeline = pipeline.extract({ left: 0, top: Math.max(0, clampedTop), width: cw, height: cropH });
    console.log(`[PREPROCESS] Tall→portrait zoom crop: ${cw}x${ch} → ${cw}x${cropH} (top=${clampedTop})`);
    ch = cropH;
  }

  // ── Step 3: final resize to exactly 1080×1440 ─────────────────────
  pipeline = pipeline.resize(1080, 1440, { fit: 'fill' });

  // ── Step 4: output as high-quality JPEG ──────────────────────────
  const outPath = imagePath + '_pc.jpg';
  await pipeline.jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toFile(outPath);
  console.log(`[PREPROCESS] Saved preprocessed image: ${outPath}`);
  return outPath;
}
