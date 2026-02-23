/**
 * apply_logo.js — Jimp v1 API 호환 버전
 */
const { Jimp } = require('jimp');
const path = require('path');
const fs = require('fs');

async function main() {
    let src = process.argv[2] || path.join(__dirname, 'logo_source.png');
    if (!fs.existsSync(src)) {
        console.error(`❌ 파일 없음: ${src}`);
        process.exit(1);
    }

    const iconsDir = path.join(__dirname, 'icons');
    if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

    console.log(`\n📂 소스: ${src}\n`);

    const img = await Jimp.read(src);

    // 정사각형 중앙 크롭
    const w = img.width, h = img.height;
    const minDim = Math.min(w, h);
    img.crop({ x: Math.floor((w - minDim) / 2), y: Math.floor((h - minDim) / 2), w: minDim, h: minDim });

    for (const size of [16, 32, 48, 128]) {
        const out = path.join(iconsDir, `icon${size}.png`);
        const clone = img.clone();
        clone.resize({ w: size, h: size });
        await clone.write(out);
        const kb = (fs.statSync(out).size / 1024).toFixed(1);
        console.log(`  ✅ icons/icon${size}.png  (${kb} KB)`);
    }

    console.log('\n🎉 완료! chrome://extensions/ 에서 SnapOCR을 새로고침하세요.\n');
}

main().catch(e => { console.error('❌', e.message); process.exit(1); });
