document.addEventListener('DOMContentLoaded', () => {
  // Event handler helper to trigger capture action
  const triggerCapture = (actionType, delay = 0) => {
    chrome.runtime.sendMessage({
      action: actionType,
      delay: delay
    });
    // Close the popup so it doesn't appear in the screen capture
    window.close();
  };

  document.getElementById('capture-area').addEventListener('click', () => {
    triggerCapture('capture-area');
  });

  document.getElementById('capture-visible').addEventListener('click', () => {
    triggerCapture('capture-visible');
  });

  document.getElementById('capture-scroll').addEventListener('click', () => {
    triggerCapture('capture-scroll');
  });

  document.getElementById('record-screen').addEventListener('click', () => {
    triggerCapture('record-screen');
  });

  document.getElementById('record-area').addEventListener('click', () => {
    triggerCapture('record-area');
  });

  document.getElementById('capture-ocr').addEventListener('click', () => {
    triggerCapture('capture-ocr');
  });

  document.getElementById('capture-fullpage').addEventListener('click', () => {
    triggerCapture('capture-fullpage');
  });

  document.getElementById('capture-self-timer').addEventListener('click', () => {
    triggerCapture('capture-area', 5);
  });

  document.getElementById('open-editor').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('editor/editor.html') });
    window.close();
  });

  document.getElementById('about-developer').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('about/about.html') });
    window.close();
  });

  // Floating UI Toggle
  const toggleSwitch = document.getElementById('toggle-floating-ui');
  chrome.storage.local.get(['floatingUiEnabled'], (result) => {
    toggleSwitch.checked = result.floatingUiEnabled !== false;
  });

  toggleSwitch.addEventListener('change', (e) => {
    const enabled = e.target.checked;
    chrome.storage.local.set({ floatingUiEnabled: enabled }, () => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, {
            action: 'toggle-floating-ui',
            enabled: enabled
          }, (response) => {
            if (chrome.runtime.lastError) {
              console.log('Floating widget toggle sent, but content script not loaded/active on this tab.');
            }
          });
        }
      });
    });
  });
});
