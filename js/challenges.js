import { GEN } from "./data.js";

export const CATEGORIES = [
  { id: "cipher", name: "Ciphers", blurb: "Decode secret messages." },
  { id: "stego", name: "Hidden in images", blurb: "Find what a picture is hiding." },
  { id: "web", name: "Web flaws", blurb: "Break practice websites that are built wrong on purpose." },
];

const h = (t, c) => ({ t, c });
const FORMAT = "Flags look like <code>FLAG{some_words}</code> and capital letters do not matter.";

const RAW = [
  { id: "atbash", cat: "cipher", title: "Mirror, mirror", pts: 50, tool: "workbench", text: GEN.atbash.text,
    desc: `A very old trick: the alphabet is flipped, so A becomes Z, B becomes Y, and so on. ${FORMAT}`,
    hints: [h("Open the Convert tab and look at the Atbash result.", 5), h("Each letter is replaced by the one the same distance from the other end of the alphabet.", 15)] },
  { id: "binary", cat: "cipher", title: "Ones and zeros", pts: 50, tool: "workbench", text: GEN.binary.text,
    desc: `Computers store letters as numbers, and numbers as bits. Every group of 8 bits here is one character. ${FORMAT}`,
    hints: [h("The Convert tab has a From binary result.", 5), h("Paste the whole message into the input box at the top.", 15)] },
  { id: "morse", cat: "cipher", title: "Dots and dashes", pts: 75, tool: "workbench", text: GEN.morse.text,
    desc: `Morse code. A slash separates words. The decoded words are the inside of the flag: join them with underscores and wrap them in <code>FLAG{ }</code>. ${FORMAT}`,
    hints: [h("The Convert tab decodes Morse for you.", 10), h("Five words become five parts of the flag: put _ between them.", 20)] },
  { id: "caesar", cat: "cipher", title: "Shift happens", pts: 100, tool: "workbench", text: GEN.caesar.text,
    desc: `Every letter in this message was moved along the alphabet by the same number of steps. Undo it and find the flag. ${FORMAT}`,
    hints: [h("Open the Caesar tab and look through all 26 shifts. Only one makes sense in English.", 10), h("The shift is 7.", 25)] },
  { id: "layers", cat: "cipher", title: "Like an onion", pts: 100, tool: "workbench", text: GEN.layers.text,
    desc: `This was wrapped in several layers of encoding. Peel them off in the right order. ${FORMAT}`,
    hints: [h("It ends in an equals sign, which is a sign of Base64.", 10), h("Base64 gives hex digits. Hex gives text that is still scrambled with ROT13 (Caesar with shift 13).", 25)] },
  { id: "vigenere", cat: "cipher", title: "Key to the briefing", pts: 200, tool: "workbench", text: GEN.vigenere.text,
    desc: `A Vigenère cipher: like Caesar, but the shift changes with every letter, following a keyword. The keyword is the name of the programme behind Cyber Sports Day, in one word. ${FORMAT}`,
    hints: [h("The competition is the Sentinel Cyber Sports Day.", 15), h("The key is SENTINEL.", 40)] },
  { id: "rail", cat: "cipher", title: "Zig-zag", pts: 200, tool: "workbench", text: GEN.rail.text,
    desc: `The letters were written in a zig-zag across a few rows, then read off row by row. Put them back. ${FORMAT}`,
    hints: [h("Open the Rail fence tab and try 2, 3 and 4 rails.", 15), h("It uses 3 rails.", 40)] },
  { id: "xor", cat: "cipher", title: "One byte", pts: 250, tool: "workbench", text: GEN.xor.text,
    desc: `These bytes (in hex) were scrambled by XOR with a single secret byte. A single byte only has 256 possible values. ${FORMAT}`,
    hints: [h("The XOR tab tries every key and sorts the results by how readable they are.", 20), h("The key is 0x2A, which is 42.", 50)] },
  { id: "subst", cat: "cipher", title: "Count the letters", pts: 300, tool: "workbench", text: GEN.subst.text,
    desc: `Every letter was swapped for a different one, always the same swap. Count which letters appear most and work it out. The message is English. ${FORMAT}`,
    hints: [h("In English the most common letters are E, T, A, O, I and N. The Frequency tab counts them for you.", 25), h("Short words help. Look for a one-letter word, and for the word that appears three times near the end.", 60)] },

  { id: "affine", cat: "cipher", title: "Two keys", pts: 350, tool: "workbench", text: GEN.affine.text,
    desc: `An affine cipher turns each letter into a number x, computes <code>a·x + b</code> (mod 26), and turns it back into a letter. It is stronger than Caesar, but it only has 312 possible keys. ${FORMAT}`,
    hints: [h("The Affine tab tries every key and ranks them. You do not have to do the maths.", 30), h("Read the top rows. The right key makes a clear English sentence.", 60), h("The key is a=7, b=11.", 120)] },

  { id: "meta", cat: "stego", title: "The fine print", pts: 100, tool: "image", image: GEN.meta.image,
    desc: `Nothing looks odd in this poster, because the secret is not in its pixels. Files carry extra information about themselves. ${FORMAT}`,
    hints: [h("Use the Metadata tab. A PNG can store text notes in its chunks.", 10), h("Look for the chunk called Comment.", 25)] },
  { id: "contrast", cat: "stego", title: "Squint", pts: 150, tool: "image", image: GEN.contrast.image,
    desc: `This picture looks like one flat colour, but text is hiding in it. It is only about three shades different from the background. ${FORMAT}`,
    hints: [h("The Enhance tab stretches the colours so tiny differences become obvious.", 15), h("Press Auto contrast, then raise the gain if it is still faint.", 35)] },
  { id: "eof", cat: "stego", title: "After the end", pts: 200, tool: "image", image: GEN.eof.image,
    desc: `A PNG file ends with a marker called IEND, and programs stop reading there. A file can still carry extra data after it. ${FORMAT}`,
    hints: [h("Open the Strings tab. It lists readable text found anywhere in the file.", 20), h("Look at the very end of the file in the Hex tab, after the IEND chunk.", 40)] },
  { id: "lsb", cat: "stego", title: "Least significant", pts: 300, tool: "image", image: GEN.lsb.image,
    desc: `Changing the lowest bit of a colour value shifts it by 1 out of 255, which nobody can see. Here, one channel's lowest bits were used to store a message. ${FORMAT}`,
    hints: [h("The LSB tab reads the lowest bits of a colour channel and turns them into letters. Try each channel.", 25), h("It is in the Red channel, bit 0. The message stops at the first zero byte.", 60)] },
  { id: "bitplane", cat: "stego", title: "Hidden layer", pts: 250, tool: "image", image: GEN.bitplane.image,
    desc: `Every colour value is eight bits. The top bits make the picture, but a lower bit can draw a second picture on top, that nobody sees. There are 24 bit planes here (3 colours, 8 bits). One of them shows text. ${FORMAT}`,
    hints: [h("Use the Bit planes tab. It shows one bit of one colour channel as black and white.", 20), h("Do not start at bit 7, that just shows the main picture. Try the low and middle bits.", 40), h("Blue channel, bit 2.", 80)] },

  { id: "urlparam", cat: "web", title: "Ask nicely", pts: 75, tool: "web", site: "urlparam",
    desc: `<b>Target:</b> game-scores.example. Your profile page is controlled by values in the address. ${FORMAT}`,
    hints: [h("Click My profile and read the address bar after the ?", 10), h("Change admin=false to admin=true and press Go.", 25)] },
  { id: "robots", cat: "web", title: "Please do not look here", pts: 100, tool: "web", site: "robots",
    desc: `<b>Target:</b> daily-notes.example (a practice site). The owner asked search engines to stay away from some pages. Humans can read that request too. ${FORMAT}`,
    hints: [h("Websites list the pages they want crawlers to skip in a file called /robots.txt.", 10), h("robots.txt names a folder called /admin-backup/. Visit it.", 25)] },
  { id: "source", cat: "web", title: "View source", pts: 100, tool: "web", site: "source",
    desc: `<b>Target:</b> launch-page.example. The page looks empty, but what you see is not everything the server sent. ${FORMAT}`,
    hints: [h("Open the Source tab to read the page's raw HTML.", 10), h("Developers leave notes in comments that start with <code>&lt;!--</code>.", 25)] },
  { id: "clientpw", cat: "web", title: "Trust the client", pts: 150, tool: "web", site: "clientpw",
    desc: `<b>Target:</b> vault.example. The vault checks your password. Ask yourself where that check runs. ${FORMAT}`,
    hints: [h("Open the Source tab and read the script at the bottom.", 15), h("The expected password is stored in Base64. Decode it in the Workbench (Convert tab) and type it in.", 35)] },
  { id: "cookie", cat: "web", title: "Cookie jar", pts: 200, tool: "web", site: "cookie",
    desc: `<b>Target:</b> members.example. The site decides who you are from a cookie that your browser keeps, and you control your browser. Get into the admin panel. ${FORMAT}`,
    hints: [h("Open the Cookies tab. The role cookie value looks like Base64.", 15), h("Decode it (it says guest), encode the word admin, save the new value, then visit /admin.", 40)] },
  { id: "idor", cat: "web", title: "Someone else's note", pts: 200, tool: "web", site: "idor",
    desc: `<b>Target:</b> notes.example. You are alice and you can read your own note. Can you read notes that are not yours? ${FORMAT}`,
    hints: [h("Click View my note and look at the number in the address.", 15), h("Try other ids. The admin is user 1.", 40)] },
  { id: "traversal", cat: "web", title: "Climb out", pts: 250, tool: "web", site: "traversal",
    desc: `<b>Target:</b> docs-viewer.example. The viewer opens files from a <code>docs</code> folder. A secret folder sits next to it. In file paths, <code>../</code> means "go up one folder". The site has a filter, but it is not very smart. ${FORMAT}`,
    hints: [h("Open a document and look at the file= part of the address. Try file=../secret/passwords.txt and read what the page says about its filter.", 20), h("The filter removes ../ once. What if removing it leaves a new ../ behind?", 50), h("Use file=....//secret/flag.txt", 100)] },
  { id: "cmdi", cat: "web", title: "Chained commands", pts: 300, tool: "web", site: "cmdi",
    desc: `<b>Target:</b> net-tools.example. A ping tool builds a shell command with the host you give it. A semicolon (;) lets a shell run a second command after the first. Find the file the server keeps and read it. ${FORMAT}`,
    hints: [h("Try the host 127.0.0.1; ls and read the output.", 25), h("The command cat shows a file's contents.", 50), h("Host: 127.0.0.1; cat flag.txt", 100)] },
  { id: "sqli", cat: "web", title: "Quote trouble", pts: 250, tool: "web", site: "sqli",
    desc: `<b>Target:</b> staff-login.example. The login pastes what you type straight into a database query. Get in as the admin without knowing the password. ${FORMAT}`,
    hints: [h("Type a single quote (') in the username and read the error. The page even shows you the query.", 20), h("The two dashes (--) start a comment, so everything after them is ignored.", 40), h("Username: admin'--  with any password. Or make the condition always true with ' OR '1'='1", 80)] },
  { id: "xss", cat: "web", title: "Scripts everywhere", pts: 300, tool: "web", site: "xss",
    desc: `<b>Target:</b> shop-search.example. The search page repeats your search back to you. Make it run your own script and steal the visitor's session token. The page is in a sealed sandbox, so this is safe. ${FORMAT}`,
    hints: [h("Search for some bold HTML such as <code>&lt;b&gt;hi&lt;/b&gt;</code>. If it turns bold, the page is not escaping your input.", 25), h("The page has a variable <code>sessionToken</code> and a function <code>sendToAttacker()</code>. Make the page call it.", 55), h("Search for <code>&lt;script&gt;sendToAttacker(sessionToken)&lt;/script&gt;</code>", 100)] },
  { id: "jwt", cat: "web", title: "Signed by nobody", pts: 350, tool: "web", site: "jwt",
    desc: `<b>Target:</b> staff-portal.example. You log in with a token in a cookie called session. A JSON Web Token has three parts separated by dots: a header, a payload and a signature. Each is Base64 text. Become an admin. ${FORMAT}`,
    hints: [h("Open the Cookies tab. Decode the first two parts in the Workbench Convert tab. Part 2 says role: user.", 30), h("The header says which algorithm checks the signature. A badly built server may believe a token that says it needs no signature (alg: none).", 70), h("Header {\"alg\":\"none\",\"typ\":\"JWT\"} and payload {\"user\":\"guest\",\"role\":\"admin\"}, each turned into Base64, joined with a dot and a final dot at the end. Padding = signs can be left out.", 130)] },
];

// easiest first inside each category
const ORDER = CATEGORIES.map((c) => c.id);
export const CHALLENGES = RAW.map((c, i) => [c, i]).sort(([a, i], [b, j]) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat) || a.pts - b.pts || i - j).map(([c]) => c);

export const byId = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
export const hashOf = (id) => GEN[id].hash;
export const totalPoints = () => CHALLENGES.reduce((s, c) => s + c.pts, 0);
