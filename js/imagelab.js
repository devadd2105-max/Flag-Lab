import * as I from "./imagetools.js";
import { esc } from "./sim.js";

const TABS = [["meta", "Metadata"], ["hex", "Hex"], ["strings", "Strings"], ["pixels", "Bit planes"], ["lsb", "LSB reader"], ["enhance", "Enhance"]];

export async function mountImageLab(root, path) {
  root.innerHTML = `<div class="il"><p class="muted">Loading the picture…</p></div>`;
  const bytes = new Uint8Array(await (await fetch(path)).arrayBuffer());
  const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const cv = document.createElement("canvas");
  cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, cv.width, cv.height);
  const png = (() => { try { return I.parsePng(bytes); } catch { return null; } })();

  root.innerHTML = `<div class="il">
    <canvas class="ilview" width="${cv.width}" height="${cv.height}" aria-label="The picture"></canvas>
    <p class="muted">${bytes.length.toLocaleString()} bytes · ${cv.width}×${cv.height} pixels</p>
    <div class="tabs" role="tablist">${TABS.map(([k, n], i) => `<button type="button" role="tab" data-t="${k}" class="${i ? "" : "on"}">${n}</button>`).join("")}</div>
    <div class="ilpane"></div></div>`;
  const view = root.querySelector(".ilview"), vctx = view.getContext("2d"), pane = root.querySelector(".ilpane");
  const show = (rgba) => vctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), cv.width, cv.height), 0, 0);
  show(img.data);
  const state = { ch: 0, bit: 0, gain: 1 };
  const chSel = (id) => `<label class="lbl">Channel</label><select id="${id}"><option value="0">Red</option><option value="1">Green</option><option value="2">Blue</option></select>`;
  const bitSel = (id) => `<label class="lbl">Bit (0 is the least significant)</label><select id="${id}">${[0, 1, 2, 3, 4, 5, 6, 7].map((b) => `<option>${b}</option>`).join("")}</select>`;

  const views = {
    meta() {
      if (!png) return `<p class="muted">This file is not a PNG.</p>`;
      const rows = png.chunks.map((c) => `<tr><th>${esc(c.type)}</th><td>${c.length} bytes</td></tr>`).join("");
      const texts = I.textChunks(png);
      return `<p class="muted">A PNG is a list of chunks. Some store the picture, some store notes.</p><table class="wbtable">${rows}</table>
        <label class="lbl">Text notes stored in the file</label>` + (texts.length ? `<table class="wbtable">${texts.map((t) => `<tr><th>${esc(t.key)}</th><td>${esc(t.value)}</td></tr>`).join("")}</table>` : `<p class="muted">None.</p>`);
    },
    hex() {
      const tail = Math.max(0, bytes.length - 256);
      return `<label class="lbl">Start of file</label><pre class="wbout">${esc(I.hexDump(bytes, 0, 128))}</pre>
        <label class="lbl">End of file</label><pre class="wbout">${esc(I.hexDump(bytes, tail - (tail % 16), 256))}</pre>
        ${png && png.end ? `<p class="muted">The picture data ends at byte ${png.end} (after the IEND chunk). The file is ${bytes.length} bytes long.</p>` : ""}`;
    },
    strings() {
      const s = I.printableStrings(bytes, 6).slice(-40);
      return `<p class="muted">Readable text found anywhere in the file (last ${s.length} runs).</p><table class="wbtable">${s.map((r) => `<tr><th>${r.offset}</th><td>${esc(r.text)}</td></tr>`).join("")}</table>`;
    },
    pixels() {
      return `${chSel("pc")}${bitSel("pb")}<p class="muted">Shows one bit of one channel as black and white across the whole picture.</p>`;
    },
    lsb() {
      return `${chSel("lc")}${bitSel("lb")}<label class="lbl">Reads the bits left to right, top to bottom, 8 bits per character, until a zero byte.</label><pre class="wbout" id="lo"></pre>`;
    },
    enhance() {
      return `<button type="button" id="auto">Auto contrast</button> <button type="button" id="orig">Original</button>
        <label class="lbl">Gain</label><input id="gain" type="range" min="1" max="8" step="0.5" value="1"><p class="muted">Stretches the colours so tiny differences become visible.</p>`;
    },
  };
  let tab = "meta";
  function render() {
    show(img.data);
    pane.innerHTML = views[tab]();
    const $ = (s) => pane.querySelector(s);
    if (tab === "pixels") {
      const upd = () => show(I.bitPlane(img.data, Number($("#pc").value), Number($("#pb").value)));
      $("#pc").onchange = $("#pb").onchange = upd; upd();
    }
    if (tab === "lsb") {
      const upd = () => { $("#lo").textContent = I.lsbText(img.data, Number($("#lc").value), Number($("#lb").value)); };
      $("#lc").onchange = $("#lb").onchange = upd; upd();
    }
    if (tab === "enhance") {
      $("#auto").onclick = () => { $("#gain").value = 1; show(I.enhance(img.data, 1)); };
      $("#orig").onclick = () => show(img.data);
      $("#gain").oninput = (e) => show(I.enhance(img.data, Number(e.target.value)));
    }
  }
  root.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    tab = b.dataset.t;
    root.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
    render();
  }));
  render();
}
