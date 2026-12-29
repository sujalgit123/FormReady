# FormReady
Resize,.compress images and signatures making image to pdf etc..

A mobile-first, client-side tool for preparing image attachments for online forms. No login, upload server, tracking, paid APIs or backend. Uses Canvas to fit images to dimensions, encode JPG/PNG/WebP and search for a maximum file size; creates a simple PDF with one JPEG per page.

- Custom sizes and target KB limits, image crop or white padding, optional dimension reduction, real before/after result, drag and drop and sample image.
- Images-to-PDF with portrait A4 or letter, page ordering and quality controls.
- The tool is independent, not an official government portal. Dimensions and size limits are user-entered; it reports if a maximum cannot be met.
- Files stay in browser memory. Refresh to clear.
- Serve the repository root with a static web server, or publish `main` / `(root)` with GitHub Pages. No build step.
- Illustrated sample portrait is original and fictional. Built by Sujal Kumar Bera.

## Expanded toolkit (v3)
- JSON presets and example requirements in `data/presets.json`; preference settings stored as JSON in browser localStorage. There is no writable shared JSON database; the static site never saves private files server-side.
- Passport photo crop, zoom and vertical alignment; optional edge-connected background whitening for plain backgrounds, not AI segmentation; A4 print sheet.
- Signature drawing or uploaded signature cleanup, margin trimming, adjustable ink threshold.
- PDF merge, extract a custom page range, rotate selected pages using PDF-LIB 1.17.1, loaded on demand from its version-pinned CDN (requires internet). No document bytes sent to the CDN.
- Batch compression with independent downloads and ZIP, image conversion, configurable file validation, camera capture on supported mobile browsers.
- Use the actual form requirements; examples are not official standards. Check every output.
