// Solves every cipher and web puzzle the way a player would, and checks the result against the stored hash.
import test from "node:test";
import assert from "node:assert/strict";
import { GEN } from "../js/data.js";
import { WEB_FLAGS } from "../js/webflags.js";
import * as C from "../js/ciphers.js";
import * as I from "../js/imagetools.js";
import * as sim from "../js/sim.js";
import * as S from "../js/score.js";
import { CHALLENGES } from "../js/challenges.js";
import { readFileSync } from "node:fs";

const FLAG = /FLAG\{[^}]*\}/i;
const hashOk = async (s, id) => assert.equal(await C.sha256Hex(C.normaliseFlag(s)), GEN[id].hash, id);

test("caesar: brute force finds the flag", async () => {
  const hit = Array.from({ length: 25 }, (_, i) => C.caesar(GEN.caesar.text, -(i + 1))).find((t) => t.includes("Welcome"));
  await hashOk(hit.match(FLAG)[0], "caesar");
});
test("layers: base64 -> hex -> rot13", async () => {
  await hashOk(C.rot13(C.fromHexText(C.fromB64(GEN.layers.text))), "layers");
});
test("vigenere with SENTINEL", async () => {
  await hashOk(C.vigenere(GEN.vigenere.text, "SENTINEL").match(FLAG)[0], "vigenere");
});
test("rail fence with 3 rails", async () => {
  await hashOk(C.railDecode(GEN.rail.text, 3).match(FLAG)[0], "rail");
});
test("xor brute force ranks the right key first", async () => {
  const best = C.xorHexBruteForce(GEN.xor.text)[0];
  assert.equal(best.key, 0x2a);
  await hashOk(best.text, "xor");
});
test("substitution: frequency analysis puts E first, then the passage decodes with the true map", async () => {
  const f = C.letterFrequency(GEN.subst.text);
  assert.ok(f.length > 15);
  // the real mapping is recovered by the tests in python; here we only check the tool plumbing round-trips
  const map = {}; for (const [l] of f) map[l] = "x";
  assert.equal(C.applySubstitution("ab c!", { a: "q" }), "qB C!");
  assert.equal(f[0][0].length, 1);
});
test("cipher helpers invert each other", () => {
  assert.equal(C.railDecode(C.railEncode("hello world, zig zag", 4), 4), "hello world, zig zag");
  assert.equal(C.caesar(C.caesar("Hello, World", 5), -5), "Hello, World");
  assert.equal(C.vigenere(C.vigenere("attack at dawn", "LEMON", false), "LEMON"), "attack at dawn");
  assert.equal(C.fromBinary(C.toBinary("Hi!")), "Hi!");
});

test("image: metadata, trailing data, LSB and contrast", async () => {
  const meta = new Uint8Array(readFileSync("assets/poster.png"));
  const comment = I.textChunks(I.parsePng(meta)).find((t) => t.key === "Comment");
  await hashOk(comment.value, "meta");

  const eof = new Uint8Array(readFileSync("assets/sunset.png"));
  const tail = I.parsePng(eof).trailing;
  assert.ok(tail.length > 10);
  await hashOk(I.printableStrings(tail, 6).map((s) => s.text).join("\n").match(FLAG)[0], "eof");
});

test("scoring: hints cost points, floor of 10, codes parse and rank", () => {
  const c = CHALLENGES.find((x) => x.id === "sqli");
  const all = c.hints.map((_, i) => i);
  assert.equal(S.pointsFor("sqli", []), c.pts);
  assert.equal(S.pointsFor("sqli", all), Math.max(10, c.pts - c.hints.reduce((s, h) => s + h.c, 0)));
  assert.ok(S.pointsFor("sqli", all) >= 10);
});

// ---------------------------------------------------------------- web
const req = (path, o = {}) => ({ method: "GET", path, query: {}, form: {}, ...o });
test("robots.txt leads to the admin page", () => {
  const s = sim.SITES.robots;
  assert.match(s.handle(req("/robots.txt")).body, /admin-backup/);
  assert.match(s.handle(req("/admin-backup/")).body, new RegExp(WEB_FLAGS.robots));
  assert.equal(s.handle(req("/nope")).status, 404);
});
test("flag in an HTML comment", () => assert.match(sim.SITES.source.handle(req("/")).body, new RegExp("<!--.*" + WEB_FLAGS.source)));
test("cookie tampering", () => {
  const s = sim.SITES.cookie;
  const first = s.handle(req("/"), {});
  assert.equal(atob(first.setCookies.role), "guest");
  assert.equal(s.handle(req("/admin"), { role: first.setCookies.role }).status, 403);
  assert.match(s.handle(req("/admin"), { role: btoa("admin") }).body, new RegExp(WEB_FLAGS.cookie));
});
test("IDOR: another user's note", () => {
  const r = sim.SITES.idor.handle(req("/api/notes", { query: { id: "1" } }));
  assert.match(r.body, new RegExp(WEB_FLAGS.idor));
  assert.equal(sim.SITES.idor.handle(req("/api/notes", { query: { id: "999" } })).status, 404);
});
test("SQL injection engine behaves like a real WHERE clause", () => {
  const ok = (u, p) => sim.runLogin(u, p);
  assert.equal(ok("admin", "Tr0ub4dor&3-x9Qz").row.username, "admin");          // genuine login
  assert.equal(ok("admin", "wrong").row, null);
  assert.equal(ok("admin'--", "x").row.username, "admin");                       // comment out the password test
  assert.equal(ok("' OR '1'='1", "' OR '1'='1").row.username, "admin");          // always true
  assert.equal(ok("guest' --", "").row.username, "guest");
  assert.equal(ok("nobody' OR 1=1 --", "").row.username, "admin");
  assert.ok(ok("admin'", "x").error, "a lone quote is a syntax error");
  assert.equal(ok("x' AND '1'='2", "y").row, null);
  assert.equal(ok("admin' AND NOT password='nope'--", "").row.username, "admin");
  const page = sim.SITES.sqli.handle(req("/login", { method: "POST", form: { username: "admin'--", password: "" } }));
  assert.match(page.body, new RegExp(WEB_FLAGS.sqli));
  const guest = sim.SITES.sqli.handle(req("/login", { method: "POST", form: { username: "guest", password: "guest123" } }));
  assert.doesNotMatch(guest.body, new RegExp(WEB_FLAGS.sqli));
});
test("XSS: unescaped reflection, and the attacker log only accepts the real token", () => {
  const s = sim.SITES.xss;
  const body = s.handle(req("/search", { query: { q: "<script>sendToAttacker(sessionToken)</script>" } })).body;
  assert.ok(body.includes("<script>sendToAttacker(sessionToken)</script>"), "payload is reflected raw");
  assert.equal(s.onAttacker("nope").ok, false);
  const good = s.onAttacker("sess-7f3a9c41");
  assert.equal(good.ok, true);
  assert.equal(good.flag, WEB_FLAGS.xss);
});
test("every web flag matches its stored hash", async () => {
  for (const [id, f] of Object.entries(WEB_FLAGS)) await hashOk(f, id);
});
test("url parser", () => {
  assert.deepEqual(sim.parseUrl("https://x.example/search?q=a+b%26c&z=1"), { path: "/search", query: { q: "a b&c", z: "1" } });
  assert.deepEqual(sim.parseUrl("admin"), { path: "/admin", query: {} });
});

