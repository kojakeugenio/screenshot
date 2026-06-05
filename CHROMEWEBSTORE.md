# Chrome Web Store Listing — Gabby: Full Page Screenshot & Screen Recorder

> Last Updated: 2026-05-22

## Store Listing

**Extension Name** [REQUIRED]
```text
Gabby: Full Page Screenshot & Screen Recorder
```

**Short Description** [REQUIRED]
```text
Take full page screenshots, capture selected areas, record your screen, and annotate captures. All stored 100% locally.
```

**Detailed Description** [REQUIRED]
```text
Gabby is a lightweight Chrome extension for full page screenshots, screen recording, and image annotation. Gabby runs 100 percent locally in your browser. It requires no accounts, no uploads, and no external servers. 

Whether you need to capture a full webpage, record a video tutorial, or annotate screenshots with arrows and blur tools, Gabby provides a clean experience without using heavy system resources.

---

What makes Gabby unique:

1. Edge hugging floating drawer widget
   * Features a compact glassmorphic floating UI that snaps directly to your screen edge.
   * Hover sensitive slide out drawer: Hover to slide out, click to capture, or drag to reposition. It stays completely out of the way when you do not need it.
   
2. Memory safe crash proof engine
   * Optimized to run smoothly on low specification computers.
   * Smart canvas ceiling capped at 32k pixels prevents browser crashes on infinite scroll websites.

3. Local and private
   * All processing happens directly on your device. No capture data ever leaves your computer. No account is required and it works fully offline.

---

Key Features:

1. Full page screenshots and capture modes
   * Full page capture: Automatically scrolls down the entire webpage to compile a single continuous screenshot.
   * Sticky header removal: Automatically hides repeating navigation bars during scrolling to keep the final capture clean.
   * Area capture: Click and drag to capture a specific section with smooth GPU accelerated selection.
   * Scrolling capture: Crop a custom column width, then let the extension scroll and stitch it automatically.
   * Delay timer: 3 to 10 second countdown to capture dropdown menus and hover states.

2. High definition screen recorder
   * Record your browser tab, specific application window, or the entire desktop.
   * Preparation panel: Toggle system or microphone audio inputs before starting the recording.
   * Clean video files saved directly to your local downloads folder.

3. Image editor and annotations
   * Quick access overlay: Instantly copy, download, pin, or edit captures immediately after taking them.
   * Standard drawing tools: Draw clean lines, arrows, rectangles, circles, and freehand brushstrokes.
   * Numeric step badges: Place numbered guide steps (1, 2, 3) to create quick tutorials and bug reports.
   * Blur and redact: Apply professional Gaussian blur or pixelation filters to hide passwords and personal details.

4. Gradients and browser frames
   * Gradient backgrounds: Select from beautiful presets or customize colors and angles.
   * Responsive browser mockup frame: Wraps your screenshot in a clean window mockup that displays the actual domain address of the page captured.
   * Adjust layout parameters: Customize canvas padding, corner radius, drop shadow blur, and grid patterns.
   * Standard aspect ratios: Fit captures to square, widescreen, or classic dimensions for quick sharing.

---

Use Cases:

* QA testers reporting bugs with highlighted step badges and blurred credentials.
* Designers sharing clean web browser frame mockups with custom gradient padding.
* Students capturing online lecture materials.
```

**Category** [REQUIRED]
```text
Productivity > Workflow
```

**Single Purpose** [REQUIRED]
```text
Takes full page and selected area screenshots, records screen videos, and provides local image annotation tools.
```

**Primary Language** [REQUIRED]
```text
English
```


## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Allows the extension to capture and query dimensions of the current tab only when explicitly clicked/invoked by the user. |
| `scripting` | permissions | Required to inject the scrolling and element-hiding scripts onto the active page to assemble seamless full-page screenshots. |
| `downloads` | permissions | Required to download the generated screenshot images and recorded MP4/WebM video files directly to the user's local Downloads folder. |
| `clipboardWrite` | permissions | Allows users to copy captured screenshots and annotated images directly to their system clipboard for instant sharing. |
| `storage` | permissions | Used to save user preferences, such as custom drawing tool colors, default timer settings, and floating widget layouts. |
| `notifications` | permissions | Displays local browser alerts to confirm successful copy-to-clipboard actions and screen recording completions. |
| `unlimitedStorage` | permissions | Prevents browser storage write failures when generating or temporarily caching large, high-resolution screenshot canvas data locally. |
| `<all_urls>` | host_permissions | Required to run content scripts on any webpage the user chooses to capture, scroll, or record. Used to display the slide-out drawer widget and handle smooth auto-scrolling. |


## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

*No user data is collected, stored, or transmitted off-device.*

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes


## Privacy Policy (Gist Content)

**Privacy Policy URL**: *[Create a GitHub Gist with the content below and paste the link here]*

```markdown
# Privacy Policy for Gabby: Full Page Screenshot & Screen Recorder

Last updated: 2026-05-22

Gabby is committed to protecting your privacy. This privacy policy explains how our Chrome Extension handles user data.

## 1. 100% Local Processing & Privacy by Design
Gabby runs entirely in your web browser. 
- All screenshots, area captures, and screen recordings are processed locally on your machine.
- We do not use any external cloud servers, databases, or third-party APIs.
- Your captured media and recordings never leave your device unless you explicitly choose to share or download them.

## 2. No Data Collection or Transmission
We believe in absolute data privacy.
- **No Analytics/Telemetry**: Gabby does not collect any diagnostic, usage statistics, or telemetry data.
- **No Personal Information**: We do not collect your name, email address, IP address, web browsing history, or any other personally identifiable information.
- **No User Accounts**: You do not need to register, log in, or create an account to use any of Gabby's features.

## 3. How Permissions Are Used
Gabby requires certain browser permissions to function. Here is how they are used:
- **`activeTab`**: Allows Gabby to capture the currently active tab when you trigger a screenshot.
- **`scripting`**: Used to inject scrolling utilities onto the webpage for full-page stitching.
- **`downloads`**: Allows saving your captured screenshots and screen recordings directly to your local Downloads folder.
- **`clipboardWrite`**: Allows you to copy captured screenshots or annotated images to your system clipboard.
- **`storage`**: Used solely to store your local settings and preferences (e.g., custom colors, default timer duration, widget position).
- **`notifications`**: Displays a local browser notification to confirm actions like "copied to clipboard" or "recording saved".
- **`unlimitedStorage`**: Allows the browser to allocate enough local memory to handle high-resolution image stitching without crashing.
- **`<all_urls>`**: Allows Gabby's floating widget to be loaded and run on webpages you visit so you can trigger captures on demand.

## 4. Third-Party Services & Links
Gabby does not integrate with any third-party services, APIs, advertising networks, or tracking services.

## 5. Contact Information
If you have any questions or concerns regarding this privacy policy or Gabby's data practices, please contact us via email at: support@gabbyextension.local (or your support contact).
```


## Distribution

**Visibility**: Public
**Pricing**: Free
