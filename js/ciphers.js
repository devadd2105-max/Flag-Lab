// Pure cipher helpers. No DOM, so they can be unit tested with node.
const A = 65, a = 97;

export function caesar(text, shift) {
  const s = ((shift % 26) + 26) % 26;
  return [...text].map((ch) => {
    const c = ch.charCodeAt(0);
    if (c >= A && c <= A + 25) return String.fromCharCode(((c - A + s) % 26) + A);
    if (c >= a && c <= a + 25) return String.fromCharCode(((c - a + s) % 26) + a);
    return ch;
  }).join("");
}
export const rot13 = (t) => caesar(t, 13);

export function vigenere(text, key, decrypt = true) {
  const k = key.toUpperCase().replace(/[^A-Z]/g, "");
  if (!k) return text;
  let i = 0;
  return [...text].map((ch) => {
    const c = ch.charCodeAt(0), up = c >= A && c <= A + 25, lo = c >= a && c <= a + 25;
    if (!up && !lo) return ch;
    const sh = k.charCodeAt(i++ % k.length) - A, base = up ? A : a;
    return String.fromCharCode((((c - base + (decrypt ? -sh : sh)) % 26) + 26) % 26 + base);
  }).join("");
}

export const toHex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
export function fromHex(h) {
  const clean = h.replace(/[^0-9a-fA-F]/g, "");
  if (clean.length % 2) throw new Error("odd number of hex digits");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}
export const bytesToText = (b) => new TextDecoder("utf-8", { fatal: false }).decode(b);
export const fromHexText = (h) => bytesToText(fromHex(h));
export const toB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
export function fromB64(s) {
  const bin = atob(s.replace(/\s+/g, ""));
  return bytesToText(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
export const toBinary = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(2).padStart(8, "0")).join(" ");
export function fromBinary(s) {
  const bits = s.replace(/[^01]/g, "");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.substr(i, 8), 2));
  return bytesToText(Uint8Array.from(out));
}

export function xorBytes(bytes, key) { return bytes.map((b) => b ^ key); }
export function xorHexBruteForce(hex) {
  const bytes = fromHex(hex), res = [];
  for (let k = 0; k < 256; k++) {
    const out = Uint8Array.from(bytes, (b) => b ^ k);
    const text = bytesToText(out);
    // readability: share of bytes that are common English letters, spaces or the characters flags use
    const common = "etaoinshrdlu _{}.,";
    let score = 0;
    for (const b of out) { if (b >= 32 && b < 127 && common.includes(String.fromCharCode(b).toLowerCase())) score += 1; else if (b < 32 || b > 126) score -= 3; }
    res.push({ key: k, text, score: score / out.length });
  }
  return res.sort((x, y) => y.score - x.score);
}

function railPattern(n, rails) {
  const idx = [];
  let r = 0, d = 1;
  for (let i = 0; i < n; i++) {
    idx.push(r);
    if (rails > 1) { if (r === 0) d = 1; else if (r === rails - 1) d = -1; r += d; }
  }
  return idx;
}
export function railEncode(text, rails) {
  const pat = railPattern(text.length, rails), rows = Array.from({ length: rails }, () => []);
  [...text].forEach((ch, i) => rows[pat[i]].push(ch));
  return rows.flat().join("");
}
export function railDecode(text, rails) {
  const n = text.length, pat = railPattern(n, rails), order = [];
  for (let r = 0; r < rails; r++) for (let i = 0; i < n; i++) if (pat[i] === r) order.push(i);
  const out = new Array(n);
  [...text].forEach((ch, k) => { out[order[k]] = ch; });
  return out.join("");
}

export function letterFrequency(text) {
  const counts = {};
  for (const ch of text.toLowerCase()) if (ch >= "a" && ch <= "z") counts[ch] = (counts[ch] || 0) + 1;
  return Object.entries(counts).sort((x, y) => y[1] - x[1]);
}
// map: cipher letter -> plain letter (both lowercase). Unmapped letters stay as UPPERCASE so progress is visible.
export function applySubstitution(text, map) {
  return [...text].map((ch) => {
    const lo = ch.toLowerCase();
    if (lo < "a" || lo > "z") return ch;
    return map[lo] ? map[lo] : ch.toUpperCase();
  }).join("");
}

export async function sha256Hex(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const normaliseFlag = (f) => f.trim().toLowerCase();
export const checkFlag = async (input, hash) => (await sha256Hex(normaliseFlag(input))) === hash;

// ---- Atbash: A<->Z, B<->Y ...
export function atbash(text) {
  return [...text].map((ch) => {
    if (!/[a-z]/i.test(ch) || ch.charCodeAt(0) > 127) return ch;
    const b = ch === ch.toUpperCase() ? 65 : 97;
    return String.fromCharCode(b + 25 - (ch.charCodeAt(0) - b));
  }).join("");
}

// ---- Morse (letters and digits). Letters are separated by spaces, words by " / " or a wider gap.
export const MORSE = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..", 0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----." };
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
export const morseEncode = (t) => t.toLowerCase().split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => MORSE[c] || "").filter(Boolean).join(" ")).join(" / ");
export function morseDecode(m) {
  const norm = m.replace(/[\u2022\u00b7]/g, ".").replace(/[\u2013\u2014_]/g, "-");
  return norm.trim().split(/\s*\/\s*|\s{3,}/).map((w) => w.trim().split(/\s+/).map((c) => MORSE_REV[c] ?? "?").join("")).join(" ");
}

// ---- Affine: E(x) = a*x + b (mod 26)
export const AFFINE_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];
export function affineEncode(text, a, b) {
  return [...text].map((ch) => {
    if (!/[a-z]/i.test(ch)) return ch;
    const base = ch === ch.toUpperCase() ? 65 : 97;
    return String.fromCharCode(base + ((a * (ch.charCodeAt(0) - base) + b) % 26));
  }).join("");
}
export function affineDecode(text, a, b) {
  const inv = AFFINE_A.find((i) => (a * i) % 26 === 1);
  return [...text].map((ch) => {
    if (!/[a-z]/i.test(ch)) return ch;
    const base = ch === ch.toUpperCase() ? 65 : 97;
    return String.fromCharCode(base + ((inv * ((ch.charCodeAt(0) - base) - b + 26 * 26)) % 26));
  }).join("");
}
const readable = (t) => { let n = 0; for (const ch of t.toLowerCase()) if ("etaoinshr ".includes(ch)) n++; return n / Math.max(1, t.length); };
export function affineBruteForce(text) {
  const rows = [];
  for (const a of AFFINE_A) for (let b = 0; b < 26; b++) { const t = affineDecode(text, a, b); rows.push({ a, b, text: t, score: readable(t) }); }
  return rows.sort((x, y) => y.score - x.score);
}
