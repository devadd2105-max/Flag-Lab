import { CATEGORIES, CHALLENGES, byId, hashOf, totalPoints } from "./challenges.js";
import { checkFlag } from "./ciphers.js";
import * as S from "./score.js";
import { mountWorkbench } from "./workbench.js";
import { mountImageLab } from "./imagelab.js";
import { SimBrowser, esc } from "./sim.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let current = null, sim = null, wbApi = null;

// ---------------------------------------------------------------- list and header
function renderScore() { $("#score").textContent = `${S.total()} / ${totalPoints()} pts`; }

function renderList() {
  $("#list").innerHTML = CATEGORIES.map((cat) => {
    const items = CHALLENGES.filter((c) => c.cat === cat.id);
    const done = items.filter((c) => S.isSolved(c.id)).length;
    return `<section><h2>${esc(cat.name)} <small>${done}/${items.length}</small></h2><p class="muted">${esc(cat.blurb)}</p>
      <ul>${items.map((c) => `<li><button type="button" class="item${S.isSolved(c.id) ? " done" : ""}${current === c.id ? " cur" : ""}" data-id="${c.id}" aria-current="${current === c.id}">
        <span class="tick" aria-hidden="true">${S.isSolved(c.id) ? "✓" : ""}</span><span class="nm">${esc(c.title)}</span>
        <span class="pt">${S.isSolved(c.id) ? S.get().solved[c.id].pts : c.pts}</span></button></li>`).join("")}</ul></section>`;
  }).join("");
}

// ---------------------------------------------------------------- one challenge
function open(id) {
  current = id;
  const c = byId[id];
  if (sim) { sim.destroy(); sim = null; }
  renderList();
  const solved = S.isSolved(id);
  const cat = CATEGORIES.find((x) => x.id === c.cat);
  $("#stage").innerHTML = `
    <header class="chead"><span class="chip">${esc(cat.name)}</span><span class="chip y">${solved ? S.get().solved[id].pts + " pts earned" : S.pointsFor(id) + " pts"}</span></header>
    <h1>${esc(c.title)}</h1>
    <p class="desc">${c.desc}</p>
    ${c.tool === "workbench" ? `<label class="lbl">The message</label><pre class="cipher" id="ct" tabindex="0">${esc(c.text)}</pre>` : ""}
    <div id="tool" class="tool"></div>
    <form id="flagform" class="flagform" autocomplete="off">
      <label class="vh" for="flag">Flag</label>
      <input id="flag" placeholder="FLAG{...}" spellcheck="false" autocapitalize="off" autocorrect="off" ${solved ? "disabled" : ""}>
      <button class="primary" ${solved ? "disabled" : ""}>Submit flag</button>
    </form>
    <p id="fmsg" class="fmsg" role="status">${solved ? "Solved. Nice work." : ""}</p>
    <div class="hints" id="hints"></div>`;
  renderHints();
  const tool = $("#tool");
  if (c.tool === "workbench") { tool.innerHTML = `<h3>Workbench</h3><div id="wb"></div>`; wbApi = mountWorkbench($("#wb"), c.text); }
  else if (c.tool === "image") { tool.innerHTML = `<h3>Image lab</h3><div id="il"></div>`; mountImageLab($("#il"), c.image).catch((e) => { $("#il").textContent = "Could not load the picture: " + e.message; }); }
  else { tool.innerHTML = `<h3>Practice website <small class="muted">simulated, safe to attack</small></h3><div id="sb"></div><details class="wbd"><summary>Workbench (decoders)</summary><div id="wb"></div></details>`;
    sim = new SimBrowser($("#sb"), c.site); mountWorkbench($("#wb"), ""); }
  $("#flagform").addEventListener("submit", submitFlag);
  history.replaceState(null, "", "#" + id);
}

function renderHints() {
  const c = byId[current], opened = S.hintsOpened(current), solved = S.isSolved(current);
  $("#hints").innerHTML = `<h3>Hints</h3>` + c.hints.map((h, i) => {
    if (opened.includes(i)) return `<div class="hint open"><b>Hint ${i + 1}</b><p>${h.t}</p></div>`;
    const prev = i === 0 || opened.includes(i - 1);
    return `<div class="hint"><button type="button" data-h="${i}" ${prev && !solved ? "" : "disabled"}>Show hint ${i + 1} <small>(costs ${h.c} pts)</small></button></div>`;
  }).join("");
  $$("#hints button[data-h]").forEach((b) => b.addEventListener("click", () => {
    S.openHint(current, Number(b.dataset.h));
    renderHints();
    $(".chead .y").textContent = S.pointsFor(current) + " pts";
    renderList();
  }));
}

