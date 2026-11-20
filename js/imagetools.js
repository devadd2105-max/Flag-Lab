// Image and file helpers for the stego challenges. The byte-level ones are pure so node can test them.
export function parsePng(bytes) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 8 || sig.some((v, i) => bytes[i] !== v)) throw new Error("not a PNG file");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  let p = 8, end = null;
  while (p + 12 <= bytes.length) {
    const len = dv.getUint32(p);
    const type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    const data = bytes.subarray(p + 8, p + 8 + len);
    chunks.push({ type, length: len, offset: p, data });
    p += 12 + len;
    if (type === "IEND") { end = p; break; }
  }
  return { chunks, end, trailing: end !== null && end < bytes.length ? bytes.subarray(end) : new Uint8Array(0) };
}
export function textChunks(png) {
  return png.chunks.filter((c) => c.type === "tEXt" || c.type === "iTXt").map((c) => {
    const z = c.data.indexOf(0);
    const dec = (b) => new TextDecoder("latin1").decode(b);
    return { type: c.type, key: dec(c.data.subarray(0, z)), value: dec(c.data.subarray(z + 1)) };
  });
}
export function hexDump(bytes, start = 0, len = 256) {
  const lines = [];
  for (let i = start; i < Math.min(bytes.length, start + len); i += 16) {
    const row = bytes.subarray(i, Math.min(i + 16, bytes.length));
    const hex = [...row].map((b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47, " ");
    const asc = [...row].map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ".")).join("");
    lines.push(i.toString(16).padStart(8, "0") + "  " + hex + "  " + asc);
  }
  return lines.join("\n");
}
export function printableStrings(bytes, min = 6) {
  const out = [];
  let cur = "", at = 0;
  bytes.forEach((b, i) => {
    if (b >= 32 && b < 127) { if (!cur) at = i; cur += String.fromCharCode(b); }
    else { if (cur.length >= min) out.push({ offset: at, text: cur }); cur = ""; }
  });
  if (cur.length >= min) out.push({ offset: at, text: cur });
  return out;
}
// rgba: Uint8ClampedArray from canvas. channel 0..3, returns the bytes read from the least significant bits.
export function readLsb(rgba, channel, bit = 0, maxBytes = 4096) {
  const bytes = [];
  let acc = 0, n = 0;
  for (let i = channel; i < rgba.length && bytes.length < maxBytes; i += 4) {
    acc = (acc << 1) | ((rgba[i] >> bit) & 1);
    if (++n === 8) { bytes.push(acc); acc = 0; n = 0; }
  }
  return Uint8Array.from(bytes);
}
export function lsbText(rgba, channel, bit = 0) {
  const b = readLsb(rgba, channel, bit);
  const z = b.indexOf(0);
  const slice = z < 0 ? b.subarray(0, 120) : b.subarray(0, z);
  return [...slice].map((v) => (v >= 32 && v < 127 ? String.fromCharCode(v) : "·")).join("");
}
export function bitPlane(rgba, channel, bit) {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const v = ((rgba[i + channel] >> bit) & 1) * 255;
    out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255;
  }
  return out;
}
// Stretch each colour channel between its own min and max, then apply gain around the middle.
export function enhance(rgba, gain = 1) {
  const lo = [255, 255, 255], hi = [0, 0, 0];
  for (let i = 0; i < rgba.length; i += 4) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], rgba[i + c]); hi[c] = Math.max(hi[c], rgba[i + c]); }
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const span = Math.max(1, hi[c] - lo[c]);
      out[i + c] = ((rgba[i + c] - lo[c]) / span - 0.5) * 255 * gain + 127.5;
    }
    out[i + 3] = 255;
  }
  return out;
}
