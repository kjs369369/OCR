/* =============================================
   SnapOCR - Content Script
   영역 선택 드래그 기능
   ============================================= */

let isSelecting = false;
let overlay = null;
let selectionEl = null;
let hintEl = null;
let dimensionsEl = null;
let cancelBtn = null;
let startX = 0, startY = 0;

/**
 * 영역 선택 UI 초기화
 */
function initAreaSelection() {
    if (overlay) cleanup();

    // 오버레이
    overlay = document.createElement('div');
    overlay.id = 'snapocr-overlay';
    document.body.appendChild(overlay);

    // 선택 박스
    selectionEl = document.createElement('div');
    selectionEl.id = 'snapocr-selection';
    selectionEl.style.display = 'none';
    document.body.appendChild(selectionEl);

    // 힌트
    hintEl = document.createElement('div');
    hintEl.id = 'snapocr-hint';
    hintEl.innerHTML = '🖱️ 드래그하여 캡처 영역을 선택하세요<small>ESC로 취소</small>';
    document.body.appendChild(hintEl);

    // 치수 표시
    dimensionsEl = document.createElement('div');
    dimensionsEl.id = 'snapocr-dimensions';
    dimensionsEl.style.display = 'none';
    document.body.appendChild(dimensionsEl);

    // 취소 버튼
    cancelBtn = document.createElement('button');
    cancelBtn.id = 'snapocr-cancel-btn';
    cancelBtn.innerHTML = '✕ 취소';
    cancelBtn.addEventListener('click', () => {
        cleanup();
        chrome.runtime.sendMessage({ action: 'selectionCancelled' });
    });
    document.body.appendChild(cancelBtn);

    // 이벤트 리스너
    overlay.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('keydown', onKeyDown);
}

function onMouseDown(e) {
    e.preventDefault();
    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;

    selectionEl.style.display = 'block';
    selectionEl.style.left = startX + 'px';
    selectionEl.style.top = startY + 'px';
    selectionEl.style.width = '0px';
    selectionEl.style.height = '0px';

    if (hintEl) hintEl.style.opacity = '0';
}

function onMouseMove(e) {
    if (!isSelecting) return;
    e.preventDefault();

    const x = Math.min(e.clientX, startX);
    const y = Math.min(e.clientY, startY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);

    selectionEl.style.left = x + 'px';
    selectionEl.style.top = y + 'px';
    selectionEl.style.width = w + 'px';
    selectionEl.style.height = h + 'px';

    // 치수 표시
    if (w > 20 && h > 20) {
        dimensionsEl.style.display = 'block';
        dimensionsEl.textContent = `${Math.round(w)} × ${Math.round(h)}`;
        dimensionsEl.style.left = (x + w - 80) + 'px';
        dimensionsEl.style.top = (y + h + 6) + 'px';
    }
}

function onMouseUp(e) {
    if (!isSelecting) return;
    isSelecting = false;

    const x = Math.min(e.clientX, startX);
    const y = Math.min(e.clientY, startY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);

    if (w < 10 || h < 10) {
        cleanup();
        chrome.runtime.sendMessage({ action: 'selectionCancelled' });
        return;
    }

    const dpr = window.devicePixelRatio || 1;
    const rect = {
        x: Math.round(x * dpr),
        y: Math.round(y * dpr),
        width: Math.round(w * dpr),
        height: Math.round(h * dpr),
        // CSS 좌표도 전달
        cssX: Math.round(x),
        cssY: Math.round(y),
        cssWidth: Math.round(w),
        cssHeight: Math.round(h),
        dpr
    };

    // 숨겨서 캡처 시 보이지 않게
    overlay.style.display = 'none';
    selectionEl.style.display = 'none';
    dimensionsEl.style.display = 'none';
    cancelBtn.style.display = 'none';
    if (hintEl) hintEl.style.display = 'none';

    // 짧은 딜레이 후 캡처 (UI가 완전히 숨겨진 후)
    setTimeout(() => {
        chrome.runtime.sendMessage({ action: 'captureArea', rect }, (response) => {
            cleanup();
            chrome.runtime.sendMessage({ action: 'areaSelected', rect, response });
        });
    }, 150);
}

function onKeyDown(e) {
    if (e.key === 'Escape') {
        cleanup();
        chrome.runtime.sendMessage({ action: 'selectionCancelled' });
    }
}

function cleanup() {
    isSelecting = false;
    if (overlay) { overlay.remove(); overlay = null; }
    if (selectionEl) { selectionEl.remove(); selectionEl = null; }
    if (hintEl) { hintEl.remove(); hintEl = null; }
    if (dimensionsEl) { dimensionsEl.remove(); dimensionsEl = null; }
    if (cancelBtn) { cancelBtn.remove(); cancelBtn = null; }
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('keydown', onKeyDown);
}

// 팝업으로부터 메시지 수신
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startAreaSelection') {
        initAreaSelection();
        sendResponse({ success: true });
    }
    return true;
});

// google_widget.js에서 커스텀 이벤트로 영역 선택 트리거
document.addEventListener('snapocr:startArea', () => {
    initAreaSelection();
});

