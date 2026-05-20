// CleanShot Background Service Worker

// Storage helper functions for session state to survive Service Worker restart
function getStorageData(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get([key], (res) => resolve(res[key] || null));
  });
}

function setStorageData(data) {
  return new Promise((resolve) => {
    chrome.storage.local.set(data, () => resolve());
  });
}

function removeStorageData(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.remove(keys, () => resolve());
  });
}

let creatingOffscreenDocument;
async function ensureOffscreenDocument() {
  if (creatingOffscreenDocument) {
    await creatingOffscreenDocument;
    return;
  }
  
  const hasDocument = await new Promise(async (resolve) => {
    if (chrome.offscreen.hasDocument) {
      resolve(await chrome.offscreen.hasDocument());
      return;
    }
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });
    resolve(contexts.length > 0);
  });

  if (hasDocument) return;

  creatingOffscreenDocument = chrome.offscreen.createDocument({
    url: 'offscreen/offscreen.html',
    reasons: ['DOM_PARSER'],
    justification: 'Run Tesseract OCR on captured images offline'
  });
  await creatingOffscreenDocument;
  creatingOffscreenDocument = null;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'capture-area' || message.action === 'capture-ocr' || message.action === 'record-area') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      const tabId = tabs[0].id;

      ensureContentScript(tabId, (success) => {
        if (!success) {
          showNotification(
            'Capture Restricted', 
            'Area capture cannot be drawn on internal chrome:// pages or protected browser domains. Try a standard website!'
          );
          return;
        }

        // Hide floating UI first
        chrome.tabs.sendMessage(tabId, { action: 'prepare-capture' }, () => {
          const err = chrome.runtime.lastError;
          // Wait 60ms for layout/paint
          setTimeout(() => {
            // Take initial screenshot immediately for selection
            chrome.tabs.captureVisibleTab(null, { format: 'png' }, (screenshotUrl) => {
              if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError);
                return;
              }
              chrome.tabs.sendMessage(tabId, {
                action: 'start-area-capture',
                screenshotUrl: screenshotUrl,
                isOcr: message.action === 'capture-ocr',
                isRecord: message.action === 'record-area',
                delay: message.delay
              });
            });
          }, 60);
        });
      });
    });
  }
  
  else if (message.action === 'capture-visible') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      const tabId = tabs[0].id;

      ensureContentScript(tabId, (success) => {
        const captureAction = () => {
          handleDelayAndCapture(tabId, message.delay, () => {
            chrome.tabs.captureVisibleTab(null, { format: 'png' }, (screenshotUrl) => {
              if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError);
                return;
              }
              
              const tabTitle = tabs[0].title || '';
              let tabDomain = '';
              try {
                if (tabs[0].url) {
                  tabDomain = new URL(tabs[0].url).hostname;
                }
              } catch (e) {}

              if (success) {
                // Save domain/title so floating UI quick-access can pass it to editor
                chrome.storage.local.set({ 
                  sourceTabInfo: { domain: tabDomain, title: tabTitle } 
                }, () => {
                  // Standard path: show floating quick access overlay in-tab
                  chrome.tabs.sendMessage(tabId, {
                    action: 'show-quick-access',
                    imageUrl: screenshotUrl
                  });
                });
              } else {
                // Fallback path: Open directly in editor since content overlay is restricted
                chrome.storage.local.set({ 
                  pendingScreenshot: screenshotUrl,
                  sourceTabInfo: { domain: tabDomain, title: tabTitle }
                }, () => {
                  chrome.tabs.create({ url: chrome.runtime.getURL('editor/editor.html') });
                });
              }
            });
          });
        };

        if (success) {
          // Hide floating UI first
          chrome.tabs.sendMessage(tabId, { action: 'prepare-capture' }, () => {
            const err = chrome.runtime.lastError;
            setTimeout(captureAction, 60);
          });
        } else {
          captureAction();
        }
      });
    });
  } 
  
  else if (message.action === 'capture-scroll') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      const tabId = tabs[0].id;

      ensureContentScript(tabId, (success) => {
        if (!success) {
          showNotification(
            'Scrolling Capture Restricted', 
            'Scrolling captures cannot be performed on restricted browser tabs. Try a standard website!'
          );
          return;
        }
        // Hide floating UI first
        chrome.tabs.sendMessage(tabId, { action: 'prepare-capture' }, () => {
          const err = chrome.runtime.lastError;
          setTimeout(() => {
            // Take initial screenshot immediately for selection
            chrome.tabs.captureVisibleTab(null, { format: 'png' }, (screenshotUrl) => {
              if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError);
                return;
              }
              chrome.tabs.sendMessage(tabId, {
                action: 'start-area-capture',
                screenshotUrl: screenshotUrl,
                isOcr: false,
                isScroll: true,
                delay: message.delay
              });
            });
          }, 60);
        });
      });
    });
  } 
  
  else if (message.action === 'capture-fullpage') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      const tabId = tabs[0].id;

      ensureContentScript(tabId, (success) => {
        if (!success) {
          showNotification(
            'Full Page Restricted', 
            'Full page capture cannot be performed on restricted browser tabs. Try a standard website!'
          );
          return;
        }
        // Hide floating UI first
        chrome.tabs.sendMessage(tabId, { action: 'prepare-capture' }, () => {
          const err = chrome.runtime.lastError;
          setTimeout(() => {
            handleDelayAndCapture(tabId, message.delay, () => {
              chrome.tabs.sendMessage(tabId, { action: 'start-fullpage-capture' });
            });
          }, 60);
        });
      });
    });
  } 
  
  else if (message.action === 'record-screen') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      const tabId = tabs[0].id;

      ensureContentScript(tabId, (success) => {
        if (!success) {
          showNotification(
            'Recording Restricted', 
            'Screen recording cannot be initiated from internal chrome:// pages. Try a standard website!'
          );
          return;
        }
        handleDelayAndCapture(tabId, message.delay, () => {
          chrome.tabs.sendMessage(tabId, { action: 'start-screen-record' });
        });
      });
    });
  } 
  
  else if (message.action === 'start-scroll-session') {
    (async () => {
      const tab = sender.tab || {};
      const tabTitle = tab.title || '';
      let tabDomain = '';
      try { if (tab.url) tabDomain = new URL(tab.url).hostname; } catch(e){}

      const session = {
        cropX: message.cropX,
        cropY: message.cropY,
        cropW: message.cropW,
        cropH: message.cropH,
        startScrollY: message.startScrollY,
        slices: [{ y: 0, data: message.initialDataUrl }],
        sourceTabInfo: { domain: tabDomain, title: tabTitle }
      };
      await setStorageData({ scrollCaptureSession: session });
      sendResponse({ status: 'session-started' });
    })();
    return true;
  }

  else if (message.action === 'start-fullpage-session') {
    (async () => {
      const tab = sender.tab || {};
      const tabTitle = tab.title || '';
      let tabDomain = '';
      try { if (tab.url) tabDomain = new URL(tab.url).hostname; } catch(e){}

      const session = {
        viewportW: message.viewportW,
        viewportH: message.viewportH,
        slices: [],
        sourceTabInfo: { domain: tabDomain, title: tabTitle }
      };
      await setStorageData({ fullpageCaptureSession: session });
      sendResponse({ status: 'session-started' });
    })();
    return true;
  }

  else if (message.action === 'take-screenshot') {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        console.error('CleanShot BG: captureVisibleTab error:', chrome.runtime.lastError);
        sendResponse({ status: 'error' });
      } else {
        sendResponse({ status: 'success', dataUrl: dataUrl });
      }
    });
    return true;
  }

  else if (message.action === 'append-scroll-slice') {
    (async () => {
      const session = await getStorageData('scrollCaptureSession');
      if (session) {
        const relativeY = message.scrollTop - session.startScrollY;
        session.slices.push({
          y: relativeY,
          data: message.dataUrl
        });
        await setStorageData({ scrollCaptureSession: session });
        sendResponse({ status: 'appended' });
      } else {
        sendResponse({ status: 'no-session' });
      }
    })();
    return true;
  }

  else if (message.action === 'append-fullpage-slice') {
    (async () => {
      const session = await getStorageData('fullpageCaptureSession');
      if (session) {
        session.slices.push({
          y: message.scrollTop,
          data: message.dataUrl
        });
        await setStorageData({ fullpageCaptureSession: session });
        sendResponse({ status: 'appended' });
      } else {
        sendResponse({ status: 'no-session' });
      }
    })();
    return true;
  }

  else if (message.action === 'finish-scroll-capture') {
    (async () => {
      const session = await getStorageData('scrollCaptureSession');
      if (session) {
        const activeCaptureData = {
          type: 'scrolling',
          slices: session.slices,
          cropX: session.cropX,
          cropY: session.cropY,
          cropW: session.cropW,
          cropH: session.cropH,
          sourceTabInfo: session.sourceTabInfo
        };
        await removeStorageData('scrollCaptureSession');
        await setStorageData({ 
          pendingScreenshot: 'active-session',
          activeCaptureSession: activeCaptureData 
        });
        chrome.tabs.create({ url: chrome.runtime.getURL('editor/editor.html') });
      }
      sendResponse({ status: 'finished' });
    })();
    return true;
  }

  else if (message.action === 'cancel-scroll-capture') {
    (async () => {
      await removeStorageData('scrollCaptureSession');
      sendResponse({ status: 'cancelled' });
    })();
    return true;
  }

  else if (message.action === 'finish-fullpage-capture') {
    (async () => {
      const session = await getStorageData('fullpageCaptureSession');
      if (session) {
        const activeCaptureData = {
          type: 'fullpage',
          slices: session.slices,
          viewportW: session.viewportW,
          viewportH: session.viewportH,
          sourceTabInfo: session.sourceTabInfo
        };
        await removeStorageData('fullpageCaptureSession');
        await setStorageData({ 
          pendingScreenshot: 'active-session',
          activeCaptureSession: activeCaptureData 
        });
        chrome.tabs.create({ url: chrome.runtime.getURL('editor/editor.html') });
      }
      sendResponse({ status: 'finished' });
    })();
    return true;
  }

  else if (message.action === 'get-active-capture') {
    (async () => {
      const activeData = await getStorageData('activeCaptureSession');
      sendResponse(activeData);
    })();
    return true;
  }

  else if (message.action === 'open-editor') {
    const tab = sender.tab || {};
    const tabTitle = tab.title || '';
    let tabDomain = '';
    try { if (tab.url) tabDomain = new URL(tab.url).hostname; } catch(e){}

    chrome.storage.local.set({ 
      pendingScreenshot: message.imageUrl,
      sourceTabInfo: { domain: tabDomain, title: tabTitle }
    }, () => {
      chrome.tabs.create({
        url: chrome.runtime.getURL('editor/editor.html')
      });
    });
  } 
  
  else if (message.action === 'download-screenshot') {
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `Gabby_Capture_${dateStr}.png`;
    chrome.downloads.download({
      url: message.imageUrl,
      filename: filename,
      saveAs: true
    });
  } 
  
  else if (message.action === 'save-recording') {
    const dateStr = new Date().toISOString().slice(0, 10);
    const ext = message.ext || 'webm';
    chrome.downloads.download({
      url: message.url,
      filename: `Gabby_Recording_${dateStr}.${ext}`,
      saveAs: true
    });
  } 
  
  else if (message.action === 'copy-to-clipboard') {
    if (sender.tab) {
      sendResponse({ status: 'copying' });
      copyImageToTabClipboard(sender.tab.id, message.imageUrl);
    } else {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          copyImageToTabClipboard(tabs[0].id, message.imageUrl);
        }
      });
    }
    return true;
  }

  else if (message.action === 'delay-countdown-complete') {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (screenshotUrl) => {
      if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError);
        return;
      }
      chrome.tabs.sendMessage(sender.tab.id, {
        action: 'process-delayed-crop',
        screenshotUrl: screenshotUrl,
        x: message.x,
        y: message.y,
        w: message.w,
        h: message.h,
        isOcr: message.isOcr,
        isScroll: message.isScroll,
        isRecord: message.isRecord
      });
    });
  }

  else if (message.action === 'perform-ocr') {
    (async () => {
      try {
        await ensureOffscreenDocument();
        const response = await chrome.runtime.sendMessage({
          action: 'perform-ocr',
          imageUrl: message.imageUrl
        });
        sendResponse(response);
      } catch (err) {
        console.error('CleanShot BG: OCR Background error:', err);
        sendResponse({ status: 'error', error: err.message || String(err) });
      }
    })();
    return true;
  }
});

