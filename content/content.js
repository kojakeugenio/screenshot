// CleanShot Content Script
(function () {
  // Prevent duplicate script execution
  if (window.cleanShotInitialized) return;
  window.cleanShotInitialized = true;

  // Global variables for Area Capture
  let overlayCanvas = null;
  let overlayCtx = null;
  let bgImage = null; // Stored frozen screenshot Image object / ImageBitmap
  let bgWidth = 0;
  let bgHeight = 0;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let magnifierEl = null;
  let magnifierCanvas = null;
  let magnifierCtx = null;
  let magnifierCoordsEl = null;
  let dimensionLabel = null;
  let cancelActiveCountdown = null;

  // Helper to convert base64 Data URL to Blob (bypasses CSP restrictions)
  function dataURLtoBlob(dataurl) {
    try {
      const parts = dataurl.split(',');
      if (parts.length < 2) return null;
      const mime = parts[0].match(/:(.*?);/)[1];
      const bstr = atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    } catch (e) {
      console.error('Failed to parse base64 data URL to Blob:', e);
      return null;
    }
  }

  // Listen for messages from popup or background script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'ping') {
      sendResponse({ status: 'pong' });
      return true;
    } else if (message.action === 'start-area-capture') {
      // Background has taken a visible screenshot and passed it here to freeze the page
      initializeAreaCapture(message.screenshotUrl, message.isScroll, message.isRecord, message.delay);
    } else if (message.action === 'process-delayed-crop') {
      processDelayedCrop(message.screenshotUrl, message.x, message.y, message.w, message.h, message.isScroll, message.isRecord);
    } else if (message.action === 'trigger-countdown') {
      startCountdown(message.seconds, () => {
        sendResponse({ completed: true });
      });
      return true; // Keep message channel open for async response
    } else if (message.action === 'scroll-to') {
      window.scrollTo(0, message.y);
      // Wait for scroll and rendering to settle
      setTimeout(() => {
        sendResponse({ scrolled: true, scrollHeight: document.documentElement.scrollHeight, viewportHeight: window.innerHeight });
      }, 150);
      return true;
    } else if (message.action === 'show-quick-access') {
      createQuickAccessOverlay(message.imageUrl);
      restoreFloatingUi();
    } else if (message.action === 'start-screen-record') {
      showScreenRecordPrepPanel();
    } else if (message.action === 'start-fullpage-capture') {
      startFullPageCapture();
    } else if (message.action === 'toggle-floating-ui') {
      if (message.enabled) {
        initFloatingUi();
      } else {
        removeFloatingUi();
      }
      sendResponse({ status: 'ok' });
      return true;
    } else if (message.action === 'prepare-capture') {
      hideFloatingUi();
      sendResponse({ status: 'ok' });
      return true;
    } else if (message.action === 'trigger-stop-recording') {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        if (activeStream) {
          activeStream.getTracks().forEach(track => track.stop());
        }
      }
      sendResponse({ status: 'stopping' });
      return true;
    } else if (message.action === 'sync-recording-state') {
      if (message.activeRecording) {
        createRecordingControls(message.activeRecording.startTime);
      } else {
        cleanupRecordingUi();
      }
      sendResponse({ status: 'synced' });
      return true;
    }
  });

  // Countdown Helper
  function startCountdown(seconds, callback) {
    const countdownEl = document.createElement('div');
    countdownEl.className = 'cleanshot-countdown';
    document.body.appendChild(countdownEl);

    let current = seconds;
    let timerTimeout1 = null;
    let timerTimeout2 = null;
    
    const tick = () => {
      if (current <= 0) {
        countdownEl.remove();
        callback();
        return;
      }
      countdownEl.innerText = current;
      countdownEl.classList.add('tick');
      
      timerTimeout1 = setTimeout(() => {
        countdownEl.classList.remove('tick');
        current--;
        timerTimeout2 = setTimeout(tick, 800);
      }, 200);
    };

    tick();

    return () => {
      if (timerTimeout1) clearTimeout(timerTimeout1);
      if (timerTimeout2) clearTimeout(timerTimeout2);
      countdownEl.remove();
    };
  }

  // --- AREA CAPTURE SECTION ---
  async function initializeAreaCapture(screenshotUrl, isScroll, isRecord, delay) {
    // Prevent multiple overlays
    if (overlayCanvas) return;

    try {
      const blob = dataURLtoBlob(screenshotUrl);
      if (!blob) throw new Error('Blob creation failed');
      bgImage = await createImageBitmap(blob);
      createOverlayElements(isScroll, isRecord, delay);
    } catch (err) {
      console.warn('CSP bypass with ImageBitmap failed, falling back to standard Image:', err);
      bgImage = new Image();
      bgImage.onload = () => {
        createOverlayElements(isScroll, isRecord, delay);
      };
      bgImage.src = screenshotUrl;
    }
  }

  function createOverlayElements(isScroll, isRecord, delay) {
    // Cache background image dimensions
    bgWidth = bgImage.width || bgImage.naturalWidth || window.innerWidth;
    bgHeight = bgImage.height || bgImage.naturalHeight || window.innerHeight;

    // 1. Create Overlay Canvas
    overlayCanvas = document.createElement('canvas');
    overlayCanvas.className = 'cleanshot-overlay-canvas';
    overlayCanvas.dataset.scroll = isScroll ? 'true' : 'false';
    overlayCanvas.dataset.record = isRecord ? 'true' : 'false';
    overlayCanvas.dataset.delay = delay ? delay.toString() : '0';
    
    // Use device pixel ratio for sharp rendering
    const dpr = window.devicePixelRatio || 1;
    overlayCanvas.width = window.innerWidth * dpr;
    overlayCanvas.height = window.innerHeight * dpr;
    overlayCanvas.style.width = window.innerWidth + 'px';
    overlayCanvas.style.height = window.innerHeight + 'px';
    
    overlayCtx = overlayCanvas.getContext('2d');
    overlayCtx.scale(dpr, dpr);
    
    // Draw initial background (darkened screenshot)
    drawBackground(0, 0, 0, 0);
    
    document.body.appendChild(overlayCanvas);

    // 2. Create Magnifier Glass Elements
    magnifierEl = document.createElement('div');
    magnifierEl.className = 'cleanshot-magnifier';
    
    magnifierCanvas = document.createElement('canvas');
    magnifierCanvas.width = 120;
    magnifierCanvas.height = 120;
    magnifierCtx = magnifierCanvas.getContext('2d');
    
    // Crosshair indicators inside magnifier
    const chV = document.createElement('div');
    chV.className = 'cleanshot-magnifier-crosshair-v';
    const chH = document.createElement('div');
    chH.className = 'cleanshot-magnifier-crosshair';
    const info = document.createElement('div');
    info.className = 'cleanshot-magnifier-info';
    info.id = 'cleanshot-mag-coords';
    magnifierCoordsEl = info; // Cache the coords element to avoid DOM lookups in updateSelectionUi
    
    magnifierEl.appendChild(magnifierCanvas);
    magnifierEl.appendChild(chV);
    magnifierEl.appendChild(chH);
    magnifierEl.appendChild(info);
    document.body.appendChild(magnifierEl);

    // 3. Create Dimension Label
    dimensionLabel = document.createElement('div');
    dimensionLabel.className = 'cleanshot-dimension-label';
    dimensionLabel.style.display = 'none';
    document.body.appendChild(dimensionLabel);

    // 4. Attach Event Listeners
    overlayCanvas.addEventListener('mousedown', onMouseDown);
    overlayCanvas.addEventListener('mousemove', onMouseMove);
    overlayCanvas.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
  }

  function drawBackground(x, y, w, h) {
    overlayCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    
    // Draw frozen background screenshot ONCE
    overlayCtx.drawImage(bgImage, 0, 0, window.innerWidth, window.innerHeight);
    
    if (w > 0 && h > 0) {
      // Draw 4 darkened rectangles outside the crop area (extremely performant, no clip required)
      overlayCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      // Top rect
      overlayCtx.fillRect(0, 0, window.innerWidth, y);
      // Bottom rect
      overlayCtx.fillRect(0, y + h, window.innerWidth, window.innerHeight - (y + h));
      // Left rect
      overlayCtx.fillRect(0, y, x, h);
      // Right rect
      overlayCtx.fillRect(x + w, y, window.innerWidth - (x + w), h);
      
      // Draw border around crop area (Vibrant macOS Blue)
      overlayCtx.strokeStyle = '#007aff';
      overlayCtx.lineWidth = 1.5;
      overlayCtx.strokeRect(x, y, w, h);
    } else {
      // Dark transparent cover over the entire screen when no area is selected
      overlayCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      overlayCtx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  function onMouseDown(e) {
    if (e.button !== 0) return; // Left click only
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    currentX = startX;
    currentY = startY;
    
    magnifierEl.style.display = 'block';
    dimensionLabel.style.display = 'block';
  }

  let mouseEventPending = false;
  let latestMouseX = 0;
  let latestMouseY = 0;

  function onMouseMove(e) {
    latestMouseX = e.clientX;
    latestMouseY = e.clientY;
    
    if (!mouseEventPending) {
      mouseEventPending = true;
      requestAnimationFrame(() => {
        updateSelectionUi(latestMouseX, latestMouseY);
        mouseEventPending = false;
      });
    }
  }

  function updateSelectionUi(mouseX, mouseY) {
    if (!overlayCanvas || !bgImage) return;

    // Update coordinates in magnifier using the cached DOM element
    if (magnifierCoordsEl) {
      if (isDragging) {
        const w = Math.abs(mouseX - startX);
        const h = Math.abs(mouseY - startY);
        magnifierCoordsEl.innerText = `${w} × ${h} px`;
      } else {
        magnifierCoordsEl.innerText = `X: ${mouseX} Y: ${mouseY}`;
      }
    }

    // Draw magnifier contents (zoomed-in snapshot)
    updateMagnifier(mouseX, mouseY);

    if (isDragging) {
      currentX = mouseX;
      currentY = mouseY;
      
      const x = Math.min(startX, currentX);
      const y = Math.min(startY, currentY);
      const w = Math.abs(startX - currentX);
      const h = Math.abs(startY - currentY);
      
      drawBackground(x, y, w, h);

      // Update dimension label position and text
      if (dimensionLabel) {
        dimensionLabel.innerText = `${w} × ${h}`;
        // Using transform: translateX(-50%) styled in CSS, so we just set left center position without reading offsetWidth
        dimensionLabel.style.left = `${x + w / 2}px`;
        
        // Keep label within viewport boundaries
        if (y + h + 25 < window.innerHeight) {
          dimensionLabel.style.top = `${y + h + 8}px`;
        } else {
          dimensionLabel.style.top = `${y - 28}px`;
        }
      }
    } else {
      // Just show mouse indicator
      drawBackground(0, 0, 0, 0);
    }
  }

  function updateMagnifier(mx, my) {
    if (!magnifierEl || !magnifierCtx) return;

    // Position magnifier relative to cursor
    const offset = 20;
    let magX = mx + offset;
    let magY = my + offset;

    // Check bounds
    if (magX + 120 > window.innerWidth) {
      magX = mx - 120 - offset;
    }
    if (magY + 120 > window.innerHeight) {
      magY = my - 120 - offset;
    }

    magnifierEl.style.left = magX + 'px';
    magnifierEl.style.top = magY + 'px';
    magnifierEl.style.display = 'block';

    // Clear canvas
    magnifierCtx.clearRect(0, 0, 120, 120);

    // Render scaled image from original image (3x zoom)
    const zoom = 3;
    const sourceSize = 120 / zoom;
    const sx = mx - sourceSize / 2;
    const sy = my - sourceSize / 2;

    const scaleX = bgWidth / window.innerWidth;
    const scaleY = bgHeight / window.innerHeight;

    magnifierCtx.save();
    // Circular clip
    magnifierCtx.beginPath();
    magnifierCtx.arc(60, 60, 60, 0, Math.PI * 2);
    magnifierCtx.clip();
    
    // Draw background screenshot cropped and scaled
    magnifierCtx.drawImage(
      bgImage,
      sx * scaleX,
      sy * scaleY,
      sourceSize * scaleX,
      sourceSize * scaleY,
      0, 0, 120, 120
    );
    magnifierCtx.restore();
  }

  // Handle keyboard ESC to cancel
  function onKeyDown(e) {
    if (e.key === 'Escape') {
      cleanupOverlay();
    }
  }

  // Mouse up triggers crop completion
  function onMouseUp(e) {
    if (!isDragging) return;
    isDragging = false;
    
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);
    const w = Math.abs(startX - currentX);
    const h = Math.abs(startY - currentY);

    const isScroll = overlayCanvas.dataset.scroll === 'true';
    const isRecord = overlayCanvas.dataset.record === 'true';
    const delay = parseInt(overlayCanvas.dataset.delay || '0', 10);

    if (w > 5 && h > 5) {
      if (delay > 0) {
        // Transition overlay to click-through countdown state
        if (magnifierEl) {
          magnifierEl.remove();
          magnifierEl = null;
        }
        if (dimensionLabel) {
          dimensionLabel.remove();
          dimensionLabel = null;
        }
        
        // Remove mouse event listeners so they don't block anything or trigger again
        overlayCanvas.removeEventListener('mousedown', onMouseDown);
        overlayCanvas.removeEventListener('mousemove', onMouseMove);
        overlayCanvas.removeEventListener('mouseup', onMouseUp);
        
        // Make the canvas click-through and set cursor
        overlayCanvas.style.pointerEvents = 'none';
        overlayCanvas.style.cursor = 'default';
        
        // Redraw canvas with dimmed outer and transparent inner selection
        overlayCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        overlayCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        overlayCtx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        overlayCtx.clearRect(x, y, w, h);
        overlayCtx.strokeStyle = '#007aff';
        overlayCtx.lineWidth = 1.5;
        overlayCtx.strokeRect(x, y, w, h);
        
        // Start countdown
        cancelActiveCountdown = startCountdown(delay, () => {
          // Cleanup overlay
          cleanupOverlay();
          
          // Send message to background to take the new screenshot
          chrome.runtime.sendMessage({
            action: 'delay-countdown-complete',
            x: x,
            y: y,
            w: w,
            h: h,
            isScroll: isScroll,
            isRecord: isRecord
          });
        });
      } else {
        cleanupOverlay();
        // Process Crop
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = w * window.devicePixelRatio;
        cropCanvas.height = h * window.devicePixelRatio;
        
        const cropCtx = cropCanvas.getContext('2d');
        
        // Calculate coordinates relative to natural image size
        const scaleX = bgWidth / window.innerWidth;
        const scaleY = bgHeight / window.innerHeight;

        cropCtx.drawImage(
          bgImage,
          x * scaleX,
          y * scaleY,
          w * scaleX,
          h * scaleY,
          0, 0, cropCanvas.width, cropCanvas.height
        );

        const croppedDataUrl = cropCanvas.toDataURL('image/png');
        
        // Determine what to do (Scroll vs Record vs standard capture)
        if (isScroll) {
          startInteractiveScrollCapture(x, y, w, h, croppedDataUrl);
        } else if (isRecord) {
          showScreenRecordPrepPanel({ x, y, w, h });
        } else {
          createQuickAccessOverlay(croppedDataUrl);
        }
      }
    } else {
      cleanupOverlay();
    }
  }

  function cleanupOverlay() {
    if (cancelActiveCountdown) {
      cancelActiveCountdown();
      cancelActiveCountdown = null;
    }
    if (overlayCanvas) {
      overlayCanvas.remove();
      overlayCanvas = null;
    }
    if (magnifierEl) {
      magnifierEl.remove();
      magnifierEl = null;
    }
    if (dimensionLabel) {
      dimensionLabel.remove();
      dimensionLabel = null;
    }
    window.removeEventListener('keydown', onKeyDown);
    
    // Restore floating UI if selection was cancelled/closed
    restoreFloatingUi();
  }

  async function processDelayedCrop(screenshotUrl, x, y, w, h, isScroll, isRecord) {
    try {
      const blob = dataURLtoBlob(screenshotUrl);
      if (!blob) throw new Error('Blob creation failed');
      const imgBitmap = await createImageBitmap(blob);
      
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = w * window.devicePixelRatio;
      cropCanvas.height = h * window.devicePixelRatio;
      
      const cropCtx = cropCanvas.getContext('2d');
      
      // Calculate coordinates relative to natural image size
      const scaleX = imgBitmap.width / window.innerWidth;
      const scaleY = imgBitmap.height / window.innerHeight;

      cropCtx.drawImage(
        imgBitmap,
        x * scaleX,
        y * scaleY,
        w * scaleX,
        h * scaleY,
        0, 0, cropCanvas.width, cropCanvas.height
      );

      const croppedDataUrl = cropCanvas.toDataURL('image/png');
      
      // Determine what to do (Scroll vs Record vs standard capture)
      if (isScroll) {
        startInteractiveScrollCapture(x, y, w, h, croppedDataUrl);
      } else if (isRecord) {
        showScreenRecordPrepPanel({ x, y, w, h });
      } else {
        createQuickAccessOverlay(croppedDataUrl);
      }
    } catch (err) {
      console.warn('Delayed crop CSP bypass with ImageBitmap failed, falling back to standard Image:', err);
      const img = new Image();
      img.onload = () => {
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = w * window.devicePixelRatio;
        cropCanvas.height = h * window.devicePixelRatio;
        
        const cropCtx = cropCanvas.getContext('2d');
        
        // Calculate coordinates relative to natural image size
        const scaleX = img.naturalWidth / window.innerWidth;
        const scaleY = img.naturalHeight / window.innerHeight;

        cropCtx.drawImage(
          img,
          x * scaleX,
          y * scaleY,
          w * scaleX,
          h * scaleY,
          0, 0, cropCanvas.width, cropCanvas.height
        );

        const croppedDataUrl = cropCanvas.toDataURL('image/png');
        
        // Determine what to do (Scroll vs Record vs standard capture)
        if (isScroll) {
          startInteractiveScrollCapture(x, y, w, h, croppedDataUrl);
        } else if (isRecord) {
          showScreenRecordPrepPanel({ x, y, w, h });
        } else {
          createQuickAccessOverlay(croppedDataUrl);
        }
      };
      img.src = screenshotUrl;
    }
  }


  // --- QUICK ACCESS OVERLAY SECTION ---

  function createQuickAccessOverlay(imageUrl) {
    // Ensure stacking container exists
    let stackContainer = document.querySelector('.cleanshot-qa-stack-container');
    if (!stackContainer) {
      stackContainer = document.createElement('div');
      stackContainer.className = 'cleanshot-qa-stack-container';
      document.body.appendChild(stackContainer);
    }

    const qaContainer = document.createElement('div');
    qaContainer.className = 'cleanshot-quick-access';
    qaContainer.style.backgroundImage = `url('${imageUrl}')`;

    // Create the overlay container
    const overlay = document.createElement('div');
    overlay.className = 'cleanshot-qa-overlay';

    // Top-right: Pin
    const btnPin = document.createElement('button');
    btnPin.className = 'cleanshot-qa-circle-btn pin';
    btnPin.title = 'Pin to Screen';
    btnPin.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 1 1-1.5 1.5 3 3L19 9l1 1-6 6-1-1-3.5 3.5-2.5-2.5 3.5-3.5-1-1 6-6Z"/><path d="m9 15-5 5"/></svg>`;
    btnPin.addEventListener('click', (e) => {
      e.stopPropagation();
      createPinnedWindow(imageUrl);
      removeCard();
      restoreFloatingUi();
    });

    // Top-left: Close
    const btnClose = document.createElement('button');
    btnClose.className = 'cleanshot-qa-circle-btn close';
    btnClose.title = 'Close';
    btnClose.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    btnClose.addEventListener('click', (e) => {
      e.stopPropagation();
      removeCard();
      restoreFloatingUi();
    });

    // Bottom-left: Edit
    const btnEdit = document.createElement('button');
    btnEdit.className = 'cleanshot-qa-circle-btn edit';
    btnEdit.title = 'Edit Annotation';
    btnEdit.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
    btnEdit.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ action: 'open-editor', imageUrl: imageUrl });
      removeCard();
      restoreFloatingUi();
    });

    // Center wrapper
    const centerActions = document.createElement('div');
    centerActions.className = 'cleanshot-qa-center-actions';

    // Copy Button
    const btnCopy = document.createElement('button');
    btnCopy.className = 'cleanshot-qa-pill-btn copy';
    btnCopy.innerText = 'Copy';
    btnCopy.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ action: 'copy-to-clipboard', imageUrl: imageUrl }, (response) => {
        const err = chrome.runtime.lastError;
        showToast('Copied to Clipboard!');
      });
      removeCard();
      restoreFloatingUi();
    });

    // Save Button
    const btnSave = document.createElement('button');
    btnSave.className = 'cleanshot-qa-pill-btn save';
    btnSave.innerText = 'Save';
    btnSave.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ action: 'download-screenshot', imageUrl: imageUrl });
      removeCard();
      restoreFloatingUi();
    });

    centerActions.appendChild(btnCopy);
    centerActions.appendChild(btnSave);

    overlay.appendChild(btnPin);
    overlay.appendChild(btnClose);
    overlay.appendChild(btnEdit);
    overlay.appendChild(centerActions);

    qaContainer.appendChild(overlay);

    // Clicking the card opens editor
    qaContainer.addEventListener('click', () => {
      chrome.runtime.sendMessage({ action: 'open-editor', imageUrl: imageUrl });
      removeCard();
      restoreFloatingUi();
    });

    stackContainer.appendChild(qaContainer);

    // Animate In
    setTimeout(() => {
      qaContainer.classList.add('show');
    }, 50);

    function removeCard() {
      qaContainer.classList.remove('show');
      setTimeout(() => {
        qaContainer.remove();
        // If stackContainer is empty, remove it too
        if (stackContainer.children.length === 0) {
          stackContainer.remove();
        }
      }, 400);
    }
  }

  // CleanShot style floating Toast notification
  function showToast(text) {
    const existing = document.querySelector('.cleanshot-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'cleanshot-toast';
    toast.innerText = text;
    
    // Styles inline to guarantee toast render
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '32px',
      left: '50%',
      transform: 'translateX(-50%) translateY(20px)',
      background: 'rgba(24, 24, 28, 0.95)',
      color: '#ffffff',
      padding: '8px 16px',
      borderRadius: '8px',
      fontSize: '12px',
      fontWeight: '500',
      boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
      border: '1px solid rgba(255,255,255,0.1)',
      zIndex: '2147483647',
      transition: 'opacity 0.2s, transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
      opacity: '0',
      pointerEvents: 'none',
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif'
    });

    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
    }, 50);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(-10px)';
      setTimeout(() => toast.remove(), 250);
    }, 2500);
  }


  // --- PINNED WINDOW SECTION ---
  function createPinnedWindow(imageUrl) {
    const pin = document.createElement('div');
    pin.className = 'cleanshot-pinned-window';
    
    // Set initial size (responsive but reasonable)
    const initialWidth = Math.min(window.innerWidth * 0.4, 450);
    pin.style.width = initialWidth + 'px';
    pin.style.top = '100px';
    pin.style.left = '100px';

    const img = document.createElement('img');
    img.className = 'cleanshot-pinned-img';
    img.src = imageUrl;
    pin.appendChild(img);

    // Close Button
    const closeBtn = document.createElement('div');
    closeBtn.className = 'cleanshot-pinned-close-btn';
    closeBtn.innerHTML = `<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="3"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="3"/></svg>`;
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      pin.remove();
    });
    pin.appendChild(closeBtn);

    document.body.appendChild(pin);

    // Resizable natively
    pin.style.resize = 'both';

    // Dragging Logic
    let isMoving = false;
    let offsetX = 0;
    let offsetY = 0;

    pin.addEventListener('mousedown', (e) => {
      // Don't drag if clicking close or resize corner
      if (e.target === closeBtn || e.target.tagName === 'SVG' || e.offsetX > pin.clientWidth - 15 && e.offsetY > pin.clientHeight - 15) return;
      isMoving = true;
      offsetX = e.clientX - pin.getBoundingClientRect().left;
      offsetY = e.clientY - pin.getBoundingClientRect().top;
      pin.style.transition = 'none';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isMoving) return;
      pin.style.left = (e.clientX - offsetX) + 'px';
      pin.style.top = (e.clientY - offsetY) + 'px';
    });

    window.addEventListener('mouseup', () => {
      isMoving = false;
    });

    // Double click to copy and close
    pin.addEventListener('dblclick', () => {
      chrome.runtime.sendMessage({ action: 'copy-to-clipboard', imageUrl: imageUrl }, (response) => {
        const err = chrome.runtime.lastError;
        showToast('Copied to Clipboard!');
      });
      pin.remove();
    });
  }


  // --- SCREEN RECORDING SECTION ---
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordOverlay = null;
  let recordTimerInterval = null;
  let recordSeconds = 0;
  let recordingBorderEl = null;
  let canvasAnimationId = null;
  let activeStream = null;
  let activeVideoElement = null;

  function getSupportedMimeType() {
    const types = [
      'video/mp4;codecs="avc1.424028,mp4a.40.2"',
      'video/mp4;codecs=h264',
      'video/mp4',
      'video/webm;codecs=h264',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return 'video/webm';
  }

  function showRecordingBorder(x, y, w, h) {
    if (recordingBorderEl) {
      recordingBorderEl.remove();
    }
    recordingBorderEl = document.createElement('div');
    recordingBorderEl.className = 'cleanshot-recording-border';
    recordingBorderEl.style.cssText = `
      position: fixed !important;
      left: ${x - 2}px !important;
      top: ${y - 2}px !important;
      width: ${w + 4}px !important;
      height: ${h + 4}px !important;
      border: 2px dashed #ef4444 !important;
      pointer-events: none !important;
      z-index: 2147483640 !important;
      box-sizing: border-box !important;
      box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.3) !important;
    `;
    document.body.appendChild(recordingBorderEl);
  }

  function showScreenRecordPrepPanel(cropRect = null) {
    // Check if there is already a prep panel
    const existing = document.getElementById('cleanshot-prep-panel');
    if (existing) existing.remove();

    const panel = document.createElement('div');
    panel.id = 'cleanshot-prep-panel';
    panel.className = 'cleanshot-prep-panel-wrapper';

    // Premium styling wrapper
    Object.assign(panel.style, {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '360px',
      background: 'rgba(24, 24, 28, 0.85)',
      backdropFilter: 'blur(20px)',
      webkitBackdropFilter: 'blur(20px)',
      color: '#f4f4f5',
      borderRadius: '16px',
      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(255, 255, 255, 0.1)',
      border: '1px solid rgba(255, 255, 255, 0.05)',
      padding: '24px',
      zIndex: '2147483647',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      animation: 'cleanshotFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
    });

    panel.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 10px; height: 10px; border-radius: 50%; background: #ef4444; box-shadow: 0 0 8px #ef4444; animation: cleanshotPulse 1.5s infinite;"></div>
          <span style="font-weight: 600; font-size: 15px; letter-spacing: -0.2px;">Screen Recording Setup</span>
        </div>
        <button id="cleanshot-prep-close" style="background: none; border: none; color: #a1a1aa; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; transition: color 0.2s;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      
      <div style="font-size: 13px; color: #a1a1aa; line-height: 1.5; margin-bottom: 4px;">
        ${cropRect ? 'You selected a custom area for recording. Tab sharing will focus on this region.' : 'Select sharing type (tab, window, or entire screen) to begin capturing.'}
      </div>

      <div style="background: rgba(255,255,255,0.03); border-radius: 8px; padding: 12px; border: 1px solid rgba(255,255,255,0.04); display: flex; flex-direction: column; gap: 10px;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <span style="font-size: 13px; font-weight: 500;">Capture Audio</span>
          <label class="cleanshot-toggle-switch">
            <input type="checkbox" id="cleanshot-audio-toggle" checked>
            <span class="cleanshot-toggle-slider"></span>
          </label>
        </div>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 8px;">
        <button id="cleanshot-prep-cancel" style="flex: 1; height: 38px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: transparent; color: #f4f4f5; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.2s;">Cancel</button>
        <button id="cleanshot-prep-start" style="flex: 1.5; height: 38px; border-radius: 8px; border: none; background: linear-gradient(135deg, #3b82f6, #2563eb); color: #ffffff; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 4px 12px rgba(37,99,235,0.3); transition: all 0.2s;">Start Recording</button>
      </div>
    `;

    document.body.appendChild(panel);

    const closeBtn = panel.querySelector('#cleanshot-prep-close');
    const cancelBtn = panel.querySelector('#cleanshot-prep-cancel');
    const startBtn = panel.querySelector('#cleanshot-prep-start');
    const audioToggle = panel.querySelector('#cleanshot-audio-toggle');

    const dismiss = () => {
      panel.remove();
      restoreFloatingUi();
    };

    closeBtn.addEventListener('click', dismiss);
    cancelBtn.addEventListener('click', dismiss);

    startBtn.addEventListener('click', () => {
      const recordAudio = audioToggle.checked;
      panel.remove();
      startScreenRecording(cropRect, recordAudio);
    });
  }

  function startScreenRecording(cropRect = null, recordAudio = true) {
    hideFloatingUi();
    if (cropRect) {
      showToast('Please share this tab to record the selected area.');
    }

    const options = {
      video: {
        displaySurface: cropRect ? "browser" : "monitor", // Prefer tab for area, screen/window for full recording
        cursor: 'always',
        frameRate: { ideal: 60, max: 60 }
      },
      audio: recordAudio ? {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      } : false,
      selfBrowserSurface: "include",
      preferCurrentTab: cropRect ? true : false
    };

    navigator.mediaDevices.getDisplayMedia(options).then(stream => {
      recordedChunks = [];
      activeStream = stream;
      
      const targetMime = getSupportedMimeType();
      const isMp4 = targetMime.includes('video/mp4');
      const ext = isMp4 ? 'mp4' : 'webm';
      
      const setupRecorder = (recordStream) => {
        mediaRecorder = new MediaRecorder(recordStream, { 
          mimeType: targetMime,
          videoBitsPerSecond: 8500000,
          audioBitsPerSecond: 128000
        });
        
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            recordedChunks.push(e.data);
          }
        };
        
        mediaRecorder.onstop = () => {
          // Tell background to clear recording state (which also cleans up UI on all tabs)
          chrome.runtime.sendMessage({ action: 'recording-stopped-cleanup' });
          
          if (canvasAnimationId) {
            cancelAnimationFrame(canvasAnimationId);
            canvasAnimationId = null;
          }
          if (activeVideoElement) {
            activeVideoElement.pause();
            activeVideoElement.srcObject = null;
            activeVideoElement.remove();
            activeVideoElement = null;
          }
          if (recordingBorderEl) {
            recordingBorderEl.remove();
            recordingBorderEl = null;
          }
          
          // Stop all tracks in original stream
          stream.getTracks().forEach(track => track.stop());
          
          // Combine chunks into video blob
          const blob = new Blob(recordedChunks, { type: targetMime });
          const videoUrl = URL.createObjectURL(blob);
          
          // Save recording
          chrome.runtime.sendMessage({
            action: 'save-recording',
            url: videoUrl,
            ext: ext
          });
        };
        
        const startTime = Date.now();
        // Notify background that recording started
        chrome.runtime.sendMessage({
          action: 'recording-started',
          startTime: startTime,
          cropRect: cropRect
        }, (response) => {
          // Start Recording
          mediaRecorder.start();
          showToast('Recording started.');
        });
      };
      
      if (cropRect) {
        // Area recording: needs canvas crop
        const video = document.createElement('video');
        video.autoplay = true;
        video.playsInline = true;
        video.muted = true;
        video.style.cssText = 'position: fixed !important; top: 0 !important; left: 0 !important; width: 1px !important; height: 1px !important; opacity: 0.001 !important; pointer-events: none !important; z-index: -99999 !important;';
        document.body.appendChild(video);
        
        video.srcObject = stream;
        activeVideoElement = video;
        
        showRecordingBorder(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
        
        const checkDimensions = setInterval(() => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            clearInterval(checkDimensions);
            
            const dpr = window.devicePixelRatio || 1;
            const rawW = cropRect.w * dpr;
            const rawH = cropRect.h * dpr;
            const cropW = Math.ceil(rawW / 16) * 16;
            const cropH = Math.ceil(rawH / 16) * 16;
            
            const canvas = document.createElement('canvas');
            canvas.width = cropW;
            canvas.height = cropH;
            const ctx = canvas.getContext('2d');
            
            function drawFrame() {
              if (video.ended) return;
              if (!video.paused && video.videoWidth > 0 && video.videoHeight > 0) {
                const scaleX = video.videoWidth / window.innerWidth;
                const scaleY = video.videoHeight / window.innerHeight;
                ctx.clearRect(0, 0, cropW, cropH);
                ctx.drawImage(
                  video,
                  cropRect.x * scaleX,
                  cropRect.y * scaleY,
                  cropRect.w * scaleX,
                  cropRect.h * scaleY,
                  0, 0,
                  cropW,
                  cropH
                );
              }
              canvasAnimationId = requestAnimationFrame(drawFrame);
            }
            
            drawFrame();
            
            const canvasStream = canvas.captureStream(60);
            const combinedStream = new MediaStream();
            canvasStream.getVideoTracks().forEach(track => combinedStream.addTrack(track));
            stream.getAudioTracks().forEach(track => combinedStream.addTrack(track));
            
            setupRecorder(combinedStream);
          }
        }, 50);
        
        video.play().catch(err => console.error("Error playing video:", err));
      } else {
        // Full screen recording: use direct display media stream (works when switching tabs)
        setupRecorder(stream);
      }
      
      // Stop recording if the browser screen share bar "Stop Sharing" is clicked
      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      };
      
    }).catch(err => {
      console.error('Error starting recording:', err);
      showToast('Recording cancelled.');
      if (recordingBorderEl) {
        recordingBorderEl.remove();
        recordingBorderEl = null;
      }
      restoreFloatingUi();
    });
  }

  function createRecordingControls(startTime) {
    // If already exists, just update/ensure timer is running
    let overlay = document.querySelector('.cleanshot-rec-overlay');
    if (overlay) {
      startRecordingTimer(startTime);
      return;
    }

    recordOverlay = document.createElement('div');
    recordOverlay.className = 'cleanshot-rec-overlay';

    const dot = document.createElement('div');
    dot.className = 'cleanshot-rec-dot';

    const label = document.createElement('div');
    label.className = 'cleanshot-rec-label';
    label.innerText = 'Recording';

    const sep1 = document.createElement('div');
    sep1.className = 'cleanshot-rec-separator';

    const timer = document.createElement('div');
    timer.className = 'cleanshot-rec-timer';
    timer.innerText = '00:00';

    const sep2 = document.createElement('div');
    sep2.className = 'cleanshot-rec-separator';

    const stopBtn = document.createElement('button');
    stopBtn.className = 'cleanshot-rec-btn cleanshot-rec-btn-stop';
    stopBtn.innerHTML = `
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" style="display: block;">
        <rect x="4" y="4" width="16" height="16" rx="3" />
      </svg>
      <span>Stop</span>
    `;

    stopBtn.addEventListener('click', () => {
      // Send message to background to trigger stop on the recording tab
      chrome.runtime.sendMessage({ action: 'stop-recording' });
    });

    recordOverlay.appendChild(dot);
    recordOverlay.appendChild(label);
    recordOverlay.appendChild(sep1);
    recordOverlay.appendChild(timer);
    recordOverlay.appendChild(sep2);
    recordOverlay.appendChild(stopBtn);
    
    document.body.appendChild(recordOverlay);

    startRecordingTimer(startTime);
  }

  function startRecordingTimer(startTime) {
    if (recordTimerInterval) {
      clearInterval(recordTimerInterval);
    }
    const timerEl = recordOverlay ? recordOverlay.querySelector('.cleanshot-rec-timer') : document.querySelector('.cleanshot-rec-timer');
    if (!timerEl) return;

    const updateTimer = () => {
      const elapsedMs = Date.now() - startTime;
      const elapsedSecs = Math.max(0, Math.floor(elapsedMs / 1000));
      const mins = String(Math.floor(elapsedSecs / 60)).padStart(2, '0');
      const secs = String(elapsedSecs % 60).padStart(2, '0');
      timerEl.innerText = `${mins}:${secs}`;
    };

    updateTimer();
    recordTimerInterval = setInterval(updateTimer, 1000);
  }

  function cleanupRecordingUi() {
    if (recordTimerInterval) {
      clearInterval(recordTimerInterval);
      recordTimerInterval = null;
    }
    const overlay = document.querySelector('.cleanshot-rec-overlay');
    if (overlay) {
      overlay.remove();
    }
    recordOverlay = null;
    restoreFloatingUi();
  }

  let scrollHudEl = null;
  let scrollGuideEl = null;
  let scrollPreviewPanelEl = null;
  let scrollListenerActive = false;

  function startInteractiveScrollCapture(cropX, cropY, cropW, cropH, initialDataUrl) {
    const startScrollY = window.scrollY;
    let maxScrollY = startScrollY;
    let lastPreviewScrollY = startScrollY;
    let isCapturingSlice = false;

    // Create offline canvas for real-time stitching preview
    const offlineCanvas = document.createElement('canvas');
    offlineCanvas.width = cropW;
    offlineCanvas.height = cropH;
    const offlineCtx = offlineCanvas.getContext('2d');

    // Draw initial pre-cropped image onto offline canvas (CSP-safe)
    (async () => {
      try {
        const blob = dataURLtoBlob(initialDataUrl);
        if (!blob) throw new Error('Blob creation failed');
        const imgBitmap = await createImageBitmap(blob);
        offlineCtx.drawImage(imgBitmap, 0, 0, cropW, cropH);
        if (previewCtx) {
          previewCtx.drawImage(offlineCanvas, 0, 0);
        }
      } catch (err) {
        console.warn('Scroll capture CSP bypass with ImageBitmap failed, falling back to standard Image:', err);
        const initialImg = new Image();
        initialImg.onload = () => {
          offlineCtx.drawImage(initialImg, 0, 0, cropW, cropH);
          if (previewCtx) {
            previewCtx.drawImage(offlineCanvas, 0, 0);
          }
        };
        initialImg.src = initialDataUrl;
      }
    })();

    // Send session init to background
    chrome.runtime.sendMessage({
      action: 'start-scroll-session',
      cropX: cropX,
      cropY: cropY,
      cropW: cropW,
      cropH: cropH,
      startScrollY: startScrollY,
      initialDataUrl: initialDataUrl
    });

    // 1. Create the Scroll Guidelines Overlay (dashed boundaries indicating cropped column)
    scrollGuideEl = document.createElement('div');
    scrollGuideEl.className = 'cleanshot-scroll-guide';
    scrollGuideEl.style.cssText = `
      position: fixed !important;
      left: ${cropX}px !important;
      top: ${cropY}px !important;
      width: ${cropW}px !important;
      height: ${cropH}px !important;
      border: 2px dashed rgba(0, 122, 255, 0.6) !important;
      background: rgba(0, 122, 255, 0.04) !important;
      pointer-events: none !important;
      z-index: 2147483630 !important;
      box-sizing: border-box !important;
    `;
    document.body.appendChild(scrollGuideEl);

    // 2. Create the real-time preview panel on the right side of the screen
    scrollPreviewPanelEl = document.createElement('div');
    scrollPreviewPanelEl.className = 'cleanshot-scroll-preview-panel';
    scrollPreviewPanelEl.innerHTML = `
      <div class="cleanshot-scroll-preview-title" style="font-size: 9px !important; font-weight: 700 !important; color: #a1a1aa !important; text-transform: uppercase !important; letter-spacing: 0.5px !important; margin-bottom: 4px !important;">Preview</div>
      <div class="cleanshot-scroll-preview-container" id="cleanshot-scroll-preview-container" style="width: 100% !important; flex: 1 !important; border-radius: 6px !important; background: #000000 !important; overflow-y: auto !important; display: flex !important; justify-content: center !important; align-items: flex-start !important; border: 1px solid rgba(255, 255, 255, 0.08) !important; padding: 4px !important; box-sizing: border-box !important;">
        <canvas class="cleanshot-scroll-preview-canvas" id="cleanshot-scroll-preview-canvas" style="width: 100% !important; height: auto !important; display: block !important;"></canvas>
      </div>
    `;

    // Auto-position Preview Panel if it overlaps with the crop area on the right side
    const vWidth = window.innerWidth;
    const vHeight = window.innerHeight;
    const selectLeft = cropX;
    const selectRight = cropX + cropW;
    const selectTop = cropY;
    const selectBottom = cropY + cropH;

    let previewLeft = 'auto';
    let previewRight = '30px';
    const collidesRightCenter = (selectRight > vWidth - 180) && (selectTop < vHeight / 2 + 150 && selectBottom > vHeight / 2 - 150);
    if (collidesRightCenter) {
      previewLeft = '30px';
      previewRight = 'auto';
    }
    
    scrollPreviewPanelEl.style.cssText = `
      position: fixed !important;
      right: ${previewRight} !important;
      left: ${previewLeft} !important;
      top: 50% !important;
      transform: translateY(-50%) !important;
      width: 120px !important;
      height: 240px !important;
      background: rgba(24, 24, 28, 0.95) !important;
      backdrop-filter: blur(12px) !important;
      -webkit-backdrop-filter: blur(12px) !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-radius: 12px !important;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4) !important;
      padding: 8px !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      gap: 6px !important;
      z-index: 2147483641 !important;
      color: #ffffff !important;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;
      box-sizing: border-box !important;
    `;

    document.body.appendChild(scrollPreviewPanelEl);

    const previewCanvas = document.getElementById('cleanshot-scroll-preview-canvas');
    previewCanvas.width = cropW;
    previewCanvas.height = cropH;
    const previewCtx = previewCanvas.getContext('2d');

    // 3. Create the HUD controls panel
    scrollHudEl = document.createElement('div');
    scrollHudEl.className = 'cleanshot-scroll-hud';
    scrollHudEl.innerHTML = `
      <div class="cleanshot-scroll-hud-status">
        <div class="cleanshot-rec-dot"></div>
        <span>Scrolling Capture</span>
      </div>
      <div class="cleanshot-scroll-hud-height" id="cleanshot-scroll-height">Height: ${cropH}px</div>
      <button class="cleanshot-scroll-btn cleanshot-scroll-btn-done" id="cleanshot-scroll-done">Done</button>
      <button class="cleanshot-scroll-btn cleanshot-scroll-btn-cancel" id="cleanshot-scroll-cancel">Cancel</button>
    `;

    // Auto-position HUD to avoid overlapping with selection box
    let hudTop = 'auto';
    let hudBottom = '30px';
    let hudLeft = '50%';
    let hudRight = 'auto';
    let hudTransform = 'translateX(-50%)';

    // Check bottom-center region collision (where HUD is normally placed)
    const collidesBottomCenter = (selectLeft < vWidth / 2 + 180 && selectRight > vWidth / 2 - 180) && (selectBottom > vHeight - 120);

    if (collidesBottomCenter) {
      // Try top-center
      const collidesTopCenter = (selectLeft < vWidth / 2 + 180 && selectRight > vWidth / 2 - 180) && (selectTop < 120);
      if (!collidesTopCenter) {
        hudTop = '30px';
        hudBottom = 'auto';
      } else {
        // Both top and bottom center collide -> place left or right depending on space
        hudTransform = 'none';
        hudBottom = '30px';
        if (selectLeft > vWidth - selectRight && selectLeft > 200) {
          hudLeft = '30px';
          hudRight = 'auto';
        } else {
          hudLeft = 'auto';
          hudRight = '30px';
        }
      }
    }

    scrollHudEl.style.cssText = `
      position: fixed !important;
      top: ${hudTop} !important;
      bottom: ${hudBottom} !important;
      left: ${hudLeft} !important;
      right: ${hudRight} !important;
      transform: ${hudTransform} !important;
      background: rgba(24, 24, 28, 0.95) !important;
      backdrop-filter: blur(12px) !important;
      -webkit-backdrop-filter: blur(12px) !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      box-shadow: 0 10px 45px rgba(0, 0, 0, 0.5) !important;
      padding: 10px 20px !important;
      border-radius: 30px !important;
      display: flex !important;
      align-items: center !important;
      gap: 16px !important;
      z-index: 2147483640 !important;
      color: #ffffff !important;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;
      box-sizing: border-box !important;
    `;

    document.body.appendChild(scrollHudEl);

    const heightLabel = document.getElementById('cleanshot-scroll-height');
    const doneBtn = document.getElementById('cleanshot-scroll-done');
    const cancelBtn = document.getElementById('cleanshot-scroll-cancel');

    // Helper to update the live preview canvas (CSP-safe and highly performant)
    const updateScrollPreview = async (screenshotUrl, capturedScrollY) => {
      try {
        const blob = dataURLtoBlob(screenshotUrl);
        if (!blob) throw new Error('Blob creation failed');
        const imgBitmap = await createImageBitmap(blob);
        
        // How far we've scrolled total from the starting point
        const totalScrolled = capturedScrollY - startScrollY;
        if (totalScrolled <= 0) return;

        const scale = imgBitmap.width / window.innerWidth;
        const newHeight = cropH + totalScrolled;

        // Store current offline canvas pixels
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = offlineCanvas.width;
        tempCanvas.height = offlineCanvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(offlineCanvas, 0, 0);

        // Resize offline canvas to accommodate new total height
        offlineCanvas.width = cropW;
        offlineCanvas.height = newHeight;
        offlineCtx.drawImage(tempCanvas, 0, 0);

        // The crop box is fixed on the viewport at (cropX, cropY, cropW, cropH).
        // After scrolling down by totalScrolled, the entire crop area contains new content.
        // We only want the bottom portion that's NEW since the last capture.
        const dyFromLast = capturedScrollY - lastPreviewScrollY;
        if (dyFromLast <= 0) return;

        // Clamp: can't extract more pixels than the crop box height
        const newPixels = Math.min(dyFromLast, cropH);

        // Source: bottom newPixels rows of the crop area in the full screenshot
        const sourceX = cropX * scale;
        const sourceY = (cropY + cropH - newPixels) * scale;
        const sourceW = cropW * scale;
        const sourceH = newPixels * scale;

        // Destination: place after previous content
        const prevHeight = cropH + (lastPreviewScrollY - startScrollY);
        offlineCtx.drawImage(
          imgBitmap,
          sourceX, sourceY, sourceW, sourceH,
          0, prevHeight, cropW, newPixels
        );

        // Resize and redraw visible preview canvas
        previewCanvas.width = cropW;
        previewCanvas.height = newHeight;
        previewCtx.drawImage(offlineCanvas, 0, 0);

        // Scroll container to bottom
        const container = document.getElementById('cleanshot-scroll-preview-container');
        if (container) {
          container.scrollTop = container.scrollHeight;
        }

        lastPreviewScrollY = capturedScrollY;
      } catch (err) {
        console.warn('Scroll preview update CSP bypass failed, falling back to standard Image:', err);
        const img = new Image();
        img.onload = () => {
          const totalScrolled = capturedScrollY - startScrollY;
          if (totalScrolled <= 0) return;

          const scale = img.width / window.innerWidth;
          const newHeight = cropH + totalScrolled;

          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = offlineCanvas.width;
          tempCanvas.height = offlineCanvas.height;
          const tempCtx = tempCanvas.getContext('2d');
          tempCtx.drawImage(offlineCanvas, 0, 0);

          offlineCanvas.width = cropW;
          offlineCanvas.height = newHeight;
          offlineCtx.drawImage(tempCanvas, 0, 0);

          const dyFromLast = capturedScrollY - lastPreviewScrollY;
          if (dyFromLast <= 0) return;

          const newPixels = Math.min(dyFromLast, cropH);

          const sourceX = cropX * scale;
          const sourceY = (cropY + cropH - newPixels) * scale;
          const sourceW = cropW * scale;
          const sourceH = newPixels * scale;

          const prevHeight = cropH + (lastPreviewScrollY - startScrollY);
          offlineCtx.drawImage(
            img,
            sourceX, sourceY, sourceW, sourceH,
            0, prevHeight, cropW, newPixels
          );

          previewCanvas.width = cropW;
          previewCanvas.height = newHeight;
          previewCtx.drawImage(offlineCanvas, 0, 0);

          const container = document.getElementById('cleanshot-scroll-preview-container');
          if (container) {
            container.scrollTop = container.scrollHeight;
          }

          lastPreviewScrollY = capturedScrollY;
        };
        img.src = screenshotUrl;
      }
    };

    // 4. Debounced scroll capture — only capture after scrolling STOPS
    let scrollDebounceTimer = null;

    const doCapture = () => {
      const captureScrollY = window.scrollY;
      if (captureScrollY <= maxScrollY || isCapturingSlice) return;

      isCapturingSlice = true;
      maxScrollY = captureScrollY;

      // HIDE visual overlays to avoid capturing them in screenshot!
      scrollGuideEl.style.display = 'none';
      if (scrollHudEl) scrollHudEl.style.display = 'none';
      if (scrollPreviewPanelEl) scrollPreviewPanelEl.style.display = 'none';

      // Wait for browser to fully repaint without overlays
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          // Record the EXACT scroll position right before capturing
          const stableScrollY = window.scrollY;

          chrome.runtime.sendMessage({
            action: 'take-screenshot'
          }, (response) => {
            // RESTORE visual overlays
            if (scrollGuideEl) scrollGuideEl.style.display = 'block';
            if (scrollHudEl) scrollHudEl.style.display = 'flex';
            if (scrollPreviewPanelEl) scrollPreviewPanelEl.style.display = 'flex';

            if (response && response.status === 'success' && response.dataUrl) {
              chrome.runtime.sendMessage({
                action: 'append-scroll-slice',
                scrollTop: stableScrollY,
                dataUrl: response.dataUrl
              }, () => {
                updateScrollPreview(response.dataUrl, stableScrollY);
                isCapturingSlice = false;
              });
            } else {
              isCapturingSlice = false;
            }
          });
        });
      });
    };

    const onScroll = () => {
      const currentScroll = window.scrollY;
      const totalHeight = cropH + Math.max(0, currentScroll - startScrollY);
      if (heightLabel) {
        heightLabel.textContent = `Height: ${totalHeight}px`;
      }

      // Debounce: wait 150ms after user stops scrolling, then capture
      if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);
      scrollDebounceTimer = setTimeout(doCapture, 150);
    };

    window.addEventListener('scroll', onScroll);
    scrollListenerActive = true;

    // 5. Handle Done Click — do one final capture to get the last scroll position
    doneBtn.addEventListener('click', () => {
      if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);

      const finalCapture = () => {
        const finalScrollY = window.scrollY;
        const needsFinalCapture = finalScrollY > maxScrollY && !isCapturingSlice;

        if (needsFinalCapture) {
          isCapturingSlice = true;
          scrollGuideEl.style.display = 'none';
          if (scrollHudEl) scrollHudEl.style.display = 'none';
          if (scrollPreviewPanelEl) scrollPreviewPanelEl.style.display = 'none';

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const stableScrollY = window.scrollY;
              chrome.runtime.sendMessage({ action: 'take-screenshot' }, (response) => {
                const err1 = chrome.runtime.lastError;
                if (response && response.status === 'success' && response.dataUrl) {
                  chrome.runtime.sendMessage({
                    action: 'append-scroll-slice',
                    scrollTop: stableScrollY,
                    dataUrl: response.dataUrl
                  }, () => {
                    const err2 = chrome.runtime.lastError;
                    cleanupScrollCapture();
                    chrome.runtime.sendMessage({ action: 'finish-scroll-capture' });
                  });
                } else {
                  cleanupScrollCapture();
                  chrome.runtime.sendMessage({ action: 'finish-scroll-capture' });
                }
              });
            });
          });
        } else {
          cleanupScrollCapture();
          chrome.runtime.sendMessage({ action: 'finish-scroll-capture' });
        }
      };

      // Small delay to let any in-flight capture finish
      if (isCapturingSlice) {
        const waitForCapture = setInterval(() => {
          if (!isCapturingSlice) {
            clearInterval(waitForCapture);
            finalCapture();
          }
        }, 50);
      } else {
        finalCapture();
      }
    });

    // 6. Handle Cancel Click
    cancelBtn.addEventListener('click', () => {
      if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);
      cleanupScrollCapture();
      chrome.runtime.sendMessage({ action: 'cancel-scroll-capture' });
    });

    function cleanupScrollCapture() {
      if (scrollDebounceTimer) {
        clearTimeout(scrollDebounceTimer);
        scrollDebounceTimer = null;
      }
      if (scrollListenerActive) {
        window.removeEventListener('scroll', onScroll);
        scrollListenerActive = false;
      }
      if (scrollHudEl) {
        scrollHudEl.remove();
        scrollHudEl = null;
      }
      if (scrollGuideEl) {
        scrollGuideEl.remove();
        scrollGuideEl = null;
      }
      if (scrollPreviewPanelEl) {
        scrollPreviewPanelEl.remove();
        scrollPreviewPanelEl = null;
      }
      restoreFloatingUi();
    }
  }
  // ========== FULL PAGE CAPTURE ==========
  function startFullPageCapture() {
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;

    // Helper to measure the true page height
    const measurePageHeight = () => Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.offsetHeight
    );

    // Create progress HUD
    const progressHud = document.createElement('div');
    progressHud.style.cssText = `
      position: fixed !important;
      top: 50% !important;
      left: 50% !important;
      transform: translate(-50%, -50%) !important;
      background: rgba(24, 24, 28, 0.95) !important;
      backdrop-filter: blur(16px) !important;
      -webkit-backdrop-filter: blur(16px) !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-radius: 16px !important;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      padding: 24px 32px !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      gap: 12px !important;
      z-index: 2147483647 !important;
      color: #ffffff !important;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif !important;
      min-width: 200px !important;
    `;
    progressHud.innerHTML = `
      <div id="cleanshot-fp-status-text" style="font-size: 13px !important; font-weight: 600 !important; color: #ffffff !important;">Preparing Page...</div>
      <div style="width: 100% !important; height: 4px !important; background: rgba(255,255,255,0.1) !important; border-radius: 4px !important; overflow: hidden !important;">
        <div id="cleanshot-fp-progress-bar" style="width: 0% !important; height: 100% !important; background: #007aff !important; border-radius: 4px !important; transition: width 0.3s ease !important;"></div>
      </div>
      <div id="cleanshot-fp-progress-label" style="font-size: 11px !important; color: #a1a1aa !important;">Loading all content...</div>
    `;
    document.body.appendChild(progressHud);

    const progressBar = document.getElementById('cleanshot-fp-progress-bar');
    const progressLabel = document.getElementById('cleanshot-fp-progress-label');
    const statusText = document.getElementById('cleanshot-fp-status-text');

    // Save original scroll position to restore later
    const originalScrollY = window.scrollY;

    // Inject styles to disable smooth scrolling and transitions, and hide the scrollbar during capture
    const disableSmoothScrollStyles = document.createElement('style');
    disableSmoothScrollStyles.innerHTML = `
      html, body {
        scroll-behavior: auto !important;
        scrollbar-width: none !important; /* Firefox */
      }
      /* Chrome, Safari, Opera */
      ::-webkit-scrollbar {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
      }
    `;
    document.head.appendChild(disableSmoothScrollStyles);

    const fixedElements = [];

    const hideFixedElements = () => {
      const allElements = document.querySelectorAll('*');
      for (const el of allElements) {
        if (progressHud.contains(el) || el === progressHud) continue;
        try {
          const style = window.getComputedStyle(el);
          if (style.position === 'fixed' || style.position === 'sticky') {
            const rect = el.getBoundingClientRect();
            // A header is typically at the top of the viewport (top <= 120px) and doesn't span the bottom half
            const isHeader = rect.top <= 120 && rect.bottom <= window.innerHeight * 0.6;
            
            fixedElements.push({
              element: el,
              originalVisibility: el.style.visibility,
              originalDisplay: el.style.display,
              isHeader: isHeader
            });
            el.style.setProperty('visibility', 'hidden', 'important');
          }
        } catch (e) {
          // ignore
        }
      }
    };

    const restoreFixedElements = (onlyFooters = false) => {
      for (const item of fixedElements) {
        if (onlyFooters && item.isHeader) {
          continue; // Don't restore headers for the last slice!
        }
        item.element.style.visibility = item.originalVisibility;
        item.element.style.display = item.originalDisplay;
      }
      if (!onlyFooters) {
        fixedElements.length = 0;
      }
    };

    const cleanUp = () => {
      if (progressHud.parentNode) progressHud.remove();
      if (disableSmoothScrollStyles.parentNode) disableSmoothScrollStyles.remove();
      restoreFixedElements(false);
      window.scrollTo({ top: originalScrollY, behavior: 'instant' });
      document.documentElement.scrollTop = originalScrollY;
      document.body.scrollTop = originalScrollY;
      restoreFloatingUi();
    };

    // ---- PRE-SCROLL PHASE ----
    // Scroll the entire page top-to-bottom in viewport-sized steps to trigger
    // all lazy-loaded content (IntersectionObserver, scroll-triggered images, etc.)
    // This ensures the full page height is known before capture begins.
    console.log('CleanShot CS: Starting pre-scroll phase to trigger lazy content...');
    const preScrollStep = Math.floor(viewportH * 0.7); // Overlap steps so nothing is missed
    let preScrollPos = 0;
    let lastMeasuredHeight = measurePageHeight();

    function preScrollNext() {
      const currentPageHeight = measurePageHeight();
      preScrollPos += preScrollStep;

      // Keep scrolling until we've gone past the current page height
      if (preScrollPos < currentPageHeight + viewportH) {
        window.scrollTo({ top: preScrollPos, behavior: 'instant' });
        document.documentElement.scrollTop = preScrollPos;
        document.body.scrollTop = preScrollPos;
        // Give lazy content time to load (images, IntersectionObserver callbacks, etc.)
        setTimeout(preScrollNext, 80);
      } else {
        // Reached the bottom — wait for any final lazy content to settle
        console.log(`CleanShot CS: Pre-scroll reached bottom at ${preScrollPos}. Waiting for content to settle...`);
        waitForHeightStable();
      }
    }

    // Wait until page height stabilizes (no growth for 500ms)
    let heightStableChecks = 0;
    function waitForHeightStable() {
      const currentHeight = measurePageHeight();
      if (currentHeight !== lastMeasuredHeight) {
        // Height still changing — reset and re-check
        lastMeasuredHeight = currentHeight;
        heightStableChecks = 0;
        setTimeout(waitForHeightStable, 200);
      } else {
        heightStableChecks++;
        if (heightStableChecks < 3) {
          // Check a few more times to be sure
          setTimeout(waitForHeightStable, 200);
        } else {
          // Height is stable — begin capture
          const finalHeight = measurePageHeight();
          console.log(`CleanShot CS: Pre-scroll complete. Final page height: ${finalHeight}px`);
          beginCapture(finalHeight);
        }
      }
    }

    function beginCapture(totalHeight) {
      let totalSlices = Math.ceil(totalHeight / viewportH);

      // Update HUD for capture phase
      if (statusText) statusText.textContent = 'Capturing Full Page';
      if (progressLabel) progressLabel.textContent = `0 / ${totalSlices}`;
      if (progressBar) progressBar.style.width = '0%';

      // Initialize full page session on background
      console.log('CleanShot CS: Sending start-fullpage-session', { viewportW, viewportH, totalHeight, totalSlices });
      chrome.runtime.sendMessage({
        action: 'start-fullpage-session',
        viewportW: viewportW,
        viewportH: viewportH
      }, (sessionResponse) => {
        console.log('CleanShot CS: Received session response:', sessionResponse);
        if (!sessionResponse || sessionResponse.status !== 'session-started') {
          cleanUp();
          console.error('CleanShot: Failed to start full page session on background');
          return;
        }

        // Scroll back to the top before starting capture
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;

        let currentSlice = 0;
        let retryCount = 0;
        const MAX_RETRIES = 3;

        function captureNextSlice() {
          // Re-measure page height in case more content loaded during capture
          const currentTotalHeight = measurePageHeight();
          if (currentTotalHeight > totalHeight) {
            console.log(`CleanShot CS: Page grew during capture: ${totalHeight} -> ${currentTotalHeight}`);
            totalHeight = currentTotalHeight;
            totalSlices = Math.ceil(totalHeight / viewportH);
          }

          const scrollTarget = currentSlice * viewportH;
          const isLastSlice = (currentSlice >= totalSlices - 1) || (scrollTarget + viewportH >= totalHeight - 5);
          console.log(`CleanShot CS: Scrolling to target ${scrollTarget} (slice ${currentSlice}/${totalSlices}, isLast=${isLastSlice})`);

          // Restore fixed elements for the last slice so footer/sticky-bottom elements are captured
          if (isLastSlice && fixedElements.length > 0) {
            console.log('CleanShot CS: Restoring fixed elements (footers only) for last slice (footer capture)');
            restoreFixedElements(true);
          }
          
          window.scrollTo({ top: scrollTarget, behavior: 'instant' });
          document.documentElement.scrollTop = scrollTarget;
          document.body.scrollTop = scrollTarget;

          // Poll scroll position until it matches the scrollTarget (or max retries)
          let scrollChecks = 0;
          function checkScrollSettled() {
            const actualScrollY = window.scrollY;
            console.log(`CleanShot CS: Check scroll position. Current scrollY: ${actualScrollY}, Target: ${scrollTarget}`);

            if (Math.abs(actualScrollY - scrollTarget) <= 2 || scrollChecks >= 15) {
              console.log(`CleanShot CS: Scroll settled at ${actualScrollY}. Starting capture.`);
              
              // Hide HUD before capture
              progressHud.style.display = 'none';

              // Wait a brief moment for layout/render to catch up
              setTimeout(attemptCapture, 150);
            } else {
              scrollChecks++;
              // Re-apply scroll coordinates to force it
              window.scrollTo({ top: scrollTarget, behavior: 'instant' });
              document.documentElement.scrollTop = scrollTarget;
              document.body.scrollTop = scrollTarget;
              setTimeout(checkScrollSettled, 50);
            }
          }

          function attemptCapture() {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                const actualScrollY = window.scrollY;
                console.log(`CleanShot CS: Actual scrollY is ${actualScrollY}. Requesting take-screenshot.`);

                chrome.runtime.sendMessage({ action: 'take-screenshot' }, (response) => {
                  const err1 = chrome.runtime.lastError;
                  if (response && response.status === 'success' && response.dataUrl) {
                    // Show HUD again
                    progressHud.style.display = 'flex';
                    retryCount = 0; // Reset retries on success

                    console.log(`CleanShot CS: Received screenshot. Appending slice at ${actualScrollY}.`);
                    // Append slice to background
                    chrome.runtime.sendMessage({
                      action: 'append-fullpage-slice',
                      scrollTop: actualScrollY,
                      dataUrl: response.dataUrl
                    }, (appendResponse) => {
                      const err2 = chrome.runtime.lastError;
                      console.log('CleanShot CS: Append response:', appendResponse);
                      currentSlice++;
                      
                      // Hide sticky/fixed elements after the first slice is appended
                      if (currentSlice === 1) {
                        hideFixedElements();
                      }

                      const pct = Math.round((currentSlice / totalSlices) * 100);
                      if (progressBar) progressBar.style.width = pct + '%';
                      if (progressLabel) progressLabel.textContent = `${currentSlice} / ${totalSlices}`;

                      // Check if we've captured the entire page (with a 5px sub-pixel safety margin)
                      if (actualScrollY + viewportH >= totalHeight - 5 || currentSlice >= totalSlices) {
                        console.log('CleanShot CS: Page capture complete. Cleaning up and finishing session.');
                        cleanUp();
                        chrome.runtime.sendMessage({ action: 'finish-fullpage-capture' });
                      } else {
                        captureNextSlice();
                      }
                    });
                  } else {
                    // Error occurred (most likely MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND rate limit)
                    if (retryCount < MAX_RETRIES) {
                      retryCount++;
                      console.warn(`CleanShot CS: Capture failed. Retrying (attempt ${retryCount}/${MAX_RETRIES}) in 600ms...`);
                      setTimeout(attemptCapture, 600);
                    } else {
                      // Show HUD again
                      progressHud.style.display = 'flex';
                      // Error — cleanup
                      cleanUp();
                      console.error('CleanShot: Full page capture failed on slice', currentSlice, response);
                    }
                  }
                });
              });
            });
          }

          // Start scroll validation check
          setTimeout(checkScrollSettled, 100);
        }

        // Start capturing after initial scroll-to-top settles
        setTimeout(captureNextSlice, 300);
      });
    }

    // Kick off the pre-scroll phase
    window.scrollTo({ top: 0, behavior: 'instant' });
    setTimeout(preScrollNext, 100);
  }

  // --- FLOATING UI WIDGET SECTION ---
  let floatingUiEl = null;
  let expandTimeout = null;
  let isDraggingUi = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let initialUiX = 0;
  let initialUiY = 0;
  let hasMoved = false;

  function initFloatingUi() {
    if (floatingUiEl) return;
    
    runOnBodyReady(() => {
      // Check if it already exists
      if (document.getElementById('cleanshot-floating-ui')) return;

      // Read saved position or use default
      chrome.storage.local.get(['floatingUiPosition'], (result) => {
        const pos = result.floatingUiPosition || { side: 'right', topPercent: 50 };
        createFloatingUiElements(pos);
      });
    });
  }

  function removeFloatingUi() {
    if (floatingUiEl) {
      floatingUiEl.remove();
      floatingUiEl = null;
    }
    const el = document.getElementById('cleanshot-floating-ui');
    if (el) el.remove();
  }

  function hideFloatingUi() {
    const el = document.getElementById('cleanshot-floating-ui');
    if (el) el.style.setProperty('display', 'none', 'important');
  }

  function restoreFloatingUi() {
    chrome.storage.local.get(['floatingUiEnabled'], (result) => {
      if (result.floatingUiEnabled !== false) {
        const el = document.getElementById('cleanshot-floating-ui');
        if (el) el.style.setProperty('display', 'flex', 'important');
      }
    });
  }

  function runOnBodyReady(callback) {
    if (document.body) {
      callback();
    } else {
      const observer = new MutationObserver((mutations, obs) => {
        if (document.body) {
          obs.disconnect();
          callback();
        }
      });
      observer.observe(document.documentElement, { childList: true });
      window.addEventListener('DOMContentLoaded', callback, { once: true });
    }
  }

  function createFloatingUiElements(pos) {
    floatingUiEl = document.createElement('div');
    floatingUiEl.id = 'cleanshot-floating-ui';
    floatingUiEl.className = 'cleanshot-floating-ui cleanshot-minimized';
    floatingUiEl.setAttribute('data-side', pos.side);
    
    // Position based on the saved side
    if (pos.side === 'left') {
      floatingUiEl.style.left = '';
      floatingUiEl.style.right = 'auto';
      floatingUiEl.style.top = (pos.topPercent ?? 50) + '%';
      floatingUiEl.style.bottom = 'auto';
    } else if (pos.side === 'right') {
      floatingUiEl.style.right = '';
      floatingUiEl.style.left = 'auto';
      floatingUiEl.style.top = (pos.topPercent ?? 50) + '%';
      floatingUiEl.style.bottom = 'auto';
    } else if (pos.side === 'top') {
      floatingUiEl.style.top = '';
      floatingUiEl.style.bottom = 'auto';
      floatingUiEl.style.left = (pos.leftPercent ?? 50) + '%';
      floatingUiEl.style.right = 'auto';
    } else if (pos.side === 'bottom') {
      floatingUiEl.style.bottom = '';
      floatingUiEl.style.top = 'auto';
      floatingUiEl.style.left = (pos.leftPercent ?? 50) + '%';
      floatingUiEl.style.right = 'auto';
    } else {
      floatingUiEl.style.right = '';
      floatingUiEl.style.left = 'auto';
      floatingUiEl.style.top = '50%';
      floatingUiEl.style.bottom = 'auto';
      floatingUiEl.setAttribute('data-side', 'right');
    }

    // Minimized Badge / Drag Handle
    const badge = document.createElement('div');
    badge.className = 'cleanshot-floating-badge';
    badge.id = 'cleanshot-floating-badge';
    badge.title = 'Drag to reposition / Hover to expand';

    // Grip Dots (for drag representation)
    const grip = document.createElement('div');
    grip.className = 'cleanshot-floating-grip';
    for (let i = 0; i < 6; i++) {
      grip.appendChild(document.createElement('span'));
    }

    // Logo Wrapper
    const logoWrapper = document.createElement('div');
    logoWrapper.className = 'cleanshot-floating-logo';
    logoWrapper.innerHTML = `
      <img src="${chrome.runtime.getURL('icons/icon-48.png')}" alt="Gabby Logo" />
    `;

    // Name Element
    const nameEl = document.createElement('span');
    nameEl.className = 'cleanshot-floating-name';
    nameEl.innerText = 'Gabby';

    badge.appendChild(grip);
    badge.appendChild(logoWrapper);
    badge.appendChild(nameEl);

    // Expanded Toolbar
    const toolbar = document.createElement('div');
    toolbar.className = 'cleanshot-floating-toolbar';

    // Actions list
    const actions = [
      {
        id: 'capture-area',
        tooltip: 'Capture Area',
        svg: `<svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="7" y="7" width="10" height="10" fill="none" stroke="currentColor" stroke-dasharray="3 3" stroke-width="1.5"/></svg>`
      },
      {
        id: 'capture-visible',
        tooltip: 'Capture Visible',
        svg: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
      },
      {
        id: 'capture-scroll',
        tooltip: 'Scrolling Capture',
        svg: `<svg viewBox="0 0 24 24"><path d="M8 3h8M12 3v18M12 21l-4-4M12 21l4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>`
      },
      {
        id: 'capture-fullpage',
        tooltip: 'Full Page',
        svg: `<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 6h8M8 10h8M8 14h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M12 18l-2-2M12 18l2-2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      },
      {
        id: 'record-screen',
        tooltip: 'Record Screen',
        svg: `<svg viewBox="0 0 24 24"><rect x="2" y="4" width="14" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 10l6-4v12l-6-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="12" r="2" fill="currentColor" class="pulse-red"/></svg>`
      },
      {
        id: 'record-area',
        tooltip: 'Record Area',
        svg: `<svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="7" y="7" width="10" height="10" fill="none" stroke="currentColor" stroke-dasharray="3 3" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="currentColor" class="pulse-red"/></svg>`
      },
      {
        id: 'capture-self-timer',
        tooltip: 'Self Timer (5s)',
        svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      }
    ];

    actions.forEach(act => {
      const btn = document.createElement('button');
      btn.className = 'cleanshot-floating-tool';
      btn.setAttribute('data-action', act.id);
      btn.innerHTML = act.svg;

      // Tooltip Element
      const tooltip = document.createElement('span');
      tooltip.className = 'cleanshot-floating-tooltip';
      tooltip.textContent = act.tooltip;
      btn.appendChild(tooltip);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        
        // Hide UI immediately to avoid screenshot contamination
        hideFloatingUi();
        
        // Let background.js handle the message with a small delay for repaint
        setTimeout(() => {
          if (act.id === 'capture-self-timer') {
            chrome.runtime.sendMessage({ action: 'capture-area', delay: 5 });
          } else {
            chrome.runtime.sendMessage({ action: act.id });
          }
        }, 100);
      });

      toolbar.appendChild(btn);
    });

    floatingUiEl.appendChild(badge);
    floatingUiEl.appendChild(toolbar);
    document.body.appendChild(floatingUiEl);

    // --- Hover / Expand logic ---
    const handleMouseEnter = () => {
      if (isDraggingUi) return;
      if (expandTimeout) clearTimeout(expandTimeout);
      expandTimeout = setTimeout(() => {
        floatingUiEl.classList.remove('cleanshot-minimized');
        floatingUiEl.classList.add('cleanshot-expanded');
      }, 200); // 200ms delay for premium feel
    };

    const handleMouseLeave = () => {
      if (expandTimeout) clearTimeout(expandTimeout);
      if (isDraggingUi) return;
      expandTimeout = setTimeout(() => {
        floatingUiEl.classList.remove('cleanshot-expanded');
        floatingUiEl.classList.add('cleanshot-minimized');
      }, 300); // stay expanded slightly longer on leave to avoid jerky mouse movements
    };

    floatingUiEl.addEventListener('mouseenter', handleMouseEnter);
    floatingUiEl.addEventListener('mouseleave', handleMouseLeave);

    // --- Drag and Drop Mechanics ---
    const onMouseDown = (e) => {
      // Only drag with left click and on the badge or its children (except active tools)
      if (e.button !== 0) return;
      if (e.target.closest('.cleanshot-floating-toolbar')) return;

      // Capture the visual bounding box BEFORE any class changes
      const rect = floatingUiEl.getBoundingClientRect();

      isDraggingUi = true;
      hasMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragOffsetX = e.clientX - rect.left;
      dragOffsetY = e.clientY - rect.top;

      // Anchor element at its current visual pixel position BEFORE adding classes.
      // This prevents jumping caused by CSS transform removal.
      floatingUiEl.style.left = rect.left + 'px';
      floatingUiEl.style.top = rect.top + 'px';
      floatingUiEl.style.right = 'auto';
      floatingUiEl.style.bottom = 'auto';
      floatingUiEl.style.transform = 'none';
      floatingUiEl.style.transition = 'none';

      // Now safe to add classes — element is pinned by inline pixel values
      floatingUiEl.classList.add('cleanshot-dragging');
      floatingUiEl.classList.remove('cleanshot-expanded');
      floatingUiEl.classList.add('cleanshot-minimized');

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      
      e.preventDefault();
    };

    const onMouseMove = (e) => {
      if (!isDraggingUi) return;

      if (!hasMoved) {
        const deltaX = e.clientX - dragStartX;
        const deltaY = e.clientY - dragStartY;
        if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
          hasMoved = true;
        }
      }

      if (hasMoved) {
        let newX = e.clientX - dragOffsetX;
        let newY = e.clientY - dragOffsetY;

        // Clamp to keep widget mostly visible
        newX = Math.max(-10, Math.min(window.innerWidth - 30, newX));
        newY = Math.max(-10, Math.min(window.innerHeight - 30, newY));

        floatingUiEl.style.left = newX + 'px';
        floatingUiEl.style.top = newY + 'px';
      }
    };

    const onMouseUp = (e) => {
      if (!isDraggingUi) return;
      isDraggingUi = false;

      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);

      if (!hasMoved) {
        // No movement — restore to CSS-managed position
        floatingUiEl.classList.remove('cleanshot-dragging');
        floatingUiEl.style.left = '';
        floatingUiEl.style.top = '';
        floatingUiEl.style.right = '';
        floatingUiEl.style.bottom = '';
        floatingUiEl.style.transform = '';
        floatingUiEl.style.transition = '';
        return;
      }

      // Determine nearest edge
      const rect = floatingUiEl.getBoundingClientRect();
      const distLeft = rect.left;
      const distRight = window.innerWidth - rect.right;
      const distTop = rect.top;
      const distBottom = window.innerHeight - rect.bottom;

      let side = 'right';
      let minDist = distRight;
      if (distLeft < minDist) { side = 'left'; minDist = distLeft; }
      if (distTop < minDist) { side = 'top'; minDist = distTop; }
      if (distBottom < minDist) { side = 'bottom'; minDist = distBottom; }

      // Calculate the pixel snap target for animation
      let snapLeft, snapTop;
      const posObj = { side: side };

      if (side === 'left') {
        snapLeft = 0;
        snapTop = rect.top;
        posObj.topPercent = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
      } else if (side === 'right') {
        snapLeft = window.innerWidth - rect.width;
        snapTop = rect.top;
        posObj.topPercent = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
      } else if (side === 'top') {
        snapTop = 0;
        snapLeft = rect.left;
        posObj.leftPercent = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
      } else if (side === 'bottom') {
        snapTop = window.innerHeight - rect.height;
        snapLeft = rect.left;
        posObj.leftPercent = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
      }

      // Update data-side IMMEDIATELY — BEFORE removing .cleanshot-dragging
      // This ensures CSS !important rules for the NEW side are ready
      floatingUiEl.setAttribute('data-side', side);

      // Animate the snap in pixel-space (while .cleanshot-dragging is still on,
      // so CSS position !important rules are excluded via :not(.cleanshot-dragging))
      floatingUiEl.style.transition = 'left 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), top 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
      floatingUiEl.style.left = snapLeft + 'px';
      floatingUiEl.style.top = snapTop + 'px';

      // Save position
      chrome.storage.local.set({ floatingUiPosition: posObj });

      // After animation completes, hand off to CSS-managed positioning
      setTimeout(() => {
        if (!floatingUiEl) return;

        // Set the perpendicular axis percentage FIRST
        if (side === 'left' || side === 'right') {
          floatingUiEl.style.top = posObj.topPercent + '%';
        } else {
          floatingUiEl.style.left = posObj.leftPercent + '%';
        }

        // Clear all inline overrides that CSS !important will manage
        floatingUiEl.style.right = '';
        floatingUiEl.style.bottom = '';
        floatingUiEl.style.transform = '';
        floatingUiEl.style.transition = '';

        // For left/right: CSS handles left/right via !important, we keep top inline
        // For top/bottom: CSS handles top/bottom via !important, we keep left inline
        if (side === 'left' || side === 'right') {
          floatingUiEl.style.left = '';
        } else {
          floatingUiEl.style.top = '';
        }

        // NOW remove .cleanshot-dragging — CSS !important rules for the
        // correct data-side take over without conflicting
        floatingUiEl.classList.remove('cleanshot-dragging');
      }, 350);
    };

    badge.addEventListener('mousedown', onMouseDown);
  }

  // Auto-initialize if enabled
  chrome.storage.local.get(['floatingUiEnabled', 'activeRecording'], (result) => {
    if (result.floatingUiEnabled !== false) {
      initFloatingUi();
    }
    if (result.activeRecording) {
      createRecordingControls(result.activeRecording.startTime);
    }
  });

  // Listen to storage changes to show/hide recording HUD reactively
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.activeRecording) {
      const newValue = changes.activeRecording.newValue;
      if (newValue) {
        createRecordingControls(newValue.startTime);
      } else {
        cleanupRecordingUi();
      }
    }
  });

})();
