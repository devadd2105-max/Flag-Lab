// Simulated websites with deliberate flaws. Nothing here touches the network: every "request" is
// answered by a function in this file, so you can practise attacks safely and legally.
import { WEB_FLAGS as F } from "./webflags.js";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const shell = (title, inner, script = "") => `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:24px auto;padding:0 16px;color:#1c2333}
h1{font-size:1.4rem}input,button{font:inherit;padding:8px 10px;margin:4px 0}input{width:100%;box-sizing:border-box}
button{background:#1236d6;color:#fff;border:0;border-radius:8px;cursor:pointer}code,pre{background:#eef1fa;padding:2px 6px;border-radius:6px}
pre{padding:10px;overflow:auto}.ok{color:#0a7a3d;font-weight:600}.bad{color:#b3261e}.nav a{margin-right:12px}</style>
</head>
<body>${inner}${script ? `<script>${script}</script>` : ""}</body></html>`;
const html = (body, status = 200) => ({ status, type: "html", body });
const text = (body, status = 200) => ({ status, type: "text", body });
const json = (obj, status = 200) => ({ status, type: "json", body: JSON.stringify(obj, null, 2) });
const notFound = (p) => html(shell("404", `<h1>404 Not Found</h1><p><code>${esc(p)}</code> does not exist here.</p>`), 404);

// ---------------------------------------------------------------- SQL login simulator
export const USERS = [
  { username: "admin", password: "Tr0ub4dor&3-x9Qz" },
  { username: "guest", password: "guest123" },
  { username: "mia", password: "violet-umbrella-88" },
];

function tokenise(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (src.startsWith("--", i)) break;                       // comment: the rest of the line is ignored
    if (ch === "'") {
      let j = i + 1, val = "";
      for (;;) {
        if (j >= src.length) throw new Error(`unterminated string starting at position ${i}`);
        if (src[j] === "'") { if (src[j + 1] === "'") { val += "'"; j += 2; continue; } break; }
        val += src[j++];
      }
      out.push({ t: "str", v: val }); i = j + 1; continue;
    }
    if (/[0-9]/.test(ch)) { let j = i; while (/[0-9]/.test(src[j] || "")) j++; out.push({ t: "num", v: Number(src.slice(i, j)) }); i = j; continue; }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i; while (/[A-Za-z_0-9]/.test(src[j] || "")) j++;
      const w = src.slice(i, j), up = w.toUpperCase();
      out.push(["AND", "OR", "NOT"].includes(up) ? { t: up } : { t: "id", v: w.toLowerCase() }); i = j; continue;
    }
    if (src.startsWith("<>", i) || src.startsWith("!=", i)) { out.push({ t: "ne" }); i += 2; continue; }
    if (ch === "=") { out.push({ t: "eq" }); i++; continue; }
    if (ch === "(") { out.push({ t: "(" }); i++; continue; }
    if (ch === ")") { out.push({ t: ")" }); i++; continue; }
    throw new Error(`unexpected character ${JSON.stringify(ch)} near position ${i}`);
  }
  return out;
}

function parseWhere(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const fail = () => { throw new Error(`syntax error near ${peek() ? JSON.stringify(peek().v ?? peek().t) : "end of query"}`); };
  const operand = () => {
    const t = tokens[p++];
    if (!t) fail();
    if (t.t === "str" || t.t === "num") return { k: "lit", v: t.v };
    if (t.t === "id") return { k: "col", v: t.v };
    p--; fail();
  };
  const factor = () => {
    const t = peek();
    if (!t) fail();
    if (t.t === "NOT") { p++; const f = factor(); return (row) => !f(row); }
    if (t.t === "(") { p++; const e = expr(); if (!peek() || peek().t !== ")") fail(); p++; return e; }
    const l = operand(), n = peek();
    const val = (o, row) => (o.k === "col" ? row[o.v] : o.v);
    if (n && (n.t === "eq" || n.t === "ne")) {
      p++; const r = operand();
      return (row) => (val(l, row) === val(r, row)) === (n.t === "eq");
    }
    return (row) => { const v = val(l, row); return typeof v === "number" ? v !== 0 : false; };
  };
  const term = () => { let f = factor(); while (peek() && peek().t === "AND") { p++; const g = factor(), a = f; f = (row) => a(row) && g(row); } return f; };
  const expr = () => { let f = term(); while (peek() && peek().t === "OR") { p++; const g = term(), a = f; f = (row) => a(row) || g(row); } return f; };
  const e = expr();
  if (p < tokens.length) fail();
  return e;
}

