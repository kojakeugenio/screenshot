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



chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'capture-area' || message.action === 'record-area') {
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
                isRecord: message.action === 'record-area',
                delay: message.delay
              }, () => { const err = chrome.runtime.lastError; });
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
                  }, () => { const err = chrome.runtime.lastError; });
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
                isScroll: true,
                delay: message.delay
              }, () => { const err = chrome.runtime.lastError; });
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
              chrome.tabs.sendMessage(tabId, { action: 'start-fullpage-capture' }, () => {
                const err = chrome.runtime.lastError;
              });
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
          chrome.tabs.sendMessage(tabId, { action: 'start-screen-record' }, () => {
            const err = chrome.runtime.lastError;
          });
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
        isScroll: message.isScroll,
        isRecord: message.isRecord
      }, () => { const err = chrome.runtime.lastError; });
    });
  }
  
  else if (message.action === 'recording-started') {
    (async () => {
      const tabId = sender.tab ? sender.tab.id : null;
      if (tabId) {
        const activeRecording = {
          tabId: tabId,
          startTime: message.startTime,
          cropRect: message.cropRect
        };
        await setStorageData({ activeRecording: activeRecording });
        sendResponse({ status: 'ok' });
      } else {
        sendResponse({ status: 'no-tab' });
      }
    })();
    return true;
  }
  
  else if (message.action === 'recording-stopped-cleanup') {
    (async () => {
      await removeStorageData(['activeRecording']);
      sendResponse({ status: 'ok' });
    })();
    return true;
  }
  
  else if (message.action === 'stop-recording') {
    (async () => {
      const activeRec = await getStorageData('activeRecording');
      if (activeRec && activeRec.tabId) {
        chrome.tabs.sendMessage(activeRec.tabId, { action: 'trigger-stop-recording' }, () => {
          const err = chrome.runtime.lastError;
        });
        sendResponse({ status: 'ok' });
      } else {
        sendResponse({ status: 'no-active-recording' });
      }
    })();
    return true;
  }
  
  else if (message.action === 'check-recording-state') {
    (async () => {
      const activeRec = await getStorageData('activeRecording');
      sendResponse({ activeRecording: activeRec });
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

chrome.runtime.onInstalled.addListener((details) => {
  // Clean up any stale screenshot data on install/update
  chrome.storage.local.remove([
    'scrollCaptureSession',
    'fullpageCaptureSession',
    'activeCaptureSession',
    'pendingScreenshot',
    'activeRecording'
  ]);

  chrome.storage.local.get(['floatingUiEnabled'], (result) => {
    if (result.floatingUiEnabled === undefined) {
      chrome.storage.local.set({ floatingUiEnabled: true });
    }
  });

  if (details && details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('onboarding/onboarding.html') });
  }
});

// Sync recording HUD when a tab becomes active
chrome.tabs.onActivated.addListener((activeInfo) => {
  const tabId = activeInfo.tabId;
  syncRecordingHudForTab(tabId);
});

// Sync recording HUD when a tab is updated (e.g. navigation complete)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    syncRecordingHudForTab(tabId);
  }
});

// Clean up recording state if the capturing tab is closed
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const activeRec = await getStorageData('activeRecording');
  if (activeRec && activeRec.tabId === tabId) {
    await removeStorageData(['activeRecording']);
  }
});

// Helper function to check recording state and send status to content script
async function syncRecordingHudForTab(tabId) {
  const activeRec = await getStorageData('activeRecording');
  if (!activeRec) return;

  // Ensure content script is running on the tab before sending the message
  ensureContentScript(tabId, (success) => {
    if (success) {
      chrome.tabs.sendMessage(tabId, {
        action: 'sync-recording-state',
        activeRecording: activeRec
      }, () => {
        // Suppress errors if the channel closed (e.g., restricted page)
        const err = chrome.runtime.lastError;
      });
    }
  });
}
