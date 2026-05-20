<p align="center">
  <img src="gabbyScreenshot-logo.png" alt="Gabby Logo" width="128" style="border-radius: 28px;" />
</p>

# Gabby: Full Page Screenshot & Screen recorder


Gabby is a lightweight Chrome extension for full page screenshots, screen recording, image annotation, and offline text extraction. It runs 100 percent locally in your browser, requiring no accounts, no server uploads, and no external tracking.

Whether you need to capture full webpages, record video clips, redact sensitive details, or copy text from images, Gabby handles everything securely on your device.

## Core Features

* Full page screenshots: Scroll stitches entire webpages into single high resolution captures.
* Sticky navigation hiding: Automatically removes overlapping fixed headers during capture scrolls to keep the screenshot output clean.
* Area selection: Click and drag to capture custom columns or rectangular page elements with smooth GPU accelerated selector overlays.
* High definition screen recorder: Captures browser tabs, application windows, or your full desktop screen with audio toggle inputs.
* Offline OCR extractor: Copies unselectable text from screenshots and PDF files locally using secure offscreen documents.
* Premium mockups and backgrounds: Frames screenshots inside custom gradient backdrops, frosted glass borders, and browser frame mockups that display the source tab hostname.
* Vector annotation suite: Adds arrows, boxes, text layers, and custom ordered numeric badges for bug reports and tutorials.
* Data masking: Redacts passwords and sensitive personal information with Gaussian blur or pixelation filters.
* Edge hugging widget: Compact floating drawer that hugs your screen border for quick capture triggers.

## Performance and Resource Management

Gabby is built to run smoothly on low specification computers:
* Memory reclamation: Heavy background modules (like the offline text extractor engine) automatically close after 30 seconds of inactivity to free up system RAM.
* Crash protection: Canvas stitching height is capped at 32k pixels to prevent browser memory tab crashes on infinite scroll pages.
* Passive rendering: Drag selections and positioning adjustments utilize CSS transform composition to avoid layout thrashing and paint stuttering.

## Local and Private

* All data is processed directly inside your browser.
* No data is sent to external web servers or database systems.
* Works fully offline without internet connections.
* No accounts, tracking scripts, or telemetry frameworks are embedded.

## Installation

To load Gabby as a developer extension:

1. Clone or download this repository to your local computer.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Toggle the Developer mode switch in the top right corner.
4. Click the Load unpacked button in the top left corner.
5. Select the extension directory containing `manifest.json`.

## License

This project is licensed under the MIT License. See the LICENSE file for details.