// Ensures content script is injected and responding
function ensureContentScript(tabId, callback) {
  chrome.tabs.get(tabId, (tab) => {
    if (chrome.runtime.lastError || !tab || !tab.url) {
      callback(false);
      return;
    }

    // Don't inject on restricted urls
    const url = tab.url;
    if (
      url.startsWith('chrome://') || 
      url.startsWith('chrome-extension://') || 
      url.startsWith('https://chromewebstore.google.com') ||
      url.startsWith('about:')
    ) {
      callback(false);
      return;
    }

    // Check if content script is active
    chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
      if (chrome.runtime.lastError || !response || response.status !== 'pong') {
        // Dynamically inject CSS
        chrome.scripting.insertCSS({
          target: { tabId: tabId },
          files: ['content/content.css']
        }, () => {
          if (chrome.runtime.lastError) {
            console.error('insertCSS error:', chrome.runtime.lastError);
            callback(false);
            return;
          }
          // Dynamically inject JS (without tesseract.min.js)
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content/content.js']
          }, () => {
            if (chrome.runtime.lastError) {
              console.error('executeScript error:', chrome.runtime.lastError);
              callback(false);
              return;
            }
            // Small delay for message channel setup
            setTimeout(() => callback(true), 150);
          });
        });
      } else {
        // Script already loaded
        callback(true);
      }
    });
  });
}

