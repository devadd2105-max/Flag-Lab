import * as C from "./ciphers.js";
import { esc } from "./sim.js";

const TABS = [
  ["caesar", "Caesar"], ["vig", "Vigenère"], ["convert", "Convert"], ["xor", "XOR"], ["rail", "Rail fence"], ["affine", "Affine"], ["freq", "Frequency"],
];

// Shared tools for cipher puzzles. `input` is the text box the player edits.
export function mountWorkbench(root, initial = "") {
  root.innerHTML = `<div class="wb">
    <label class="lbl" for="wbin">Input</label>
    <textarea id="wbin" rows="3" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>
    <div class="tabs" role="tablist">${TABS.map(([k, n], i) => `<button type="button" role="tab" data-t="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>
    <div class="wbpane"></div></div>`;
  const input = root.querySelector("#wbin"), pane = root.querySelector(".wbpane");
  input.value = initial;
  let tab = "caesar", subMap = {};
  const safe = (fn) => { try { return fn(); } catch (e) { return `(${e.message})`; } };
  const out = (t) => `<pre class="wbout">${esc(t)}</pre>`;

  const views = {
    caesar() {
      const rows = Array.from({ length: 25 }, (_, i) => `<tr><th>${i + 1}</th><td>${esc(C.caesar(input.value, -(i + 1)))}</td></tr>`).join("");
      return `<p class="muted">Every possible shift, undone. Look for the row that reads like English.</p><table class="wbtable">${rows}</table>`;
    },
    vig() {
      return `<label class="lbl">Key (letters only)</label><input id="vk" value="${esc(pane.dataset.vk || "")}" spellcheck="false" autocapitalize="characters">
        <div id="vo">${out(C.vigenere(input.value, pane.dataset.vk || "", true))}</div>`;
    },
    convert() {
      const v = input.value;
      return `<p class="muted">Decode the input as each encoding. Results that look like gibberish are the wrong encoding.</p>
        <label class="lbl">From Base64</label>${out(safe(() => C.fromB64(v)))}
        <label class="lbl">From hex</label>${out(safe(() => C.fromHexText(v)))}
        <label class="lbl">From binary</label>${out(safe(() => C.fromBinary(v)))}
        <label class="lbl">From Morse (dots and dashes, / between words)</label>${out(safe(() => C.morseDecode(v)))}
        <label class="lbl">Atbash (A and Z swap, B and Y swap...)</label>${out(C.atbash(v))}
        <label class="lbl">ROT13</label>${out(C.rot13(v))}
        <label class="lbl">To Base64</label>${out(safe(() => C.toB64(v)))}
        <label class="lbl">To hex</label>${out(C.toHex(v))}`;
    },
    xor() {
      const rows = safe(() => C.xorHexBruteForce(input.value).slice(0, 8));
      if (typeof rows === "string") return `<p class="muted">Paste hex bytes into the input.</p>${out(rows)}`;
      return `<p class="muted">Every key from 0 to 255 tried. The most readable results come first.</p><table class="wbtable">${rows.map((r) =>
        `<tr><th>0x${r.key.toString(16).padStart(2, "0")}</th><td>${esc(r.text.replace(/[^\x20-\x7e]/g, "·"))}</td></tr>`).join("")}</table>`;
    },
    rail() {
      const rails = Number(pane.dataset.rails || 3);
      return `<label class="lbl">Number of rails</label><input id="rn" type="number" min="2" max="10" value="${rails}">
        <div id="ro">${out(C.railDecode(input.value, Math.max(2, Math.min(10, rails))))}</div>`;
    },
    affine() {
      const rows = C.affineBruteForce(input.value).slice(0, 6);
      return `<p class="muted">Affine ciphers use E(x) = a·x + b (mod 26). All 312 keys tried; the most English-looking come first.</p><table class="wbtable">${rows.map((r) =>
        `<tr><th>a=${r.a}, b=${r.b}</th><td>${esc(r.text)}</td></tr>`).join("")}</table>`;
    },
    freq() {
      const f = C.letterFrequency(input.value), max = f.length ? f[0][1] : 1;
      const bars = f.map(([l, n]) => `<div class="bar"><b>${l.toUpperCase()}</b><i style="width:${(n / max) * 100}%"></i><span>${n}</span></div>`).join("");
      const letters = f.map(([l]) => l);
      const map = letters.map((l) => `<label class="sub"><span>${l.toUpperCase()}</span><input data-c="${l}" maxlength="1" value="${esc(subMap[l] || "")}" autocapitalize="characters" spellcheck="false"></label>`).join("");
      return `<div class="freq">${bars}</div><label class="lbl">Guess what each letter stands for</label><div class="subs">${map}</div>
        <label class="lbl">Result (unsolved letters stay in CAPITALS)</label><div id="fo">${out(C.applySubstitution(input.value, subMap))}</div>`;
    },
  };

  function render() {
    pane.innerHTML = views[tab]();
    const vk = pane.querySelector("#vk");
    if (vk) vk.addEventListener("input", () => { pane.dataset.vk = vk.value; pane.querySelector("#vo").innerHTML = out(C.vigenere(input.value, vk.value, true)); });
    const rn = pane.querySelector("#rn");
    if (rn) rn.addEventListener("input", () => { pane.dataset.rails = rn.value; pane.querySelector("#ro").innerHTML = out(C.railDecode(input.value, Math.max(2, Math.min(10, Number(rn.value) || 3)))); });
    pane.querySelectorAll("input[data-c]").forEach((i) => i.addEventListener("input", () => {
      const v = i.value.toLowerCase().replace(/[^a-z]/g, "");
      if (v) subMap[i.dataset.c] = v; else delete subMap[i.dataset.c];
      pane.querySelector("#fo").innerHTML = out(C.applySubstitution(input.value, subMap));
    }));
  }
  root.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    tab = b.dataset.t;
    root.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
    render();
  }));
  input.addEventListener("input", render);
  render();
  return { setInput(t) { input.value = t; render(); } };
}