// Deliberately vulnerable: the query is built by pasting user input into a string.
export function runLogin(username, password) {
  const query = `SELECT * FROM users WHERE username='${username}' AND password='${password}'`;
  try {
    const where = query.slice(query.indexOf("WHERE") + 6);
    const test = parseWhere(tokenise(where));
    return { query, row: USERS.find((u) => test(u)) || null };
  } catch (e) {
    return { query, error: e.message };
  }
}

// ---------------------------------------------------------------- the sites
const b64 = (s) => btoa(s);
const NOTES = {
  1: { owner: "admin", note: `Staff only. Backup code: ${F.idor}` },
  7: { owner: "dev", note: "Reminder: rotate the API keys." },
  14: { owner: "alice", note: "Buy milk and bread." },
  22: { owner: "sam", note: "Gym at 6pm." },
};

export const SITES = {
  robots: {
    host: "daily-notes.example", start: "/",
    handle(req) {
      if (req.path === "/") return html(shell("Daily Notes", `<h1>Daily Notes</h1><p>A small blog about my day. Nothing secret here.</p>`));
      if (req.path === "/robots.txt") return text("User-agent: *\nDisallow: /admin-backup/\nDisallow: /old-notes.txt\n");
      if (req.path === "/old-notes.txt") return text("Groceries: eggs, rice.\nNothing to see.");
      if (req.path === "/admin-backup" || req.path === "/admin-backup/")
        return html(shell("Admin backup", `<h1>Admin backup</h1><p class="ok">You found the page nobody was meant to find.</p><p><code>${F.robots}</code></p>`));
      return notFound(req.path);
    },
  },
  source: {
    host: "launch-page.example", start: "/",
    handle(req) {
      if (req.path !== "/") return notFound(req.path);
      return html(shell("Coming soon", `<h1>Coming soon</h1><p>Our new site launches next month.</p>
<!-- TODO remove before launch: staging key = ${F.source} -->
<p style="color:#fff">Thanks for waiting.</p>`));
    },
  },
  clientpw: {
    host: "vault.example", start: "/",
    handle(req) {
      if (req.path !== "/") return notFound(req.path);
      return html(shell("Vault", `<h1>Members vault</h1>
<p>Enter the password to open the vault.</p>
<input id="pw" type="password" placeholder="Password" autocomplete="off"><button id="go" type="button">Open</button>
<p id="msg" class="bad"></p>`, `
// The password check runs in the browser.
var expected = "${b64("cyber-saint-2026")}";
var reward = "${b64(F.clientpw)}";
document.getElementById("go").addEventListener("click", function () {
  var typed = document.getElementById("pw").value;
  var m = document.getElementById("msg");
  if (btoa(typed) === expected) { m.className = "ok"; m.textContent = "Vault open: " + atob(reward); }
  else { m.className = "bad"; m.textContent = "Wrong password."; }
});`));
    },
  },
  cookie: {
    host: "members.example", start: "/",
    handle(req, cookies) {
      const out = { setCookies: {} };
      if (!cookies.role) out.setCookies.role = b64("guest");
      const role = (() => { try { return atob(cookies.role || out.setCookies.role); } catch { return "?"; } })();
      let r;
      if (req.path === "/") r = html(shell("Members", `<h1>Members area</h1><p>Hello, <b>${esc(role)}</b>.</p><p class="nav"><a href="/admin">Admin panel</a></p>`));
      else if (req.path === "/admin") r = role === "admin"
        ? html(shell("Admin", `<h1>Admin panel</h1><p class="ok">Welcome, admin.</p><p><code>${F.cookie}</code></p>`))
        : html(shell("Forbidden", `<h1>403 Forbidden</h1><p>Admins only. You are <b>${esc(role)}</b>.</p>`), 403);
      else r = notFound(req.path);
      return { ...r, ...out };
    },
  },
  idor: {
    host: "notes.example", start: "/",
    handle(req) {
      if (req.path === "/") return html(shell("Notes", `<h1>My notes</h1><p>Signed in as <b>alice</b> (user 14).</p><p class="nav"><a href="/api/notes?id=14">View my note</a></p>`));
      if (req.path === "/api/notes") {
        const id = Number(req.query.id);
        const n = NOTES[id];
        if (!n) return json({ error: "no such note" }, 404);
        return json({ id, owner: n.owner, note: n.note });                // flaw: never checks who is asking
      }
      return notFound(req.path);
    },
  },
  sqli: {
    host: "staff-login.example", start: "/",
    handle(req) {
      if (req.path === "/" || (req.path === "/login" && req.method !== "POST")) {
        return html(shell("Staff login", `<h1>Staff login</h1>
<form method="post" action="/login"><label>Username<input name="username" autocomplete="off"></label>
<label>Password<input name="password" type="password" autocomplete="off"></label><button>Sign in</button></form>`));
      }
      if (req.path === "/login" && req.method === "POST") {
        const { query, row, error } = runLogin(req.form.username || "", req.form.password || "");
        const debug = `<p>Debug (left on by mistake):</p><pre>${esc(query)}</pre>`;
        if (error) return html(shell("Error", `<h1>Database error</h1><p class="bad">${esc(error)}</p>${debug}<p><a href="/">Back</a></p>`), 500);
        if (!row) return html(shell("Login failed", `<h1>Login failed</h1><p class="bad">Wrong username or password.</p>${debug}<p><a href="/">Try again</a></p>`), 401);
        const extra = row.username === "admin" ? `<p class="ok">Admin console unlocked.</p><p><code>${F.sqli}</code></p>` : "";
        return html(shell("Welcome", `<h1>Welcome, ${esc(row.username)}</h1>${extra}${debug}`));
      }
      return notFound(req.path);
    },
  },
  xss: {
    host: "shop-search.example", start: "/search?q=lamp",
    secret: "sess-7f3a9c41",
    handle(req) {
      if (req.path === "/" || req.path === "/search") {
        const q = req.query.q ?? "";
        // flaw: the search term is pasted into the page without escaping
        // the helpers are defined before the page body so injected scripts can call them
        return html(shell("Search", `<script>
var sessionToken = "${SITES_XSS_TOKEN}";
function sendToAttacker(data) { parent.postMessage({ sim: true, t: "attacker", v: String(data) }, "*"); }
</script><h1>Shop search</h1>
<form method="get" action="/search"><input name="q" value="" placeholder="Search products"><button>Search</button></form>
<p>You searched for: ${q}</p><p>No products found.</p>`));
      }
      return notFound(req.path);
    },
    onAttacker(v) {
      return v === SITES_XSS_TOKEN
        ? { ok: true, line: `Attacker server received: ${v}`, flag: F.xss }
        : { ok: false, line: `Attacker server received: ${v}` };
    },
  },
  urlparam: {
    host: "game-scores.example", start: "/",
    handle(req) {
      if (req.path === "/") return html(shell("Scores", `<h1>Game scores</h1><p class="nav"><a href="/profile?user=guest&admin=false">My profile</a></p>`));
      if (req.path === "/profile") {
        const isAdmin = req.query.admin === "true";
        return html(shell("Profile", `<h1>Profile: ${esc(req.query.user || "?")}</h1><p>Admin access: <b>${esc(req.query.admin || "false")}</b></p>
${isAdmin ? `<p class="ok">Admin tools unlocked.</p><p><code>${F.urlparam}</code></p>` : `<p class="bad">Admin tools are hidden.</p>`}`));
      }
      return notFound(req.path);
    },
  },
  traversal: {
    host: "docs-viewer.example", start: "/",
    handle(req) {
      const FILES = {
        "docs/welcome.txt": "Welcome to the document viewer.\nPick a file from the list.",
        "docs/report.txt": "Quarterly report: all numbers are up.",
        "secret/passwords.txt": "admin : hunter2\nroot  : toor",
        "secret/flag.txt": F.traversal,
      };
      if (req.path === "/") return html(shell("Docs", `<h1>Document viewer</h1><p class="nav"><a href="/view?file=welcome.txt">welcome.txt</a><a href="/view?file=report.txt">report.txt</a></p>`));
      if (req.path === "/view") {
        const raw = req.query.file || "";
        const cleaned = raw.split("../").join("");                       // flaw: a weak filter, removes "../" only once per pass
        const parts = ("docs/" + cleaned).split("/");
        const stack = [];
        for (const p of parts) { if (p === "..") stack.pop(); else if (p && p !== ".") stack.push(p); }
        const path = stack.join("/");
        const body = FILES[path];
        const note = raw !== cleaned ? `<p class="bad">Filter removed "../" from your request.</p>` : "";
        if (body === undefined) return html(shell("Not found", `<h1>No such file</h1>${note}<p>Looked for <code>${esc(path)}</code></p>`), 404);
        return html(shell("File", `<h1>${esc(path)}</h1>${note}<pre>${esc(body)}</pre>`));
      }
      return notFound(req.path);
    },
  },
  cmdi: {
    host: "net-tools.example", start: "/",
    handle(req) {
      if (req.path === "/") return html(shell("Ping tool", `<h1>Network ping tool</h1>
<form method="get" action="/ping"><label>Host to ping<input name="host" value="127.0.0.1" autocomplete="off"></label><button>Ping</button></form>`));
      if (req.path === "/ping") {
        const host = req.query.host || "";
        // flaw: the host is pasted into a shell command, so ; && | start new commands
        const shellCmd = "ping -c 1 " + host;
        const files = { "flag.txt": F.cmdi, "ping.sh": "#!/bin/sh\nping -c 1 $1" };
        const outLines = [];
        for (const cmd of shellCmd.split(/;|&&|\|\||\||\n/).map((c) => c.trim()).filter(Boolean)) {
          const [name, ...args] = cmd.split(/\s+/);
          if (name === "ping") outLines.push(`PING ${args.filter((a) => !a.startsWith("-") && a !== "1").join(" ") || "?"}: 1 packet transmitted, 1 received, 0% packet loss`);
          else if (name === "ls") outLines.push(Object.keys(files).join("\n"));
          else if (name === "whoami") outLines.push("www-data");
          else if (name === "id") outLines.push("uid=33(www-data) gid=33(www-data)");
          else if (name === "pwd") outLines.push("/var/www/tools");
          else if (name === "cat") outLines.push(args.map((a) => files[a] ?? `cat: ${a}: No such file or directory`).join("\n"));
          else outLines.push(`sh: 1: ${name}: not found`);
        }
        return html(shell("Result", `<h1>Result</h1><p>Command run: <code>${esc(shellCmd)}</code></p><pre>${esc(outLines.join("\n"))}</pre><p><a href="/">Back</a></p>`));
      }
      return notFound(req.path);
    },
  },
  jwt: {
    host: "staff-portal.example", start: "/",
    handle(req, cookies) {
      const enc = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
      const dec = (t) => JSON.parse(atob(t.replace(/-/g, "+").replace(/_/g, "/")));
      const goodHead = enc({ alg: "HS256", typ: "JWT" }), goodBody = enc({ user: "guest", role: "user" });
      const goodToken = goodHead + "." + goodBody + ".k3Zq9m1WfTt0Xb7oLr2YdQ";
      const out = { setCookies: {} };
      if (!cookies.session) out.setCookies.session = goodToken;
      const token = cookies.session || goodToken;
      let claims = null, problem = "";
      try {
        const [h, b, sig = ""] = token.split(".");
        const head = dec(h), body = dec(b);
        const alg = String(head.alg);
        if (alg.toLowerCase() === "none") claims = body;                  // flaw: trusts the token's own claim that it needs no signature
        else if (alg === "HS256") { if (h + "." + b + "." + sig === goodToken) claims = body; else problem = "Bad signature."; }
        else problem = "Unsupported algorithm.";
      } catch { problem = "Malformed token."; }
      let r;
      if (req.path === "/") r = html(shell("Portal", `<h1>Staff portal</h1>${claims ? `<p>Signed in as <b>${esc(claims.user)}</b> (role: <b>${esc(claims.role)}</b>).</p>` : `<p class="bad">${esc(problem)}</p>`}<p class="nav"><a href="/admin">Admin</a></p>`));
      else if (req.path === "/admin") r = claims && claims.role === "admin"
        ? html(shell("Admin", `<h1>Admin</h1><p class="ok">Welcome, ${esc(claims.user)}.</p><p><code>${F.jwt}</code></p>`))
        : html(shell("Forbidden", `<h1>403 Forbidden</h1><p>${claims ? "Admins only." : esc(problem)}</p>`), 403);
      else r = notFound(req.path);
      return { ...r, ...out };
    },
  },
};
const SITES_XSS_TOKEN = "sess-7f3a9c41";

