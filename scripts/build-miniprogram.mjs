import { cp, mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const sourceRoot = fileURLToPath(new URL("../apps/miniprogram/src/", import.meta.url));
const outputRoot = fileURLToPath(new URL("../apps/miniprogram/dist/", import.meta.url));
const staticExtensions = new Set([".json", ".wxml", ".wxss"]);

const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) === 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

async function generateMarkerIcon() {
  const width = 32;
  const height = 40;
  const scanlines = Buffer.alloc((width * 4 + 1) * height);

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (width * 4 + 1);
    scanlines[rowOffset] = 0;
    for (let x = 0; x < width; x += 1) {
      const circle = (x - 16) ** 2 + (y - 14) ** 2 <= 12 ** 2;
      const triangle = y >= 20 && y <= 36 && Math.abs(x - 16) <= (36 - y) * 0.55;
      const center = (x - 16) ** 2 + (y - 14) ** 2 <= 4 ** 2;
      const pixelOffset = rowOffset + 1 + x * 4;

      if (center) {
        scanlines.set([255, 255, 255, 255], pixelOffset);
      } else if (circle || triangle) {
        scanlines.set([15, 118, 110, 255], pixelOffset);
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  const iconPath = join(outputRoot, "assets", "marker.png");
  await mkdir(dirname(iconPath), { recursive: true });
  await writeFile(iconPath, png);
}

async function copyStaticFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  await Promise.all(
    entries.map(async (entry) => {
      const source = join(directory, entry.name);
      if (entry.isDirectory()) {
        await copyStaticFiles(source);
        return;
      }
      if (!staticExtensions.has(extname(entry.name))) return;

      const destination = join(outputRoot, relative(sourceRoot, source));
      await mkdir(dirname(destination), { recursive: true });
      await cp(source, destination);
    }),
  );
}

await mkdir(outputRoot, { recursive: true });
await Promise.all([copyStaticFiles(sourceRoot), generateMarkerIcon()]);
