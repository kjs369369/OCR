/* =============================================
   SnapOCR - Background Service Worker
   Manifest V3
   ============================================= */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'captureTab') {
    captureFullTab(sender.tab, sendResponse);
    return true;
  }
  if (message.action === 'captureArea') {
    captureArea(message.rect, sender.tab, sendResponse);
    return true;
  }
  if (message.action === 'startAreaFromWidget') {
    // 위젯에서 영역 선택 요청 → content.js에 전달
    sendResponse({ success: true });
    return true;
  }
  if (message.action === 'openPopupForOCR') {
    // 팝업을 프로그래밍 방식으로 열 수 없으므로 안내만
    sendResponse({ success: true });
    return true;
  }
});

/**
 * 전체 탭 캡처
 */
async function captureFullTab(senderTab, sendResponse) {
  try {
    let windowId;
    if (senderTab) {
      windowId = senderTab.windowId;
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      windowId = tab?.windowId;
    }

    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, {
      format: 'png',
      quality: 100
    });

    await chrome.storage.local.set({
      lastCapture: dataUrl,
      captureTime: Date.now(),
      captureType: 'full',
      lastCaptureRect: null
    });

    sendResponse({ success: true, dataUrl });
  } catch (err) {
    console.error('[SnapOCR] captureFullTab error:', err);
    sendResponse({ success: false, error: err.message });
  }
}

/**
 * 선택 영역 캡처 (전체 캡처 후 크롭은 popup.js에서 처리)
 */
async function captureArea(rect, senderTab, sendResponse) {
  try {
    let windowId;
    if (senderTab) {
      windowId = senderTab.windowId;
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      windowId = tab?.windowId;
    }

    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, {
      format: 'png',
      quality: 100
    });

    await chrome.storage.local.set({
      lastCapture: dataUrl,
      lastCaptureRect: rect,
      captureTime: Date.now(),
      captureType: 'area'
    });

    sendResponse({ success: true, dataUrl, rect });
  } catch (err) {
    console.error('[SnapOCR] captureArea error:', err);
    sendResponse({ success: false, error: err.message });
  }
}