// Timer / Countdown handler (handles restricted tabs gracefully)
function handleDelayAndCapture(tabId, delay, captureCallback) {
  if (delay > 0) {
    chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
      if (chrome.runtime.lastError || !response || response.status !== 'pong') {
        // Background timer fallback
        setTimeout(captureCallback, delay * 1000);
      } else {
        // Content script timer countdown
        chrome.tabs.sendMessage(tabId, { action: 'trigger-countdown', seconds: delay }, () => {
          captureCallback();
        });
      }
    });
  } else {
    captureCallback();
  }
}

function sendMessagePromise(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      resolve(response);
    });
  });
}

function captureTabPromise() {
  return new Promise((resolve) => {
    chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
      resolve(dataUrl);
    });
  });
}

function copyImageToTabClipboard(tabId, imageUrl) {
  chrome.scripting.executeScript({
    target: { tabId: tabId },
    func: async (url) => {
      try {
        const response = await fetch(url);
        const blob = await response.blob();
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        console.log('Image copied to clipboard successfully!');
      } catch (err) {
        console.error('Failed to copy image to clipboard:', err);
      }
    },
    args: [imageUrl]
  });
}

function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
    title: title,
    message: message,
    priority: 2
  });
}

chrome.runtime.onInstalled.addListener(() => {
  // Clean up any stale screenshot data on install/update
  chrome.storage.local.remove([
    'scrollCaptureSession',
    'fullpageCaptureSession',
    'activeCaptureSession',
    'pendingScreenshot'
  ]);

  chrome.storage.local.get(['floatingUiEnabled'], (result) => {
    if (result.floatingUiEnabled === undefined) {
      chrome.storage.local.set({ floatingUiEnabled: true });
    }
  });
});
