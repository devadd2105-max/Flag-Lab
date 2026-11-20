"""Builds the challenge assets and js/data.js + js/webflags.js from the answers below.
The answers live here, so don't read this file if you want to play the kit fairly."""
import hashlib
import json
import random
import struct
import zlib
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from PIL.PngImagePlugin import PngInfo

ROOT = Path(__file__).resolve().parent.parent
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
W, H = 640, 360

FLAGS = {
    "caesar": "FLAG{caesar_was_a_roman}",
    "layers": "FLAG{layers_like_an_onion}",
    "vigenere": "FLAG{vigenere_needs_the_key}",
    "rail": "FLAG{zigzag_rails_are_fun}",
    "xor": "FLAG{one_byte_is_not_enough}",
    "subst": "FLAG{the_most_common_letter_is_e}",
    "meta": "FLAG{metadata_remembers_everything}",
    "eof": "FLAG{there_is_life_after_iend}",
    "lsb": "FLAG{least_significant_and_sneaky}",
    "contrast": "FLAG{squint_harder}",
    "robots": "FLAG{robots_txt_is_not_security}",
    "source": "FLAG{comments_are_public}",
    "clientpw": "FLAG{never_trust_the_client}",
    "cookie": "FLAG{cookies_belong_to_the_user}",
    "idor": "FLAG{change_the_number_get_the_data}",
    "sqli": "FLAG{quotes_break_queries}",
    "xss": "FLAG{scripts_run_where_you_let_them}",
    "atbash": "FLAG{mirror_mirror_on_the_wall}",
    "binary": "FLAG{just_ones_and_zeros}",
    "morse": "FLAG{morse_is_dots_and_dashes}",
    "affine": "FLAG{two_keys_are_better_than_one}",
    "bitplane": "FLAG{bits_have_planes}",
    "urlparam": "FLAG{the_url_is_a_form_too}",
    "traversal": "FLAG{dot_dot_slash_escapes}",
    "cmdi": "FLAG{semicolons_chain_commands}",
    "jwt": "FLAG{none_is_not_a_signature}",
}
WEB = ("robots", "source", "clientpw", "cookie", "idor", "sqli", "xss", "urlparam", "traversal", "cmdi", "jwt")


# ---- the same cipher maths as js/ciphers.js (tests check they agree)
def caesar(t, s):
    o = []
    for ch in t:
        if ch.isascii() and ch.isalpha():
            b = 65 if ch.isupper() else 97
            o.append(chr((ord(ch) - b + s) % 26 + b))
        else:
            o.append(ch)
    return "".join(o)


def vigenere_enc(t, key):
    k = [ord(c) - 65 for c in key.upper() if c.isalpha()]
    o, i = [], 0
    for ch in t:
        if ch.isascii() and ch.isalpha():
            b = 65 if ch.isupper() else 97
            o.append(chr((ord(ch) - b + k[i % len(k)]) % 26 + b))
            i += 1
        else:
            o.append(ch)
    return "".join(o)


def rail_enc(t, rails):
    pat, r, d = [], 0, 1
    for _ in t:
        pat.append(r)
        if r == 0:
            d = 1
        elif r == rails - 1:
            d = -1
        r += d
    rows = [[] for _ in range(rails)]
    for ch, p in zip(t, pat):
        rows[p].append(ch)
    return "".join("".join(r) for r in rows)


def sha(s):
    return hashlib.sha256(s.strip().lower().encode()).hexdigest()


def gradient(c1, c2):
    im = Image.new("RGB", (W, H))
    px = im.load()
    for y in range(H):
        for x in range(W):
            t = (x / W * 0.5 + y / H * 0.5)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return im


def label(im, text, y=150, size=40, fill=(255, 255, 255)):
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, size)
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)


