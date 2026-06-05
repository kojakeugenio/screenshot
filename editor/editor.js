// CleanShot Editor Script
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('editor-canvas');
  const ctx = canvas.getContext('2d');

  // State Variables
  let baseImage = null;
  let tool = 'select'; // select, arrow, rect, ellipse, text, highlight, blur, step
  let color = '#ff3b30'; // Apple Red
  let strokeWidth = 6;
  let elements = [];
  let undoStack = []; // History stack of states
  let redoStack = []; // History stack of undone states
  let nextStepNumber = 1;
  let editorSourceTab = null;

  // Selected element for moving and selection highlights
  let selectedElement = null;
  let activeElement = null;
  let dragStartMouse = { x: 0, y: 0 };
  let dragStartElementPos = { x1: 0, y1: 0, x2: 0, y2: 0 };
  let activeResizeHandle = null; // 'tl', 'tr', 'bl', 'br', 'start', 'end'
  let resizeStartElementPos = { x1: 0, y1: 0, x2: 0, y2: 0 };
  let resizeStartFontSize = 24;
  let resizeStartWidth = 100;
  let resizeStartHeight = 20;

  // Current drawing path
  let currentDrawing = null;
  let dragStartPoints = [];

  // Backdrop Customizer States
  let bgEnable = true;
  let bgGradient = 'sunset';
  let bgPadding = 64;
  let bgImageScale = 1.0;
  let bgCorners = 12;
  let bgShadow = 30;
  let bgCustomColor1 = '#f53b57';
  let bgCustomColor2 = '#ff793f';
  let bgCustomAngle = 135;
  let bgGlass = false;
  let bgGlassBlur = 20;
  let bgWindowFrame = false;
  let bgAmbientGlow = true;
  let bgNoiseIntensity = 0;
  let bgGridType = 'none';
  let noisePattern = null;
  let bgWatermark = true;
  let watermarkText = 'gabby.screenshot.extension';
  let watermarkOpacity = 40;
  let watermarkPosition = 'bottom-right';
  let watermarkSize = 12;
  let bgRatio = 'auto';
  let bgAlignment = 'middle-center';

  const watermarkLogoImg = new Image();
  watermarkLogoImg.src = '../icons/icon-16.png';
  watermarkLogoImg.onload = () => {
    if (baseImage) render();
  };

  // Crop Tool States
  let isCropMode = false;
  let cropBox = { x: 0, y: 0, w: 0, h: 0 };
  let activeCropHandle = null; // tl, tr, bl, br, tc, bc, ml, mr, move, new
  let cropDragStart = null;
  let cropBoxStart = null;

  // Zoom State
  let zoomLevel = 1;
  const ZOOM_MIN = 0.1;
  const ZOOM_MAX = 5;
  const ZOOM_STEP = 0.1;
  const canvasContainer = document.getElementById('canvas-container');
  const workspace = document.querySelector('.canvas-workspace');

  // UI Element Refs
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  const btnClear = document.getElementById('btn-clear');
  const toolButtons = document.querySelectorAll('.tool-btn[data-tool]');
  const customColorBtn = document.getElementById('tb-custom-color-btn');
  const customColorPopover = document.getElementById('tb-custom-color-popover');
  const pickerWidth = document.getElementById('style-width');
  const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
  const sidebar = document.querySelector('.sidebar');
  const blurPopover = document.getElementById('blur-popover');
  const blurTypeSelect = document.getElementById('blur-type');
  const blurIntensityInput = document.getElementById('blur-intensity');
  const blurIntensityVal = document.getElementById('blur-intensity-val');
  let currentBlurType = 'gaussian';
  let currentBlurIntensity = 8;

  const customColors = [
    // Row 1: Reds, Pinks, Oranges, Yellows
    '#ff3b30', '#ff2d55', '#ff2a6d', '#ff6b6b', '#ff9500', '#ffaa00', '#ffcc00', '#ffe066',
    // Row 2: Greens & Teals
    '#34c759', '#51cf66', '#10b981', '#12b886', '#00c7be', '#20c997', '#06b6d4', '#22b8cf',
    // Row 3: Blues & Purples
    '#007aff', '#3b82f6', '#1d4ed8', '#339af0', '#af52de', '#cc5de8', '#5856d6', '#748ffc',
    // Row 4: Neutrals & Darks
    '#ffffff', '#f1f3f5', '#dee2e6', '#adb5bd', '#8e8e93', '#495057', '#1c1c1e', '#000000'
  ];
  
  const btnCopy = document.getElementById('btn-copy');
  const btnSave = document.getElementById('btn-save');
  const btnImport = document.getElementById('btn-import');
  const fileImport = document.getElementById('file-import');
  const importModal = document.getElementById('import-modal');
  const importModalClose = document.getElementById('import-modal-close');
  const btnImportOverlay = document.getElementById('btn-import-overlay');
  const btnImportBg = document.getElementById('btn-import-bg');
  const btnImportCancel = document.getElementById('btn-import-cancel');
  const chkClearAnnotations = document.getElementById('chk-clear-annotations');
  const bgImportSettings = document.getElementById('bg-import-settings');

  let pendingImportDataUrl = null;

  const bgEnableCheckbox = document.getElementById('bg-enable');
  const backdropCustomizer = document.getElementById('backdrop-customizer');
  const gradPresets = document.querySelectorAll('.grad-preset');
  const sliderPadding = document.getElementById('bg-padding');
  const sliderCorners = document.getElementById('bg-corners');
  const sliderShadow = document.getElementById('bg-shadow');

  // Range values display
  const valPadding = document.getElementById('val-padding');
  const valCorners = document.getElementById('val-corners');
  const valShadow = document.getElementById('val-shadow');

  const sliderImageScale = document.getElementById('bg-image-scale');
  const valImageScale = document.getElementById('val-image-scale');

  const btnCropCancel = document.getElementById('btn-crop-cancel');
  const btnCropApply = document.getElementById('btn-crop-apply');
  const divCropHUD = document.getElementById('crop-hud');

  // Custom Gradient & Glass refs
  const inputBgColor1 = document.getElementById('bg-color-1');
  const inputBgColor2 = document.getElementById('bg-color-2');
  const selectBgAngle = document.getElementById('bg-angle');
  const checkboxBgGlass = document.getElementById('bg-glass');
  const divGlassBlurSetting = document.getElementById('glass-blur-setting');
  const sliderBgGlassBlur = document.getElementById('bg-glass-blur');
  const valGlassBlur = document.getElementById('val-glass-blur');
  const checkboxBgAmbientGlow = document.getElementById('bg-ambient-glow');
  const sliderBgNoise = document.getElementById('bg-noise');
  const valNoise = document.getElementById('val-noise');
  const selectBgGridType = document.getElementById('bg-grid-type');
  const selectBgRatio = document.getElementById('bg-ratio');
  const buttonsColorPresets = document.querySelectorAll('.color-preset-btn');

  // Window frame and Watermark refs
  const checkboxBgWindowFrame = document.getElementById('bg-window-frame');
  const checkboxBgWatermark = document.getElementById('bg-watermark');
  const inputWatermarkText = document.getElementById('watermark-text');
  const sliderWatermarkOpacity = document.getElementById('watermark-opacity');
  const valWatermarkOpacity = document.getElementById('val-watermark-opacity');
  const divWatermarkSettings = document.getElementById('watermark-settings');
  const selectWatermarkPosition = document.getElementById('watermark-position');
  const sliderWatermarkSize = document.getElementById('watermark-size');
  const valWatermarkSize = document.getElementById('val-watermark-size');

  // --- SETTINGS STORAGE ENGINE ---
  function saveEditorSettings() {
    const settings = {
      bgEnable,
      bgGradient,
      bgPadding,
      bgImageScale,
      bgCorners,
      bgShadow,
      bgCustomColor1,
      bgCustomColor2,
      bgCustomAngle,
      bgGlass,
      bgGlassBlur,
      bgWindowFrame,
      bgAmbientGlow,
      bgNoiseIntensity,
      bgGridType,
      bgWatermark,
      watermarkText,
      watermarkOpacity,
      watermarkPosition,
      watermarkSize,
      bgRatio,
      bgAlignment,
      color,
      strokeWidth,
      currentBlurType,
      currentBlurIntensity
    };
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ editorSettings: settings });
    } else {
      localStorage.setItem('editorSettings', JSON.stringify(settings));
    }
  }

  function loadEditorSettings(callback) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['editorSettings'], (result) => {
        if (result.editorSettings) {
          applySettings(result.editorSettings);
        }
        if (callback) callback();
      });
    } else {
      const stored = localStorage.getItem('editorSettings');
      if (stored) {
        try {
          applySettings(JSON.parse(stored));
        } catch (e) {
          console.error('Failed to parse editor settings', e);
        }
      }
      if (callback) callback();
    }
  }

  function applySettings(settings) {
    if (settings.bgEnable !== undefined) bgEnable = settings.bgEnable;
    if (settings.bgGradient !== undefined) bgGradient = settings.bgGradient;
    if (settings.bgPadding !== undefined) bgPadding = settings.bgPadding;
    if (settings.bgImageScale !== undefined) bgImageScale = settings.bgImageScale;
    if (settings.bgCorners !== undefined) bgCorners = settings.bgCorners;
    if (settings.bgShadow !== undefined) bgShadow = settings.bgShadow;
    if (settings.bgCustomColor1 !== undefined) bgCustomColor1 = settings.bgCustomColor1;
    if (settings.bgCustomColor2 !== undefined) bgCustomColor2 = settings.bgCustomColor2;
    if (settings.bgCustomAngle !== undefined) bgCustomAngle = settings.bgCustomAngle;
    if (settings.bgGlass !== undefined) bgGlass = settings.bgGlass;
    if (settings.bgGlassBlur !== undefined) bgGlassBlur = settings.bgGlassBlur;
    if (settings.bgWindowFrame !== undefined) bgWindowFrame = settings.bgWindowFrame;
    if (settings.bgAmbientGlow !== undefined) bgAmbientGlow = settings.bgAmbientGlow;
    if (settings.bgNoiseIntensity !== undefined) bgNoiseIntensity = settings.bgNoiseIntensity;
    if (settings.bgGridType !== undefined) bgGridType = settings.bgGridType;
    if (settings.bgWatermark !== undefined) bgWatermark = settings.bgWatermark;
    if (settings.watermarkText !== undefined) watermarkText = settings.watermarkText;
    if (settings.watermarkOpacity !== undefined) watermarkOpacity = settings.watermarkOpacity;
    if (settings.watermarkPosition !== undefined) watermarkPosition = settings.watermarkPosition;
    if (settings.watermarkSize !== undefined) watermarkSize = settings.watermarkSize;
    if (settings.bgRatio !== undefined) bgRatio = settings.bgRatio;
    if (settings.bgAlignment !== undefined) bgAlignment = settings.bgAlignment;
    if (settings.color !== undefined) color = settings.color;
    if (settings.strokeWidth !== undefined) strokeWidth = settings.strokeWidth;
    if (settings.currentBlurType !== undefined) currentBlurType = settings.currentBlurType;
    if (settings.currentBlurIntensity !== undefined) currentBlurIntensity = settings.currentBlurIntensity;
  }

  function updateUIFromSettings() {
    if (bgEnableCheckbox) {
      bgEnableCheckbox.checked = bgEnable;
      if (bgEnable) {
        backdropCustomizer.classList.remove('disabled');
      } else {
        backdropCustomizer.classList.add('disabled');
      }
    }

    if (sliderPadding) {
      sliderPadding.value = bgPadding;
      if (valPadding) valPadding.innerText = `${bgPadding}px`;
    }

    if (sliderImageScale) {
      sliderImageScale.value = Math.round(bgImageScale * 100);
      if (valImageScale) valImageScale.innerText = `${Math.round(bgImageScale * 100)}%`;
    }

    if (sliderCorners) {
      sliderCorners.value = bgCorners;
      if (valCorners) valCorners.innerText = `${bgCorners}px`;
    }

    if (sliderShadow) {
      sliderShadow.value = bgShadow;
      if (valShadow) valShadow.innerText = `${bgShadow}px`;
    }

    if (inputBgColor1) inputBgColor1.value = bgCustomColor1;
    if (inputBgColor2) inputBgColor2.value = bgCustomColor2;
    if (selectBgAngle) selectBgAngle.value = bgCustomAngle;

    if (checkboxBgGlass) checkboxBgGlass.checked = bgGlass;
    if (divGlassBlurSetting) {
      divGlassBlurSetting.style.display = bgGlass ? 'block' : 'none';
    }
    if (sliderBgGlassBlur) {
      sliderBgGlassBlur.value = bgGlassBlur;
      const valGlassBlur = document.getElementById('val-glass-blur');
      if (valGlassBlur) valGlassBlur.textContent = `${bgGlassBlur}px`;
    }

    if (checkboxBgWindowFrame) checkboxBgWindowFrame.checked = bgWindowFrame;

    if (checkboxBgAmbientGlow) checkboxBgAmbientGlow.checked = bgAmbientGlow;

    if (sliderBgNoise) {
      sliderBgNoise.value = bgNoiseIntensity;
      if (valNoise) valNoise.textContent = `${bgNoiseIntensity}%`;
    }

    if (selectBgGridType) {
      selectBgGridType.value = bgGridType;
    }

    if (checkboxBgWatermark) checkboxBgWatermark.checked = bgWatermark;
    if (divWatermarkSettings) {
      divWatermarkSettings.style.display = bgWatermark ? 'block' : 'none';
    }
    if (inputWatermarkText) inputWatermarkText.value = watermarkText;
    if (sliderWatermarkOpacity) {
      sliderWatermarkOpacity.value = watermarkOpacity;
      if (valWatermarkOpacity) valWatermarkOpacity.textContent = `${watermarkOpacity}%`;
    }
    if (selectWatermarkPosition) {
      selectWatermarkPosition.value = watermarkPosition;
    }
    if (sliderWatermarkSize) {
      sliderWatermarkSize.value = watermarkSize;
      if (valWatermarkSize) valWatermarkSize.textContent = `${watermarkSize}px`;
    }

    if (selectBgRatio) {
      selectBgRatio.value = bgRatio;
    }

    gradPresets.forEach(btn => {
      if (btn.dataset.gradient === bgGradient) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    buttonsColorPresets.forEach(btn => {
      if (btn.dataset.color === bgGradient) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    updateToolbarColorUI(color);
    if (pickerWidth) pickerWidth.value = strokeWidth;
    if (blurTypeSelect) blurTypeSelect.value = currentBlurType;
    if (blurIntensityInput) {
      blurIntensityInput.value = currentBlurIntensity;
      if (blurIntensityVal) blurIntensityVal.textContent = currentBlurIntensity + 'px';
    }
  }

  // Load settings first, then proceed with loading image
  loadEditorSettings(() => {
    updateUIFromSettings();

    // Load Image Data from Storage or Memory Session
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pendingScreenshot', 'sourceTabInfo'], (result) => {
        if (result.sourceTabInfo) {
          editorSourceTab = result.sourceTabInfo;
        }

        if (result.pendingScreenshot === 'active-session') {
          chrome.runtime.sendMessage({ action: 'get-active-capture' }, (sessionData) => {
            const err = chrome.runtime.lastError;
            if (sessionData) {
              if (sessionData.sourceTabInfo) {
                editorSourceTab = sessionData.sourceTabInfo;
              }
              if (sessionData.type === 'scrolling') {
                stitchScrollingSlices(
                  sessionData.slices, 
                  sessionData.cropX, 
                  sessionData.cropY, 
                  sessionData.cropW, 
                  sessionData.cropH
                );
              } else if (sessionData.type === 'fullpage') {
                stitchFullPageSlices(
                  sessionData.slices,
                  sessionData.viewportW,
                  sessionData.viewportH
                );
              } else {
                loadDemoImage();
              }
              // Clean up heavy session storage data now that it is loaded in the editor
              chrome.storage.local.remove(['activeCaptureSession', 'pendingScreenshot']);
            } else {
              loadDemoImage();
            }
          });
        } else if (result.pendingScreenshot) {
          loadImage(result.pendingScreenshot);
          // Clean up heavy pending screenshot
          chrome.storage.local.remove(['pendingScreenshot']);
        } else {
          loadDemoImage();
        }
      });
    } else {
      loadDemoImage();
    }
  });

  function loadDemoImage() {
    // Beautiful default mockup image to test editor immediately
    const demoUrl = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%231e1e24"/><stop offset="100%" stop-color="%23111115"/></linearGradient></defs><rect width="100%" height="100%" fill="url(%23g)"/><text x="50%" y="45%" dominant-baseline="middle" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="28" font-weight="bold" fill="%23ffffff">Gabby Editor Preview</text><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="14" fill="%2371717a">Draw shapes, blur contents, or toggle backdrops in the sidebar.</text></svg>';
    loadImage(demoUrl);
  }

  // Stitches vertical scrolls for the selected column crop area
  function stitchScrollingSlices(slices, cropX, cropY, cropW, cropH) {
    showToast('Stitching scrolling capture...');
    if (!slices || slices.length === 0) return;

    // Load first cropped slice to get the canvas base dimensions
    const initialImg = new Image();
    initialImg.onload = () => {
      const lastSlice = slices[slices.length - 1];
      let maxScrollDelta = lastSlice.y;

      const dpr = window.devicePixelRatio || 1;
      const maxCanvasHeight = 32768; // Max safe height limit to prevent OOM
      let canvasHeight = (cropH + maxScrollDelta) * dpr;
      if (canvasHeight > maxCanvasHeight) {
        canvasHeight = maxCanvasHeight;
        maxScrollDelta = Math.floor(maxCanvasHeight / dpr) - cropH;
        showToast('Large area detected. Capture capped to conserve memory.');
      }

      const stitchCanvas = document.createElement('canvas');
      stitchCanvas.width = cropW * dpr;
      stitchCanvas.height = canvasHeight;

      const stitchCtx = stitchCanvas.getContext('2d');
      
      // Draw first cropped slice (pre-cropped to crop area dimensions)
      stitchCtx.drawImage(initialImg, 0, 0, stitchCanvas.width, cropH * dpr);
      
      if (slices.length === 1) {
        loadImage(stitchCanvas.toDataURL('image/png'));
        return;
      }

      // Process slices SEQUENTIALLY to guarantee correct draw order
      let currentSliceIndex = 1;

      function processNextSlice() {
        if (currentSliceIndex >= slices.length) {
          loadImage(stitchCanvas.toDataURL('image/png'));
          return;
        }

        const slice = slices[currentSliceIndex];
        const prevSlice = slices[currentSliceIndex - 1];
        const dy = slice.y - prevSlice.y;

        // Destination: place after all previous content
        const destY = (cropH + prevSlice.y) * dpr;
        if (destY >= canvasHeight) {
          loadImage(stitchCanvas.toDataURL('image/png'));
          return;
        }

        // Clamp: can't extract more new pixels than the crop box height
        const newPixels = Math.min(dy, cropH);

        const img = new Image();
        img.onload = () => {
          // Calculate scale of full screenshot relative to editor window size
          const scale = img.width / window.innerWidth;

          // Source: bottom newPixels rows of the crop area in the full screenshot
          const sourceX = cropX * scale;
          const sourceY = (cropY + cropH - newPixels) * scale;
          const sourceW = cropW * scale;
          const sourceH = newPixels * scale;

          // Destination size clamping
          const destX = 0;
          const destW = cropW * dpr;
          const destH = newPixels * dpr;

          stitchCtx.drawImage(
            img,
            sourceX, sourceY, sourceW, sourceH,
            destX, destY, destW, destH
          );

          currentSliceIndex++;
          processNextSlice();
        };
        img.src = slice.data;
      }

      processNextSlice();
    };
    initialImg.src = slices[0].data;
  }

  // Stitches full-page viewport captures into a single tall image
  function stitchFullPageSlices(slices, viewportW, viewportH) {
    console.log('CleanShot Editor: stitchFullPageSlices received slices:', slices.map(s => ({ y: s.y, dataLength: s.data ? s.data.length : 0 })));
    showToast('Stitching full page capture...');
    if (!slices || slices.length === 0) return;

    // Calculate total page height from the last slice position
    const lastSlice = slices[slices.length - 1];
    let totalPageHeight = lastSlice.y + viewportH;

    // Load first image to determine actual pixel dimensions (retina scaling)
    const probeImg = new Image();
    probeImg.onload = () => {
      const imgW = probeImg.width;
      const imgH = probeImg.height;
      const scaleX = imgW / viewportW;
      const scaleY = imgH / viewportH;

      // Limit canvas size to protect memory on low-spec machines
      const maxCanvasHeight = 32768; // Max safe height limit
      let canvasHeight = Math.round(totalPageHeight * scaleY);
      if (canvasHeight > maxCanvasHeight) {
        canvasHeight = maxCanvasHeight;
        totalPageHeight = Math.floor(maxCanvasHeight / scaleY);
        showToast('Large page detected. Capture capped to conserve memory.');
      }

      const stitchCanvas = document.createElement('canvas');
      stitchCanvas.width = imgW;
      stitchCanvas.height = canvasHeight;
      const stitchCtx = stitchCanvas.getContext('2d');

      let currentIndex = 0;

      function processSlice() {
        if (currentIndex >= slices.length) {
          loadImage(stitchCanvas.toDataURL('image/png'));
          return;
        }

        const slice = slices[currentIndex];
        if (Math.round(slice.y * scaleY) >= canvasHeight) {
          loadImage(stitchCanvas.toDataURL('image/png'));
          return;
        }

        const img = new Image();
        img.onload = () => {
          const destY = Math.round(slice.y * scaleY);

          if (currentIndex === slices.length - 1 && slices.length > 1) {
            // Last slice: might overlap with previous content if page height
            // isn't an exact multiple of viewport height. Only draw the unique 
            // bottom portion that hasn't been covered yet.
            const prevSlice = slices[currentIndex - 1];
            const coveredUpTo = prevSlice.y + viewportH;
            const overlap = coveredUpTo - slice.y;

            if (overlap > 0 && overlap < viewportH) {
              // Only draw the bottom (viewportH - overlap) pixels
              const uniquePixels = viewportH - overlap;
              const sourceY = Math.round(overlap * scaleY);
              const sourceH = Math.round(uniquePixels * scaleY);
              const dY = Math.round(coveredUpTo * scaleY);

              stitchCtx.drawImage(
                img,
                0, sourceY, imgW, sourceH,
                0, dY, imgW, sourceH
              );
            } else {
              // No overlap or full overlap — draw normally
              stitchCtx.drawImage(img, 0, destY);
            }
          } else {
            // Non-last slices: draw at their full scroll offset
            stitchCtx.drawImage(img, 0, destY);
          }

          currentIndex++;
          processSlice();
        };
        img.src = slice.data;
      }

      processSlice();
    };
    probeImg.src = slices[0].data;
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex.length < 7) return `rgba(0, 0, 0, ${alpha})`;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function createNoisePattern() {
    if (noisePattern) return;
    const noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = 128;
    noiseCanvas.height = 128;
    const noiseCtx = noiseCanvas.getContext('2d');
    const imgData = noiseCtx.createImageData(128, 128);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const val = Math.floor(Math.random() * 255);
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
    noiseCtx.putImageData(imgData, 0, 0);
    noisePattern = ctx.createPattern(noiseCanvas, 'repeat');
  }

  function getShadowColor() {
    if (!bgAmbientGlow) {
      return 'rgba(0, 0, 0, 0.45)';
    }
    if (bgGradient.startsWith('#')) {
      return hexToRgba(bgGradient, 0.35);
    }
    if (bgGradient === 'custom') {
      return hexToRgba(bgCustomColor1, 0.35);
    }
    const preset = gradientColors[bgGradient];
    if (preset && preset[0]) {
      return hexToRgba(preset[0], 0.35);
    }
    return 'rgba(0, 122, 255, 0.35)';
  }

  function loadImage(dataUrl) {
    baseImage = new Image();
    baseImage.onload = () => {
      if (workspace) {
        workspace.scrollTop = 0;
        workspace.scrollLeft = 0;
      }
      // Initialize/reset undoStack with first image state
      undoStack = [{
        elements: [],
        baseImage: baseImage,
        nextStepNumber: 1
      }];
      redoStack = [];
      updateHistoryButtons();
      render();
      // Auto-fit zoom for tall images (e.g., full-page captures)
      const imgHeight = baseImage.height / window.devicePixelRatio;
      if (workspace && imgHeight > workspace.clientHeight * 1.5) {
        setTimeout(() => {
          zoomToFit();
          if (workspace) {
            workspace.scrollTop = 0;
            workspace.scrollLeft = 0;
          }
        }, 50);
      }
    };
    baseImage.src = dataUrl;
  }

  // --- RENDERING PIPELINE ---
  const gradientColors = {
    sunset: ['#f53b57', '#ff793f'],
    oceanic: ['#05c46b', '#0fbcf9'],
    aurora: ['#2c3e50', '#27ae60'],
    lavender: ['#a55eea', '#4b7bec'],
    darkglass: ['#1e272e', '#0fbcf9'],
    peach: ['#ff9ff3', '#feca57'],
    neon: ['#e056fd', '#30336b'],
    carbon: ['#2f3640', '#181b22'],
    cyberpunk: ['#ff007f', '#00f0ff'],
    royal: ['#1a2a6c', '#b21f1f'],
    forest: ['#11998e', '#38ef7d'],
    cotton: ['#ff9a9e', '#fecfef']
  };

  function getImageLayout() {
    if (!baseImage) return { rx: 0, ry: 0, rw: 0, rh: 0, ix: 0, iy: 0, iw: 0, ih: 0, targetWidth: 0, targetHeight: 0 };
    const baseImgW = baseImage.width / window.devicePixelRatio;
    const baseImgH = baseImage.height / window.devicePixelRatio;
    const imgWidth = baseImgW * bgImageScale;
    const imgHeight = baseImgH * bgImageScale;
    const pad = bgEnable ? parseInt(bgPadding, 10) : 0;
    const r = parseInt(bgCorners, 10);
    
    const titleBarHeight = (bgEnable && bgWindowFrame) ? 32 : 0;
    
    // Card dimensions
    const cw = imgWidth;
    const ch = imgHeight + titleBarHeight;

    // Glass frame dimensions
    let gW = cw;
    let gH = ch;
    if (bgGlass) {
      gW = cw + 24;
      gH = ch + 24;
    }

    const minW = gW + pad * 2;
    const minH = gH + pad * 2;

    let targetWidth = minW;
    let targetHeight = minH;

    if (bgRatio !== 'auto') {
      const parts = bgRatio.split(':').map(Number);
      const targetRatio = parts[0] / parts[1];
      if (minW / minH > targetRatio) {
        targetWidth = minW;
        targetHeight = minW / targetRatio;
      } else {
        targetHeight = minH;
        targetWidth = minH * targetRatio;
      }
    }

    const alignmentParts = bgAlignment.split('-');
    const alignV = alignmentParts[0];
    const alignH = alignmentParts[1];
    
    let leftOffset = pad;
    if (alignH === 'center') {
      leftOffset = (targetWidth - gW) / 2;
    } else if (alignH === 'right') {
      leftOffset = targetWidth - gW - pad;
    }

    let topOffset = pad;
    if (alignV === 'middle') {
      topOffset = (targetHeight - gH) / 2;
    } else if (alignV === 'bottom') {
      topOffset = targetHeight - gH - pad;
    }

    const gx = leftOffset;
    const gy = topOffset;
    const gw = gW;
    const gh = gH;
    const gr = r + 12;

    const rx = bgGlass ? leftOffset + 12 : leftOffset;
    const ry = bgGlass ? topOffset + 12 : topOffset;

    const ix = rx;
    const iy = ry + titleBarHeight;

    return {
      rx, ry,
      rw: imgWidth,
      rh: imgHeight + titleBarHeight,
      ix, iy,
      iw: imgWidth,
      ih: imgHeight,
      targetWidth,
      targetHeight,
      gx, gy, gw, gh, gr,
      r
    };
  }

  function drawRoundedRectPath(drawCtx, rx, ry, rw, rh, r) {
    drawCtx.moveTo(rx + r, ry);
    drawCtx.lineTo(rx + rw - r, ry);
    drawCtx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
    drawCtx.lineTo(rx + rw, ry + rh - r);
    drawCtx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
    drawCtx.lineTo(rx + r, ry + rh);
    drawCtx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
    drawCtx.lineTo(rx, ry + r);
    drawCtx.quadraticCurveTo(rx, ry, rx + r, ry);
    drawCtx.closePath();
  }

  function drawWindowHeader(drawCtx, rx, ry, rw, r) {
    drawCtx.save();
    drawCtx.fillStyle = '#22252a';
    drawCtx.fillRect(rx, ry, rw, 32);
    
    const dotY = ry + 16;
    const dotRadius = 4.5;
    
    drawCtx.fillStyle = '#ff5f56';
    drawCtx.beginPath();
    drawCtx.arc(rx + 16, dotY, dotRadius, 0, Math.PI * 2);
    drawCtx.fill();
    
    drawCtx.fillStyle = '#ffbd2e';
    drawCtx.beginPath();
    drawCtx.arc(rx + 32, dotY, dotRadius, 0, Math.PI * 2);
    drawCtx.fill();
    
    drawCtx.fillStyle = '#27c93f';
    drawCtx.beginPath();
    drawCtx.arc(rx + 48, dotY, dotRadius, 0, Math.PI * 2);
    drawCtx.fill();
    
    const addressBarW = Math.min(240, rw - 140);
    if (addressBarW > 60) {
      const addressBarX = rx + (rw - addressBarW) / 2;
      const addressBarY = ry + 6;
      const addressBarH = 20;
      const addressBarR = 5;
      
      drawCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      drawCtx.beginPath();
      drawCtx.moveTo(addressBarX + addressBarR, addressBarY);
      drawCtx.lineTo(addressBarX + addressBarW - addressBarR, addressBarY);
      drawCtx.quadraticCurveTo(addressBarX + addressBarW, addressBarY, addressBarX + addressBarW, addressBarY + addressBarR);
      drawCtx.lineTo(addressBarX + addressBarW, addressBarY + addressBarH - addressBarR);
      drawCtx.quadraticCurveTo(addressBarX + addressBarW, addressBarY + addressBarH, addressBarX + addressBarW - addressBarR, addressBarY + addressBarH);
      drawCtx.lineTo(addressBarX + addressBarR, addressBarY + addressBarH);
      drawCtx.quadraticCurveTo(addressBarX, addressBarY + addressBarH, addressBarX, addressBarY + addressBarH - addressBarR);
      drawCtx.lineTo(addressBarX, addressBarY + addressBarR);
      drawCtx.quadraticCurveTo(addressBarX, addressBarY, addressBarX + addressBarR, addressBarY);
      drawCtx.closePath();
      drawCtx.fill();
      
      drawCtx.fillStyle = '#8e9297';
      drawCtx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      drawCtx.textAlign = 'center';
      drawCtx.textBaseline = 'middle';
      const displayDomain = (editorSourceTab && editorSourceTab.domain) ? editorSourceTab.domain : 'gabby.capture';
      drawCtx.fillText(displayDomain, addressBarX + addressBarW / 2, addressBarY + addressBarH / 2);
    }
    
    drawCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    drawCtx.fillRect(rx, ry + 31.5, rw, 0.5);
    drawCtx.restore();
  }

  function drawWatermark(drawCtx, targetWidth, targetHeight) {
    drawCtx.save();
    const opacity = (watermarkOpacity || 40) / 100;
    drawCtx.globalAlpha = opacity;
    
    const size = watermarkSize || 12;
    drawCtx.font = `500 ${size}px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
    drawCtx.fillStyle = '#ffffff';
    
    const text = watermarkText || 'gabby.screenshot.extension';
    const textWidth = drawCtx.measureText(text).width;
    
    const gap = Math.round(size * 0.66);
    const totalWidth = size + gap + textWidth;
    
    const margin = 20;
    
    let bx = targetWidth - margin - totalWidth;
    let by = targetHeight - margin - size;
    
    const pos = watermarkPosition || 'bottom-right';
    
    // Horizontal positioning
    if (pos.includes('left')) {
      bx = margin;
    } else if (pos.includes('center') && !pos.startsWith('left-') && !pos.startsWith('right-')) {
      bx = (targetWidth - totalWidth) / 2;
    }
    
    // Vertical positioning
    if (pos.startsWith('top')) {
      by = margin;
    } else if (pos.startsWith('left-center') || pos.startsWith('right-center') || pos === 'center') {
      by = (targetHeight - size) / 2;
    }
    
    const logoSize = size;
    const logoX = bx;
    const logoY = by;
    
    const textX = bx + logoSize + gap;
    const textY = by + size / 2;
    
    drawCtx.textAlign = 'left';
    drawCtx.textBaseline = 'middle';
    
    if (watermarkLogoImg.complete && watermarkLogoImg.naturalWidth !== 0) {
      drawCtx.drawImage(watermarkLogoImg, logoX, logoY, logoSize, logoSize);
    } else {
      const dotCenterX = logoX + logoSize / 2;
      const dotCenterY = logoY + logoSize / 2;
      const dotRadius = logoSize * (4 / 12);
      drawCtx.beginPath();
      drawCtx.arc(dotCenterX, dotCenterY, dotRadius, 0, Math.PI * 2);
      drawCtx.fillStyle = '#ff3b30';
      drawCtx.fill();
    }
    
    drawCtx.fillStyle = '#ffffff';
    drawCtx.fillText(text, textX, textY);
    drawCtx.restore();
  }

  function render() {
    if (!baseImage) return;

    updateBlurSettingsVisibility();



    const layout = getImageLayout();
    const { targetWidth, targetHeight } = layout;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = targetWidth * dpr;
    canvas.height = targetHeight * dpr;

    // Scale the context once so all rendering commands use logical CSS units
    ctx.scale(dpr, dpr);

    // Adjust container dimensions to physically match zoom level
    if (canvasContainer) {
      canvasContainer.style.width = (targetWidth * zoomLevel) + 'px';
      canvasContainer.style.height = (targetHeight * zoomLevel) + 'px';
      canvasContainer.style.transform = ''; // clear transform
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    } else {
      canvas.style.width = targetWidth + 'px';
      canvas.style.height = targetHeight + 'px';
    }

    // 1. Draw Backdrop Color or Gradient
    if (bgEnable) {
      if (bgGradient.startsWith('#')) {
        ctx.fillStyle = bgGradient;
        ctx.fillRect(0, 0, targetWidth, targetHeight);
      } else {
        let gradient;
        if (bgGradient === 'neon') {
          gradient = ctx.createRadialGradient(targetWidth/2, targetHeight/2, 10, targetWidth/2, targetHeight/2, targetWidth/1.2);
          const gradPreset = gradientColors.neon;
          gradient.addColorStop(0, gradPreset[0]);
          gradient.addColorStop(1, gradPreset[1]);
        } else if (bgGradient === 'custom') {
          let x0, y0, x1, y1;
          const angle = bgCustomAngle;
          if (angle === 45) {
            x0 = 0; y0 = targetHeight; x1 = targetWidth; y1 = 0;
          } else if (angle === 90) {
            x0 = 0; y0 = targetHeight; x1 = 0; y1 = 0;
          } else if (angle === 135) {
            x0 = 0; y0 = 0; x1 = targetWidth; y1 = targetHeight;
          } else if (angle === 180) {
            x0 = targetWidth; y0 = 0; x1 = 0; y1 = 0;
          } else if (angle === 225) {
            x0 = targetWidth; y0 = 0; x1 = 0; y1 = targetHeight;
          } else if (angle === 270) {
            x0 = 0; y0 = 0; x1 = 0; y1 = targetHeight;
          } else {
            x0 = 0; y0 = 0; x1 = targetWidth; y1 = targetHeight;
          }
          gradient = ctx.createLinearGradient(x0, y0, x1, y1);
          gradient.addColorStop(0, bgCustomColor1);
          gradient.addColorStop(1, bgCustomColor2);
        } else {
          const gradPreset = gradientColors[bgGradient] || gradientColors.sunset;
          gradient = ctx.createLinearGradient(0, 0, targetWidth, targetHeight);
          gradient.addColorStop(0, gradPreset[0]);
          gradient.addColorStop(1, gradPreset[1]);
        }
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, targetWidth, targetHeight);
      }

      // 1.5 Draw Backdrop Grids & Noise Grain
      if (bgGridType !== 'none') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 1;
        const step = 24;
        if (bgGridType === 'dots') {
          for (let x = step / 2; x < targetWidth; x += step) {
            for (let y = step / 2; y < targetHeight; y += step) {
              ctx.beginPath();
              ctx.arc(x, y, 1, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (bgGridType === 'lines') {
          ctx.beginPath();
          for (let x = 0; x < targetWidth; x += step) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, targetHeight);
          }
          for (let y = 0; y < targetHeight; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(targetWidth, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      if (bgNoiseIntensity > 0) {
        createNoisePattern();
        if (noisePattern) {
          ctx.save();
          ctx.globalCompositeOperation = 'overlay';
          ctx.globalAlpha = bgNoiseIntensity / 100;
          ctx.fillStyle = noisePattern;
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.restore();
        }
      }

      // 2. Draw image with either Glass Effect or Standard Card
      const { rx, ry, rw, rh, r, gx, gy, gw, gh, gr, ix, iy, iw, ih } = layout;

      if (bgGlass) {
        // A. Draw shadow behind glass card
        ctx.save();
        ctx.shadowColor = getShadowColor();
        ctx.shadowBlur = parseInt(bgShadow, 10);
        ctx.shadowOffsetY = parseInt(bgShadow, 10) / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.01)'; // invisible content to anchor shadow
        ctx.beginPath();
        drawRoundedRectPath(ctx, gx, gy, gw, gh, gr);
        ctx.fill();
        ctx.restore();

        // B. Clipped background blur (glass frosted effect)
        ctx.save();
        ctx.beginPath();
        drawRoundedRectPath(ctx, gx, gy, gw, gh, gr);
        ctx.clip();
        ctx.filter = `blur(${bgGlassBlur}px)`;
        if (bgGradient.startsWith('#')) {
          ctx.fillStyle = bgGradient;
        } else {
          let gradient;
          if (bgGradient === 'neon') {
            gradient = ctx.createRadialGradient(targetWidth/2, targetHeight/2, 10, targetWidth/2, targetHeight/2, targetWidth/1.2);
            const gradPreset = gradientColors.neon;
            gradient.addColorStop(0, gradPreset[0]);
            gradient.addColorStop(1, gradPreset[1]);
          } else if (bgGradient === 'custom') {
            let x0, y0, x1, y1;
            const angle = bgCustomAngle;
            if (angle === 45) {
              x0 = 0; y0 = targetHeight; x1 = targetWidth; y1 = 0;
            } else if (angle === 90) {
              x0 = 0; y0 = targetHeight; x1 = 0; y1 = 0;
            } else if (angle === 135) {
              x0 = 0; y0 = 0; x1 = targetWidth; y1 = targetHeight;
            } else if (angle === 180) {
              x0 = targetWidth; y0 = 0; x1 = 0; y1 = 0;
            } else if (angle === 225) {
              x0 = targetWidth; y0 = 0; x1 = 0; y1 = targetHeight;
            } else if (angle === 270) {
              x0 = 0; y0 = 0; x1 = 0; y1 = targetHeight;
            } else {
              x0 = 0; y0 = 0; x1 = targetWidth; y1 = targetHeight;
            }
            gradient = ctx.createLinearGradient(x0, y0, x1, y1);
            gradient.addColorStop(0, bgCustomColor1);
            gradient.addColorStop(1, bgCustomColor2);
          } else {
            const gradPreset = gradientColors[bgGradient] || gradientColors.sunset;
            gradient = ctx.createLinearGradient(0, 0, targetWidth, targetHeight);
            gradient.addColorStop(0, gradPreset[0]);
            gradient.addColorStop(1, gradPreset[1]);
          }
          ctx.fillStyle = gradient;
        }
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.restore();

        // C. Draw glass layer highlights (acrylic translucent base & border highlight)
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        drawRoundedRectPath(ctx, gx, gy, gw, gh, gr);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // D. Draw the image inside the glass frame
        ctx.save();
        ctx.beginPath();
        drawRoundedRectPath(ctx, rx, ry, rw, rh, r);
        ctx.clip();
        if (bgWindowFrame) {
          drawWindowHeader(ctx, rx, ry, rw, r);
          ctx.drawImage(baseImage, ix, iy, iw, ih);
        } else {
          ctx.drawImage(baseImage, rx, ry, rw, rh);
        }
        ctx.restore();

        // Image subtle inner border
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        drawRoundedRectPath(ctx, rx, ry, rw, rh, r);
        ctx.stroke();
        ctx.restore();
      } else {
        // Standard Card Layout
        ctx.save();
        ctx.shadowColor = getShadowColor();
        ctx.shadowBlur = parseInt(bgShadow, 10);
        ctx.shadowOffsetY = parseInt(bgShadow, 10) / 2;
        ctx.fillStyle = '#ffffff';
        
        ctx.beginPath();
        drawRoundedRectPath(ctx, rx, ry, rw, rh, r);
        ctx.fill();
        
        ctx.clip();
        ctx.shadowColor = 'transparent';
        if (bgWindowFrame) {
          drawWindowHeader(ctx, rx, ry, rw, r);
          ctx.drawImage(baseImage, ix, iy, iw, ih);
        } else {
          ctx.drawImage(baseImage, rx, ry, rw, rh);
        }
        ctx.restore();
      }
    } else {
      ctx.drawImage(baseImage, 0, 0, layout.rw, layout.rh);
    }

    // 2.5 Draw Watermark if enabled
    if (bgEnable && bgWatermark) {
      drawWatermark(ctx, targetWidth, targetHeight);
    }

    // 3. Draw Annotations Elements
    elements.forEach((elem) => drawElement(ctx, elem));

    // Draw selection outline for active element
    if (tool === 'select' && activeElement) {
      drawSelectionOutline(ctx, activeElement);
    }

    // 4. Draw Current Drawing preview
    if (currentDrawing) {
      drawElement(ctx, currentDrawing);
    }

    // 5. Draw Crop Overlay if in Crop Mode
    if (isCropMode) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      
      const rx = layout.ix;
      const ry = layout.iy;
      const rw = layout.iw;
      const rh = layout.ih;

      // Scaled cropBox bounds on the canvas
      const cx = cropBox.x * bgImageScale + rx;
      const cy = cropBox.y * bgImageScale + ry;
      const cw = cropBox.w * bgImageScale;
      const ch = cropBox.h * bgImageScale;

      // Darken 4 quadrants outside of crop area
      ctx.fillRect(0, 0, cx, targetHeight);
      ctx.fillRect(cx + cw, 0, targetWidth - (cx + cw), targetHeight);
      ctx.fillRect(cx, 0, cw, cy);
      ctx.fillRect(cx, cy + ch, cw, targetHeight - (cy + ch));

      // Draw border
      ctx.strokeStyle = '#007aff';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, cw, ch);

      // Draw handles as white circles with blue borders
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#007aff';
      ctx.lineWidth = 1.5;
      
      const handles = {
        tl: { x: cx, y: cy },
        tr: { x: cx + cw, y: cy },
        bl: { x: cx, y: cy + ch },
        br: { x: cx + cw, y: cy + ch },
        tc: { x: cx + cw / 2, y: cy },
        bc: { x: cx + cw / 2, y: cy + ch },
        ml: { x: cx, y: cy + ch / 2 },
        mr: { x: cx + cw, y: cy + ch / 2 }
      };

      for (const name in handles) {
        const pt = handles[name];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawElement(drawCtx, elem) {
    // Correct offsets depending on dynamic image layout position
    const layout = getImageLayout();
    const offsetX = layout.ix;
    const offsetY = layout.iy;
    
    // Draw styles
    drawCtx.strokeStyle = elem.color;
    drawCtx.fillStyle = elem.color;
    drawCtx.lineWidth = elem.strokeWidth * bgImageScale;
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';

    const x1 = elem.x1 * bgImageScale + offsetX;
    const y1 = elem.y1 * bgImageScale + offsetY;
    const x2 = elem.x2 * bgImageScale + offsetX;
    const y2 = elem.y2 * bgImageScale + offsetY;

    switch (elem.type) {
      case 'arrow':
        drawArrow(drawCtx, x1, y1, x2, y2, elem.color, elem.strokeWidth * bgImageScale);
        break;

      case 'rect':
        drawCtx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        break;

      case 'ellipse':
        drawCtx.beginPath();
        const rx = Math.abs(x2 - x1) / 2;
        const ry = Math.abs(y2 - y1) / 2;
        const cx = x1 + (x2 - x1) / 2;
        const cy = y1 + (y2 - y1) / 2;
        drawCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        drawCtx.stroke();
        break;

      case 'pen':
        if (elem.points && elem.points.length > 0) {
          drawCtx.beginPath();
          const startPtX = elem.points[0].x * bgImageScale + offsetX;
          const startPtY = elem.points[0].y * bgImageScale + offsetY;
          drawCtx.moveTo(startPtX, startPtY);
          for (let i = 1; i < elem.points.length; i++) {
            const ptX = elem.points[i].x * bgImageScale + offsetX;
            const ptY = elem.points[i].y * bgImageScale + offsetY;
            drawCtx.lineTo(ptX, ptY);
          }
          drawCtx.stroke();
        }
        break;

      case 'line':
        drawCtx.beginPath();
        drawCtx.moveTo(x1, y1);
        drawCtx.lineTo(x2, y2);
        drawCtx.stroke();
        break;

      case 'text':
        // Hide on canvas while editing inline
        if (activeTextEditor && activeTextEditor.element === elem) {
          break;
        }
        let fontStyle = '';
        if (elem.italic) fontStyle += 'italic ';
        if (elem.bold) fontStyle += 'bold ';
        const fSize = (elem.fontSize || (elem.strokeWidth * 3 + 12)) * bgImageScale;
        drawCtx.font = `${fontStyle}${fSize}px ${elem.fontFamily || '-apple-system, sans-serif'}`;
        drawCtx.textBaseline = 'top';
        drawCtx.fillStyle = elem.color || color;
        
        // Handle multiline text
        const lines = (elem.text || '').split('\n');
        let currentY = y1;
        lines.forEach(line => {
          drawCtx.fillText(line, x1, currentY);
          if (elem.underline) {
            const textWidth = drawCtx.measureText(line).width;
            drawCtx.beginPath();
            drawCtx.strokeStyle = elem.color || color;
            drawCtx.lineWidth = Math.max(1, fSize * 0.08); // proportional line width
            drawCtx.moveTo(x1, currentY + fSize * 0.95);
            drawCtx.lineTo(x1 + textWidth, currentY + fSize * 0.95);
            drawCtx.stroke();
          }
          currentY += fSize * 1.2; // line height
        });
        break;

      case 'highlight':
        drawCtx.save();
        if (elem.points && elem.points.length > 0) {
          drawCtx.strokeStyle = elem.color || color;
          drawCtx.globalAlpha = 0.4;
          drawCtx.lineWidth = (elem.strokeWidth || strokeWidth) * bgImageScale * 4.5; // thicker highlighter stroke
          drawCtx.lineCap = 'round';
          drawCtx.lineJoin = 'round';
          
          drawCtx.beginPath();
          const startPtX = elem.points[0].x * bgImageScale + offsetX;
          const startPtY = elem.points[0].y * bgImageScale + offsetY;
          drawCtx.moveTo(startPtX, startPtY);
          for (let i = 1; i < elem.points.length; i++) {
            const ptX = elem.points[i].x * bgImageScale + offsetX;
            const ptY = elem.points[i].y * bgImageScale + offsetY;
            drawCtx.lineTo(ptX, ptY);
          }
          drawCtx.stroke();
        } else {
          // Fallback to rectangular highlight
          drawCtx.fillStyle = elem.color || color;
          drawCtx.globalAlpha = 0.4;
          drawCtx.fillRect(x1, y1, x2 - x1, y2 - y1);
        }
        drawCtx.restore();
        break;

      case 'blur':
        {
          const bType = elem.blurType || 'gaussian';
          const bIntensity = elem.blurIntensity !== undefined ? elem.blurIntensity : 8;
          if (bType === 'gaussian') {
            drawGaussianBlur(drawCtx, x1, y1, x2, y2, bIntensity);
          } else {
            drawPixelationBlur(drawCtx, x1, y1, x2, y2, bIntensity);
          }
        }
        break;

      case 'step':
        drawStepCounter(drawCtx, x1, y1, elem.number);
        break;

      case 'image':
        if (elem.img) {
          drawCtx.save();
          drawCtx.drawImage(elem.img, x1, y1, x2 - x1, y2 - y1);
          drawCtx.restore();
        }
        break;
    }
  }

  function drawArrow(drawCtx, x1, y1, x2, y2, arrowColor, sWidth) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const arrowLength = Math.max(12, sWidth * 2.5);

    drawCtx.beginPath();
    drawCtx.moveTo(x1, y1);
    drawCtx.lineTo(x2, y2);
    drawCtx.stroke();

    drawCtx.beginPath();
    drawCtx.moveTo(x2, y2);
    drawCtx.lineTo(x2 - arrowLength * Math.cos(angle - Math.PI / 6), y2 - arrowLength * Math.sin(angle - Math.PI / 6));
    drawCtx.lineTo(x2 - arrowLength * Math.cos(angle + Math.PI / 6), y2 - arrowLength * Math.sin(angle + Math.PI / 6));
    drawCtx.closePath();
    drawCtx.fill();
  }

  function drawGaussianBlur(drawCtx, x1, y1, x2, y2, intensity) {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x1 - x2);
    const h = Math.abs(y1 - y2);

    if (w > 0 && h > 0 && baseImage) {
      drawCtx.save();
      
      // 1. Clip to the bounding box of the blur annotation
      drawCtx.beginPath();
      drawCtx.rect(x, y, w, h);
      drawCtx.clip();
      
      // 2. Set the blur filter
      drawCtx.filter = `blur(${intensity}px)`;
      
      // 3. Draw the baseImage correctly aligned with layout offsets
      const layout = getImageLayout();
      const baseImgW = baseImage.width / window.devicePixelRatio;
      const baseImgH = baseImage.height / window.devicePixelRatio;
      
      drawCtx.drawImage(
        baseImage,
        0, 0, baseImage.width, baseImage.height,
        layout.ix, layout.iy, baseImgW * bgImageScale, baseImgH * bgImageScale
      );
      
      drawCtx.restore();
    }
  }

  function drawPixelationBlur(drawCtx, x1, y1, x2, y2, intensity) {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x1 - x2);
    const h = Math.abs(y1 - y2);

    if (w > 0 && h > 0 && baseImage) {
      drawCtx.save();
      
      const layout = getImageLayout();
      const dpr = window.devicePixelRatio || 1;
      
      const imgX = (x - layout.ix) / bgImageScale;
      const imgY = (y - layout.iy) / bgImageScale;
      const imgW = w / bgImageScale;
      const imgH = h / bgImageScale;

      // Extract image piece
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = w;
      tempCanvas.height = h;
      const tempCtx = tempCanvas.getContext('2d');
      
      tempCtx.drawImage(
        baseImage, 
        imgX * dpr, 
        imgY * dpr, 
        imgW * dpr, 
        imgH * dpr, 
        0, 0, w, h
      );

      // Downscale to pixelate
      const pixelSize = Math.max(1, intensity);
      const sw = Math.max(1, w / pixelSize);
      const sh = Math.max(1, h / pixelSize);

      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = sw;
      smallCanvas.height = sh;
      const smallCtx = smallCanvas.getContext('2d');
      smallCtx.drawImage(tempCanvas, 0, 0, sw, sh);

      // Upscale back
      drawCtx.imageSmoothingEnabled = false;
      drawCtx.drawImage(smallCanvas, 0, 0, sw, sh, x, y, w, h);
      drawCtx.imageSmoothingEnabled = true;
      drawCtx.restore();
    }
  }

  function drawStepCounter(drawCtx, cx, cy, num) {
    const size = 18 * bgImageScale;
    drawCtx.save();
    
    // Pulse ring
    drawCtx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    drawCtx.shadowBlur = 4 * bgImageScale;
    
    // Draw Circle badge
    drawCtx.beginPath();
    drawCtx.arc(cx, cy, size, 0, Math.PI * 2);
    drawCtx.fill();
    
    // Outer white/contrast border
    drawCtx.strokeStyle = '#ffffff';
    drawCtx.lineWidth = 2.5 * bgImageScale;
    drawCtx.stroke();
    
    // Text Label inside circle
    drawCtx.shadowColor = 'transparent';
    drawCtx.fillStyle = '#ffffff';
    drawCtx.font = `bold ${13 * bgImageScale}px sans-serif`;
    drawCtx.textAlign = 'center';
    drawCtx.textBaseline = 'middle';
    drawCtx.fillText(num, cx, cy);
    
    drawCtx.restore();
  }


  // --- CROP FUNCTIONALITY CONTROLS ---
  function getCropHitHandle(mousePos) {
    const hitTolerance = 12 / bgImageScale;
    const handles = {
      tl: { x: cropBox.x, y: cropBox.y },
      tr: { x: cropBox.x + cropBox.w, y: cropBox.y },
      bl: { x: cropBox.x, y: cropBox.y + cropBox.h },
      br: { x: cropBox.x + cropBox.w, y: cropBox.y + cropBox.h },
      tc: { x: cropBox.x + cropBox.w / 2, y: cropBox.y },
      bc: { x: cropBox.x + cropBox.w / 2, y: cropBox.y + cropBox.h },
      ml: { x: cropBox.x, y: cropBox.y + cropBox.h / 2 },
      mr: { x: cropBox.x + cropBox.w, y: cropBox.y + cropBox.h / 2 }
    };

    for (const name in handles) {
      const pt = handles[name];
      const dist = Math.hypot(mousePos.x - pt.x, mousePos.y - pt.y);
      if (dist < hitTolerance) {
        return name;
      }
    }

    if (mousePos.x >= cropBox.x && mousePos.x <= cropBox.x + cropBox.w &&
        mousePos.y >= cropBox.y && mousePos.y <= cropBox.y + cropBox.h) {
      return 'move';
    }

    return 'new';
  }

  function enterCropMode() {
    isCropMode = true;
    tool = 'select'; // Deactivate standard drawing tools
    toolButtons.forEach(btn => btn.classList.remove('active'));
    const cropBtn = document.getElementById('tool-crop');
    if (cropBtn) cropBtn.classList.add('active');

    // Initialize crop box to the full size of the current image
    const baseW = baseImage.width / window.devicePixelRatio;
    const baseH = baseImage.height / window.devicePixelRatio;
    cropBox = {
      x: 0,
      y: 0,
      w: baseW,
      h: baseH
    };

    // Show the floating Crop HUD
    if (divCropHUD) divCropHUD.style.display = 'flex';
    render();
  }

  function applyCrop() {
    if (!baseImage) return;

    const dpr = window.devicePixelRatio || 1;
    // Round to physical image pixels to prevent blurry sub-pixel interpolation
    const sx = Math.round(cropBox.x * dpr);
    const sy = Math.round(cropBox.y * dpr);
    const sw = Math.round(cropBox.w * dpr);
    const sh = Math.round(cropBox.h * dpr);

    if (sw < 5 || sh < 5) return;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sw;
    tempCanvas.height = sh;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(baseImage, sx, sy, sw, sh, 0, 0, sw, sh);

    const croppedImg = new Image();
    croppedImg.onload = () => {
      // Shift all active annotations coordinates to align with cropped content
      // Shift must correspond exactly to the rounded pixel coordinate crop offset
      const shiftX = sx / dpr;
      const shiftY = sy / dpr;
      
      elements.forEach(elem => {
        elem.x1 -= shiftX;
        elem.y1 -= shiftY;
        elem.x2 -= shiftX;
        elem.y2 -= shiftY;
        if (elem.points) {
          elem.points.forEach(pt => {
            pt.x -= shiftX;
            pt.y -= shiftY;
          });
        }
      });

      // Update baseImage
      baseImage = croppedImg;
      isCropMode = false;

      if (divCropHUD) divCropHUD.style.display = 'none';
      setTool('select');
      saveState();
      render();
    };
    croppedImg.src = tempCanvas.toDataURL();
  }

  function cancelCrop() {
    isCropMode = false;
    if (divCropHUD) divCropHUD.style.display = 'none';
    setTool('select');
    render();
  }


  // --- INTERACTION CONTROLS ---
  canvas.addEventListener('mousedown', (e) => {
    const mousePos = getCanvasMousePos(e);
    
    if (isCropMode) {
      const hitHandle = getCropHitHandle(mousePos);
      if (hitHandle) {
        activeCropHandle = hitHandle;
        cropDragStart = { ...mousePos };
        cropBoxStart = { ...cropBox };
        
        if (hitHandle === 'new') {
          cropBox.x = mousePos.x;
          cropBox.y = mousePos.y;
          cropBox.w = 0;
          cropBox.h = 0;
        }
      }
      return;
    }
    
    if (tool === 'select') {
      const hitHandle = getResizeHitHandle(mousePos, activeElement);
      if (hitHandle) {
        activeResizeHandle = hitHandle;
        dragStartMouse = mousePos;
        resizeStartElementPos = {
          x1: activeElement.x1,
          y1: activeElement.y1,
          x2: activeElement.x2,
          y2: activeElement.y2
        };
        if (activeElement.type === 'text') {
          resizeStartFontSize = activeElement.fontSize || 24;
          resizeStartWidth = activeElement.width || 100;
          resizeStartHeight = activeElement.height || 20;
        } else if (activeElement.type === 'pen' || activeElement.type === 'highlight') {
          dragStartPoints = activeElement.points.map(p => ({ ...p }));
        }
      } else {
        const clickedElement = getElementAt(mousePos.x, mousePos.y);
        if (clickedElement) {
          activeElement = clickedElement;
          selectedElement = clickedElement;
          dragStartMouse = mousePos;
          dragStartElementPos = { 
            x1: selectedElement.x1, 
            y1: selectedElement.y1, 
            x2: selectedElement.x2, 
            y2: selectedElement.y2 
          };
          if (selectedElement.type === 'pen' || selectedElement.type === 'highlight') {
            dragStartPoints = selectedElement.points.map(p => ({ ...p }));
          }
          if (activeElement.color) {
            updateToolbarColorUI(activeElement.color);
          }
          if (activeElement.strokeWidth) {
            strokeWidth = activeElement.strokeWidth;
            if (pickerWidth) pickerWidth.value = strokeWidth;
          }
          if (activeElement.type === 'blur') {
            currentBlurType = activeElement.blurType || 'gaussian';
            currentBlurIntensity = activeElement.blurIntensity !== undefined ? activeElement.blurIntensity : 8;
            if (blurTypeSelect) blurTypeSelect.value = currentBlurType;
            if (blurIntensityInput) {
              blurIntensityInput.value = currentBlurIntensity;
              blurIntensityVal.textContent = currentBlurIntensity + 'px';
            }
          }
        } else {
          activeElement = null;
          if (activeTextEditor) {
            activeTextEditor.close();
          }
        }
        render();
      }
    } 
    
    else if (tool === 'text') {
      const textElement = {
        type: 'text',
        x1: mousePos.x,
        y1: mousePos.y,
        x2: mousePos.x,
        y2: mousePos.y,
        color: color,
        strokeWidth: strokeWidth,
        text: '',
        bold: true,
        italic: false,
        underline: false,
        fontSize: 24,
        fontFamily: '-apple-system, sans-serif',
        width: 100,
        height: 30
      };
      openTextEditor(textElement, true);
    } 
    
    else if (tool === 'step') {
      const stepElement = {
        type: 'step',
        x1: mousePos.x,
        y1: mousePos.y,
        x2: mousePos.x,
        y2: mousePos.y,
        color: color,
        strokeWidth: strokeWidth,
        number: nextStepNumber++
      };
      elements.push(stepElement);
      saveState();
      render();
    } 
    
    else {
      // Shape drawing tools
      isDrawingShape = true;
      if (tool === 'pen' || tool === 'highlight') {
        currentDrawing = {
          type: tool,
          points: [{ x: mousePos.x, y: mousePos.y }],
          color: color,
          strokeWidth: strokeWidth
        };
      } else {
        currentDrawing = {
          type: tool,
          x1: mousePos.x,
          y1: mousePos.y,
          x2: mousePos.x,
          y2: mousePos.y,
          color: color,
          strokeWidth: strokeWidth
        };
        if (tool === 'blur') {
          currentDrawing.blurType = currentBlurType;
          currentDrawing.blurIntensity = currentBlurIntensity;
        }
      }
    }
  });

  canvas.addEventListener('dblclick', (e) => {
    if (tool === 'select') {
      const mousePos = getCanvasMousePos(e);
      const clickedElement = getElementAt(mousePos.x, mousePos.y);
      if (clickedElement && clickedElement.type === 'text') {
        openTextEditor(clickedElement, false);
      }
    }
  });

  let isDrawingShape = false;

  canvas.addEventListener('mousemove', (e) => {
    const mousePos = getCanvasMousePos(e);

    if (isCropMode) {
      if (activeCropHandle) {
        const dx = mousePos.x - cropDragStart.x;
        const dy = mousePos.y - cropDragStart.y;
        const baseW = baseImage.width / window.devicePixelRatio;
        const baseH = baseImage.height / window.devicePixelRatio;

        if (activeCropHandle === 'move') {
          let nextX = cropBoxStart.x + dx;
          let nextY = cropBoxStart.y + dy;

          if (nextX < 0) nextX = 0;
          if (nextY < 0) nextY = 0;
          if (nextX + cropBoxStart.w > baseW) nextX = baseW - cropBoxStart.w;
          if (nextY + cropBoxStart.h > baseH) nextY = baseH - cropBoxStart.h;

          cropBox.x = nextX;
          cropBox.y = nextY;
        } else if (activeCropHandle === 'new') {
          const x1 = Math.min(cropDragStart.x, mousePos.x);
          const y1 = Math.min(cropDragStart.y, mousePos.y);
          const x2 = Math.max(cropDragStart.x, mousePos.x);
          const y2 = Math.max(cropDragStart.y, mousePos.y);

          cropBox.x = Math.max(0, x1);
          cropBox.y = Math.max(0, y1);
          cropBox.w = Math.min(baseW - cropBox.x, x2 - x1);
          cropBox.h = Math.min(baseH - cropBox.y, y2 - y1);
        } else {
          // tl, tr, bl, br, tc, bc, ml, mr
          let x1 = cropBoxStart.x;
          let y1 = cropBoxStart.y;
          let x2 = cropBoxStart.x + cropBoxStart.w;
          let y2 = cropBoxStart.y + cropBoxStart.h;

          if (activeCropHandle.includes('l')) x1 = Math.min(x2 - 10, Math.max(0, cropBoxStart.x + dx));
          if (activeCropHandle.includes('r')) x2 = Math.max(x1 + 10, Math.min(baseW, cropBoxStart.x + cropBoxStart.w + dx));
          if (activeCropHandle.includes('t')) y1 = Math.min(y2 - 10, Math.max(0, cropBoxStart.y + dy));
          if (activeCropHandle.includes('b')) y2 = Math.max(y1 + 10, Math.min(baseH, cropBoxStart.y + cropBoxStart.h + dy));

          cropBox.x = x1;
          cropBox.y = y1;
          cropBox.w = x2 - x1;
          cropBox.h = y2 - y1;
        }
        render();
      } else {
        // Change cursor dynamically on hover
        const hitHandle = getCropHitHandle(mousePos);
        if (hitHandle === 'new') {
          canvas.style.cursor = 'crosshair';
        } else if (hitHandle === 'move') {
          canvas.style.cursor = 'move';
        } else if (hitHandle === 'tl' || hitHandle === 'br') {
          canvas.style.cursor = 'nwse-resize';
        } else if (hitHandle === 'tr' || hitHandle === 'bl') {
          canvas.style.cursor = 'nesw-resize';
        } else if (hitHandle === 'tc' || hitHandle === 'bc') {
          canvas.style.cursor = 'ns-resize';
        } else if (hitHandle === 'ml' || hitHandle === 'mr') {
          canvas.style.cursor = 'ew-resize';
        }
      }
      return;
    }

    if (tool === 'select') {
      const dx = mousePos.x - dragStartMouse.x;
      const dy = mousePos.y - dragStartMouse.y;

      if (activeResizeHandle && activeElement) {
        const el = activeElement;
        const start = resizeStartElementPos;

        if (el.type === 'arrow' || el.type === 'line') {
          if (activeResizeHandle === 'start') {
            el.x1 = start.x1 + dx;
            el.y1 = start.y1 + dy;
          } else if (activeResizeHandle === 'end') {
            el.x2 = start.x2 + dx;
            el.y2 = start.y2 + dy;
          }
        } else if (el.type === 'text') {
          const startWidth = resizeStartWidth;
          const startHeight = resizeStartHeight;
          const startX1 = start.x1;
          const startY1 = start.y1;
          const startX2 = startX1 + startWidth;
          const startY2 = startY1 + startHeight;
          
          let scale = 1.0;
          if (activeResizeHandle === 'tl') {
            const newHeight = startY2 - mousePos.y;
            scale = newHeight / startHeight;
          } else if (activeResizeHandle === 'tr') {
            const newHeight = startY2 - mousePos.y;
            scale = newHeight / startHeight;
          } else if (activeResizeHandle === 'bl') {
            const newHeight = mousePos.y - startY1;
            scale = newHeight / startHeight;
          } else if (activeResizeHandle === 'br') {
            const newHeight = mousePos.y - startY1;
            scale = newHeight / startHeight;
          }
          
          scale = Math.max(0.3, Math.min(5.0, scale));
          const newFontSize = Math.round(resizeStartFontSize * scale);
          if (newFontSize >= 8 && newFontSize <= 120) {
            el.fontSize = newFontSize;
            const dims = measureTextDims(el.text, el.fontSize, el.fontFamily, el.bold, el.italic);
            el.width = dims.width;
            el.height = dims.height;
            
            if (activeResizeHandle === 'tl') {
              el.x1 = startX2 - el.width;
              el.y1 = startY2 - el.height;
            } else if (activeResizeHandle === 'tr') {
              el.x1 = startX1;
              el.y1 = startY2 - el.height;
            } else if (activeResizeHandle === 'bl') {
              el.x1 = startX2 - el.width;
              el.y1 = startY1;
            } else if (activeResizeHandle === 'br') {
              el.x1 = startX1;
              el.y1 = startY1;
            }
          }
        } else {
          const xMin = Math.min(start.x1, start.x2);
          const xMax = Math.max(start.x1, start.x2);
          const yMin = Math.min(start.y1, start.y2);
          const yMax = Math.max(start.y1, start.y2);
          
          let newXMin = xMin;
          let newXMax = xMax;
          let newYMin = yMin;
          let newYMax = yMax;
          
          if (activeResizeHandle === 'tl') {
            newXMin = xMin + dx;
            newYMin = yMin + dy;
          } else if (activeResizeHandle === 'tr') {
            newXMax = xMax + dx;
            newYMin = yMin + dy;
          } else if (activeResizeHandle === 'bl') {
            newXMin = xMin + dx;
            newYMax = yMax + dy;
          } else if (activeResizeHandle === 'br') {
            newXMax = xMax + dx;
            newYMax = yMax + dy;
          }
          
          if ((el.type === 'pen' || el.type === 'highlight') && dragStartPoints) {
            const oldW = xMax - xMin;
            const oldH = yMax - yMin;
            const newW = newXMax - newXMin;
            const newH = newYMax - newYMin;
            const scaleX = oldW !== 0 ? newW / oldW : 1.0;
            const scaleY = oldH !== 0 ? newH / oldH : 1.0;
            el.points = dragStartPoints.map(p => {
              const relX = p.x - xMin;
              const relY = p.y - yMin;
              return {
                x: newXMin + relX * scaleX,
                y: newYMin + relY * scaleY
              };
            });
            el.x1 = newXMin;
            el.y1 = newYMin;
            el.x2 = newXMax;
            el.y2 = newYMax;
          } else {
            el.x1 = newXMin;
            el.y1 = newYMin;
            el.x2 = newXMax;
            el.y2 = newYMax;
          }
        }
        render();
      } else if (selectedElement) {
        selectedElement.x1 = dragStartElementPos.x1 + dx;
        selectedElement.y1 = dragStartElementPos.y1 + dy;
        selectedElement.x2 = dragStartElementPos.x2 + dx;
        selectedElement.y2 = dragStartElementPos.y2 + dy;
        if ((selectedElement.type === 'pen' || selectedElement.type === 'highlight') && dragStartPoints) {
          selectedElement.points = dragStartPoints.map(p => ({
            x: p.x + dx,
            y: p.y + dy
          }));
        }
        render();
      } else {
        const hitHandle = getResizeHitHandle(mousePos, activeElement);
        if (hitHandle) {
          if (hitHandle === 'start' || hitHandle === 'end') {
            canvas.style.cursor = 'pointer';
          } else if (hitHandle === 'tl' || hitHandle === 'br') {
            canvas.style.cursor = 'nwse-resize';
          } else if (hitHandle === 'tr' || hitHandle === 'bl') {
            canvas.style.cursor = 'nesw-resize';
          }
        } else {
          const hoveredElem = getElementAt(mousePos.x, mousePos.y);
          if (hoveredElem) {
            canvas.style.cursor = 'move';
          } else {
            canvas.style.cursor = 'default';
          }
        }
      }
    } else if (isDrawingShape && currentDrawing) {
      if (currentDrawing.type === 'pen' || currentDrawing.type === 'highlight') {
        currentDrawing.points.push({ x: mousePos.x, y: mousePos.y });
      } else {
        currentDrawing.x2 = mousePos.x;
        currentDrawing.y2 = mousePos.y;
      }
      render();
    }
  });

  canvas.addEventListener('mouseup', () => {
    if (isCropMode) {
      activeCropHandle = null;
      return;
    }

    if (isDrawingShape && currentDrawing) {
      isDrawingShape = false;
      const newElem = currentDrawing;
      if (newElem.type === 'pen' || newElem.type === 'highlight') {
        if (newElem.points && newElem.points.length > 0) {
          const xs = newElem.points.map(p => p.x);
          const ys = newElem.points.map(p => p.y);
          newElem.x1 = Math.min(...xs);
          newElem.y1 = Math.min(...ys);
          newElem.x2 = Math.max(...xs);
          newElem.y2 = Math.max(...ys);
        } else {
          newElem.x1 = 0;
          newElem.y1 = 0;
          newElem.x2 = 0;
          newElem.y2 = 0;
        }
      }
      elements.push(newElem);
      currentDrawing = null;
      saveState();
      
      if (newElem.type !== 'step' && newElem.type !== 'pen' && newElem.type !== 'highlight') {
        setTool('select');
        activeElement = newElem;
      }
      
      render();
    }
    if (selectedElement || activeResizeHandle) {
      saveState();
    }
    selectedElement = null;
    activeResizeHandle = null;
  });

  function getCanvasMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    
    // Scale coords to logical canvas sizes
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    // Map offset coordinates back to base image space using logical dimensions
    const layout = getImageLayout();
    const { targetWidth, targetHeight } = layout;

    const x = clientX * (targetWidth / rect.width);
    const y = clientY * (targetHeight / rect.height);
    return {
      x: (x - layout.ix) / bgImageScale,
      y: (y - layout.iy) / bgImageScale
    };
  }

  // Find drawn elements near mouse coordinates
  function getElementAt(x, y) {
    // Traverse reverse to select newest elements first
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      
      let xMin, xMax, yMin, yMax;
      
      if (el.type === 'text') {
        const w = el.width || 100;
        const h = el.height || 20;
        xMin = el.x1;
        xMax = el.x1 + w;
        yMin = el.y1;
        yMax = el.y1 + h;
      } else if (el.type === 'step') {
        const size = 18;
        xMin = el.x1 - size;
        xMax = el.x1 + size;
        yMin = el.y1 - size;
        yMax = el.y1 + size;
      } else {
        xMin = Math.min(el.x1, el.x2) - 10;
        xMax = Math.max(el.x1, el.x2) + 10;
        yMin = Math.min(el.y1, el.y2) - 10;
        yMax = Math.max(el.y1, el.y2) + 10;
      }

      if (x >= xMin && x <= xMax && y >= yMin && y <= yMax) {
        return el;
      }
    }
    return null;
  }

  // --- UNDO HISTORY ENGINE ---
  function updateHistoryButtons() {
    if (btnUndo) {
      btnUndo.disabled = undoStack.length <= 1;
    }
    if (btnRedo) {
      btnRedo.disabled = redoStack.length === 0;
    }
  }

  function saveState() {
    const clone = elements.map(el => {
      const clonedEl = { ...el };
      if (el.points) {
        clonedEl.points = el.points.map(pt => ({ ...pt }));
      }
      return clonedEl;
    });
    undoStack.push({
      elements: clone,
      baseImage: baseImage,
      nextStepNumber: nextStepNumber
    });
    redoStack = []; // Clear redo stack on new action
    updateHistoryButtons();
  }

  btnUndo.addEventListener('click', () => {
    if (undoStack.length > 1) {
      const currentState = undoStack.pop();
      redoStack.push(currentState);
      
      const prevState = undoStack[undoStack.length - 1];
      elements = prevState.elements.map(el => {
        const cloned = { ...el };
        if (el.points) {
          cloned.points = el.points.map(pt => ({ ...pt }));
        }
        return cloned;
      });
      baseImage = prevState.baseImage;
      nextStepNumber = prevState.nextStepNumber;
      activeElement = null;
      render();
      updateHistoryButtons();
    }
  });

  btnRedo.addEventListener('click', () => {
    if (redoStack.length > 0) {
      const nextState = redoStack.pop();
      undoStack.push(nextState);
      
      elements = nextState.elements.map(el => {
        const cloned = { ...el };
        if (el.points) {
          cloned.points = el.points.map(pt => ({ ...pt }));
        }
        return cloned;
      });
      baseImage = nextState.baseImage;
      nextStepNumber = nextState.nextStepNumber;
      activeElement = null;
      render();
      updateHistoryButtons();
    }
  });

  btnClear.addEventListener('click', () => {
    if (confirm('Clear all annotations?')) {
      elements = [];
      nextStepNumber = 1;
      activeElement = null;
      saveState();
      render();
    }
  });

  function setTool(toolName) {
    if (isCropMode && toolName !== 'crop') {
      isCropMode = false;
      if (divCropHUD) divCropHUD.style.display = 'none';
    }
    tool = toolName;
    if (toolName !== 'select') {
      activeElement = null;
    }
    toolButtons.forEach(btn => {
      if (btn.dataset.tool === toolName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // Handle Tool selections
  toolButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (btn.dataset.tool === 'crop') {
        enterCropMode();
        return;
      }
      setTool(btn.dataset.tool);
      if (btn.dataset.tool === 'blur') {
        e.stopPropagation();
        toggleBlurPopover();
      } else {
        hideBlurPopover();
      }
    });
  });

  function toggleBlurPopover() {
    if (!blurPopover) return;
    const isVisible = blurPopover.style.display === 'flex';
    blurPopover.style.display = isVisible ? 'none' : 'flex';
  }

  function hideBlurPopover() {
    if (blurPopover) {
      blurPopover.style.display = 'none';
    }
  }

  function updateBlurSettingsVisibility() {
    if (!blurPopover) return;
    
    if (activeElement && activeElement.type === 'blur') {
      blurPopover.style.display = 'flex';
    } else if (tool !== 'blur') {
      hideBlurPopover();
    }
  }

  // Handle annotation color selection
  function updateToolbarColorUI(newColor) {
    color = newColor;
    
    // Update custom button background to the active color
    if (customColorBtn) {
      customColorBtn.style.background = newColor;
      customColorBtn.classList.add('active'); // Keep it active as the sole color indicator
    }

    // Highlight the active color inside the popover if open
    if (customColorPopover) {
      customColorPopover.querySelectorAll('.popover-color-dot').forEach(dot => {
        if (dot.dataset.color.toLowerCase() === newColor.toLowerCase()) {
          dot.classList.add('active');
        } else {
          dot.classList.remove('active');
        }
      });
    }
  }

  function changeAnnotationColor(newColor) {
    updateToolbarColorUI(newColor);
    if (activeElement) {
      activeElement.color = newColor;
      saveState();
      render();
    }
    saveEditorSettings();
  }

  function initCustomColorPicker() {
    if (!customColorPopover || !customColorBtn) return;
    
    // Generate grid HTML
    customColorPopover.innerHTML = customColors.map(c => {
      return `<button class="popover-color-dot" style="background-color: ${c}" data-color="${c}"></button>`;
    }).join('');

    // Toggle popover
    customColorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = customColorPopover.style.display === 'grid';
      customColorPopover.style.display = isVisible ? 'none' : 'grid';
    });

    // Handle color click inside popover
    customColorPopover.addEventListener('click', (e) => {
      const dot = e.target.closest('.popover-color-dot');
      if (dot) {
        e.stopPropagation();
        const selectedColor = dot.dataset.color;
        changeAnnotationColor(selectedColor);
        customColorPopover.style.display = 'none';
      }
    });

    // Dismiss popover on clicking anywhere else
    document.addEventListener('mousedown', (e) => {
      if (customColorPopover.style.display === 'grid') {
        const insideWrapper = e.target.closest('.tb-color-picker-wrapper');
        if (!insideWrapper) {
          customColorPopover.style.display = 'none';
        }
      }
      if (blurPopover && blurPopover.style.display === 'flex') {
        const insideWrapper = e.target.closest('.tool-btn-wrapper');
        if (!insideWrapper) {
          hideBlurPopover();
        }
      }
    });
  }

  // Initialize popover
  initCustomColorPicker();

  pickerWidth.addEventListener('change', (e) => {
    strokeWidth = parseInt(e.target.value, 10);
    if (activeElement && activeElement.type !== 'text') {
      activeElement.strokeWidth = strokeWidth;
      saveState();
      render();
    }
    saveEditorSettings();
  });

  if (blurTypeSelect) {
    blurTypeSelect.addEventListener('change', (e) => {
      currentBlurType = e.target.value;
      if (activeElement && activeElement.type === 'blur') {
        activeElement.blurType = currentBlurType;
        saveState();
        render();
      }
      saveEditorSettings();
    });
  }

  if (blurIntensityInput) {
    blurIntensityInput.addEventListener('input', (e) => {
      currentBlurIntensity = parseInt(e.target.value, 10);
      if (blurIntensityVal) {
        blurIntensityVal.textContent = currentBlurIntensity + 'px';
      }
      if (activeElement && activeElement.type === 'blur') {
        activeElement.blurIntensity = currentBlurIntensity;
        saveState();
        render();
      }
    });
    blurIntensityInput.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  if (blurPopover) {
    blurPopover.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });
    blurPopover.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }


  // --- BACKDROP SETTINGS CONFIG ---
  bgEnableCheckbox.addEventListener('change', (e) => {
    bgEnable = e.target.checked;
    if (bgEnable) {
      backdropCustomizer.classList.remove('disabled');
    } else {
      backdropCustomizer.classList.add('disabled');
    }
    render();
    saveEditorSettings();
  });

  gradPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      gradPresets.forEach(b => b.classList.remove('active'));
      buttonsColorPresets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      bgGradient = btn.dataset.gradient;
      render();
      saveEditorSettings();
    });
  });

  sliderPadding.addEventListener('input', (e) => {
    bgPadding = parseInt(e.target.value, 10);
    valPadding.innerText = `${bgPadding}px`;
    render();
  });
  sliderPadding.addEventListener('change', () => {
    saveEditorSettings();
  });

  if (sliderImageScale) {
    sliderImageScale.addEventListener('input', (e) => {
      bgImageScale = parseInt(e.target.value, 10) / 100;
      if (valImageScale) {
        valImageScale.innerText = `${e.target.value}%`;
      }
      render();
    });
    sliderImageScale.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  sliderCorners.addEventListener('input', (e) => {
    bgCorners = parseInt(e.target.value, 10);
    valCorners.innerText = `${bgCorners}px`;
    render();
  });
  sliderCorners.addEventListener('change', () => {
    saveEditorSettings();
  });

  sliderShadow.addEventListener('input', (e) => {
    bgShadow = parseInt(e.target.value, 10);
    valShadow.innerText = `${bgShadow}px`;
    render();
  });
  sliderShadow.addEventListener('change', () => {
    saveEditorSettings();
  });

  // Custom Color 1 picker handler
  if (inputBgColor1) {
    inputBgColor1.addEventListener('input', (e) => {
      bgCustomColor1 = e.target.value;
      bgGradient = 'custom';
      gradPresets.forEach(b => b.classList.remove('active'));
      render();
    });
    inputBgColor1.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  // Custom Color 2 picker handler
  if (inputBgColor2) {
    inputBgColor2.addEventListener('input', (e) => {
      bgCustomColor2 = e.target.value;
      bgGradient = 'custom';
      gradPresets.forEach(b => b.classList.remove('active'));
      render();
    });
    inputBgColor2.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  // Custom Angle dropdown handler
  if (selectBgAngle) {
    selectBgAngle.addEventListener('change', (e) => {
      bgCustomAngle = parseInt(e.target.value, 10);
      bgGradient = 'custom';
      gradPresets.forEach(b => b.classList.remove('active'));
      render();
      saveEditorSettings();
    });
  }

  // Glass Frame checkbox handler
  if (checkboxBgGlass) {
    checkboxBgGlass.addEventListener('change', (e) => {
      bgGlass = e.target.checked;
      if (divGlassBlurSetting) {
        divGlassBlurSetting.style.display = bgGlass ? 'block' : 'none';
      }
      render();
      saveEditorSettings();
    });
  }

  // Glass Blur range slider handler
  if (sliderBgGlassBlur) {
    sliderBgGlassBlur.addEventListener('input', (e) => {
      bgGlassBlur = parseInt(e.target.value, 10);
      if (valGlassBlur) {
        valGlassBlur.textContent = `${bgGlassBlur}px`;
      }
      render();
    });
    sliderBgGlassBlur.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  // Ambient Shadow Glow handler
  if (checkboxBgAmbientGlow) {
    checkboxBgAmbientGlow.addEventListener('change', (e) => {
      bgAmbientGlow = e.target.checked;
      render();
      saveEditorSettings();
    });
  }

  // Noise Grain slider handlers
  if (sliderBgNoise) {
    sliderBgNoise.addEventListener('input', (e) => {
      bgNoiseIntensity = parseInt(e.target.value, 10);
      if (valNoise) valNoise.textContent = `${bgNoiseIntensity}%`;
      render();
    });
    sliderBgNoise.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  // Grid Pattern handler
  if (selectBgGridType) {
    selectBgGridType.addEventListener('change', (e) => {
      bgGridType = e.target.value;
      render();
      saveEditorSettings();
    });
  }

  // Window Frame checkbox handler
  if (checkboxBgWindowFrame) {
    checkboxBgWindowFrame.addEventListener('change', (e) => {
      bgWindowFrame = e.target.checked;
      render();
      saveEditorSettings();
    });
  }

  // Watermark Settings handlers
  if (checkboxBgWatermark) {
    checkboxBgWatermark.addEventListener('change', (e) => {
      bgWatermark = e.target.checked;
      if (divWatermarkSettings) {
        divWatermarkSettings.style.display = bgWatermark ? 'block' : 'none';
      }
      render();
      saveEditorSettings();
    });
  }

  if (inputWatermarkText) {
    inputWatermarkText.addEventListener('input', (e) => {
      watermarkText = e.target.value;
      render();
    });
    inputWatermarkText.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  if (sliderWatermarkOpacity) {
    sliderWatermarkOpacity.addEventListener('input', (e) => {
      watermarkOpacity = parseInt(e.target.value, 10);
      if (valWatermarkOpacity) {
        valWatermarkOpacity.textContent = `${watermarkOpacity}%`;
      }
      render();
    });
    sliderWatermarkOpacity.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  if (selectWatermarkPosition) {
    selectWatermarkPosition.addEventListener('change', (e) => {
      watermarkPosition = e.target.value;
      render();
      saveEditorSettings();
    });
  }

  if (sliderWatermarkSize) {
    sliderWatermarkSize.addEventListener('input', (e) => {
      watermarkSize = parseInt(e.target.value, 10);
      if (valWatermarkSize) {
        valWatermarkSize.textContent = `${watermarkSize}px`;
      }
      render();
    });
    sliderWatermarkSize.addEventListener('change', () => {
      saveEditorSettings();
    });
  }

  // Plain Colors click handler
  buttonsColorPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      gradPresets.forEach(b => b.classList.remove('active'));
      buttonsColorPresets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      bgGradient = btn.dataset.color;
      render();
      saveEditorSettings();
    });
  });

  // Canvas aspect ratio change handler
  if (selectBgRatio) {
    selectBgRatio.addEventListener('change', (e) => {
      bgRatio = e.target.value;
      render();
      saveEditorSettings();
    });
  }




  // --- EXPORT PIPELINES ---
  btnCopy.addEventListener('click', () => {
    canvas.toBlob((blob) => {
      const item = new ClipboardItem({ 'image/png': blob });
      navigator.clipboard.write([item]).then(() => {
        showToast('Image copied to Clipboard!');
      }).catch(err => {
        console.error('Copy failed:', err);
        showToast('Failed to copy to clipboard.');
      });
    }, 'image/png');
  });

  btnSave.addEventListener('click', () => {
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.download = `Gabby_Edited_${dateStr}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Image saved!');
  });

  // --- FILE IMPORT PIPELINE ---
  if (btnImport && fileImport) {
    btnImport.addEventListener('click', () => {
      fileImport.click();
    });

    fileImport.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target.result;
        
        if (!baseImage) {
          // If no base image exists yet, load it directly as background
          loadImage(dataUrl);
          fileImport.value = '';
        } else {
          // Open import options modal
          pendingImportDataUrl = dataUrl;
          importModal.style.display = 'flex';
        }
      };
      reader.readAsDataURL(file);
    });
  }

  // Modal close / cancel handlers
  function closeImportModal() {
    importModal.style.display = 'none';
    pendingImportDataUrl = null;
    fileImport.value = '';
  }

  if (importModalClose) {
    importModalClose.addEventListener('click', closeImportModal);
  }
  if (btnImportCancel) {
    btnImportCancel.addEventListener('click', closeImportModal);
  }

  // Option 1: Insert into current canvas
  if (btnImportOverlay) {
    btnImportOverlay.addEventListener('click', () => {
      if (!pendingImportDataUrl) return;
      
      const img = new Image();
      img.onload = () => {
        const baseW = baseImage ? (baseImage.width / window.devicePixelRatio) : 800;
        const baseH = baseImage ? (baseImage.height / window.devicePixelRatio) : 600;
        
        // Calculate dimensions maintaining aspect ratio (target max 1/3 of canvas dimension)
        let targetW = baseW / 3;
        let targetH = (img.height / img.width) * targetW;
        if (targetH > baseH / 3) {
          targetH = baseH / 3;
          targetW = (img.width / img.height) * targetH;
        }

        // Center position
        const cx = baseW / 2;
        const cy = baseH / 2;
        
        const imgEl = {
          type: 'image',
          img: img,
          x1: cx - targetW / 2,
          y1: cy - targetH / 2,
          x2: cx + targetW / 2,
          y2: cy + targetH / 2,
          color: '#ffffff',
          strokeWidth: 2
        };

        elements.push(imgEl);
        activeElement = imgEl;
        setTool('select');
        saveState();
        render();
        closeImportModal();
        showToast('Image imported as new layer!');
      };
      img.src = pendingImportDataUrl;
    });
  }

  // Option 2: Replace current screenshot
  if (btnImportBg) {
    btnImportBg.addEventListener('click', () => {
      if (!pendingImportDataUrl) return;

      const clearAnnotations = chkClearAnnotations ? chkClearAnnotations.checked : true;
      if (clearAnnotations) {
        elements = [];
      }
      
      loadImage(pendingImportDataUrl);
      closeImportModal();
      showToast('Screenshot replaced successfully!');
    });
  }

  // Handle clipboard paste events to import images
  window.addEventListener('paste', (e) => {
    // Prevent intercepting paste events if user is actively focused on typing inside text input fields
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
      return;
    }

    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        if (!file) continue;

        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target.result;
          if (!baseImage) {
            loadImage(dataUrl);
            showToast('Image pasted as background!');
          } else {
            pendingImportDataUrl = dataUrl;
            importModal.style.display = 'flex';
          }
        };
        reader.readAsDataURL(file);
        
        // Prevent default paste behavior
        e.preventDefault();
        break;
      }
    }
  });

  // Toast Helper
  function showToast(text) {
    const existing = document.querySelector('.toast-notice');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-notice';
    toast.innerText = text;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 50);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // --- ZOOM CONTROLS ---
  function setZoom(newZoom) {
    zoomLevel = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, newZoom));
    // Round to avoid floating point artifacts
    zoomLevel = Math.round(zoomLevel * 100) / 100;
    render();
    updateZoomLabel();
  }

  function updateZoomLabel() {
    const label = document.getElementById('zoom-level-label');
    if (label) label.textContent = Math.round(zoomLevel * 100) + '%';
  }

  function zoomToFit() {
    if (!baseImage || !workspace) return;
    const imgWidth = baseImage.width / window.devicePixelRatio;
    const imgHeight = baseImage.height / window.devicePixelRatio;
    const pad = bgEnable ? parseInt(bgPadding, 10) : 0;
    const totalW = imgWidth + pad * 2;
    const totalH = imgHeight + pad * 2;
    const availW = workspace.clientWidth - 80;
    const availH = workspace.clientHeight - 80;
    // Fit width so content is readable — allow vertical scrolling for tall captures
    const fitByWidth = availW / totalW;
    const fitByBoth = Math.min(fitByWidth, availH / totalH);
    // Use width-fit if the image is taller than wide (full-page captures),
    // otherwise fit both dimensions
    const aspectRatio = totalH / totalW;
    const fitZoom = aspectRatio > 2 ? Math.min(fitByWidth, 1) : Math.min(fitByBoth, 1);
    setZoom(fitZoom);
  }

  // Create floating zoom HUD
  function createZoomHud() {
    const zoomHud = document.createElement('div');
    zoomHud.className = 'zoom-hud';
    zoomHud.innerHTML = `
      <button id="zoom-out-btn" class="zoom-btn" title="Zoom Out (${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}-)">−</button>
      <span id="zoom-level-label" class="zoom-label">100%</span>
      <button id="zoom-in-btn" class="zoom-btn" title="Zoom In (${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}+)">+</button>
      <span class="zoom-divider"></span>
      <button id="zoom-fit-btn" class="zoom-btn zoom-text-btn" title="Fit to Screen (${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}0)">Fit</button>
      <button id="zoom-reset-btn" class="zoom-btn zoom-text-btn" title="Reset to 100% (${navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}1)">1:1</button>
    `;
    document.querySelector('.workspace-wrapper').appendChild(zoomHud);

    document.getElementById('zoom-out-btn').addEventListener('click', () => setZoom(zoomLevel - ZOOM_STEP));
    document.getElementById('zoom-in-btn').addEventListener('click', () => setZoom(zoomLevel + ZOOM_STEP));
    document.getElementById('zoom-fit-btn').addEventListener('click', () => zoomToFit());
    document.getElementById('zoom-reset-btn').addEventListener('click', () => setZoom(1));
  }

  createZoomHud();

  if (btnCropCancel) {
    btnCropCancel.addEventListener('click', cancelCrop);
  }
  if (btnCropApply) {
    btnCropApply.addEventListener('click', applyCrop);
  }

  // Scroll wheel zoom (Cmd/Ctrl + scroll)
  if (workspace) {
    workspace.addEventListener('wheel', (e) => {
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
        setZoom(zoomLevel + delta);
      }
    }, { passive: false });
  }

  function renumberSteps() {
    let count = 1;
    elements.forEach(el => {
      if (el.type === 'step') {
        el.number = count++;
      }
    });
    nextStepNumber = count;
  }

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    // Don't trigger canvas shortcuts while typing in a text field
    if (document.activeElement.tagName === 'INPUT' || 
        document.activeElement.tagName === 'TEXTAREA' || 
        document.activeElement.isContentEditable) {
      return;
    }

    // Arrow Key Nudging
    if (activeElement && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const dist = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowUp') dy = -dist;
      if (e.key === 'ArrowDown') dy = dist;
      if (e.key === 'ArrowLeft') dx = -dist;
      if (e.key === 'ArrowRight') dx = dist;

      activeElement.x1 += dx;
      activeElement.y1 += dy;
      activeElement.x2 += dx;
      activeElement.y2 += dy;

      if ((activeElement.type === 'pen' || activeElement.type === 'highlight') && activeElement.points) {
        activeElement.points.forEach(p => {
          p.x += dx;
          p.y += dy;
        });
      }

      saveState();
      render();
      return;
    }

    // Delete or Backspace to remove active selection
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (activeElement) {
        e.preventDefault();
        const wasStep = activeElement.type === 'step';
        elements = elements.filter(el => el !== activeElement);
        activeElement = null;
        if (wasStep) {
          renumberSteps();
        }
        saveState();
        render();
      }
    }

    // Escape to deselect active selection or cancel crop
    if (e.key === 'Escape') {
      if (isCropMode) {
        e.preventDefault();
        cancelCrop();
        return;
      }
      if (activeElement) {
        e.preventDefault();
        activeElement = null;
        render();
      }
    }

    // Enter in Crop Mode
    if (isCropMode && e.key === 'Enter') {
      e.preventDefault();
      applyCrop();
      return;
    }

    // Undo (Cmd+Z / Ctrl+Z)
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z') {
      e.preventDefault();
      btnUndo.click();
    }

    // Redo (Cmd+Shift+Z / Ctrl+Y)
    if ((e.metaKey || e.ctrlKey) && ((e.shiftKey && (e.key === 'z' || e.key === 'Z')) || (!e.shiftKey && (e.key === 'y' || e.key === 'Y')))) {
      e.preventDefault();
      if (btnRedo) btnRedo.click();
    }
    // Zoom In (Cmd++ / Ctrl++)
    if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      setZoom(zoomLevel + ZOOM_STEP);
    }
    // Zoom Out (Cmd+- / Ctrl+-)
    if ((e.metaKey || e.ctrlKey) && e.key === '-') {
      e.preventDefault();
      setZoom(zoomLevel - ZOOM_STEP);
    }
    // Fit to Screen (Cmd+0)
    if ((e.metaKey || e.ctrlKey) && e.key === '0') {
      e.preventDefault();
      zoomToFit();
    }
    // Reset to 100% (Cmd+1)
    if ((e.metaKey || e.ctrlKey) && e.key === '1') {
      e.preventDefault();
      setZoom(1);
    }
    // Toggle Sidebar (Cmd+\ / Ctrl+\)
    if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
      e.preventDefault();
      toggleSidebar();
    }
  });

  // --- CUSTOM FLOATING TEXT EDITOR OVERLAY ENGINE ---
  let activeTextEditor = null;

  function measureTextDims(text, fontSize, fontFamily, bold, italic) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    let fontStyle = '';
    if (italic) fontStyle += 'italic ';
    if (bold) fontStyle += 'bold ';
    tempCtx.font = `${fontStyle}${fontSize}px ${fontFamily || '-apple-system, sans-serif'}`;
    
    const lines = (text || '').split('\n');
    let maxWidth = 0;
    lines.forEach(line => {
      const w = tempCtx.measureText(line).width;
      if (w > maxWidth) maxWidth = w;
    });
    
    const lineHeight = fontSize * 1.2;
    const height = lines.length * lineHeight;
    
    return {
      width: Math.max(24, maxWidth),
      height: Math.max(20, height)
    };
  }

  function drawSelectionOutline(drawCtx, elem) {
    const layout = getImageLayout();
    const offsetX = layout.ix;
    const offsetY = layout.iy;

    let x1, y1, x2, y2;
    if (elem.type === 'text') {
      const w = elem.width || 100;
      const h = elem.height || 20;
      x1 = elem.x1;
      y1 = elem.y1;
      x2 = elem.x1 + w;
      y2 = elem.y1 + h;
    } else if (elem.type === 'step') {
      const size = 18;
      x1 = elem.x1 - size;
      y1 = elem.y1 - size;
      x2 = elem.x1 + size;
      y2 = elem.y1 + size;
    } else {
      x1 = Math.min(elem.x1, elem.x2);
      y1 = Math.min(elem.y1, elem.y2);
      x2 = Math.max(elem.x1, elem.x2);
      y2 = Math.max(elem.y1, elem.y2);
    }

    const sx1 = x1 * bgImageScale + offsetX;
    const sy1 = y1 * bgImageScale + offsetY;
    const sx2 = x2 * bgImageScale + offsetX;
    const sy2 = y2 * bgImageScale + offsetY;

    drawCtx.save();
    
    // Draw dashed selection bounding box
    drawCtx.strokeStyle = '#007aff';
    drawCtx.lineWidth = 1.5;
    drawCtx.setLineDash([5, 3]);
    drawCtx.strokeRect(sx1 - 4, sy1 - 4, (sx2 - sx1) + 8, (sy2 - sy1) + 8);

    // Draw little handles at the corners
    drawCtx.fillStyle = '#ffffff';
    drawCtx.strokeStyle = '#007aff';
    drawCtx.setLineDash([]);
    drawCtx.lineWidth = 1.5;
    const handleSize = 6;
    const pts = [
      { x: sx1 - 4, y: sy1 - 4 },
      { x: sx2 + 4, y: sy1 - 4 },
      { x: sx1 - 4, y: sy2 + 4 },
      { x: sx2 + 4, y: sy2 + 4 }
    ];
    pts.forEach(pt => {
      drawCtx.beginPath();
      drawCtx.rect(pt.x - handleSize/2, pt.y - handleSize/2, handleSize, handleSize);
      drawCtx.fill();
      drawCtx.stroke();
    });

    drawCtx.restore();
  }

  function getResizeHitHandle(mousePos, elem) {
    if (!elem) return null;
    const hitTolerance = 8;
    const layout = getImageLayout();
    const offsetX = layout.ix;
    const offsetY = layout.iy;

    const mx = mousePos.x * bgImageScale + offsetX;
    const my = mousePos.y * bgImageScale + offsetY;

    if (elem.type === 'arrow' || elem.type === 'line') {
      const sx1 = elem.x1 * bgImageScale + offsetX;
      const sy1 = elem.y1 * bgImageScale + offsetY;
      const sx2 = elem.x2 * bgImageScale + offsetX;
      const sy2 = elem.y2 * bgImageScale + offsetY;

      if (Math.hypot(mx - sx1, my - sy1) < hitTolerance) return 'start';
      if (Math.hypot(mx - sx2, my - sy2) < hitTolerance) return 'end';
    } else if (elem.type !== 'step') {
      let x1, y1, x2, y2;
      if (elem.type === 'text') {
        const w = elem.width || 100;
        const h = elem.height || 20;
        x1 = elem.x1;
        y1 = elem.y1;
        x2 = elem.x1 + w;
        y2 = elem.y1 + h;
      } else {
        x1 = Math.min(elem.x1, elem.x2);
        y1 = Math.min(elem.y1, elem.y2);
        x2 = Math.max(elem.x1, elem.x2);
        y2 = Math.max(elem.y1, elem.y2);
      }

      const sx1 = x1 * bgImageScale + offsetX;
      const sy1 = y1 * bgImageScale + offsetY;
      const sx2 = x2 * bgImageScale + offsetX;
      const sy2 = y2 * bgImageScale + offsetY;

      if (Math.hypot(mx - sx1, my - sy1) < hitTolerance) return 'tl';
      if (Math.hypot(mx - sx2, my - sy1) < hitTolerance) return 'tr';
      if (Math.hypot(mx - sx1, my - sy2) < hitTolerance) return 'bl';
      if (Math.hypot(mx - sx2, my - sy2) < hitTolerance) return 'br';
    }
    return null;
  }

  function openTextEditor(elem, isNew = false) {
    if (activeTextEditor) {
      activeTextEditor.close();
    }

    const originalVal = {
      text: elem.text,
      color: elem.color,
      bold: elem.bold,
      italic: elem.italic,
      underline: elem.underline,
      fontSize: elem.fontSize,
      fontFamily: elem.fontFamily,
      width: elem.width,
      height: elem.height,
      x1: elem.x1,
      y1: elem.y1
    };

    // Ensure defaults
    if (elem.bold === undefined) elem.bold = true;
    if (elem.italic === undefined) elem.italic = false;
    if (elem.underline === undefined) elem.underline = false;
    if (!elem.fontSize) elem.fontSize = 24;
    if (!elem.fontFamily) elem.fontFamily = '-apple-system, sans-serif';
    if (!elem.color) elem.color = color;

    // Create container
    const editorDiv = document.createElement('div');
    editorDiv.className = 'floating-text-editor';

    // Position container
    const layout = getImageLayout();
    
    // Scale coords relative to canvas container (display space)
    const canvasX = elem.x1 * bgImageScale + layout.ix;
    const canvasY = elem.y1 * bgImageScale + layout.iy;

    const left = canvasX * zoomLevel;
    const top = canvasY * zoomLevel;

    editorDiv.style.left = left + 'px';
    editorDiv.style.top = top + 'px';

    editorDiv.innerHTML = `
      <div class="text-editor-popover">
        <button class="te-btn te-bold-btn ${elem.bold ? 'active' : ''}" title="Bold (Cmd+B)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
        </button>
        <button class="te-btn te-italic-btn ${elem.italic ? 'active' : ''}" title="Italic (Cmd+I)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
        </button>
        <button class="te-btn te-underline-btn ${elem.underline ? 'active' : ''}" title="Underline (Cmd+U)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 3v7a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3"/><line x1="4" y1="21" x2="20" y2="21"/></svg>
        </button>
        <div class="te-divider"></div>
        <select class="te-select te-size-select" title="Font Size">
          <option value="14" ${elem.fontSize === 14 ? 'selected' : ''}>14px</option>
          <option value="18" ${elem.fontSize === 18 ? 'selected' : ''}>18px</option>
          <option value="24" ${elem.fontSize === 24 ? 'selected' : ''}>24px</option>
          <option value="36" ${elem.fontSize === 36 ? 'selected' : ''}>36px</option>
          <option value="48" ${elem.fontSize === 48 ? 'selected' : ''}>48px</option>
          <option value="64" ${elem.fontSize === 64 ? 'selected' : ''}>64px</option>
        </select>
      </div>
      <div class="te-textarea-container">
        <textarea class="te-textarea" placeholder="Type here...">${elem.text || ''}</textarea>
      </div>
    `;

    const canvasContainer = document.getElementById('canvas-container');
    if (canvasContainer) {
      canvasContainer.appendChild(editorDiv);
    } else {
      document.body.appendChild(editorDiv);
    }

    const editorControl = {
      element: elem,
      close: () => cancel()
    };
    activeTextEditor = editorControl;

    const boldBtn = editorDiv.querySelector('.te-bold-btn');
    const italicBtn = editorDiv.querySelector('.te-italic-btn');
    const underlineBtn = editorDiv.querySelector('.te-underline-btn');
    const sizeSelect = editorDiv.querySelector('.te-size-select');
    const textarea = editorDiv.querySelector('.te-textarea');

    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);

    function updateTextareaStyles() {
      const scaleSize = elem.fontSize * bgImageScale;
      textarea.style.color = elem.color;
      textarea.style.fontWeight = elem.bold ? 'bold' : 'normal';
      textarea.style.fontStyle = elem.italic ? 'italic' : 'normal';
      textarea.style.textDecoration = elem.underline ? 'underline' : 'none';
      textarea.style.fontFamily = elem.fontFamily;
      textarea.style.fontSize = scaleSize + 'px';
      autoGrow();
    }

    function autoGrow() {
      textarea.style.height = 'auto';
      textarea.style.height = textarea.scrollHeight + 'px';
      textarea.style.width = 'auto';
      textarea.style.width = Math.max(150, textarea.scrollWidth + 10) + 'px';
    }

    updateTextareaStyles();

    function triggerRender() {
      const dims = measureTextDims(elem.text, elem.fontSize, elem.fontFamily, elem.bold, elem.italic);
      elem.width = dims.width;
      elem.height = dims.height;
      render();
    }

    render();

    // Prevent buttons from stealing focus from textarea on click
    boldBtn.addEventListener('mousedown', (e) => e.preventDefault());
    italicBtn.addEventListener('mousedown', (e) => e.preventDefault());
    underlineBtn.addEventListener('mousedown', (e) => e.preventDefault());

    boldBtn.addEventListener('click', () => {
      elem.bold = !elem.bold;
      boldBtn.classList.toggle('active', elem.bold);
      updateTextareaStyles();
      triggerRender();
      textarea.focus();
    });

    italicBtn.addEventListener('click', () => {
      elem.italic = !elem.italic;
      italicBtn.classList.toggle('active', elem.italic);
      updateTextareaStyles();
      triggerRender();
      textarea.focus();
    });

    underlineBtn.addEventListener('click', () => {
      elem.underline = !elem.underline;
      underlineBtn.classList.toggle('active', elem.underline);
      updateTextareaStyles();
      triggerRender();
      textarea.focus();
    });

    sizeSelect.addEventListener('change', (e) => {
      elem.fontSize = parseInt(e.target.value, 10);
      updateTextareaStyles();
      triggerRender();
      textarea.focus();
    });

    textarea.addEventListener('input', () => {
      elem.text = textarea.value;
      autoGrow();
      triggerRender();
    });

    function finish() {
      if ((elem.text || '').trim() === '') {
        if (!isNew) {
          elements = elements.filter(el => el !== elem);
        }
      } else {
        if (isNew) {
          elements.push(elem);
        }
        setTool('select');
        activeElement = elem;
        saveState();
      }
      closeEditor();
      render();
    }

    function cancel() {
      if (!isNew) {
        Object.assign(elem, originalVal);
      }
      setTool('select');
      closeEditor();
      render();
    }

    function closeEditor() {
      if (editorDiv.parentNode) {
        editorDiv.parentNode.removeChild(editorDiv);
      }
      if (activeTextEditor === editorControl) {
        activeTextEditor = null;
      }
      document.removeEventListener('mousedown', checkClickOutside, true);
    }


    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        finish();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });

    function checkClickOutside(e) {
      if (editorDiv.contains(e.target)) {
        return;
      }
      finish();
    }

    setTimeout(() => {
      document.addEventListener('mousedown', checkClickOutside, true);
    }, 100);

  }

  // Force-close native color pickers when clicking outside them (sidebar gradient pickers)
  document.addEventListener('mousedown', (e) => {
    const pickers = [
      document.getElementById('bg-color-1'),
      document.getElementById('bg-color-2')
    ];
    pickers.forEach(picker => {
      if (picker) {
        const wrapper = picker.closest('.custom-color-picker');
        const clickedInside = picker.contains(e.target) || (wrapper && wrapper.contains(e.target));
        if (!clickedInside) {
          picker.disabled = true;
          setTimeout(() => {
            picker.disabled = false;
          }, 50);
        }
      }
    });
  }, true);

  // Toggle Sidebar UI implementation
  function toggleSidebar() {
    if (!sidebar || !btnToggleSidebar) return;
    const isCollapsed = sidebar.classList.toggle('collapsed');
    if (isCollapsed) {
      btnToggleSidebar.classList.remove('active');
    } else {
      btnToggleSidebar.classList.add('active');
    }
    
    // Smooth layout adjustment: recalculate canvas scale/fit Zoom after transition completes
    setTimeout(() => {
      zoomToFit();
      render();
    }, 310);
  }

  if (btnToggleSidebar) {
    btnToggleSidebar.addEventListener('click', toggleSidebar);
  }

  // Sidebar Accordion Collapsible Panels Toggle Interactivity
  const accordions = document.querySelectorAll('.accordion');
  accordions.forEach(acc => {
    const header = acc.querySelector('.accordion-header');
    if (header) {
      header.addEventListener('click', () => {
        acc.classList.toggle('open');
      });
    }
  });

  // --- DRAG & DROP FILE IMPORT ENGINE ---
  const dragDropOverlay = document.getElementById('drag-drop-overlay');
  
  if (workspace && dragDropOverlay) {
    let dragCounter = 0;

    workspace.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dragDropOverlay.style.display = 'flex';
    });

    workspace.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    workspace.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        dragDropOverlay.style.display = 'none';
      }
    });

    workspace.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dragDropOverlay.style.display = 'none';

      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        const file = files[0];
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const dataUrl = event.target.result;
            if (!baseImage) {
              loadImage(dataUrl);
            } else {
              pendingImportDataUrl = dataUrl;
              const modal = document.getElementById('import-modal');
              if (modal) {
                modal.style.display = 'flex';
              }
            }
          };
          reader.readAsDataURL(file);
        } else {
          showToast('Only image files are supported!');
        }
      }
    });
  }

  // Initial history buttons update
  updateHistoryButtons();
});
