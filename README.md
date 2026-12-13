# Flag Lab

**Live:** [devadd2105-max.github.io/Flag-Lab/](https://devadd2105-max.github.io/Flag-Lab/)

A free, offline-friendly **capture-the-flag practice kit**. 26 puzzles from easy (50 points) to hard (350 points), a built-in scoreboard, and a result-code system so a club can compare scores. Everything runs in the browser: no accounts, no server, nothing to install.

Made by Balamurugan Devadarshan for the Infocomm Club.

## What is inside

| Category | Puzzles | Skills |
|---|---|---|
| Ciphers (10) | Atbash, binary, Morse, Caesar, layered encodings, Vigenère, rail fence, single-byte XOR, substitution (frequency analysis), affine | classical cryptography and encodings |
| Hidden in images (5) | PNG metadata, low-contrast text, data after the end of the file, bit planes, least-significant-bit messages | basic steganography and forensics |
| Web flaws (11) | robots.txt, view source, client-side password, URL tampering, cookie tampering, IDOR, path traversal, SQL injection, command injection, reflected XSS, JWT `alg: none` | the classic web vulnerabilities |

Built-in tools: a **Workbench** (Caesar, Vigenère, converters, XOR, rail fence, affine, frequency analysis) and an **Image lab** (metadata, hex, strings, bit planes, LSB reader, contrast enhance). The web challenges run in a **simulated browser** inside the page, so nothing real is ever attacked.

## How to play

1. Pick a challenge, read the description, use the tools.
2. Submit the flag, which looks like `FLAG{some_words}` (capitals do not matter).
3. Hints are optional and each one costs points (a solve is always worth at least 10).
4. Open **Scoreboard**, enter your name and copy your **result code**. A club organiser pastes everyone's codes into the leaderboard box to rank them.

The result code is an honour system: it is checked for impossible values but it is not tamper-proof.

## Run it

It is a static site with no build step.

```
python3 -m http.server 8000
```

Then open <http://localhost:8000>. It also works on GitHub Pages as it is. (Opening `index.html` straight from the disk will not work, because browsers block ES modules from `file://`.)

## Safety

- The vulnerable "websites" are small simulations written in JavaScript. They run inside a sandboxed iframe (`allow-scripts allow-forms`, no same-origin access), so even the XSS puzzle cannot touch the kit, your cookies or your storage.
- Flags are stored only as SHA-256 hashes in `js/data.js`. Progress is saved in your own browser (`localStorage`) and never sent anywhere.
- Practise these techniques only on systems you own or have written permission to test.

## For organisers: no spoilers please

The answers are in `tools/build.py` (which generates the images and data) and `js/webflags.js`. Do not open them if you want to play fairly. To change a flag or a puzzle, edit `tools/build.py` and run:

```
python3 tools/build.py
```

## Tests

```
node --test tests/                 # solves every puzzle the way a player would
python3 -m pytest tests -q         # checks the generated images, and plays the whole kit in Chrome
```

(The browser tests need Playwright and Chrome; they skip themselves if Chrome is missing.)
