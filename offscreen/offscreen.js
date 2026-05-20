// CleanShot Offscreen Document Script for OCR

let idleTimeout;

function resetIdleTimeout() {
  clearTimeout(idleTimeout);
  idleTimeout = setTimeout(() => {
    console.log('CleanShot Offscreen: Closing document due to inactivity (idle for 30s)...');
    window.close();
  }, 30000); // 30 seconds idle time
}

// Start idle timeout immediately on document creation
resetIdleTimeout();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'perform-ocr') {
    resetIdleTimeout();
    (async () => {
      try {
        console.log('CleanShot Offscreen: Starting OCR process...');
        const text = await runOcr(message.imageUrl);
        console.log('CleanShot Offscreen: OCR process complete.');
        sendResponse({ status: 'success', text });
      } catch (err) {
        console.error('CleanShot Offscreen: OCR error:', err);
        sendResponse({ status: 'error', error: err.message || String(err) });
      } finally {
        resetIdleTimeout();
      }
    })();
    return true; // Keep channel open for async response
  }
});

async function runOcr(imageUrl) {
  if (typeof Tesseract === 'undefined') {
    throw new Error('Tesseract OCR engine not loaded in offscreen document context.');
  }
  const { data: { text } } = await Tesseract.recognize(
    imageUrl,
    'eng',
    { logger: m => console.log(m) }
  );
  return text;
}
