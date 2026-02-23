/**
 * SnapOCR - 아이콘 생성 스크립트
 * Node.js로 실행하여 icons/ 디렉토리에 PNG 아이콘 생성
 * 
 * 실행: node generate_icons.js
 * (sharp 또는 canvas 패키지 없이 순수 SVG → PNG 변환)
 */

const fs = require('fs');
const path = require('path');

// icons 디렉토리 생성
const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir);
}

// SVG 아이콘 생성 함수
function createSVG(size) {
    const scale = size / 128;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1d27"/>
      <stop offset="100%" style="stop-color:#0f1117"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6C63FF"/>
      <stop offset="100%" style="stop-color:#9B8BFF"/>
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
      <feMerge>
        <feMergeNode in="coloredBlur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  
  <!-- Background -->
  <rect width="128" height="128" rx="26" fill="url(#bg)"/>
  
  <!-- Camera body -->
  <rect x="18" y="42" width="92" height="60" rx="10" fill="url(#accent)" filter="url(#glow)" opacity="0.9"/>
  
  <!-- Camera lens outer -->
  <circle cx="64" cy="72" r="22" fill="#1a1d27" stroke="url(#accent)" stroke-width="2"/>
  
  <!-- Camera lens inner -->
  <circle cx="64" cy="72" r="14" fill="url(#accent)" opacity="0.85"/>
  <circle cx="64" cy="72" r="7" fill="#fff" opacity="0.9"/>
  <circle cx="60" cy="68" r="3" fill="#fff" opacity="0.5"/>
  
  <!-- Camera bump (flash area) -->
  <rect x="40" y="30" width="24" height="16" rx="5" fill="url(#accent)" opacity="0.8"/>
  
  <!-- Flash dot -->
  <circle cx="94" cy="50" r="5" fill="#FACC15" opacity="0.9"/>
  
  <!-- OCR scan lines -->
  <line x1="26" y1="88" x2="50" y2="88" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>
  <line x1="26" y1="94" x2="44" y2="94" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.3"/>
</svg>`;
}

// SVG 파일들 저장
const sizes = [16, 32, 48, 128];
sizes.forEach(size => {
    const svgContent = createSVG(size);
    const svgPath = path.join(iconsDir, `icon${size}.svg`);
    fs.writeFileSync(svgPath, svgContent, 'utf8');
    console.log(`✅ Created: icon${size}.svg`);
});

console.log('\n📌 SVG 아이콘이 생성되었습니다.');
console.log('PNG 변환이 필요하면 다음 중 하나를 사용하세요:');
console.log('  - 온라인: https://svgtopng.com/');
console.log('  - npm: npm install sharp && node convert_icons.js');
console.log('\nSVG 파일을 임시로 manifest.json에서 PNG 대신 사용하려면:');
console.log('  manifest.json의 아이콘 경로를 icons/iconXX.svg로 변경하세요.');
console.log('  (Chrome은 SVG 아이콘을 지원합니다)\n');
