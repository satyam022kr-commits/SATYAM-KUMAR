import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function createPng(width, height, drawFn) {
  // RGBA buffer
  const stride = width * 4;
  const rawData = Buffer.alloc((stride + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * (stride + 1);
    rawData[rowOffset] = 0; // Filter type None
    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    const checksum = crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(checksum, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const ihdrChunk = createChunk('IHDR', ihdr);
  const idatChunk = createChunk('IDAT', compressed);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
}

// Drawing function for Stepping Stone Academy icon
function schoolIconDrawer(isMaskable) {
  return (x, y, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = w * (isMaskable ? 0.48 : 0.46);

    // Background for maskable or transparent for normal
    if (dist > radius) {
      if (isMaskable) {
        return [15, 43, 92, 255]; // Deep navy #0f2b5c
      }
      return [0, 0, 0, 0];
    }

    // Outer gold border ring
    if (dist > radius - (w * 0.04)) {
      return [251, 191, 36, 255]; // Gold #fbbf24
    }

    // Secondary white accent line
    if (dist > radius - (w * 0.06) && dist < radius - (w * 0.05)) {
      return [255, 255, 255, 180];
    }

    // Center circular background
    // Distance normalized
    const normY = (y - (cy - radius * 0.6)) / (radius * 1.5);
    const baseR = Math.floor(11 + normY * 18);
    const baseG = Math.floor(33 + normY * 30);
    const baseB = Math.floor(75 + normY * 55);

    // Center Book & Shield motif
    const sy = y - cy;
    const sx = Math.abs(x - cx);

    // Central Torch Flame (Gold)
    if (sy >= -w * 0.28 && sy <= -w * 0.08 && sx <= w * 0.1) {
      const flameDist = Math.sqrt(sx * sx + Math.pow(sy + w * 0.18, 2));
      if (flameDist <= w * 0.09) {
        return [245, 158, 11, 255]; // Amber flame
      }
    }

    // Center Open Book (White / Gold)
    if (sy >= -w * 0.05 && sy <= w * 0.18 && sx <= w * 0.25) {
      if (sx <= w * 0.02) {
        return [15, 43, 92, 255]; // Book spine
      }
      return [255, 255, 255, 255]; // Book pages
    }

    // Lower Stepping Stones (Gold Bar)
    if (sy >= w * 0.22 && sy <= w * 0.28 && sx <= w * 0.22) {
      return [251, 191, 36, 255]; // Gold stone
    }
    if (sy >= w * 0.31 && sy <= w * 0.35 && sx <= w * 0.15) {
      return [241, 245, 249, 230]; // Silver-white foundation stone
    }

    return [Math.min(255, baseR), Math.min(255, baseG), Math.min(255, baseB), 255];
  };
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// Generate 192x192
const png192 = createPng(192, 192, schoolIconDrawer(false));
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), png192);

// Generate 512x512
const png512 = createPng(512, 512, schoolIconDrawer(false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), png512);

// Generate Maskable 512x512
const pngMaskable = createPng(512, 512, schoolIconDrawer(true));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), pngMaskable);

// Generate Apple Touch Icon 180x180
const pngApple = createPng(180, 180, schoolIconDrawer(true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), pngApple);

// Generate Favicon 48x48
const pngFavicon = createPng(48, 48, schoolIconDrawer(false));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), pngFavicon);

// Generate Android launcher & splash PNGs for Capacitor APK if android/ exists
const androidResDir = path.resolve('android/app/src/main/res');
if (fs.existsSync(androidResDir)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', iconSize: 48, fgSize: 108 },
    { dir: 'mipmap-hdpi', iconSize: 72, fgSize: 162 },
    { dir: 'mipmap-xhdpi', iconSize: 96, fgSize: 216 },
    { dir: 'mipmap-xxhdpi', iconSize: 144, fgSize: 324 },
    { dir: 'mipmap-xxxhdpi', iconSize: 192, fgSize: 432 },
  ];

  for (const m of mipmaps) {
    const targetDir = path.join(androidResDir, m.dir);
    if (fs.existsSync(targetDir)) {
      const regular = createPng(m.iconSize, m.iconSize, schoolIconDrawer(true));
      const round = createPng(m.iconSize, m.iconSize, schoolIconDrawer(false));
      const fg = createPng(m.fgSize, m.fgSize, (x, y, w, h) => {
        // Keep crest inside adaptive icon safe zone (center 66%)
        const pad = w * 0.17;
        if (x < pad || x > w - pad || y < pad || y > h - pad) {
          return [0, 0, 0, 0];
        }
        const scaledX = Math.floor(((x - pad) / (w - 2 * pad)) * w);
        const scaledY = Math.floor(((y - pad) / (h - 2 * pad)) * h);
        return schoolIconDrawer(false)(scaledX, scaledY, w, h);
      });
      fs.writeFileSync(path.join(targetDir, 'ic_launcher.png'), regular);
      fs.writeFileSync(path.join(targetDir, 'ic_launcher_round.png'), round);
      fs.writeFileSync(path.join(targetDir, 'ic_launcher_foreground.png'), fg);
    }
  }

  // Generate navy splash screen with centered school crest
  const splashDirs = fs
    .readdirSync(androidResDir)
    .filter((d) => d === 'drawable' || d.startsWith('drawable-land-') || d.startsWith('drawable-port-'));

  const splashPng = createPng(480, 480, (x, y, w, h) => {
    const crestSize = 220;
    const ox = (w - crestSize) / 2;
    const oy = (h - crestSize) / 2;
    if (x >= ox && x < ox + crestSize && y >= oy && y < oy + crestSize) {
      const [r, g, b, a] = schoolIconDrawer(false)(x - ox, y - oy, crestSize, crestSize);
      if (a > 0) return [r, g, b, a];
    }
    return [15, 43, 92, 255];
  });

  for (const sDir of splashDirs) {
    const splashPath = path.join(androidResDir, sDir, 'splash.png');
    if (fs.existsSync(splashPath)) {
      fs.writeFileSync(splashPath, splashPng);
    }
  }
  console.log('Android mipmap icons & splash screens generated successfully!');
}

console.log('All PWA & Android PNG icons generated successfully!');
