import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAW_DIR = path.resolve('raw-maps');
const OUT_DIR = path.resolve('frontend/public/maps');
const OUTPUT_SIZE = 1500;
const ALPHA_THRESHOLD = 20;
const COLOR_DIFF_THRESHOLD = 24;

if (!fs.existsSync(RAW_DIR)) fs.mkdirSync(RAW_DIR, { recursive: true });
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function detectBackground(data, width, height) {
  const insetX = Math.min(8, Math.floor(width / 8));
  const insetY = Math.min(8, Math.floor(height / 8));
  const sampleCoords = [
    [insetX, insetY],
    [width - 1 - insetX, insetY],
    [insetX, height - 1 - insetY],
    [width - 1 - insetX, height - 1 - insetY],
    [Math.floor(width / 2), insetY],
    [Math.floor(width / 2), height - 1 - insetY],
    [insetX, Math.floor(height / 2)],
    [width - 1 - insetX, Math.floor(height / 2)],
  ];

  const samples = sampleCoords.map(([x, y]) => {
    const idx = (y * width + x) * 4;
    return {
      r: data[idx],
      g: data[idx + 1],
      b: data[idx + 2],
      a: data[idx + 3],
    };
  });

  const transparentCount = samples.filter((s) => s.a < ALPHA_THRESHOLD).length;
  if (transparentCount >= Math.ceil(samples.length / 2)) {
    return { mode: 'alpha' };
  }

  return {
    mode: 'color',
    r: median(samples.map((s) => s.r)),
    g: median(samples.map((s) => s.g)),
    b: median(samples.map((s) => s.b)),
  };
}

function isForegroundPixel(data, idx, bg) {
  const a = data[idx + 3];
  if (a < ALPHA_THRESHOLD) return false;
  if (bg.mode === 'alpha') return true;

  const diff =
    Math.abs(data[idx] - bg.r) +
    Math.abs(data[idx + 1] - bg.g) +
    Math.abs(data[idx + 2] - bg.b);
  return diff > COLOR_DIFF_THRESHOLD;
}

function findLargestComponentBounds(data, width, height, bg) {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 480));
  const gw = Math.ceil(width / step);
  const gh = Math.ceil(height / step);

  const mask = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    const yStart = gy * step;
    const yEnd = Math.min(height, yStart + step);
    for (let gx = 0; gx < gw; gx++) {
      const xStart = gx * step;
      const xEnd = Math.min(width, xStart + step);

      // Mark grid cell as foreground if center or sample pixels in cell are foreground
      let hit = false;
      for (let y = yStart; y < yEnd && !hit; y += Math.max(1, Math.floor(step / 2))) {
        for (let x = xStart; x < xEnd; x += Math.max(1, Math.floor(step / 2))) {
          const idx = (y * width + x) * 4;
          if (isForegroundPixel(data, idx, bg)) {
            hit = true;
            break;
          }
        }
      }
      if (hit) mask[gy * gw + gx] = 1;
    }
  }

  const visited = new Uint8Array(gw * gh);
  const queue = new Int32Array(gw * gh);
  let bestArea = 0;
  let bestBounds = null;

  for (let i = 0; i < gw * gh; i++) {
    if (mask[i] === 0 || visited[i] === 1) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;

    let area = 0;
    let minGx = gw;
    let maxGx = 0;
    let minGy = gh;
    let maxGy = 0;

    while (head < tail) {
      const curr = queue[head++];
      const gx = curr % gw;
      const gy = (curr - gx) / gw;
      area++;

      if (gx < minGx) minGx = gx;
      if (gx > maxGx) maxGx = gx;
      if (gy < minGy) minGy = gy;
      if (gy > maxGy) maxGy = gy;

      if (gx > 0 && mask[curr - 1] && !visited[curr - 1]) {
        visited[curr - 1] = 1;
        queue[tail++] = curr - 1;
      }
      if (gx + 1 < gw && mask[curr + 1] && !visited[curr + 1]) {
        visited[curr + 1] = 1;
        queue[tail++] = curr + 1;
      }
      if (gy > 0 && mask[curr - gw] && !visited[curr - gw]) {
        visited[curr - gw] = 1;
        queue[tail++] = curr - gw;
      }
      if (gy + 1 < gh && mask[curr + gw] && !visited[curr + gw]) {
        visited[curr + gw] = 1;
        queue[tail++] = curr + gw;
      }
    }

    if (area > bestArea) {
      bestArea = area;
      bestBounds = { minGx, minGy, maxGx, maxGy };
    }
  }

  if (!bestBounds) return null;

  // Refine bounds at full 1px resolution around the detected component edges
  const approxMinX = bestBounds.minGx * step;
  const approxMaxX = Math.min(width - 1, (bestBounds.maxGx + 1) * step - 1);
  const approxMinY = bestBounds.minGy * step;
  const approxMaxY = Math.min(height - 1, (bestBounds.maxGy + 1) * step - 1);

  const ySpanStart = Math.min(height - 1, approxMinY + step);
  const ySpanEnd = Math.max(ySpanStart, approxMaxY - step);
  const xSpanStart = Math.min(width - 1, approxMinX + step);
  const xSpanEnd = Math.max(xSpanStart, approxMaxX - step);

  let minX = approxMinX;
  for (let x = Math.max(0, approxMinX - step); x <= Math.min(width - 1, approxMinX + step); x++) {
    let found = false;
    for (let y = ySpanStart; y <= ySpanEnd; y++) {
      if (isForegroundPixel(data, (y * width + x) * 4, bg)) {
        found = true;
        break;
      }
    }
    if (found) {
      minX = x;
      break;
    }
  }

  let maxX = approxMaxX;
  for (let x = Math.min(width - 1, approxMaxX + step); x >= Math.max(0, approxMaxX - step); x--) {
    let found = false;
    for (let y = ySpanStart; y <= ySpanEnd; y++) {
      if (isForegroundPixel(data, (y * width + x) * 4, bg)) {
        found = true;
        break;
      }
    }
    if (found) {
      maxX = x;
      break;
    }
  }

  let minY = approxMinY;
  for (let y = Math.max(0, approxMinY - step); y <= Math.min(height - 1, approxMinY + step); y++) {
    let found = false;
    for (let x = xSpanStart; x <= xSpanEnd; x++) {
      if (isForegroundPixel(data, (y * width + x) * 4, bg)) {
        found = true;
        break;
      }
    }
    if (found) {
      minY = y;
      break;
    }
  }

  let maxY = approxMaxY;
  for (let y = Math.min(height - 1, approxMaxY + step); y >= Math.max(0, approxMaxY - step); y--) {
    let found = false;
    for (let x = xSpanStart; x <= xSpanEnd; x++) {
      if (isForegroundPixel(data, (y * width + x) * 4, bg)) {
        found = true;
        break;
      }
    }
    if (found) {
      maxY = y;
      break;
    }
  }

  return { minX, minY, maxX, maxY };
}

