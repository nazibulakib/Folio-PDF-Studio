import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:image/image.dart' as img;
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';
import 'package:syncfusion_flutter_pdf/pdf.dart' as sf;

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const FolioPdfApp());
}

/// Claude AI Inspired Color Palette (Warm Parchment Light & Charcoal Dark)
class ClaudeColors {
  // Light Mode
  static const Color lightBgPrimary = Color(0xFFFAF9F5);
  static const Color lightBgSecondary = Color(0xFFF3F1EA);
  static const Color lightSurface = Color(0xFFFFFFFF);
  static const Color lightElevated = Color(0xFFF7F5EE);
  static const Color lightBorder = Color(0xFFE6E3D8);
  static const Color lightTextPrimary = Color(0xFF141413);
  static const Color lightTextSecondary = Color(0xFF5C5B56);

  // Dark Mode
  static const Color darkBgPrimary = Color(0xFF191918);
  static const Color darkBgSecondary = Color(0xFF21211F);
  static const Color darkSurface = Color(0xFF262624);
  static const Color darkElevated = Color(0xFF2E2E2B);
  static const Color darkBorder = Color(0xFF373632);
  static const Color darkTextPrimary = Color(0xFFECEAE3);
  static const Color darkTextSecondary = Color(0xFFA8A59C);

  // Signature Terracotta Accent
  static const Color terracotta = Color(0xFFD97757);
  static const Color terracottaSoft = Color(0x22D97757);
  static const Color sageGreen = Color(0xFF276749);
}

class FolioPdfApp extends StatefulWidget {
  const FolioPdfApp({super.key});

  @override
  State<FolioPdfApp> createState() => _FolioPdfAppState();
}

class _FolioPdfAppState extends State<FolioPdfApp> {
  ThemeMode _themeMode = ThemeMode.light;

  void _toggleTheme() {
    setState(() {
      _themeMode =
          _themeMode == ThemeMode.light ? ThemeMode.dark : ThemeMode.light;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Folio — PDF & Image Studio',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: _buildTheme(Brightness.light),
      darkTheme: _buildTheme(Brightness.dark),
      home: FolioHomeScreen(
        themeMode: _themeMode,
        onToggleTheme: _toggleTheme,
      ),
    );
  }

  ThemeData _buildTheme(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final bg = isDark ? ClaudeColors.darkBgPrimary : ClaudeColors.lightBgPrimary;
    final surface =
        isDark ? ClaudeColors.darkSurface : ClaudeColors.lightSurface;
    final textPrimary =
        isDark ? ClaudeColors.darkTextPrimary : ClaudeColors.lightTextPrimary;
    final textSecondary = isDark
        ? ClaudeColors.darkTextSecondary
        : ClaudeColors.lightTextSecondary;
    final border = isDark ? ClaudeColors.darkBorder : ClaudeColors.lightBorder;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: bg,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: ClaudeColors.terracotta,
        onPrimary: const Color(0xFFFAF9F5),
        secondary: ClaudeColors.terracotta,
        onSecondary: const Color(0xFFFAF9F5),
        error: Colors.redAccent,
        onError: Colors.white,
        surface: surface,
        onSurface: textPrimary,
      ),
      textTheme: GoogleFonts.plusJakartaSansTextTheme().apply(
        bodyColor: textPrimary,
        displayColor: textPrimary,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: border),
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: textPrimary,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: GoogleFonts.newsreader(
          fontSize: 24,
          fontWeight: FontWeight.w600,
          color: textPrimary,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor:
            isDark ? ClaudeColors.darkBgSecondary : ClaudeColors.lightBgSecondary,
        indicatorColor: ClaudeColors.terracottaSoft,
        labelTextStyle: WidgetStateProperty.all(
          GoogleFonts.plusJakartaSans(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: textSecondary,
          ),
        ),
      ),
    );
  }
}

class SelectedDocFile {
  final String name;
  final int size;
  final Uint8List bytes;
  final int pageCount;

  SelectedDocFile({
    required this.name,
    required this.size,
    required this.bytes,
    this.pageCount = 1,
  });
}

