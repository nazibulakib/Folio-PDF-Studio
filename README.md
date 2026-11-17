# Folio — Modern PDF & Image Studio (Web + Android)

A modern, privacy-first PDF and Image Studio designed with the **Claude AI** color palette and editorial aesthetic:
- **Warm Parchment Light Mode**: `#FAF9F5` background, `#F3F1EA` sidebar, `#141413` deep charcoal ink, `#D97757` terracotta accents.
- **Warm Charcoal Dark Mode**: `#191918` background, `#262624` cards, `#ECEAE3` warm ivory text, `#D97757` terracotta accents.
- **Editorial Typography**: `Newsreader` serif headers paired with `Plus Jakarta Sans` UI controls and `JetBrains Mono` metrics.

## Core Capabilities (9 Production Tools)
1. **Merge PDFs (`merge`)**: Combine multiple PDF documents, drag-and-drop to reorder sequence, inspect page counts, and export as a single clean PDF.
2. **Split & Extract PDF (`split`)**: Visual thumbnail grid for every page; click individual pages or enter custom page ranges (`1-3, 5, 8-10`) to export as a single extracted PDF or separate PDFs bundled in a `.zip` archive.
3. **Organize, Rotate & Delete Pages (`organize`)**: Responsive visual thumbnail grid; 90° clockwise/counter-clockwise rotation per page, selective page deletion/restoration, and sequence reordering.
4. **PDF to High-Res Images (`pdf2img`)**: Convert PDF pages to 150 DPI or 300 DPI high-resolution `JPEG` or `PNG` images, packaged into a single downloaded `.zip` archive.
5. **Compress PDF (`compress`)**: Choose between **Light & Lossless** (strips metadata bloat and packs PDF object streams while keeping 100% vector text), **Balanced Studio** (150 DPI smart surface optimization), or **Maximum Shrink** (105 DPI). Automatically prevents file inflation on pure-text PDFs.
6. **Any Image Format to PDF (`img2pdf`)**: Convert `PNG`, `JPEG`, `WebP`, `SVG`, `GIF`, `BMP`, `AVIF`, `ICO`, and `TIFF` images to PDF with custom page sizes (`A4`, `US Letter`, or `Fit to Original Image`), orientation (`Auto`, `Portrait`, `Landscape`), page margins, and 90° rotation controls.
7. **Page Numbers & Watermark Studio (`stamp`)**:
   - **Page Numbers**: Dynamic `Page X of Y`, `X / Y`, or `X` numbering stamped at 6 positions (Top/Bottom, Left/Center/Right) with configurable margins and starting page.
   - **Watermark Studio**: Custom diagonal (45°) or horizontal overlay text (e.g., `CONFIDENTIAL`, `DRAFT`) with configurable opacity (15%–60%), font size, and color tone.
8. **Protect & Privacy Studio (`security`)**:
   - **Protect PDF**: The Android app provides 256-bit AES encryption with an open password and printing/copying permissions. Browser encryption is unavailable.
   - **Metadata Sanitizer**: Inspect and clear standard Title, Author, Subject, Keywords, Creator, Producer, and timestamp fields.
9. **Office to PDF (`office2pdf`)**: Extract supported text and spreadsheet content from DOCX, XLSX, PPTX, CSV, TSV, TXT, and Markdown files into a rebuilt PDF layout.

## 1. Running the Web Application (`web/`)

The Web Application in `web/` is 100% client-side and works immediately in any desktop or Android mobile browser.

### Quick Start
Open `web/index.html` directly in your browser, or serve it locally:
```bash
cd web
python3 -m http.server 8080
```

### Installing on Android as a Standalone App (PWA)
When opened in Chrome on Android, tap **Menu → Install App / Add to Home Screen** to install Folio with its custom terracotta icon and offline service worker.

## 2. Running & Building the Native Android App (`flutter_app/`)

The `flutter_app/` directory contains the complete Flutter project targeting **Android**, **iOS**, and **Web** with the same warm parchment and terracotta color system and all nine PDF tools.

### Commands
```bash
cd flutter_app

# Initialize platform folders (android/, web/) if not yet generated:
flutter create . --platforms=android,web

# Fetch dependencies:
flutter pub get

# Run on a connected Android device or emulator:
flutter run -d android

# Build a release Android APK:
flutter build apk --release
```
Your release APK will be output to `flutter_app/build/app/outputs/flutter-apk/app-release.apk`.