async function processImage(fileName) {
  const inputPath = path.join(RAW_DIR, fileName);
  const baseName = path.parse(fileName).name;
  const outputPath = path.join(OUT_DIR, `${baseName}.webp`);

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const bg = detectBackground(data, width, height);
  const bounds = findLargestComponentBounds(data, width, height, bg);

  if (!bounds || bounds.maxX <= bounds.minX || bounds.maxY <= bounds.minY) {
    console.warn(`[건너뜀] ${fileName}: 맵 영역을 감지하지 못했습니다.`);
    return;
  }

  const boxW = bounds.maxX - bounds.minX + 1;
  const boxH = bounds.maxY - bounds.minY + 1;
  const side = Math.max(boxW, boxH);
  const cx = Math.floor((bounds.minX + bounds.maxX) / 2);
  const cy = Math.floor((bounds.minY + bounds.maxY) / 2);

  const left = Math.max(0, Math.min(width - side, cx - Math.floor(side / 2)));
  const top = Math.max(0, Math.min(height - side, cy - Math.floor(side / 2)));
  const finalSize = Math.min(side, width - left, height - top);

  await sharp(inputPath)
    .extract({ left, top, width: finalSize, height: finalSize })
    .flatten({ background: '#0a0a0a' })
    .resize(OUTPUT_SIZE, OUTPUT_SIZE)
    .webp({ quality: 90 })
    .toFile(outputPath);

  console.log(
    `[완료] ${fileName} (배경:${bg.mode}, 감지:${boxW}x${boxH} @ ${bounds.minX},${bounds.minY}) -> frontend/public/maps/${baseName}.webp (${finalSize}x${finalSize} -> ${OUTPUT_SIZE}x${OUTPUT_SIZE})`
  );
}

async function run() {
  const files = fs
    .readdirSync(RAW_DIR)
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f));

  if (files.length === 0) {
    console.log('raw-maps 폴더에 캡처 이미지를 먼저 넣어주세요. (예: worlds_edge.jpg)');
    return;
  }

  for (const file of files) {
    await processImage(file);
  }
}

run();
