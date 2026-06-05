<p align="center">
  <img src="gabbyScreenshot-logo.png" alt="Gabby Logo" width="128" style="border-radius: 28px;" />
</p>

# Gabby: Full Page Screenshot & Screen Recorder

Gabby is a lightweight Chrome extension that takes full page screenshots, records screens, and annotates images. The extension runs entirely in your browser. It does not require accounts, server uploads, or tracking scripts.

You can capture full webpages, record video clips, and redact sensitive details securely on your device.

## Core Features

* **Full page screenshots**: Scroll stitches entire webpages into single high resolution captures.
* **Sticky navigation hiding**: Automatically removes overlapping fixed headers during capture scrolls to keep the screenshot clean.
* **Area selection**: Click and drag to capture custom columns or rectangular elements with GPU accelerated selector overlays.
* **High definition screen recorder**: Captures browser tabs, application windows, or your full desktop screen with audio toggles.
* **Mockups and backgrounds**: Frames screenshots inside gradient backdrops, frosted glass borders, and browser mockups that display the source tab hostname.
* **Vector annotation suite**: Adds arrows, boxes, text layers, and custom ordered numeric badges for bug reports and tutorials.
* **Data masking**: Redacts passwords and sensitive personal information with Gaussian blur or pixelation filters.
* **Edge hugging widget**: Floating drawer that sits on your screen border for quick capture triggers.

## Performance and Resource Management

Gabby runs smoothly on low specification computers:
* **Crash protection**: Canvas stitching height is capped at 32k pixels to prevent browser memory crashes on infinite scroll pages.
* **Passive rendering**: Drag selections and positioning adjustments use CSS transform properties to avoid layout thrashing and paint stutter.

## Local and Private

* All data is processed directly inside your browser.
* No data is sent to external web servers or database systems.
* Works fully offline without internet connections.
* No accounts, tracking scripts, or telemetry frameworks are embedded.

## Installation

To load Gabby as a developer extension:

1. Clone or download this repository to your local computer.
2. Open Google Chrome and go to `chrome://extensions/`.
3. Toggle the Developer mode switch in the top right corner.
4. Click the Load unpacked button in the top left corner.
5. Select the extension directory that contains the `manifest.json` file.

## License

This project is licensed under the MIT License.

```
MIT License

Copyright (c) 2026 Jumar "Kojak" Eugenio

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

