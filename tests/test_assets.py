"""Checks the generated pictures really hide what the puzzles say, using a different decoder than the web page."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build  # noqa: E402


def sha(s):
    return hashlib.sha256(s.strip().lower().encode()).hexdigest()


def gen():
    out = subprocess.run(["node", "-e", f"import('{ROOT}/js/data.js').then(m=>console.log(JSON.stringify(m.GEN)))"],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def test_every_flag_hash_matches():
    g = gen()
    assert set(g) == set(build.FLAGS)
    for k, flag in build.FLAGS.items():
        assert g[k]["hash"] == sha(flag), k


def test_lsb_message_is_in_red_bit_zero():
    im = Image.open(ROOT / "assets/grass.png").convert("RGB")
    bits = "".join(str(r & 1) for r, _, _ in im.getdata())
    data = bytes(int(bits[i:i + 8], 2) for i in range(0, len(bits) - 7, 8))
    assert data.split(b"\x00")[0].decode() == build.FLAGS["lsb"]
    g_bits = "".join(str(gc & 1) for _, gc, _ in im.getdata())
    assert build.FLAGS["lsb"].encode().hex() not in bytes(int(g_bits[i:i + 8], 2) for i in range(0, 400, 8)).hex()


def test_trailing_data_after_iend():
    raw = (ROOT / "assets/sunset.png").read_bytes()
    tail = raw[raw.index(b"IEND") + 8:]
    assert build.FLAGS["eof"].encode() in tail
    assert Image.open(ROOT / "assets/sunset.png").size == (640, 360)       # still a valid, normal-looking picture


def test_metadata_comment():
    assert Image.open(ROOT / "assets/poster.png").info["Comment"] == build.FLAGS["meta"]


def test_contrast_text_is_invisible_but_real():
    im = Image.open(ROOT / "assets/night.png").convert("RGB")
    vals = sorted(set(im.getdata()))
    lo, hi = vals[0], vals[-1]
    assert max(h - l for h, l in zip(hi, lo)) == 3, "text should differ from the background by 3 levels at most"
    assert len([p for p in im.getdata() if p != lo]) > 500, "there must be real text pixels"


def test_python_and_js_ciphers_agree():
    g = gen()
    assert g["caesar"]["text"] == build.caesar("Welcome to the lab. Your first flag is " + build.FLAGS["caesar"], 7)
    assert g["rail"]["text"] == build.rail_enc("The password is " + build.FLAGS["rail"], 3)


def test_substitution_is_a_valid_permutation_and_solvable_by_frequency():
    text = gen()["subst"]["text"].lower()
    letters = [c for c in text if c.isalpha()]
    # the most common cipher letter should stand for 'e' in a long English passage
    top = max(set(letters), key=letters.count)
    plain = ("frequency analysis is how codebreakers beat simple substitution ciphers. the letter e is the most "
             "common one in english text, so the cipher letter that appears most often is probably e. then come t "
             "and a. use that to start guessing, then look for short words. " + build.FLAGS["subst"].lower())
    pl = [c for c in plain if c.isalpha()]
    assert max(set(pl), key=pl.count) == "e"
    assert len(letters) == len(pl)
    # mapping is consistent: same plain letter always gives the same cipher letter
    pairs = {}
    for c, p in zip(letters, pl):
        assert pairs.setdefault(p, c) == c
    assert len(set(pairs.values())) == len(pairs)
    assert re.search(r"[a-z]\{", text)


def test_bitplane_text_is_in_blue_bit_2():
    im = Image.open(ROOT / "assets/plum.png").convert("RGB")
    px = im.load()
    on = sum(1 for y in range(im.height) for x in range(im.width) if px[x, y][2] & 4)
    assert 500 < on < im.width * im.height * 0.2                     # a text-sized shape, not noise or empty
    assert all(not (px[x, y][2] & 4) for x in range(10) for y in range(10))