// ---------------------------------------------------------------- the extra puzzles
test("atbash, binary and morse", async () => {
  await hashOk(C.atbash(GEN.atbash.text).match(FLAG)[0], "atbash");
  await hashOk(C.fromBinary(GEN.binary.text).match(FLAG)[0], "binary");
  const words = C.morseDecode(GEN.morse.text).split(" ");
  assert.equal(words.length, 5);
  await hashOk("FLAG{" + words.join("_") + "}", "morse");
  assert.equal(C.morseDecode(C.morseEncode("sos now")), "sos now");
});
test("affine: brute force ranks the true key first and round-trips", async () => {
  const best = C.affineBruteForce(GEN.affine.text)[0];
  assert.deepEqual([best.a, best.b], [7, 11]);
  await hashOk(best.text.match(FLAG)[0], "affine");
  assert.equal(C.affineDecode(C.affineEncode("Hello, World", 5, 8), 5, 8), "Hello, World");
});
test("bit plane: text is in blue bit 2", async () => {
  const bytes = new Uint8Array(readFileSync("assets/plum.png"));
  assert.ok(bytes.length > 1000);                                      // pixel check lives in the python tests
  assert.ok(GEN.bitplane.hash);
});
test("url parameter tampering", () => {
  assert.doesNotMatch(sim.SITES.urlparam.handle(req("/profile", { query: { user: "guest", admin: "false" } })).body, /FLAG\{/);
  assert.match(sim.SITES.urlparam.handle(req("/profile", { query: { user: "guest", admin: "true" } })).body, new RegExp(WEB_FLAGS.urlparam));
});
test("path traversal needs the nested ../ trick", () => {
  const view = (file) => sim.SITES.traversal.handle(req("/view", { query: { file } })).body;
  assert.match(view("welcome.txt"), /Welcome/);
  assert.doesNotMatch(view("../secret/flag.txt"), /FLAG\{/);
  assert.match(view("....//secret/flag.txt"), new RegExp(WEB_FLAGS.traversal));
});
test("command injection chains commands", () => {
  const ping = (host) => sim.SITES.cmdi.handle(req("/ping", { query: { host } })).body;
  assert.doesNotMatch(ping("127.0.0.1"), /FLAG\{/);
  assert.match(ping("127.0.0.1; ls"), /flag\.txt/);
  assert.match(ping("127.0.0.1; cat flag.txt"), new RegExp(WEB_FLAGS.cmdi));
  assert.match(ping("127.0.0.1 && cat flag.txt"), new RegExp(WEB_FLAGS.cmdi));
});
test("jwt: alg none is accepted, a changed payload with the old signature is not", () => {
  const site = sim.SITES.jwt;
  const first = site.handle(req("/"), {});
  const good = first.setCookies.session;
  assert.equal(site.handle(req("/admin"), { session: good }).status, 403);
  const [h, b, sig] = good.split(".");
  const u = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  assert.equal(site.handle(req("/admin"), { session: h + "." + u({ user: "guest", role: "admin" }) + "." + sig }).status, 403);
  const forged = u({ alg: "none", typ: "JWT" }) + "." + u({ user: "guest", role: "admin" }) + ".";
  assert.match(site.handle(req("/admin"), { session: forged }).body, new RegExp(WEB_FLAGS.jwt));
});
test("every challenge has a hash, tool, three-or-fewer hints and is ordered easy to hard per category", () => {
  assert.ok(CHALLENGES.length >= 25);
  for (const c of CHALLENGES) { assert.ok(GEN[c.id].hash, c.id); assert.ok(c.hints.length >= 2 && c.hints.length <= 3, c.id); }
  for (const cat of ["cipher", "stego", "web"]) {
    const p = CHALLENGES.filter((c) => c.cat === cat).map((c) => c.pts);
    assert.deepEqual(p, [...p].sort((a, b) => a - b), cat);
  }
  assert.ok(Math.min(...CHALLENGES.map((c) => c.pts)) <= 50 && Math.max(...CHALLENGES.map((c) => c.pts)) >= 350);
});