// ---------------------------------------------------------------- the browser widget
const BRIDGE = `<script>
(function(){
  function send(m){ m.sim = true; parent.postMessage(m, "*"); }
  document.addEventListener("click", function(e){
    var a = e.target.closest && e.target.closest("a[href]");
    if (a) { e.preventDefault(); send({ t: "nav", method: "GET", url: a.getAttribute("href") }); }
  });
  document.addEventListener("submit", function(e){
    e.preventDefault();
    var f = e.target, data = {};
    new FormData(f).forEach(function(v, k){ data[k] = String(v); });
    send({ t: "nav", method: (f.method || "get").toUpperCase(), url: f.getAttribute("action") || "/", form: data });
  }, true);
})();
<\/script>`;

export function parseUrl(input) {
  let s = input.trim().replace(/^https?:\/\/[^/]+/i, "");
  if (!s.startsWith("/")) s = "/" + s;
  const qi = s.indexOf("?"); const path = qi < 0 ? s : s.slice(0, qi), qs = qi < 0 ? "" : s.slice(qi + 1);
  const query = {};
  qs.split("&").filter(Boolean).forEach((kv) => {
    const i = kv.indexOf("=");
    const k = decodeURIComponent((i < 0 ? kv : kv.slice(0, i)).replace(/\+/g, " "));
    let v = i < 0 ? "" : kv.slice(i + 1).replace(/\+/g, " ");
    try { v = decodeURIComponent(v); } catch { /* keep raw */ }
    query[k] = v;
  });
  return { path, query };
}

