/* =============================================
   SnapOCR - Google Widget Content Script v2
   구글 메인/검색결과 검색창 하단 삽입
   ============================================= */
(function () {
    'use strict';

    const WIDGET_ID = 'snapocr-gwidget';

    /* ── Toast ──────────────────────────────────── */
    let toastEl, toastTimer;
    function toast(msg, type = '') {
        if (!toastEl) {
            toastEl = Object.assign(document.createElement('div'), { id: 'snapocr-gtoast' });
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = msg;
        toastEl.className = type;
        void toastEl.offsetWidth; // reflow
        toastEl.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2800);
    }

    /* ── 위젯 HTML 생성 ────────────────────────── */
    function buildWidget() {
        const div = document.createElement('div');
        div.id = WIDGET_ID;
        div.innerHTML = `
      <div class="sg-inner">
        <span class="sg-brand">
          <img src="${chrome.runtime.getURL('icons/icon32.png')}" width="20" height="20" alt="SnapOCR">
          <span>SnapOCR</span>
        </span>
        <div class="sg-sep"></div>
        <button class="sg-btn sg-primary" id="sg-full">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
          전체 캡처
        </button>
        <button class="sg-btn" id="sg-area">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
          영역 선택
        </button>
        <button class="sg-btn" id="sg-ocr">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>
          </svg>
          OCR 추출
        </button>
      </div>
    `;
        return div;
    }

    /* ── 삽입 대상 탐색 ───────────────────────── */
    function findTarget() {
        // 구글 홈 메인 검색 버튼 영역
        const candidates = [
            // 구글 메인 홈페이지
            document.querySelector('.FPdoLc'),          // 검색 버튼 래퍼 (최신)
            document.querySelector('.tfB0Bf'),          // 또 다른 버튼 래퍼
            document.querySelector('div[jsname="UUbT9"]'),
            document.querySelector('.UUbT9'),
            document.querySelector('center'),           // legacy
            // 검색결과 페이지
            document.querySelector('#searchform'),
            document.querySelector('form[action="/search"]'),
        ];
        return candidates.find(el => el !== null) || null;
    }

    /* ── 삽입 실행 ────────────────────────────── */
    function inject() {
        if (document.getElementById(WIDGET_ID)) return false; // 이미 있음

        const target = findTarget();
        if (!target) return false;

        const widget = buildWidget();

        // 검색 버튼 아래에 삽입
        target.insertAdjacentElement('afterend', widget);

        // 버튼 이벤트 연결
        document.getElementById('sg-full')?.addEventListener('click', onFullCapture);
        document.getElementById('sg-area')?.addEventListener('click', onAreaSelect);
        document.getElementById('sg-ocr')?.addEventListener('click', onOCR);

        console.log('[SnapOCR] 위젯 삽입 성공 →', target.className || target.id);
        return true;
    }

    /* ── 버튼 핸들러 ──────────────────────────── */
    async function onFullCapture() {
        const btn = document.getElementById('sg-full');
        if (btn) { btn.disabled = true; btn.textContent = '캡처 중...'; }
        try {
            const res = await sendMsg({ action: 'captureTab' });
            if (res?.success) {
                toast('✅ 캡처 완료! 툴바 아이콘을 클릭해 저장하거나 OCR을 실행하세요.', 'success');
            } else {
                toast('❌ 캡처 실패: ' + (res?.error || '오류'), 'error');
            }
        } catch (e) {
            toast('❌ ' + e.message, 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> 전체 캡처`;
            }
        }
    }

    function onAreaSelect() {
        document.dispatchEvent(new CustomEvent('snapocr:startArea'));
        toast('드래그하여 캡처 영역을 선택하세요. ESC로 취소.', '');
    }

    function onOCR() {
        toast('📋 툴바의 SnapOCR 아이콘을 클릭해서 OCR을 실행하세요.', '');
    }

    function sendMsg(msg) {
        return new Promise((res, rej) => {
            try {
                chrome.runtime.sendMessage(msg, r => {
                    if (chrome.runtime.lastError) rej(new Error(chrome.runtime.lastError.message));
                    else res(r);
                });
            } catch (e) { rej(e); }
        });
    }

    /* ── MutationObserver로 SPA 대응 ─────────── */
    let retryCount = 0;
    function startObserver() {
        // 즉시 시도
        if (inject()) return;

        // 못 찾으면 최대 20회 재시도 (100ms 간격)
        const interval = setInterval(() => {
            retryCount++;
            if (inject() || retryCount > 20) clearInterval(interval);
        }, 300);

        // DOM 변화 감지 (검색 후 페이지 변경 대응)
        const observer = new MutationObserver(() => {
            if (!document.getElementById(WIDGET_ID)) {
                retryCount = 0;
                inject();
            }
        });
        observer.observe(document.body, { childList: true, subtree: false });
    }

    /* ── 실행 ────────────────────────────────── */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startObserver);
    } else {
        startObserver();
    }

    // content.js 영역선택 연동
    document.addEventListener('snapocr:startArea', () => {
        if (typeof initAreaSelection === 'function') initAreaSelection();
    });

})();
