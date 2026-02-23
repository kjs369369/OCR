/* =============================================
   SnapOCR - Popup Script (Fixed)
   ============================================= */

// ─── State ───────────────────────────────────
let currentImageDataUrl = null;
let croppedImageDataUrl = null;
let selectedLang = 'kor+eng';

// ─── DOM ─────────────────────────────────────
const previewPlaceholder = document.getElementById('previewPlaceholder');
const previewImage = document.getElementById('previewImage');
const previewOverlay = document.getElementById('previewOverlay');
const actionSection = document.getElementById('actionSection');
const ocrSection = document.getElementById('ocrSection');
const statusDot = document.getElementById('statusDot');
const captureFullBtn = document.getElementById('captureFullBtn');
const captureAreaBtn = document.getElementById('captureAreaBtn');
const savePngBtn = document.getElementById('savePngBtn');
const copyImageBtn = document.getElementById('copyImageBtn');
const ocrBtn = document.getElementById('ocrBtn');
const copyTextBtn = document.getElementById('copyTextBtn');
const ocrProgress = document.getElementById('ocrProgress');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const ocrResult = document.getElementById('ocrResult');
const resultText = document.getElementById('resultText');
const toast = document.getElementById('toast');

// ─── Language toggle ─────────────────────────
document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedLang = btn.dataset.lang;
    });
});

// ─── Init: restore last capture ──────────────
(async () => {
    try {
        const stored = await chrome.storage.local.get(['lastCapture', 'lastCaptureRect', 'captureType']);
        if (stored.lastCapture) {
            currentImageDataUrl = stored.lastCapture;
            if (stored.captureType === 'area' && stored.lastCaptureRect) {
                croppedImageDataUrl = await cropImage(stored.lastCapture, stored.lastCaptureRect);
            } else {
                croppedImageDataUrl = stored.lastCapture;
            }
            showPreview(croppedImageDataUrl);
            enableActions();
        }
    } catch (e) { /* no previous capture */ }
})();

// ─── Background message listener ─────────────
chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'areaSelected') handleAreaCaptured(message);
    if (message.action === 'selectionCancelled') showToast('영역 선택이 취소되었습니다.', 'info');
});

// Watch storage for area-capture result (popup was closed during selection)
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.lastCapture) return;
    (async () => {
        const stored = await chrome.storage.local.get(['lastCapture', 'lastCaptureRect', 'captureType']);
        currentImageDataUrl = stored.lastCapture;
        if (stored.captureType === 'area' && stored.lastCaptureRect) {
            croppedImageDataUrl = await cropImage(stored.lastCapture, stored.lastCaptureRect);
        } else {
            croppedImageDataUrl = stored.lastCapture;
        }
        showPreview(croppedImageDataUrl);
        enableActions();
        showToast('✅ 캡처 완료!', 'success');
    })();
});

// ─── Full-page capture ───────────────────────
captureFullBtn.addEventListener('click', async () => {
    captureFullBtn.disabled = true;
    captureFullBtn.innerHTML = '<span class="spin">↻</span> 캡처 중...';
    try {
        const res = await sendMsg({ action: 'captureTab' });
        if (res.success) {
            currentImageDataUrl = res.dataUrl;
            croppedImageDataUrl = res.dataUrl;
            showPreview(res.dataUrl);
            enableActions();
            showToast('✅ 전체 화면 캡처 완료!', 'success');
        } else {
            showToast('❌ ' + (res.error || '캡처 실패'), 'error');
        }
    } catch (e) {
        showToast('❌ 오류: ' + e.message, 'error');
    }
    captureFullBtn.disabled = false;
    captureFullBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> 전체 화면`;
});

// ─── Area selection capture ──────────────────
captureAreaBtn.addEventListener('click', async () => {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        await chrome.tabs.sendMessage(tab.id, { action: 'startAreaSelection' });
        window.close();
    } catch (e) {
        // content script not yet injected → inject then retry
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
            await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
            await chrome.tabs.sendMessage(tab.id, { action: 'startAreaSelection' });
            window.close();
        } catch (e2) {
            showToast('❌ 이 페이지에서는 지원되지 않습니다.', 'error');
        }
    }
});

// ─── PNG Save ────────────────────────────────
savePngBtn.addEventListener('click', () => {
    if (!croppedImageDataUrl) return;
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const link = document.createElement('a');
    link.download = `snapocr_${ts}.png`;
    link.href = croppedImageDataUrl;
    link.click();
    showToast('✅ PNG 저장 완료!', 'success');
});

// ─── Image copy ──────────────────────────────
copyImageBtn.addEventListener('click', async () => {
    if (!croppedImageDataUrl) return;
    copyImageBtn.disabled = true;
    try {
        await copyImageToClipboard(croppedImageDataUrl);
        showToast('✅ 이미지가 클립보드에 복사되었습니다!', 'success');
    } catch (e) {
        console.error('Copy error:', e);
        showToast('❌ 복사 실패: ' + e.message, 'error');
    } finally {
        copyImageBtn.disabled = false;
    }
});

// ─── OCR ─────────────────────────────────────
ocrBtn.addEventListener('click', async () => {
    if (!croppedImageDataUrl) return;
    ocrBtn.disabled = true;
    ocrProgress.style.display = 'flex';
    ocrResult.style.display = 'none';
    setProgress(0, '초기화 중...');

    try {
        const text = await runOCR(croppedImageDataUrl, selectedLang);
        resultText.value = text || '(텍스트를 인식하지 못했습니다)';
        ocrProgress.style.display = 'none';
        ocrResult.style.display = 'flex';
        showToast('✅ OCR 추출 완료!', 'success');
    } catch (e) {
        ocrProgress.style.display = 'none';
        showToast('❌ OCR 오류: ' + e.message, 'error');
        console.error('[OCR]', e);
    } finally {
        ocrBtn.disabled = false;
    }
});

// ─── Copy text ───────────────────────────────
copyTextBtn.addEventListener('click', async () => {
    const txt = resultText.value;
    if (!txt) return;
    try {
        await navigator.clipboard.writeText(txt);
        const orig = copyTextBtn.innerHTML;
        copyTextBtn.classList.add('copied');
        copyTextBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> 복사됨`;
        setTimeout(() => {
            copyTextBtn.classList.remove('copied');
            copyTextBtn.innerHTML = orig;
        }, 2000);
        showToast('✅ 텍스트 복사 완료!', 'success');
    } catch {
        showToast('❌ 텍스트 복사 실패', 'error');
    }
});

