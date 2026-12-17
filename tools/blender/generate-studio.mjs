// Original equirectangular HDR softboxes; deterministic, no external asset license.
import { mkdir, writeFile } from 'node:fs/promises'
const width = 512, height = 256
const pixels = Buffer.alloc(width * height * 4)
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const u = x / width, v = y / height
  let value = v < 0.5 ? 0.45 : 0.12
  if ((u > 0.10 && u < 0.32 && v > 0.16 && v < 0.29) || (u > 0.65 && u < 0.85 && v > 0.2 && v < 0.37)) value = 8
  if (v < 0.1) value = 1.8
  const exponent = Math.floor(Math.log2(value)) + 1
  const mantissa = Math.round(value / 2 ** exponent * 256)
  const i = (y * width + x) * 4
  pixels[i] = mantissa; pixels[i + 1] = mantissa; pixels[i + 2] = mantissa; pixels[i + 3] = exponent + 128
}
const dir = new URL('../../public/environments/', import.meta.url)
await mkdir(dir, { recursive: true })
await writeFile(new URL('studio.hdr', dir), Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`), pixels]))