def main():
    (ROOT / "assets").mkdir(exist_ok=True)
    gen = {}

    # ---------------- ciphers
    gen["caesar"] = {"text": caesar("Welcome to the lab. Your first flag is " + FLAGS["caesar"], 7)}
    inner = caesar(FLAGS["layers"], 13)
    gen["layers"] = {"text": __import__("base64").b64encode(inner.encode().hex().encode()).decode()}
    gen["vigenere"] = {"text": vigenere_enc("Report to the briefing room at dawn. " + FLAGS["vigenere"], "SENTINEL")}
    gen["rail"] = {"text": rail_enc("The password is " + FLAGS["rail"], 3)}
    gen["xor"] = {"text": bytes(b ^ 0x2A for b in FLAGS["xor"].encode()).hex()}
    passage = ("frequency analysis is how codebreakers beat simple substitution ciphers. the letter e is the most "
               "common one in english text, so the cipher letter that appears most often is probably e. then come t "
               "and a. use that to start guessing, then look for short words. "
               + FLAGS["subst"].lower())
    cnt = {}
    for ch in passage:
        if ch.isalpha():
            cnt[ch] = cnt.get(ch, 0) + 1
    top = sorted(cnt.items(), key=lambda kv: -kv[1])
    assert top[0][0] == "e" and top[0][1] > top[1][1], top[:3]
    rnd = random.Random(2105)
    letters = list("abcdefghijklmnopqrstuvwxyz")
    shuf = letters[:]
    while True:
        rnd.shuffle(shuf)
        if all(a != b for a, b in zip(letters, shuf)):
            break
    mp = dict(zip(letters, shuf))
    gen["subst"] = {"text": "".join(mp[c].upper() if c in mp else c for c in passage)}

    def atbash(t):
        return "".join(chr((90 if c.isupper() else 122) - (ord(c) - (65 if c.isupper() else 97))) if c.isascii() and c.isalpha() else c for c in t)
    gen["atbash"] = {"text": atbash("Easy one first. The flag is " + FLAGS["atbash"])}
    gen["binary"] = {"text": " ".join(f"{b:08b}" for b in ("Computers only see this. " + FLAGS["binary"]).encode())}
    MORSE = {"a": ".-", "b": "-...", "c": "-.-.", "d": "-..", "e": ".", "f": "..-.", "g": "--.", "h": "....", "i": "..", "j": ".---", "k": "-.-", "l": ".-..", "m": "--", "n": "-.", "o": "---", "p": ".--.", "q": "--.-", "r": ".-.", "s": "...", "t": "-", "u": "..-", "v": "...-", "w": ".--", "x": "-..-", "y": "-.--", "z": "--.."}
    inner_words = FLAGS["morse"][5:-1].split("_")
    gen["morse"] = {"text": " / ".join(" ".join(MORSE[c] for c in w) for w in inner_words)}
    A, B = 7, 11
    aff = "".join(chr((A * (ord(c) - 97) + B) % 26 + 97).upper() if c.isalpha() else c
                  for c in "an affine cipher multiplies each letter by a number and then adds another one. there are only 312 keys, so a computer tries them all. " + FLAGS["affine"].lower())
    gen["affine"] = {"text": aff}

    # ---------------- images
    meta = PngInfo()
    meta.add_text("Software", "PosterMaker 2.1")
    meta.add_text("Comment", FLAGS["meta"])
    im = gradient((20, 40, 110), (10, 120, 200))
    label(im, "NOTHING TO SEE HERE")
    im.save(ROOT / "assets/poster.png", pnginfo=meta)
    gen["meta"] = {"image": "assets/poster.png"}

    im = gradient((90, 30, 110), (230, 120, 60))
    label(im, "JUST A SUNSET")
    p = ROOT / "assets/sunset.png"
    im.save(p)
    p.write_bytes(p.read_bytes() + b"\n--- internal note ---\n" + FLAGS["eof"].encode() + b"\n")
    gen["eof"] = {"image": "assets/sunset.png"}

    im = gradient((15, 90, 70), (120, 200, 140))
    label(im, "PLAIN GRASS")
    px = im.load()
    bits = "".join(f"{b:08b}" for b in FLAGS["lsb"].encode() + b"\x00")
    i = 0
    for y in range(H):
        for x in range(W):
            if i >= len(bits):
                break
            r, g, b = px[x, y]
            px[x, y] = ((r & ~1) | int(bits[i]), g, b)
            i += 1
        if i >= len(bits):
            break
    im.save(ROOT / "assets/grass.png")
    gen["lsb"] = {"image": "assets/grass.png"}

    base = (28, 38, 88)
    im = Image.new("RGB", (W, H), base)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 46)
    t = FLAGS["contrast"]
    d.text(((W - d.textlength(t, font=f)) / 2, 150), t, font=f, fill=(base[0] + 3, base[1] + 3, base[2] + 3))
    im.save(ROOT / "assets/night.png")
    gen["contrast"] = {"image": "assets/night.png"}

    im = gradient((60, 20, 90), (200, 70, 120))
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    mf = ImageFont.truetype(FONT, 40)
    mt = FLAGS["bitplane"]
    md.text(((W - md.textlength(mt, font=mf)) / 2, 150), mt, font=mf, fill=255)
    px, mp_ = im.load(), mask.load()
    for y in range(H):
        for x in range(W):
            r, g, b = px[x, y]
            px[x, y] = (r, g, (b & ~4) | (4 if mp_[x, y] else 0))
    im.save(ROOT / "assets/plum.png")
    gen["bitplane"] = {"image": "assets/plum.png"}

    for k in WEB:
        gen[k] = {}
    for k, v in FLAGS.items():
        gen[k]["hash"] = sha(v)

    (ROOT / "js/data.js").write_text(
        "// Generated by tools/build.py. Flags are stored only as SHA-256 hashes.\n"
        "export const GEN = " + json.dumps(gen, indent=1) + ";\n")
    web = {k: FLAGS[k] for k in WEB}
    (ROOT / "js/webflags.js").write_text(
        "// Generated by tools/build.py. The simulated websites hand these out once you exploit them.\n"
        "export const WEB_FLAGS = " + json.dumps(web, indent=1) + ";\n")
    print("built", len(gen), "challenges")


if __name__ == "__main__":
    main()