async function submitFlag(e) {
  e.preventDefault();
  const input = $("#flag"), msg = $("#fmsg"), v = input.value.trim();
  if (!v) return;
  if (await checkFlag(v, hashOf(current))) {
    const pts = S.markSolved(current);
    msg.className = "fmsg ok";
    msg.textContent = `Correct! +${pts} points.`;
    input.disabled = true; $("#flagform button").disabled = true;
    renderScore(); renderList(); renderHints();
    $(".chead .y").textContent = pts + " pts earned";
  } else {
    S.wrongAttempt(current);
    msg.className = "fmsg bad";
    msg.textContent = /^flag\{.*\}$/i.test(v) ? "Not the flag. Check your answer and try again." : "Flags look like FLAG{...}. Include the braces.";
  }
}

// ---------------------------------------------------------------- scoreboard
function renderMine() {
  const st = S.get(), solved = Object.keys(st.solved).length;
  const bars = CATEGORIES.map((cat) => {
    const items = CHALLENGES.filter((c) => c.cat === cat.id), got = items.filter((c) => S.isSolved(c.id)).length;
    return `<div class="catbar"><span>${esc(cat.name)}</span><i><b style="width:${(got / items.length) * 100}%"></b></i><em>${got}/${items.length}</em></div>`;
  }).join("");
  $("#mine").innerHTML = `<h2>${esc(st.name || "Your")} score</h2>
    <p class="big">${S.total()} <small>of ${totalPoints()} points · ${solved} of ${CHALLENGES.length} solved</small></p>${bars}
    <div class="row"><button type="button" id="copycode" class="primary">Copy my result code</button><button type="button" id="resetbtn">Reset my progress</button><span id="copymsg" class="muted" role="status"></span></div>
    <p class="muted">Your result code is a short text with your name, solved challenges and points.</p>`;
  $("#copycode").addEventListener("click", async () => {
    const code = S.resultCode();
    try { await navigator.clipboard.writeText(code); $("#copymsg").textContent = "Copied."; }
    catch { $("#copymsg").textContent = code; }
  });
  $("#resetbtn").addEventListener("click", () => {
    if ($("#resetbtn").dataset.sure) { S.reset(); location.hash = ""; location.reload(); return; }
    $("#resetbtn").dataset.sure = "1"; $("#resetbtn").textContent = "Tap again to erase everything";
  });
}
function renderRank() {
  const rows = [], bad = [];
  $("#codes").value.split(/\s+/).filter(Boolean).forEach((c, i) => { try { rows.push(S.parseResultCode(c)); } catch { bad.push(i + 1); } });
  const ranked = S.rank(rows);
  $("#rankmsg").textContent = bad.length ? `Skipped ${bad.length} line${bad.length > 1 ? "s" : ""} that were not result codes.` : "";
  $("#rank").innerHTML = ranked.length ? `<table class="wbtable rank"><thead><tr><th>#</th><th>Name</th><th>Points</th><th>Solved</th></tr></thead><tbody>${ranked.map((r, i) =>
    `<tr><th>${i + 1}</th><td>${esc(r.name)}</td><td>${r.points}</td><td>${r.solved}/${CHALLENGES.length}</td></tr>`).join("")}</tbody></table>` : "";
}

// ---------------------------------------------------------------- wiring
function switchView(v) {
  $$(".views button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
  ["play", "board", "help"].forEach((x) => { $("#v-" + x).hidden = x !== v; });
  if (v === "board") renderMine();
}
$$(".views button").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
$("#list").addEventListener("click", (e) => { const b = e.target.closest("button[data-id]"); if (b) { open(b.dataset.id); $("#stage").scrollIntoView({ block: "start", behavior: "smooth" }); } });
$("#rankbtn").addEventListener("click", renderRank);
$("#name").value = S.get().name;
$("#name").addEventListener("input", (e) => { S.setName(e.target.value); });

renderScore(); renderList();
const start = location.hash.slice(1);
open(byId[start] ? start : CHALLENGES[0].id);
