/**
 * SnapOCR Setup Script
 * 1) Tesseract.js dist files → libs/
 * 2) PNG icons (pure Node.js, zero deps)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/* ─── 1. Copy Tesseract files ─── */
const libsDir = path.join(__dirname, 'libs');
if (!fs.existsSync(libsDir)) fs.mkdirSync(libsDir);

const nmDir = path.join(__dirname, 'node_modules');

const copies = [
    ['tesseract.js/dist/tesseract.min.js', 'tesseract.min.js'],
    ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
];

// Also copy tesseract.js-core files
const coreDir = path.join(nmDir, 'tesseract.js-core');
if (fs.existsSync(coreDir)) {
    fs.readdirSync(coreDir)
        .filter(f => f.endsWith('.wasm.js') || f.endsWith('.wasm'))
        .forEach(f => copies.push([`tesseract.js-core/${f}`, f]));
}

let ok = 0;
for (const [rel, dest] of copies) {
    const src = path.join(nmDir, rel);
    const dst = path.join(libsDir, dest);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dst);
        const kb = (fs.statSync(dst).size / 1024).toFixed(1);
        console.log(`✅ libs/${dest}  (${kb} KB)`);
        ok++;
    } else {
        console.warn(`⚠️  Not found: ${rel}`);
    }
}
console.log(`\nTesseract: ${ok} files copied to libs/\n`);

/* ─── 2. Generate PNG icons ─── */
const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c;
    }
    return t;
})();

function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
}

function d(x1, y1, x2, y2) { return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2); }

function inRR(px, py, s, r) {
    if (px < 0 || px >= s || py < 0 || py >= s) return false;
    if (px < r && py < r) return d(px, py, r, r) < r;
    if (px >= s - r && py < r) return d(px, py, s - r, r) < r;
    if (px < r && py >= s - r) return d(px, py, r, s - r) < r;
    if (px >= s - r && py >= s - r) return d(px, py, s - r, s - r) < r;
    return true;
}

function makePNG(size) {
    const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const IHDR_DATA = Buffer.alloc(13);
    IHDR_DATA.writeUInt32BE(size, 0); IHDR_DATA.writeUInt32BE(size, 4);
    IHDR_DATA[8] = 8; IHDR_DATA[9] = 6; // 8-bit RGBA

    const rr = Math.max(2, Math.round(size * 0.22));
    const rows = [];

    for (let y = 0; y < size; y++) {
        const row = Buffer.alloc(1 + size * 4);
        row[0] = 0;
        for (let x = 0; x < size; x++) {
            const off = 1 + x * 4;
            if (!inRR(x, y, size, rr)) { continue; } // transparent (default 0)

            // BG gradient
            let R = 26, G = 29, B = 39, A = 255;

            // Camera body (rect covering lower ~65%)
            const cT = size * .30, cB = size * .84, cL = size * .10, cR = size * .90;
            if (y >= cT && y < cB && x >= cL && x < cR) {
                const t = (x - cL) / (cR - cL);
                R = Math.round(108 - (108 - 155) * t);   // #6C63FF → #9B8BFF
                G = Math.round(99 - (99 - 139) * t);
                B = 255; A = 235;
            }

            // Camera bump (top notch)
            const bL = size * .33, bR = size * .55, bT = size * .14, bB = size * .32;
            if (x >= bL && x < bR && y >= bT && y < bB) { R = 108; G = 99; B = 255; A = 235; }

            // Flash dot
            const fX = size * .72, fY = size * .22, fR = size * .055;
            if (d(x, y, fX, fY) < fR) { R = 250; G = 204; B = 21; A = 240; }

            // Lens outer
            const lX = size * .50, lY = size * .57, lRo = size * .195, lRm = size * .13, lRi = size * .07;
            const ld = d(x, y, lX, lY);
            if (ld < lRo) {
                if (ld > lRm) { R = 26; G = 29; B = 39; A = 255; }         // dark ring
                else if (ld > lRi) { R = 108; G = 99; B = 255; A = 220; }  // purple iris
                else { R = 230; G = 230; B = 255; A = 255; }              // bright center
            }

            // tiny highlight inside lens
            if (d(x, y, lX - lRi * .5, lY - lRi * .5) < lRi * .35) { R = 255; G = 255; B = 255; A = 200; }

            row[off] = R; row[off + 1] = G; row[off + 2] = B; row[off + 3] = A;
        }
        rows.push(row);
    }

    const raw = Buffer.concat(rows);
    const comp = zlib.deflateSync(raw, { level: 9 });
    return Buffer.concat([SIG, chunk('IHDR', IHDR_DATA), chunk('IDAT', comp), chunk('IEND', Buffer.alloc(0))]);
}

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

for (const s of [16, 32, 48, 128]) {
    const buf = makePNG(s);
    const file = path.join(iconsDir, `icon${s}.png`);
    fs.writeFileSync(file, buf);
    console.log(`✅ icons/icon${s}.png  (${buf.length} bytes)`);
}

console.log('\n🎉 Setup complete! Ready to load in Chrome.');
