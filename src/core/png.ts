const PNG_MAGIC = [137, 80, 78, 71, 13, 10, 26, 10];
const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

function writeChunk(out: Uint8Array<ArrayBuffer>, offset: number, type: string, bytes: Uint8Array): number {
  const view = new DataView(out.buffer);
  view.setUint32(offset, bytes.length);
  for (let i = 0; i < 4; i++) out[offset + 4 + i] = type.charCodeAt(i);
  out.set(bytes, offset + 8);
  let crc = 0xffffffff;
  const end = offset + 8 + bytes.length;
  for (let i = offset + 4; i < end; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ out[i]!) & 255]!;
  view.setUint32(end, (crc ^ 0xffffffff) >>> 0);
  return end + 4;
}

/** Wrap deflated 8-bit RGB scanlines in a PNG with an explicit sRGB chunk. */
export function rgbPng(width: number, height: number, deflated: Uint8Array): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8;
  header[9] = 2;
  const png = new Uint8Array(8 + 4 * 12 + header.length + 1 + deflated.length);
  png.set(PNG_MAGIC);
  let offset = writeChunk(png, 8, "IHDR", header);
  offset = writeChunk(png, offset, "sRGB", new Uint8Array([0]));
  offset = writeChunk(png, offset, "IDAT", deflated);
  writeChunk(png, offset, "IEND", new Uint8Array(0));
  return png;
}

export function rgbScanlines(width: number, height: number, rgba: Uint8ClampedArray): Uint8Array<ArrayBuffer> {
  const stride = 1 + width * 3;
  const rows = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const start = y * stride;
    rows[start] = 1; // PNG Sub filter, operating on adjacent RGB pixels.
    let prevR = 0, prevG = 0, prevB = 0;
    for (let x = 0; x < width; x++) {
      const source = (y * width + x) * 4;
      const out = start + 1 + x * 3;
      const r = rgba[source]!, g = rgba[source + 1]!, b = rgba[source + 2]!;
      rows[out] = r - prevR;
      rows[out + 1] = g - prevG;
      rows[out + 2] = b - prevB;
      prevR = r;
      prevG = g;
      prevB = b;
    }
  }
  return rows;
}
