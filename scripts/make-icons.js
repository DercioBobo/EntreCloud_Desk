// Builds the app icons from icon-logo.png (run with: npm run icons).
// Runs inside Electron so it can use nativeImage — no extra image libraries needed.
//   build/icon.ico      Windows exe / installer / shortcuts (16–256 px)
//   src/assets/icon.png window & taskbar icon while running (256 px)
//   src/assets/logo.png logo on the app's own screens (256 px)
const { app, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SOURCE = path.join(root, 'icon-logo.png');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];

/** Bounding box of pixels that are not transparent and not near-white. */
function contentBox(img) {
  const { width, height } = img.getSize();
  const px = img.toBitmap(); // BGRA
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const [b, g, r, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
      if (a > 16 && !(r > 245 && g > 245 && b > 245)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** Crop to the mark and center it on a transparent square with a small margin. */
function squareMark(img, marginRatio) {
  const box = contentBox(img);
  const cropped = img.crop(box);
  const side = Math.round(Math.max(box.width, box.height) * (1 + 2 * marginRatio));
  const out = Buffer.alloc(side * side * 4); // transparent
  const src = cropped.toBitmap();
  const ox = Math.floor((side - box.width) / 2);
  const oy = Math.floor((side - box.height) / 2);
  for (let y = 0; y < box.height; y++) {
    src.copy(out, ((oy + y) * side + ox) * 4, y * box.width * 4, (y + 1) * box.width * 4);
  }
  return nativeImage.createFromBitmap(out, { width: side, height: side });
}

/** ICO file with PNG-compressed entries (supported since Windows Vista). */
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const e = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, e);
    dir.writeUInt8(size >= 256 ? 0 : size, e + 1);
    dir.writeUInt8(0, e + 2); dir.writeUInt8(0, e + 3);
    dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(data.length, e + 8); dir.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

app.whenReady().then(() => {
  const source = nativeImage.createFromPath(SOURCE);
  if (source.isEmpty()) throw new Error(`Could not read ${SOURCE}`);

  const mark = squareMark(source, 0.04); // tight: small icons need every pixel
  const pngs = SIZES.map((size) => ({ size, data: mark.resize({ width: size, height: size, quality: 'best' }).toPNG() }));

  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build', 'icon.ico'), buildIco(pngs));
  fs.writeFileSync(path.join(root, 'src', 'assets', 'icon.png'), mark.resize({ width: 256, height: 256, quality: 'best' }).toPNG());
  fs.writeFileSync(path.join(root, 'src', 'assets', 'logo.png'), mark.resize({ width: 256, height: 256, quality: 'best' }).toPNG());

  const box = contentBox(source);
  console.log(`mark found at ${box.x},${box.y} ${box.width}x${box.height} in ${source.getSize().width}x${source.getSize().height}`);
  console.log('wrote build/icon.ico (' + SIZES.join(', ') + ' px), src/assets/icon.png, src/assets/logo.png');
  app.quit();
}).catch((err) => { console.error(err); app.exit(1); });