class FolioHomeScreen extends StatefulWidget {
  final ThemeMode themeMode;
  final VoidCallback onToggleTheme;

  const FolioHomeScreen({
    super.key,
    required this.themeMode,
    required this.onToggleTheme,
  });

  @override
  State<FolioHomeScreen> createState() => _FolioHomeScreenState();
}

class _FolioHomeScreenState extends State<FolioHomeScreen> {
  int _selectedIndex = 0;
  bool _isProcessing = false;

  // Tool 1: Merge State
  final List<SelectedDocFile> _mergeFiles = [];

  // Tool 2: Split State
  SelectedDocFile? _splitFile;
  final TextEditingController _splitRangeController =
      TextEditingController(text: '1');
  bool _splitIntoSeparateFiles = false;

  // Tool 3: Compress State
  SelectedDocFile? _compressFile;
  String _compressPreset = 'balanced'; // 'lossless' | 'balanced' | 'extreme'
  int? _compressedSize;

  // Tool 4: Images to PDF State
  final List<SelectedDocFile> _imageFiles = [];
  String _pageSize = 'a4'; // 'a4' | 'letter' | 'fit'
  double _pageMargin = 24.0;

  String _formatBytes(int bytes) {
    if (bytes <= 0) return '0 B';
    const suffixes = ['B', 'KB', 'MB', 'GB'];
    var i = 0;
    double size = bytes.toDouble();
    while (size >= 1024 && i < suffixes.length - 1) {
      size /= 1024;
      i++;
    }
    return '${size.toStringAsFixed(i > 0 ? 1 : 0)} ${suffixes[i]}';
  }

  void _showSnack(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        behavior: SnackBarBehavior.floating,
        backgroundColor: ClaudeColors.terracotta,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  Future<void> _saveAndSharePdf(Uint8List bytes, String filename) async {
    if (kIsWeb) {
      await Printing.sharePdf(bytes: bytes, filename: filename);
      return;
    }
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/$filename');
    await file.writeAsBytes(bytes, flush: true);
    await Share.shareXFiles(
      [XFile(file.path, mimeType: 'application/pdf')],
      subject: filename,
    );
  }

  // ==================== 1. MERGE PDFs ====================
  Future<void> _pickMergePdfs() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
      allowMultiple: true,
      withData: true,
    );
    if (result == null) return;

