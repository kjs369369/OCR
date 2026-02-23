/**
 * resize_logo.js
 * 업로드된 로고 이미지를 크롬 확장프로그램 아이콘 사이즈로 리사이징
 * 사용법: node resize_logo.js <이미지경로>
 * 예시: node resize_logo.js logo_source.png
 */

const Jimp = require('jimp');
const path = require('path');
const fs = require('fs');

async function main() {
    const src = process.argv[2];
    if (!src || !fs.existsSync(src)) {
        console.error('❌ 사용법: node resize_logo.js <이미지경로>');
        process.exit(1);
    }

    const iconsDir = path.join(__dirname, 'icons');
    if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

    console.log(`📂 소스 이미지: ${src}`);

    const img = await Jimp.read(src);

    for (const size of [16, 32, 48, 128]) {
        const out = path.join(iconsDir, `icon${size}.png`);
        await img.clone()
            .resize(size, size)
            .writeAsync(out);
        const kb = (fs.statSync(out).size / 1024).toFixed(1);
        console.log(`✅ icons/icon${size}.png  (${kb} KB)`);
    }

    // 팝업 로고용 큰 버전도 저장 (선택)
    const logoOut = path.join(__dirname, 'icons', 'logo.png');
    await img.clone().resize(256, 256).writeAsync(logoOut);
    console.log(`✅ icons/logo.png  (256×256, 팝업 로고용)`);

    console.log('\n🎉 모든 아이콘 변환 완료! Chrome에서 확장프로그램을 새로고침하세요.');
}

main().catch(e => { console.error('❌ 오류:', e.message); process.exit(1); });
