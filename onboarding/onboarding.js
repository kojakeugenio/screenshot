document.addEventListener('DOMContentLoaded', () => {
  const slides = document.querySelectorAll('.slide');
  const dots = document.querySelectorAll('.dot');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const progressFill = document.getElementById('progress-fill');
  
  const widgetEnableToggle = document.getElementById('onboarding-widget-enable');
  const widgetSideRow = document.getElementById('widget-side-row');
  const sideButtons = document.querySelectorAll('.side-btn');
  const previewFrame = document.querySelector('.preview-browser-frame');
  
  let currentSlide = 0;
  const totalSlides = slides.length;
  
  // Set default preview side
  let selectedSide = 'right';
  previewFrame.setAttribute('data-side', selectedSide);
  
  // Initialize values from storage
  chrome.storage.local.get(['floatingUiEnabled', 'floatingUiPosition'], (result) => {
    if (result.floatingUiEnabled !== undefined) {
      widgetEnableToggle.checked = result.floatingUiEnabled;
      toggleSideRow(result.floatingUiEnabled);
    }
    
    if (result.floatingUiPosition) {
      selectedSide = result.floatingUiPosition.side || 'right';
      previewFrame.setAttribute('data-side', selectedSide);
      
      sideButtons.forEach(btn => {
        if (btn.getAttribute('data-side') === selectedSide) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
    }
  });

  // Slider controls
  function updateSlider() {
    slides.forEach((slide, idx) => {
      slide.classList.remove('active', 'exit');
      if (idx === currentSlide) {
        slide.classList.add('active');
      } else if (idx < currentSlide) {
        slide.classList.add('exit');
      }
    });

    // Update dots
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === currentSlide);
    });

    // Update progress bar fill
    const progressPercent = ((currentSlide + 1) / totalSlides) * 100;
    progressFill.style.width = `${progressPercent}%`;

    // Enable/disable buttons
    btnPrev.disabled = currentSlide === 0;
    
    if (currentSlide === totalSlides - 1) {
      btnNext.innerText = 'Get Started';
      btnNext.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      btnNext.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)';
    } else {
      btnNext.innerText = 'Next';
      btnNext.style.background = '';
      btnNext.style.boxShadow = '';
    }
  }

  btnNext.addEventListener('click', () => {
    if (currentSlide < totalSlides - 1) {
      currentSlide++;
      updateSlider();
    } else {
      // Completed! Close onboarding tab.
      chrome.tabs.getCurrent((tab) => {
        if (tab && tab.id) {
          chrome.tabs.remove(tab.id);
        } else {
          window.close();
        }
      });
    }
  });

  btnPrev.addEventListener('click', () => {
    if (currentSlide > 0) {
      currentSlide--;
      updateSlider();
    }
  });

  // Clickable indicator dots
  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      currentSlide = index;
      updateSlider();
    });
  });

  // Quick settings: Toggle widget
  widgetEnableToggle.addEventListener('change', (e) => {
    const isEnabled = e.target.checked;
    chrome.storage.local.set({ floatingUiEnabled: isEnabled });
    toggleSideRow(isEnabled);
  });

  function toggleSideRow(visible) {
    if (visible) {
      widgetSideRow.style.opacity = '1';
      widgetSideRow.style.pointerEvents = 'auto';
    } else {
      widgetSideRow.style.opacity = '0.4';
      widgetSideRow.style.pointerEvents = 'none';
    }
  }

  // Quick settings: Widget side picker
  sideButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      sideButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const side = btn.getAttribute('data-side');
      selectedSide = side;
      previewFrame.setAttribute('data-side', side);
      
      // Save formatted position to local storage matching content.js layout
      let pos = { side: side };
      if (side === 'left' || side === 'right') {
        pos.topPercent = 50;
      } else if (side === 'top' || side === 'bottom') {
        pos.leftPercent = 50;
      }
      
      chrome.storage.local.set({ floatingUiPosition: pos });
    });
  });
});