export class SimBrowser {
  constructor(root, siteId, { onFlagHint } = {}) {
    this.site = SITES[siteId];
    this.cookies = {};
    this.last = { url: this.site.start, method: "GET", form: {} };
    this.view = "page";
    this.root = root;
    this.onFlagHint = onFlagHint;
    root.innerHTML = `
      <div class="sim">
        <form class="simbar"><span class="lock" aria-hidden="true">https://${esc(this.site.host)}</span>
          <input class="simurl" aria-label="Address" spellcheck="false" autocapitalize="off" autocomplete="off">
          <button type="submit">Go</button></form>
        <div class="simtabs" role="tablist"><button type="button" data-v="page" class="on">Page</button>
          <button type="button" data-v="source">Source</button><button type="button" data-v="cookies">Cookies</button></div>
        <div class="simstatus"></div>
        <iframe class="simframe" sandbox="allow-scripts allow-forms" title="Practice website"></iframe>
        <pre class="simsrc" hidden></pre>
        <div class="simcookies" hidden></div>
        <div class="simlog" hidden></div>
      </div>`;
    this.$ = (s) => root.querySelector(s);
    this.$(".simbar").addEventListener("submit", (e) => { e.preventDefault(); this.go(this.$(".simurl").value); });
    this.root.querySelectorAll(".simtabs button").forEach((b) => b.addEventListener("click", () => this.show(b.dataset.v)));
    this.onMsg = (e) => {
      if (e.source !== this.$(".simframe").contentWindow || !e.data || e.data.sim !== true) return;
      if (e.data.t === "nav") this.go(e.data.url, e.data.method, e.data.form || {});
      else if (e.data.t === "attacker" && this.site.onAttacker) this.attacker(e.data.v);
    };
    window.addEventListener("message", this.onMsg);
    this.go(this.site.start);
  }
  destroy() { window.removeEventListener("message", this.onMsg); }