    for (final f in result.files) {
      final bytes = f.bytes ?? (f.path != null ? await File(f.path!).readAsBytes() : null);
      if (bytes != null) {
        int pages = 1;
        try {
          final doc = sf.PdfDocument(inputBytes: bytes);
          pages = doc.pages.count;
          doc.dispose();
        } catch (_) {}
        setState(() {
          _mergeFiles.add(
            SelectedDocFile(
              name: f.name,
              size: f.size,
              bytes: bytes,
              pageCount: pages,
            ),
          );
        });
      }
    }
  }

  Future<void> _executeMerge() async {
    if (_mergeFiles.isEmpty) {
      _showSnack('Select at least 1 PDF file to merge.');
      return;
    }
    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument outputDoc = sf.PdfDocument();
      outputDoc.pageSettings.margins.all = 0;

      for (final item in _mergeFiles) {
        final sf.PdfDocument src = sf.PdfDocument(inputBytes: item.bytes);
        for (int i = 0; i < src.pages.count; i++) {
          final template = src.pages[i].createTemplate();
          final page = outputDoc.pages.add();
          page.graphics.drawPdfTemplate(
            template,
            Offset.zero,
            Size(page.getClientSize().width, page.getClientSize().height),
          );
        }
        src.dispose();
      }

      final List<int> saved = await outputDoc.save();
      outputDoc.dispose();
      final outBytes = Uint8List.fromList(saved);
      await _saveAndSharePdf(outBytes, 'merged-folio.pdf');
      _showSnack('Merged ${_mergeFiles.length} PDFs (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Could not merge PDFs: $e');
    } finally {
      setState(() => _isProcessing = false);
    }
  }

  // ==================== 2. SPLIT PDF ====================
  Future<void> _pickSplitPdf() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
      withData: true,
    );
    if (result == null || result.files.isEmpty) return;
    final f = result.files.first;
    final bytes = f.bytes ?? (f.path != null ? await File(f.path!).readAsBytes() : null);
    if (bytes == null) return;

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _splitFile = SelectedDocFile(
        name: f.name,
        size: f.size,
        bytes: bytes,
        pageCount: pages,
      );
      _splitRangeController.text = pages > 1 ? '1-$pages' : '1';
    });
  }

  Set<int> _parseRanges(String input, int maxPage) {
    final Set<int> out = {};
    for (final part in input.split(',')) {
      final trimmed = part.trim();
      if (trimmed.isEmpty) continue;
      if (trimmed.contains('-')) {
        final bounds = trimmed.split('-');
        final start = int.tryParse(bounds[0].trim()) ?? 1;
        final end = int.tryParse(bounds[1].trim()) ?? maxPage;
        for (int p = start; p <= end; p++) {
          if (p >= 1 && p <= maxPage) out.add(p);
        }
      } else {
        final p = int.tryParse(trimmed);
        if (p != null && p >= 1 && p <= maxPage) out.add(p);
      }
    }
    return out;
  }

  Future<void> _executeSplit() async {
    if (_splitFile == null) return;
    final pages = _parseRanges(_splitRangeController.text, _splitFile!.pageCount).toList()
      ..sort();
    if (pages.isEmpty) {
      _showSnack('Enter a valid page range between 1 and ${_splitFile!.pageCount}.');
      return;
    }

    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument src = sf.PdfDocument(inputBytes: _splitFile!.bytes);
      final sf.PdfDocument outDoc = sf.PdfDocument();
      outDoc.pageSettings.margins.all = 0;

      for (final pNum in pages) {
        final template = src.pages[pNum - 1].createTemplate();
        final page = outDoc.pages.add();
        page.graphics.drawPdfTemplate(
          template,
          Offset.zero,
          Size(page.getClientSize().width, page.getClientSize().height),
        );
      }

      final saved = await outDoc.save();
      src.dispose();
      outDoc.dispose();

      final outBytes = Uint8List.fromList(saved);
      await _saveAndSharePdf(outBytes, 'extracted-pages.pdf');
      _showSnack('Extracted ${pages.length} page(s) (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Split failed: $e');
    } finally {
      setState(() => _isProcessing = false);
    }
  }

  // ==================== 3. COMPRESS PDF ====================
  Future<void> _pickCompressPdf() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
      withData: true,
    );
    if (result == null || result.files.isEmpty) return;
    final f = result.files.first;
    final bytes = f.bytes ?? (f.path != null ? await File(f.path!).readAsBytes() : null);
    if (bytes == null) return;

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _compressFile = SelectedDocFile(
        name: f.name,
        size: f.size,
        bytes: bytes,
        pageCount: pages,
      );
      _compressedSize = null;
    });
  }

  Future<void> _executeCompress() async {
    if (_compressFile == null) return;
    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument doc = sf.PdfDocument(inputBytes: _compressFile!.bytes);
      if (_compressPreset == 'lossless') {
        doc.compressionLevel = sf.PdfCompressionLevel.normal;
      } else if (_compressPreset == 'balanced') {
        doc.compressionLevel = sf.PdfCompressionLevel.aboveNormal;
      } else {
        doc.compressionLevel = sf.PdfCompressionLevel.best;
      }

      final List<int> saved = await doc.save();
      doc.dispose();

      Uint8List finalBytes = Uint8List.fromList(saved);

      // For balanced/extreme presets, also raster-downsample pages if smaller
      if (_compressPreset != 'lossless') {
        final dpi = _compressPreset == 'balanced' ? 130.0 : 92.0;
        final quality = _compressPreset == 'balanced' ? 72 : 50;
        final pwDoc = pw.Document(compress: true);

        await for (final pageRaster
            in Printing.raster(_compressFile!.bytes, dpi: dpi)) {
          final pngBytes = await pageRaster.toPng();
          final decoded = img.decodeImage(pngBytes);
          if (decoded != null) {
            final jpgBytes = Uint8List.fromList(img.encodeJpg(decoded, quality: quality));
            final memImage = pw.MemoryImage(jpgBytes);
            pwDoc.addPage(
              pw.Page(
                pageFormat: PdfPageFormat(
                  pageRaster.width.toDouble(),
                  pageRaster.height.toDouble(),
                ),
                build: (ctx) => pw.FullPage(
                  ignoreMargins: true,
                  child: pw.Image(memImage, fit: pw.BoxFit.contain),
                ),
              ),
            );
          }
        }
        final rasterBytes = await pwDoc.save();
        if (rasterBytes.length < finalBytes.length) {
          finalBytes = rasterBytes;
        }
      }

      if (finalBytes.length > _compressFile!.size) {
        finalBytes = _compressFile!.bytes;
      }

      setState(() {
        _compressedSize = finalBytes.length;
      });

      await _saveAndSharePdf(finalBytes, 'compressed-${_compressFile!.name}');
      _showSnack(
        'Compressed from ${_formatBytes(_compressFile!.size)} to ${_formatBytes(finalBytes.length)}',
      );
    } catch (e) {
      _showSnack('Compression error: $e');
    } finally {
      setState(() => _isProcessing = false);
    }
  }

  // ==================== 4. ANY IMAGE TO PDF ====================
  Future<void> _pickImages() async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.image,
      allowMultiple: true,
      withData: true,
    );
    if (result == null) return;

    for (final f in result.files) {
      final bytes = f.bytes ?? (f.path != null ? await File(f.path!).readAsBytes() : null);
      if (bytes != null) {
        setState(() {
          _imageFiles.add(
            SelectedDocFile(
              name: f.name,
              size: f.size,
              bytes: bytes,
            ),
          );
        });
      }
    }
  }

  Future<void> _executeImagesToPdf() async {
    if (_imageFiles.isEmpty) {
      _showSnack('Add at least 1 image to convert to PDF.');
      return;
    }
    setState(() => _isProcessing = true);
    try {
      final pdf = pw.Document(compress: true);

      for (final item in _imageFiles) {
        // Normalize any image format (PNG, JPG, WebP, GIF, BMP, TIFF, ICO) via `image` package
        final decoded = img.decodeImage(item.bytes);
        final Uint8List normalizedBytes = decoded != null
            ? Uint8List.fromList(img.encodeJpg(decoded, quality: 92))
            : item.bytes;

        final pwImage = pw.MemoryImage(normalizedBytes);

        PdfPageFormat format = PdfPageFormat.a4;
        if (_pageSize == 'letter') {
          format = PdfPageFormat.letter;
        } else if (_pageSize == 'fit' && decoded != null) {
          format = PdfPageFormat(
            decoded.width.toDouble() + _pageMargin * 2,
            decoded.height.toDouble() + _pageMargin * 2,
          );
        }

        pdf.addPage(
          pw.Page(
            pageFormat: format,
            margin: pw.EdgeInsets.all(_pageMargin),
            build: (ctx) => pw.Center(
              child: pw.Image(pwImage, fit: pw.BoxFit.contain),
            ),
          ),
        );
      }

      final outBytes = await pdf.save();
      await _saveAndSharePdf(outBytes, 'images-portfolio.pdf');
      _showSnack('Converted ${_imageFiles.length} image(s) to PDF!');
    } catch (e) {
      _showSnack('Image conversion error: $e');
    } finally {
      setState(() => _isProcessing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: ClaudeColors.terracotta,
                borderRadius: BorderRadius.circular(9),
              ),
              child: const Icon(
                Icons.description_outlined,
                color: Color(0xFFFAF9F5),
                size: 20,
              ),
            ),
            const SizedBox(width: 12),
            Text(
              'Folio',
              style: GoogleFonts.newsreader(
                fontSize: 25,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: ClaudeColors.terracottaSoft,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                'On-Device Studio',
                style: GoogleFonts.plusJakartaSans(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: ClaudeColors.terracotta,
                ),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Toggle Claude Light / Charcoal Dark Theme',
            onPressed: widget.onToggleTheme,
            icon: Icon(isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildEditorialHeader(),
                  const SizedBox(height: 20),
                  if (_isProcessing)
                    const Padding(
                      padding: EdgeInsets.only(bottom: 16),
                      child: LinearProgressIndicator(
                        color: ClaudeColors.terracotta,
                      ),
                    ),
                  if (_selectedIndex == 0) _buildMergeView(),
                  if (_selectedIndex == 1) _buildSplitView(),
                  if (_selectedIndex == 2) _buildCompressView(),
                  if (_selectedIndex == 3) _buildImagesToPdfView(),
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.layers_outlined),
            selectedIcon: Icon(Icons.layers, color: ClaudeColors.terracotta),
            label: 'Merge PDFs',
          ),
          NavigationDestination(
            icon: Icon(Icons.content_cut_outlined),
            selectedIcon: Icon(Icons.content_cut, color: ClaudeColors.terracotta),
            label: 'Split PDF',
          ),
          NavigationDestination(
            icon: Icon(Icons.compress_outlined),
            selectedIcon: Icon(Icons.compress, color: ClaudeColors.terracotta),
            label: 'Compress',
          ),
          NavigationDestination(
            icon: Icon(Icons.photo_library_outlined),
            selectedIcon: Icon(Icons.photo_library, color: ClaudeColors.terracotta),
            label: 'Img to PDF',
          ),
        ],
      ),
    );
  }

  Widget _buildEditorialHeader() {
    final titles = [
      'Merge PDF Documents',
      'Split & Extract Pages',
      'Compress PDF Footprint',
      'Convert Any Image to PDF',
    ];
    final subtitles = [
      'Combine multiple PDF files in any sequence into a single clean document.',
      'Extract specific pages or page ranges (like 1-3, 5) into a new PDF.',
      'Shrink oversized PDFs using lossless stream cleanup or smart DPI optimization.',
      'Turn PNG, JPG, WebP, GIF, BMP, or TIFF photos into a paginated PDF portfolio.',
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          titles[_selectedIndex],
          style: GoogleFonts.newsreader(
            fontSize: 32,
            fontWeight: FontWeight.w500,
            height: 1.15,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          subtitles[_selectedIndex],
          style: TextStyle(
            fontSize: 15,
            color: Theme.of(context).brightness == Brightness.dark
                ? ClaudeColors.darkTextSecondary
                : ClaudeColors.lightTextSecondary,
          ),
        ),
      ],
    );
  }

  Widget _buildDropCard({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Card(
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
          child: Column(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: ClaudeColors.terracottaSoft,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Icon(icon, color: ClaudeColors.terracotta, size: 28),
              ),
              const SizedBox(height: 14),
              Text(
                title,
                textAlign: TextAlign.center,
                style: GoogleFonts.newsreader(
                  fontSize: 21,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 13, color: Colors.grey),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ==================== VIEW 1: MERGE ====================
  Widget _buildMergeView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.upload_file_outlined,
          title: 'Tap to add PDF files to merge',
          subtitle: 'Select 2 or more PDFs • Drag to reorder sequence',
          onTap: _pickMergePdfs,
        ),
        if (_mergeFiles.isNotEmpty) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${_mergeFiles.length} PDFs Selected',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      TextButton(
                        onPressed: () => setState(() => _mergeFiles.clear()),
                        child: const Text('Clear All'),
                      ),
                    ],
                  ),
                  const Divider(),
                  ReorderableListView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: _mergeFiles.length,
                    onReorder: (oldIndex, newIndex) {
                      setState(() {
                        if (newIndex > oldIndex) newIndex -= 1;
                        final item = _mergeFiles.removeAt(oldIndex);
                        _mergeFiles.insert(newIndex, item);
                      });
                    },
                    itemBuilder: (ctx, i) {
                      final item = _mergeFiles[i];
                      return ListTile(
                        key: ValueKey('${item.name}_$i'),
                        leading: CircleAvatar(
                          backgroundColor: ClaudeColors.terracottaSoft,
                          foregroundColor: ClaudeColors.terracotta,
                          child: Text('${i + 1}'),
                        ),
                        title: Text(
                          item.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                          '${item.pageCount} pages • ${_formatBytes(item.size)}',
                        ),
                        trailing: IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () =>
                              setState(() => _mergeFiles.removeAt(i)),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _isProcessing ? null : _executeMerge,
                      icon: const Icon(Icons.merge_type),
                      label: const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Text('Merge & Export PDF'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 2: SPLIT ====================
  Widget _buildSplitView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.content_cut_outlined,
          title: _splitFile == null
              ? 'Tap to select a PDF to split'
              : _splitFile!.name,
          subtitle: _splitFile == null
              ? 'Extract custom page ranges rapidly'
              : '${_splitFile!.pageCount} pages • ${_formatBytes(_splitFile!.size)}',
          onTap: _pickSplitPdf,
        ),
        if (_splitFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Page Ranges to Extract',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _splitRangeController,
                    decoration: InputDecoration(
                      hintText: 'e.g. 1-3, 5, 7-9',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _isProcessing ? null : _executeSplit,
                      icon: const Icon(Icons.download_outlined),
                      label: const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Text('Extract Selected Pages'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 3: COMPRESS ====================
  Widget _buildCompressView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.compress_outlined,
          title: _compressFile == null
              ? 'Tap to choose a PDF to compress'
              : _compressFile!.name,
          subtitle: _compressFile == null
              ? 'Lossless stream cleanup or DPI downsampling'
              : 'Original: ${_formatBytes(_compressFile!.size)} • ${_compressFile!.pageCount} pages',
          onTap: _pickCompressPdf,
        ),
        if (_compressFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Compression Preset',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 10),
                  SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(
                        value: 'lossless',
                        label: Text('Lossless'),
                      ),
                      ButtonSegment(
                        value: 'balanced',
                        label: Text('Balanced'),
                      ),
                      ButtonSegment(
                        value: 'extreme',
                        label: Text('Maximum'),
                      ),
                    ],
                    selected: {_compressPreset},
                    onSelectionChanged: (s) =>
                        setState(() => _compressPreset = s.first),
                  ),
                  if (_compressedSize != null) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: ClaudeColors.terracottaSoft,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Original: ${_formatBytes(_compressFile!.size)}'),
                          const Icon(Icons.arrow_forward, size: 16),
                          Text(
                            'New: ${_formatBytes(_compressedSize!)}',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: ClaudeColors.terracotta,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _isProcessing ? null : _executeCompress,
                      icon: const Icon(Icons.bolt),
                      label: const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Text('Compress & Export PDF'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 4: ANY IMAGE TO PDF ====================
  Widget _buildImagesToPdfView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.add_photo_alternate_outlined,
          title: 'Tap to pick images of any format',
          subtitle: 'PNG, JPEG, WebP, GIF, BMP, TIFF, HEIC supported',
          onTap: _pickImages,
        ),
        if (_imageFiles.isNotEmpty) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${_imageFiles.length} Image(s) Queued',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      TextButton(
                        onPressed: () => setState(() => _imageFiles.clear()),
                        child: const Text('Clear All'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    height: 110,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: _imageFiles.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 10),
                      itemBuilder: (ctx, i) {
                        final item = _imageFiles[i];
                        return Stack(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: Image.memory(
                                item.bytes,
                                width: 100,
                                height: 100,
                                fit: BoxFit.cover,
                              ),
                            ),
                            Positioned(
                              top: 4,
                              right: 4,
                              child: GestureDetector(
                                onTap: () =>
                                    setState(() => _imageFiles.removeAt(i)),
                                child: Container(
                                  padding: const EdgeInsets.all(4),
                                  decoration: const BoxDecoration(
                                    color: Colors.black54,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(
                                    Icons.close,
                                    size: 14,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _isProcessing ? null : _executeImagesToPdf,
                      icon: const Icon(Icons.picture_as_pdf_outlined),
                      label: const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Text('Convert Images to PDF'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