/* ─────────────────────────────────────────────
   OCR Engine — uses locally loaded Tesseract.js
   (loaded via <script src="libs/tesseract.min.js"> in popup.html)
   ───────────────────────────────────────────── */
async function runOCR(imageDataUrl, lang) {
    if (typeof Tesseract === 'undefined') {
        throw new Error('Tesseract.js가 로드되지 않았습니다. libs/ 폴더를 확인하세요.');
    }

    // Determine which core file to use (prefer simd-lstm if available)
    const coreFile = 'tesseract-core-simd-lstm.wasm.js';
    const corePath = chrome.runtime.getURL(`libs/${coreFile}`);
    const workerPath = chrome.runtime.getURL('libs/worker.min.js');

    setProgress(5, '언어팩 로드 중...');

    const langArr = lang.split('+'); // e.g. ['kor','eng']

    const worker = await Tesseract.createWorker(langArr, 1, {
        workerPath,
        corePath,
        langPath: 'https://tessdata.projectnaptha.com/4.0.0',
        workerBlobURL: false,
        logger: m => {
            console.log('[Tesseract]', m.status, m.progress);
            if (m.status === 'loading tesseract core') setProgress(15, '코어 로드 중...');
            else if (m.status === 'initializing tesseract') setProgress(30, '초기화 중...');
            else if (m.status === 'loading language traineddata') setProgress(50, '언어 데이터 다운로드 중... (최초 1회)');
            else if (m.status === 'initializing api') setProgress(70, 'API 준비 중...');
            else if (m.status === 'recognizing text') {
                const pct = Math.round((m.progress || 0) * 100);
                setProgress(70 + pct * 0.28, `텍스트 인식 중... ${pct}%`);
            }
        }
    });

    setProgress(85, '텍스트 인식 중...');
    const { data: { text } } = await worker.recognize(imageDataUrl);
    await worker.terminate();
    setProgress(100, '완료!');

    return text.trim();
}

/* ─────────────────────────────────────────────
   Image clipboard copy
   Uses canvas → toBlob → ClipboardItem approach
   ───────────────────────────────────────────── */
function copyImageToClipboard(dataUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext('2d').drawImage(img, 0, 0);

            canvas.toBlob(async blob => {
                if (!blob) { reject(new Error('Blob 생성 실패')); return; }
                try {
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                    resolve();
                } catch (e) {
                    reject(e);
                }
            }, 'image/png');
        };
        img.onerror = () => reject(new Error('이미지 로드 실패'));
        img.src = dataUrl;
    });
}

/* ─────────────────────────────────────────────
   Image crop via Canvas
   ───────────────────────────────────────────── */
function cropImage(dataUrl, rect) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const w = rect.width || rect.cssWidth;
            const h = rect.height || rect.cssHeight;
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, rect.x, rect.y, w, h, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = dataUrl;
    });
}

/* ─────────────────────────────────────────────
   Helpers
   ───────────────────────────────────────────── */
function showPreview(dataUrl) {
    previewPlaceholder.style.display = 'none';
    previewImage.src = dataUrl;
    previewImage.style.display = 'block';
    previewOverlay.style.display = 'flex';
    statusDot.classList.add('active');
    statusDot.title = '캡처됨';
}

function enableActions() {
    savePngBtn.disabled = false;
    copyImageBtn.disabled = false;
    ocrBtn.disabled = false;
    actionSection.style.display = 'flex';
    ocrSection.style.display = 'flex';
}

function setProgress(pct, msg) {
    progressFill.style.width = Math.min(pct, 100) + '%';
    progressText.textContent = msg;
}

async function handleAreaCaptured(message) {
    if (message.response?.success) {
        currentImageDataUrl = message.response.dataUrl;
        try {
            croppedImageDataUrl = await cropImage(currentImageDataUrl, message.rect);
            showPreview(croppedImageDataUrl);
            enableActions();
            showToast('✅ 영역 캡처 완료!', 'success');
        } catch { showToast('❌ 이미지 크롭 실패', 'error'); }
    } else {
        showToast('❌ 영역 캡처 실패', 'error');
    }
}

function sendMsg(msg) {
    return new Promise((res, rej) => {
        chrome.runtime.sendMessage(msg, r => {
            if (chrome.runtime.lastError) rej(chrome.runtime.lastError);
            else res(r);
        });
    });
}

let _toastTimer;
function showToast(msg, type = 'info') {
    toast.textContent = msg;
    toast.className = 'toast show' + (type === 'success' ? ' success' : type === 'error' ? ' error' : '');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}