  go(url, method = "GET", form = {}) {
    if (method === "GET" && Object.keys(form).length) url = url.split("?")[0] + "?" + Object.entries(form).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
    const { path, query } = parseUrl(url);
    const res = this.site.handle({ method, path, query, form }, { ...this.cookies });
    if (res.setCookies) Object.assign(this.cookies, res.setCookies);
    this.last = { url: path + (Object.keys(query).length ? "?" + new URLSearchParams(query).toString().replace(/\+/g, "%20") : ""), method, form };
    this.res = res;
    this.$(".simurl").value = this.last.url;
    this.$(".simstatus").textContent = `${method} ${this.last.url}  →  ${res.status}`;
    const doc = res.type === "html" ? res.body.replace("</body>", BRIDGE + "</body>")
      : `<!doctype html><meta charset="utf-8"><body style="font:14px ui-monospace,monospace;white-space:pre-wrap;margin:16px">${esc(res.body)}</body>`;
    this.$(".simframe").srcdoc = doc;
    this.$(".simsrc").textContent = res.body;
    this.renderCookies();
  }
  show(v) {
    this.view = v;
    this.root.querySelectorAll(".simtabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
    this.$(".simframe").hidden = v !== "page";
    this.$(".simsrc").hidden = v !== "source";
    this.$(".simcookies").hidden = v !== "cookies";
  }
  renderCookies() {
    const box = this.$(".simcookies"), names = Object.keys(this.cookies);
    box.innerHTML = `<p class="muted">Cookies stored for <b>${esc(this.site.host)}</b>. Edit a value and press Save, then the page reloads.</p>` +
      (names.length ? names.map((n) => `<label class="ck"><span>${esc(n)}</span><input data-n="${esc(n)}" value="${esc(this.cookies[n])}" spellcheck="false" autocapitalize="off"></label>`).join("") : `<p class="muted">No cookies yet.</p>`) +
      (names.length ? `<button type="button" class="ckSave">Save and reload</button>` : "");
    const save = box.querySelector(".ckSave");
    if (save) save.addEventListener("click", () => {
      box.querySelectorAll("input[data-n]").forEach((i) => { this.cookies[i.dataset.n] = i.value; });
      this.go(this.last.url, "GET");
      this.show("page");
    });
  }
  attacker(v) {
    const r = this.site.onAttacker(v), log = this.$(".simlog");
    log.hidden = false;
    log.innerHTML = `<b>Attacker log</b><div>${esc(r.line)}</div>` + (r.ok ? `<div class="ok">That is the visitor's session token. <code>${esc(r.flag)}</code></div>` : `<div class="muted">That is not the session token.</div>`);
  }
}
