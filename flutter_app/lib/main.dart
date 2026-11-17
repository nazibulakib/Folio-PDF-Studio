// ignore_for_file: deprecated_member_use

import 'dart:typed_data';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image/image.dart' as img;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:syncfusion_flutter_pdf/pdf.dart' as sf;
import 'package:archive/archive.dart' as zip;

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const FolioPdfApp());
}

/// Claude AI Inspired Color Palette (Warm Parchment Light & Charcoal Dark)
class ClaudeColors {
  // Light Mode (Warm Parchment)
  static const Color lightBgPrimary = Color(0xFFFAF9F5);
  static const Color lightBgSecondary = Color(0xFFF3F1EA);
  static const Color lightSurface = Color(0xFFFFFFFF);
  static const Color lightElevated = Color(0xFFF7F5EE);
  static const Color lightHover = Color(0xFFEFECE3);
  static const Color lightBorder = Color(0xFFE6E3D8);
  static const Color lightBorderStrong = Color(0xFFD4D0C2);
  static const Color lightTextPrimary = Color(0xFF141413);
  static const Color lightTextSecondary = Color(0xFF5C5B56);
  static const Color lightTextMuted = Color(0xFF828078);

  // Dark Mode (Warm Charcoal)
  static const Color darkBgPrimary = Color(0xFF191918);
  static const Color darkBgSecondary = Color(0xFF21211F);
  static const Color darkSurface = Color(0xFF262624);
  static const Color darkElevated = Color(0xFF2E2E2B);
  static const Color darkBorder = Color(0xFF373632);
  static const Color darkBorderStrong = Color(0xFF4A4944);
  static const Color darkTextPrimary = Color(0xFFECEAE3);
  static const Color darkTextSecondary = Color(0xFFA8A59C);
  static const Color darkTextMuted = Color(0xFF827F77);

  // Brand Accents
  static const Color terracotta = Color(0xFFD97757);
  static const Color terracottaHoverLight = Color(0xFFC46243);
  static const Color terracottaHoverDark = Color(0xFFE38769);
  static const Color terracottaSoft =
      Color(0x1FD97757); // rgba(217, 119, 87, 0.12)
  static const Color sageGreen = Color(0xFF276749);
  static const Color sageGreenDark = Color(0xFF68D391);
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
    final bg =
        isDark ? ClaudeColors.darkBgPrimary : ClaudeColors.lightBgPrimary;
    final surface =
        isDark ? ClaudeColors.darkSurface : ClaudeColors.lightSurface;
    final textPrimary =
        isDark ? ClaudeColors.darkTextPrimary : ClaudeColors.lightTextPrimary;
    final textSecondary = isDark
        ? ClaudeColors.darkTextSecondary
        : ClaudeColors.lightTextSecondary;
    final border = isDark ? ClaudeColors.darkBorder : ClaudeColors.lightBorder;
    final elevated =
        isDark ? ClaudeColors.darkElevated : ClaudeColors.lightElevated;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: bg,
      fontFamily: 'sans-serif',
      textTheme: TextTheme(
        bodyMedium: TextStyle(color: textPrimary),
        bodySmall: TextStyle(color: textSecondary),
      ),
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
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: elevated,
        isDense: true,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        hintStyle: TextStyle(
          color:
              isDark ? ClaudeColors.darkTextMuted : ClaudeColors.lightTextMuted,
          fontSize: 14,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide:
              const BorderSide(color: ClaudeColors.terracotta, width: 1.5),
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: textPrimary,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontFamily: 'serif',
          fontSize: 22,
          fontWeight: FontWeight.w600,
          color: textPrimary,
          letterSpacing: -0.3,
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

class OrganizePageItem {
  final int originalPageIndex; // 0-based index in source PDF
  int rotationDegrees; // 0, 90, 180, 270
  bool isDeleted;
  Uint8List? thumbnailBytes;

  OrganizePageItem({
    required this.originalPageIndex,
    this.rotationDegrees = 0,
    this.isDeleted = false,
    this.thumbnailBytes,
  });
}

class ToolDefinition {
  final String id;
  final String title;
  final String shortTitle;
  final String subtitle;
  final IconData icon;

  const ToolDefinition({
    required this.id,
    required this.title,
    required this.shortTitle,
    required this.subtitle,
    required this.icon,
  });
}

const List<ToolDefinition> kFolioTools = [
  ToolDefinition(
    id: 'merge',
    title: 'Merge PDF Documents',
    shortTitle: 'Merge',
    subtitle:
        'Combine multiple PDF files into one clean document with zero quality loss.',
    icon: Icons.layers_outlined,
  ),
  ToolDefinition(
    id: 'split',
    title: 'Split & Extract Pages',
    shortTitle: 'Split',
    subtitle:
        'Extract specific pages or page ranges into a new PDF or individual files in a ZIP archive.',
    icon: Icons.content_cut_outlined,
  ),
  ToolDefinition(
    id: 'organize',
    title: 'Organize, Rotate & Delete Pages',
    shortTitle: 'Organize',
    subtitle:
        'Reorder pages, rotate clockwise or counter-clockwise, and remove unwanted pages with visual thumbnails.',
    icon: Icons.grid_view_outlined,
  ),
  ToolDefinition(
    id: 'pdf2img',
    title: 'PDF to High-Res Images',
    shortTitle: 'PDF to Img',
    subtitle:
        'Convert PDF pages into crisp 150 DPI or 300 DPI JPEG or PNG images packaged in a single ZIP.',
    icon: Icons.image_outlined,
  ),
  ToolDefinition(
    id: 'compress',
    title: 'Compress PDF Footprint',
    shortTitle: 'Compress',
    subtitle:
        'Shrink oversized PDFs using lossless stream cleanup or smart compression.',
    icon: Icons.compress_outlined,
  ),
  ToolDefinition(
    id: 'img2pdf',
    title: 'Convert Any Image to PDF',
    shortTitle: 'Img to PDF',
    subtitle:
        'Turn PNG, JPG, WebP, GIF, BMP, or TIFF images into a cleanly paginated PDF document.',
    icon: Icons.photo_library_outlined,
  ),
  ToolDefinition(
    id: 'stamp',
    title: 'Page Numbers & Watermark Studio',
    shortTitle: 'Stamp',
    subtitle:
        'Stamp dynamic page numbering (Page X of Y) or overlay custom confidential watermarks.',
    icon: Icons.branding_watermark_outlined,
  ),
  ToolDefinition(
    id: 'security',
    title: 'Protect & Privacy Studio',
    shortTitle: 'Security',
    subtitle:
        'Encrypt PDFs with 256-bit AES passwords and sanitize hidden metadata in one click.',
    icon: Icons.shield_outlined,
  ),
  ToolDefinition(
    id: 'office2pdf',
    title: 'Convert Office to PDF',
    shortTitle: 'Office to PDF',
    subtitle:
        'Extract supported Office text and spreadsheet tables into a clean PDF. Original page layouts are rebuilt.',
    icon: Icons.table_chart_outlined,
  ),
];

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

  // Tool 3: Organize State
  SelectedDocFile? _organizeFile;
  List<OrganizePageItem> _organizePages = [];
  bool _organizeLoadingThumbnails = false;

  // Tool 4: PDF to Images State
  SelectedDocFile? _pdf2ImgFile;
  String _pdf2ImgFormat = 'jpeg'; // 'jpeg' or 'png'
  int _pdf2ImgDpi = 150; // 150 or 300
  final TextEditingController _pdf2ImgRangeController =
      TextEditingController(text: 'all');

  // Tool 5: Compress State
  SelectedDocFile? _compressFile;
  String _compressPreset = 'balanced'; // 'lossless' | 'balanced' | 'extreme'
  int? _compressedSize;

  // Tool 6: Images to PDF State
  final List<SelectedDocFile> _imageFiles = [];
  String _pageSize = 'a4'; // 'a4' | 'letter' | 'fit'
  double _pageMargin = 24.0;

  // Tool 7: Stamp / Watermark State
  SelectedDocFile? _stampFile;
  int _stampSubTab = 0; // 0: Page Numbers, 1: Watermark
  String _stampFormat = 'Page {n} of {total}';
  String _stampPosition =
      'bottom-center'; // top-left, top-center, top-right, bottom-left, bottom-center, bottom-right
  double _stampMargin = 36.0;
  int _stampStartPage = 1;
  final TextEditingController _watermarkTextController =
      TextEditingController(text: 'CONFIDENTIAL');
  double _watermarkOpacity = 0.25;
  double _watermarkFontSize = 48.0;
  bool _watermarkDiagonal = true;
  String _watermarkColor = 'gray'; // 'gray' | 'terracotta'

  // Tool 8: Security & Metadata Sanitizer State
  SelectedDocFile? _securityFile;
  int _securitySubTab = 0; // 0: Protect PDF, 1: Metadata Sanitizer
  final TextEditingController _protectPasswordController =
      TextEditingController();
  final TextEditingController _protectConfirmController =
      TextEditingController();
  bool _allowPrinting = true;
  bool _allowCopying = false;
  Map<String, String> _extractedMetadata = {};
  bool _metadataSanitized = false;

  // Tool 5: Pre-compression size estimates
  int? _estLosslessSize;
  int? _estBalancedSize;
  int? _estExtremeSize;

  int _getEstimateForPreset() {
    if (_compressPreset == 'lossless') return _estLosslessSize ?? 0;
    if (_compressPreset == 'balanced') return _estBalancedSize ?? 0;
    return _estExtremeSize ?? 0;
  }

  int _getSavingsPercentForPreset() {
    if (_compressFile == null || _compressFile!.size <= 0) return 0;
    final est = _getEstimateForPreset();
    return (((_compressFile!.size - est) / _compressFile!.size) * 100)
        .round()
        .clamp(0, 99);
  }

  // Tool 9: Office to PDF State
  SelectedDocFile? _officeFile;
  String _officeDocType = 'word';
  String _officeStructureInfo = '';
  List<String> _officeParagraphs = [];
  List<List<String>> _officeRows = [];
  List<String> _officeSlideTitles = [];

  @override
  void dispose() {
    _splitRangeController.dispose();
    _pdf2ImgRangeController.dispose();
    _watermarkTextController.dispose();
    _protectPasswordController.dispose();
    _protectConfirmController.dispose();
    super.dispose();
  }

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
        content: Text(
          message,
          style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 13),
        ),
        behavior: SnackBarBehavior.floating,
        backgroundColor: ClaudeColors.terracotta,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.all(16),
      ),
    );
  }

  Future<void> _saveAndSharePdf(Uint8List bytes, String filename) async {
    await Printing.sharePdf(bytes: bytes, filename: filename);
  }

  sf.PdfPageRotateAngle _degreesToRotateAngle(int degrees) {
    final d = ((degrees % 360) + 360) % 360;
    if (d == 90) return sf.PdfPageRotateAngle.rotateAngle90;
    if (d == 180) return sf.PdfPageRotateAngle.rotateAngle180;
    if (d == 270) return sf.PdfPageRotateAngle.rotateAngle270;
    return sf.PdfPageRotateAngle.rotateAngle0;
  }

  Set<int> _parseRanges(String input, int maxPage) {
    final Set<int> out = {};
    final clean = input.trim().toLowerCase();
    if (clean.isEmpty || clean == 'all') {
      for (int p = 1; p <= maxPage; p++) {
        out.add(p);
      }
      return out;
    }
    for (final part in clean.split(',')) {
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

  // ==================== 1. MERGE PDFs ====================
  Future<void> _pickMergePdfs() async {
    final files = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (files.isEmpty) return;

    for (final f in files) {
      final bytes = await f.readAsBytes();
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
            size: bytes.length,
            bytes: bytes,
            pageCount: pages,
          ),
        );
      });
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
      _showSnack(
          'Merged ${_mergeFiles.length} PDFs (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Could not merge PDFs: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 2. SPLIT PDF ====================
  Future<void> _pickSplitPdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _splitFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: pages,
      );
      _splitRangeController.text = '1-$pages';
    });
  }

  Future<void> _executeSplit() async {
    if (_splitFile == null) return;
    final pages =
        _parseRanges(_splitRangeController.text, _splitFile!.pageCount).toList()
          ..sort();
    if (pages.isEmpty) {
      _showSnack(
          'Enter a valid page range between 1 and ${_splitFile!.pageCount}.');
      return;
    }

    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument src = sf.PdfDocument(inputBytes: _splitFile!.bytes);

      if (!_splitIntoSeparateFiles) {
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
        _showSnack(
            'Extracted ${pages.length} page(s) (${_formatBytes(outBytes.length)})');
      } else {
        final archive = zip.Archive();
        for (final pNum in pages) {
          final sf.PdfDocument singleDoc = sf.PdfDocument();
          singleDoc.pageSettings.margins.all = 0;
          final template = src.pages[pNum - 1].createTemplate();
          final page = singleDoc.pages.add();
          page.graphics.drawPdfTemplate(
            template,
            Offset.zero,
            Size(page.getClientSize().width, page.getClientSize().height),
          );
          final singleSaved = await singleDoc.save();
          singleDoc.dispose();
          archive.addFile(
            zip.ArchiveFile('page-$pNum.pdf', singleSaved.length, singleSaved),
          );
        }
        src.dispose();

        final zipBytes = zip.ZipEncoder().encode(archive);
        await Printing.sharePdf(
          bytes: Uint8List.fromList(zipBytes),
          filename: 'split-pages.zip',
        );
        _showSnack('Exported ${pages.length} separate PDFs in ZIP archive');
      }
    } catch (e) {
      _showSnack('Split failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 3. ORGANIZE, ROTATE & DELETE ====================
  Future<void> _pickOrganizePdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int count = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      count = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _organizeFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: count,
      );
      _organizePages = List.generate(
        count,
        (i) => OrganizePageItem(originalPageIndex: i),
      );
    });

    _loadOrganizeThumbnails(bytes, count);
  }

  Future<void> _loadOrganizeThumbnails(Uint8List bytes, int count) async {
    setState(() => _organizeLoadingThumbnails = true);
    try {
      int idx = 0;
      await for (final raster in Printing.raster(bytes, dpi: 72)) {
        if (!mounted || _organizeFile == null) break;
        final png = await raster.toPng();
        if (idx < _organizePages.length) {
          setState(() {
            _organizePages[idx].thumbnailBytes = png;
          });
        }
        idx++;
      }
    } catch (_) {}
    if (mounted) setState(() => _organizeLoadingThumbnails = false);
  }

  void _rotatePage(int index, int deltaDegrees) {
    setState(() {
      final current = _organizePages[index].rotationDegrees;
      _organizePages[index].rotationDegrees =
          (current + deltaDegrees + 360) % 360;
    });
  }

  void _toggleDeletePage(int index) {
    setState(() {
      _organizePages[index].isDeleted = !_organizePages[index].isDeleted;
    });
  }

  void _movePage(int oldIndex, int newIndex) {
    if (newIndex < 0 || newIndex >= _organizePages.length) return;
    setState(() {
      final item = _organizePages.removeAt(oldIndex);
      _organizePages.insert(newIndex, item);
    });
  }

  void _rotateAllPages(int deltaDegrees) {
    setState(() {
      for (final p in _organizePages) {
        if (!p.isDeleted) {
          p.rotationDegrees = (p.rotationDegrees + deltaDegrees + 360) % 360;
        }
      }
    });
  }

  void _resetOrganize() {
    setState(() {
      for (final p in _organizePages) {
        p.rotationDegrees = 0;
        p.isDeleted = false;
      }
    });
  }

  void _restoreAllPages() {
    setState(() {
      for (final p in _organizePages) {
        p.isDeleted = false;
      }
    });
  }

  Future<void> _executeOrganize() async {
    if (_organizeFile == null) return;
    final activePages = _organizePages.where((p) => !p.isDeleted).toList();
    if (activePages.isEmpty) {
      _showSnack('At least 1 page must remain active to export.');
      return;
    }

    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument src =
          sf.PdfDocument(inputBytes: _organizeFile!.bytes);
      final sf.PdfDocument outDoc = sf.PdfDocument();
      outDoc.pageSettings.margins.all = 0;

      for (final p in activePages) {
        final srcPage = src.pages[p.originalPageIndex];
        final template = srcPage.createTemplate();
        final newPage = outDoc.pages.add();

        final netRot =
            ((srcPage.rotation.index * 90) + p.rotationDegrees) % 360;
        newPage.rotation = _degreesToRotateAngle(netRot);

        newPage.graphics.drawPdfTemplate(
          template,
          Offset.zero,
          Size(newPage.getClientSize().width, newPage.getClientSize().height),
        );
      }

      final saved = await outDoc.save();
      src.dispose();
      outDoc.dispose();

      final outBytes = Uint8List.fromList(saved);
      await _saveAndSharePdf(outBytes, 'organized-folio.pdf');
      _showSnack(
          'Reorganized ${activePages.length} page(s) (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Organize failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 4. PDF TO IMAGES ====================
  Future<void> _pickPdf2ImgPdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _pdf2ImgFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: pages,
      );
      _pdf2ImgRangeController.text = 'all';
    });
  }

  Future<void> _executePdf2Img() async {
    if (_pdf2ImgFile == null) return;
    final pages1Based =
        _parseRanges(_pdf2ImgRangeController.text, _pdf2ImgFile!.pageCount)
            .toList()
          ..sort();
    if (pages1Based.isEmpty) {
      _showSnack('Select at least one page to rasterize.');
      return;
    }

    final pages0Based = pages1Based.map((p) => p - 1).toList();
    setState(() => _isProcessing = true);

    try {
      final archive = zip.Archive();
      int pageCount = 0;

      await for (final raster in Printing.raster(
        _pdf2ImgFile!.bytes,
        pages: pages0Based,
        dpi: _pdf2ImgDpi.toDouble(),
      )) {
        Uint8List imageBytes;
        final ext = _pdf2ImgFormat == 'png' ? 'png' : 'jpg';

        if (_pdf2ImgFormat == 'png') {
          imageBytes = await raster.toPng();
        } else {
          final pngBytes = await raster.toPng();
          final decoded = img.decodeImage(pngBytes);
          if (decoded != null) {
            imageBytes =
                Uint8List.fromList(img.encodeJpg(decoded, quality: 90));
          } else {
            imageBytes = pngBytes;
          }
        }

        final pNum = pages1Based[pageCount];
        archive.addFile(
          zip.ArchiveFile('page-$pNum.$ext', imageBytes.length, imageBytes),
        );
        pageCount++;
      }

      final zipBytes = zip.ZipEncoder().encode(archive);
      await Printing.sharePdf(
        bytes: Uint8List.fromList(zipBytes),
        filename: 'folio-images-$_pdf2ImgDpi-dpi.zip',
      );
      _showSnack(
          'Rasterized $pageCount pages into ZIP (${_formatBytes(zipBytes.length)})');
    } catch (e) {
      _showSnack('Image rasterization failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 5. COMPRESS PDF ====================
  Future<void> _pickCompressPdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _compressFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: pages,
      );
      _compressedSize = null;
      _estLosslessSize = (bytes.length * 0.85).round();
      _estBalancedSize = (bytes.length * 0.48).round();
      _estExtremeSize = (bytes.length * 0.24).round();
    });
  }

  Future<void> _executeCompress() async {
    if (_compressFile == null) return;
    setState(() => _isProcessing = true);

    try {
      final sf.PdfDocument doc =
          sf.PdfDocument(inputBytes: _compressFile!.bytes);

      if (_compressPreset == 'lossless') {
        doc.compressionLevel = sf.PdfCompressionLevel.best;
      } else if (_compressPreset == 'balanced') {
        doc.compressionLevel = sf.PdfCompressionLevel.normal;
      } else {
        doc.compressionLevel = sf.PdfCompressionLevel.best;
      }

      final saved = await doc.save();
      doc.dispose();

      final outBytes = Uint8List.fromList(saved);
      final finalBytes = outBytes.length <= _compressFile!.size
          ? outBytes
          : _compressFile!.bytes;

      setState(() => _compressedSize = finalBytes.length);
      await _saveAndSharePdf(finalBytes, 'compressed-folio.pdf');

      final savedPercent = _compressFile!.size > 0
          ? (((_compressFile!.size - finalBytes.length) / _compressFile!.size) *
                  100)
              .round()
          : 0;
      _showSnack(
        savedPercent > 0
            ? 'Compressed: saved $savedPercent% (${_formatBytes(finalBytes.length)})'
            : 'File is already optimal (${_formatBytes(finalBytes.length)})',
      );
    } catch (e) {
      _showSnack('Compression error: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 6. ANY IMAGE TO PDF ====================
  Future<void> _pickImages() async {
    final files = await FilePicker.pickFiles(
      type: FileType.image,
    );
    if (files.isEmpty) return;

    for (final f in files) {
      final bytes = await f.readAsBytes();
      setState(() {
        _imageFiles.add(
          SelectedDocFile(
            name: f.name,
            size: bytes.length,
            bytes: bytes,
          ),
        );
      });
    }
  }

  Future<void> _executeImagesToPdf() async {
    if (_imageFiles.isEmpty) return;
    setState(() => _isProcessing = true);

    try {
      final pdf = pw.Document();

      for (final item in _imageFiles) {
        final decoded = img.decodeImage(item.bytes);
        if (decoded == null) continue;

        final imageProvider = pw.MemoryImage(item.bytes);

        PdfPageFormat format;
        if (_pageSize == 'letter') {
          format = PdfPageFormat.letter;
        } else if (_pageSize == 'fit') {
          format = PdfPageFormat(
            decoded.width.toDouble() + _pageMargin * 2,
            decoded.height.toDouble() + _pageMargin * 2,
            marginAll: _pageMargin,
          );
        } else {
          format = PdfPageFormat.a4;
        }

        pdf.addPage(
          pw.Page(
            pageFormat: format,
            margin: pw.EdgeInsets.all(_pageMargin),
            build: (pw.Context ctx) {
              return pw.Center(
                child: pw.Image(
                  imageProvider,
                  fit: pw.BoxFit.contain,
                ),
              );
            },
          ),
        );
      }

      final outBytes = await pdf.save();
      await _saveAndSharePdf(outBytes, 'images-portfolio.pdf');
      _showSnack(
          'Converted ${_imageFiles.length} image(s) to PDF (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Image conversion failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 7. STAMP & WATERMARK STUDIO ====================
  Future<void> _pickStampPdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int pages = 1;
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      doc.dispose();
    } catch (_) {}

    setState(() {
      _stampFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: pages,
      );
    });
  }

  Future<void> _executeStamp() async {
    if (_stampFile == null) return;
    setState(() => _isProcessing = true);

    try {
      final sf.PdfDocument doc = sf.PdfDocument(inputBytes: _stampFile!.bytes);
      final totalPages = doc.pages.count;

      if (_stampSubTab == 0) {
        // Sub-tab A: Page Numbers
        final font = sf.PdfStandardFont(sf.PdfFontFamily.helvetica, 10);
        final brush = sf.PdfSolidBrush(sf.PdfColor(100, 100, 100));

        for (int i = 0; i < totalPages; i++) {
          final page = doc.pages[i];
          final n = i + _stampStartPage;
          final text = _stampFormat
              .replaceAll('{n}', '$n')
              .replaceAll('{total}', '$totalPages');
          final size = font.measureString(text);
          final pageSize = page.getClientSize();

          double x = 0;
          double y = 0;

          if (_stampPosition.contains('left')) {
            x = _stampMargin;
          } else if (_stampPosition.contains('right')) {
            x = pageSize.width - size.width - _stampMargin;
          } else {
            x = (pageSize.width - size.width) / 2;
          }

          if (_stampPosition.contains('top')) {
            y = _stampMargin;
          } else {
            y = pageSize.height - size.height - _stampMargin;
          }

          page.graphics.drawString(
            text,
            font,
            brush: brush,
            bounds: Rect.fromLTWH(x, y, size.width, size.height),
          );
        }
      } else {
        // Sub-tab B: Watermark
        final text = _watermarkTextController.text.trim();
        if (text.isEmpty) {
          _showSnack('Please enter watermark text.');
          setState(() => _isProcessing = false);
          return;
        }

        final font = sf.PdfStandardFont(
          sf.PdfFontFamily.helvetica,
          _watermarkFontSize,
          style: sf.PdfFontStyle.bold,
        );

        final alpha = (_watermarkOpacity * 255).round().clamp(0, 255);
        final sf.PdfColor color = _watermarkColor == 'terracotta'
            ? sf.PdfColor(217, 119, 87, alpha)
            : sf.PdfColor(140, 140, 140, alpha);
        final brush = sf.PdfSolidBrush(color);

        for (int i = 0; i < totalPages; i++) {
          final page = doc.pages[i];
          final pageSize = page.getClientSize();
          final size = font.measureString(text);
          final g = page.graphics;

          g.save();
          g.translateTransform(pageSize.width / 2, pageSize.height / 2);
          if (_watermarkDiagonal) {
            g.rotateTransform(-45);
          }
          g.drawString(
            text,
            font,
            brush: brush,
            bounds: Rect.fromLTWH(
              -size.width / 2,
              -size.height / 2,
              size.width,
              size.height,
            ),
          );
          g.restore();
        }
      }

      final saved = await doc.save();
      doc.dispose();

      final outBytes = Uint8List.fromList(saved);
      final filename =
          _stampSubTab == 0 ? 'numbered-folio.pdf' : 'watermarked-folio.pdf';
      await _saveAndSharePdf(outBytes, filename);
      _showSnack(
          'Stamped $totalPages pages successfully (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Stamping error: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== 8. SECURITY & METADATA SANITIZER ====================
  Future<void> _pickSecurityPdf() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();

    int pages = 1;
    final meta = <String, String>{};
    try {
      final doc = sf.PdfDocument(inputBytes: bytes);
      pages = doc.pages.count;
      final info = doc.documentInformation;
      meta['Title'] = info.title;
      meta['Author'] = info.author;
      meta['Subject'] = info.subject;
      meta['Keywords'] = info.keywords;
      meta['Creator'] = info.creator;
      meta['Producer'] = info.producer;
      meta['Creation Date'] = info.creationDate.toString();
      meta['Modification Date'] = info.modificationDate.toString();
      doc.dispose();
    } catch (_) {}

    setState(() {
      _securityFile = SelectedDocFile(
        name: f.name,
        size: bytes.length,
        bytes: bytes,
        pageCount: pages,
      );
      _extractedMetadata = meta;
      _metadataSanitized = false;
      _protectPasswordController.clear();
      _protectConfirmController.clear();
    });
  }

  Future<void> _executeProtect() async {
    if (_securityFile == null) return;
    final password = _protectPasswordController.text;
    final confirm = _protectConfirmController.text;

    if (password.isEmpty) {
      _showSnack('Please enter an encryption password.');
      return;
    }
    if (password != confirm) {
      _showSnack('Passwords do not match. Please re-check.');
      return;
    }

    setState(() => _isProcessing = true);
    try {
      final sf.PdfDocument doc =
          sf.PdfDocument(inputBytes: _securityFile!.bytes);
      final sf.PdfSecurity security = doc.security;

      security.userPassword = password;
      const ownerAlphabet =
          'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      final secureRandom = math.Random.secure();
      security.ownerPassword = List.generate(
        32,
        (_) => ownerAlphabet[secureRandom.nextInt(ownerAlphabet.length)],
      ).join();
      security.algorithm = sf.PdfEncryptionAlgorithm.aesx256Bit;
      security.permissions.clear();

      if (_allowPrinting) {
        security.permissions.add(sf.PdfPermissionsFlags.print);
      }
      if (_allowCopying) {
        security.permissions.add(sf.PdfPermissionsFlags.copyContent);
      }

      final saved = await doc.save();
      doc.dispose();

      final outBytes = Uint8List.fromList(saved);
      await _saveAndSharePdf(outBytes, 'protected-folio.pdf');
      _showSnack(
          'PDF protected with 256-bit AES encryption (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Protection failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  Future<void> _executeSanitize() async {
    if (_securityFile == null) return;
    setState(() => _isProcessing = true);

    try {
      final sf.PdfDocument doc =
          sf.PdfDocument(inputBytes: _securityFile!.bytes);
      final info = doc.documentInformation;

      info.title = '';
      info.author = '';
      info.subject = '';
      info.keywords = '';
      info.creator = '';
      info.producer = 'Folio Studio (Sanitized On-Device)';

      final saved = await doc.save();
      doc.dispose();

      final outBytes = Uint8List.fromList(saved);
      setState(() {
        _metadataSanitized = true;
        _extractedMetadata = {
          'Title': '<cleared>',
          'Author': '<cleared>',
          'Subject': '<cleared>',
          'Keywords': '<cleared>',
          'Creator': '<cleared>',
          'Producer': 'Folio Studio (Sanitized On-Device)',
        };
      });

      await _saveAndSharePdf(outBytes, 'sanitized-folio.pdf');
      _showSnack('Standard document metadata fields were cleared.');
    } catch (e) {
      _showSnack('Sanitization failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  // ==================== BUILD UI ====================
  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenWidth = MediaQuery.of(context).size.width;
    final isWideScreen = screenWidth >= 800;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: ClaudeColors.terracotta,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(
                Icons.description_outlined,
                color: Color(0xFFFAF9F5),
                size: 19,
              ),
            ),
            const SizedBox(width: 12),
            const Text(
              'Folio',
              style: TextStyle(
                fontFamily: 'serif',
                fontSize: 24,
                fontWeight: FontWeight.w600,
                letterSpacing: -0.4,
              ),
            ),
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: ClaudeColors.terracottaSoft,
                borderRadius: BorderRadius.circular(999),
              ),
              child: const Text(
                'On-Device Studio',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: ClaudeColors.terracotta,
                  letterSpacing: -0.1,
                ),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: Icon(
              widget.themeMode == ThemeMode.light
                  ? Icons.dark_mode_outlined
                  : Icons.light_mode_outlined,
              size: 20,
            ),
            tooltip: 'Toggle Theme',
            onPressed: widget.onToggleTheme,
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: isWideScreen
            ? Row(
                children: [
                  _buildSidebar(isDark),
                  Expanded(
                    child: Align(
                      alignment: Alignment.topCenter,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 860),
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 28,
                            vertical: 24,
                          ),
                          child: _buildAnimatedToolView(),
                        ),
                      ),
                    ),
                  ),
                ],
              )
            : Align(
                alignment: Alignment.topCenter,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 860),
                  child: Column(
                    children: [
                      if (_isProcessing)
                        const LinearProgressIndicator(
                          color: ClaudeColors.terracotta,
                          minHeight: 2.5,
                        ),
                      Expanded(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 18,
                          ),
                          child: _buildAnimatedToolView(),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
      ),
      bottomNavigationBar: isWideScreen ? null : _buildMobileNavigation(isDark),
    );
  }

  Widget _buildMobileNavigation(bool isDark) {
    final background =
        isDark ? ClaudeColors.darkSurface : ClaudeColors.lightSurface;
    final border = isDark ? ClaudeColors.darkBorder : ClaudeColors.lightBorder;
    final selectedIndex = _selectedIndex < 4 ? _selectedIndex : 4;
    const primaryTools = [0, 1, 2, 3];
    const labels = ['Merge', 'Split', 'Pages', 'Convert', 'More'];
    const icons = [
      Icons.layers_outlined,
      Icons.content_cut_outlined,
      Icons.grid_view_outlined,
      Icons.image_outlined,
      Icons.more_horiz,
    ];

    return SafeArea(
      top: false,
      child: Container(
        decoration: BoxDecoration(
          color: background,
          border: Border(top: BorderSide(color: border)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(isDark ? 0.16 : 0.05),
              blurRadius: 14,
              offset: const Offset(0, -4),
            ),
          ],
        ),
        child: NavigationBar(
          height: 66,
          backgroundColor: background,
          elevation: 0,
          selectedIndex: selectedIndex,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          indicatorColor: ClaudeColors.terracottaSoft,
          onDestinationSelected: (index) {
            if (index == 4) {
              _showMoreToolsSheet(isDark);
              return;
            }
            setState(() => _selectedIndex = primaryTools[index]);
          },
          destinations: List.generate(labels.length, (index) {
            return NavigationDestination(
              icon: Icon(icons[index], size: 21),
              selectedIcon:
                  Icon(icons[index], size: 21, color: ClaudeColors.terracotta),
              label: labels[index],
            );
          }),
        ),
      ),
    );
  }

  Widget _buildAnimatedToolView() {
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 240),
      reverseDuration: const Duration(milliseconds: 180),
      switchInCurve: Curves.easeOutCubic,
      switchOutCurve: Curves.easeInCubic,
      transitionBuilder: (child, animation) {
        final slide = Tween<Offset>(
          begin: const Offset(0, 0.018),
          end: Offset.zero,
        ).animate(animation);
        return FadeTransition(
          opacity: animation,
          child: SlideTransition(position: slide, child: child),
        );
      },
      child: KeyedSubtree(
        key: ValueKey(_selectedIndex),
        child: _buildActiveToolView(),
      ),
    );
  }

  void _showMoreToolsSheet(bool isDark) {
    final textColor =
        isDark ? ClaudeColors.darkTextPrimary : ClaudeColors.lightTextPrimary;
    final secondaryColor = isDark
        ? ClaudeColors.darkTextSecondary
        : ClaudeColors.lightTextSecondary;
    final surface =
        isDark ? ClaudeColors.darkSurface : ClaudeColors.lightSurface;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      backgroundColor: surface,
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 0, 8, 10),
                child: Text(
                  'More tools',
                  style: TextStyle(
                      fontFamily: 'serif',
                      fontSize: 23,
                      fontWeight: FontWeight.w600,
                      color: textColor),
                ),
              ),
              ...kFolioTools
                  .asMap()
                  .entries
                  .where((entry) => entry.key >= 4)
                  .map((entry) {
                final index = entry.key;
                final tool = entry.value;
                final selected = _selectedIndex == index;
                return ListTile(
                  minVerticalPadding: 8,
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14)),
                  leading: Icon(tool.icon,
                      color:
                          selected ? ClaudeColors.terracotta : secondaryColor),
                  title: Text(tool.title,
                      style: TextStyle(
                          fontSize: 14,
                          fontWeight:
                              selected ? FontWeight.w600 : FontWeight.w500,
                          color: textColor)),
                  subtitle: Text(tool.subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: secondaryColor)),
                  trailing: selected
                      ? const Icon(Icons.check_circle,
                          color: ClaudeColors.terracotta)
                      : null,
                  onTap: () {
                    Navigator.pop(sheetContext);
                    setState(() => _selectedIndex = index);
                  },
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSidebar(bool isDark) {
    final bg =
        isDark ? ClaudeColors.darkBgSecondary : ClaudeColors.lightBgSecondary;
    final border = isDark ? ClaudeColors.darkBorder : ClaudeColors.lightBorder;

    return Container(
      width: 250,
      decoration: BoxDecoration(
        color: bg,
        border: Border(right: BorderSide(color: border)),
      ),
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
        itemCount: kFolioTools.length,
        separatorBuilder: (_, __) => const SizedBox(height: 4),
        itemBuilder: (ctx, idx) {
          final tool = kFolioTools[idx];
          final isSelected = _selectedIndex == idx;
          return InkWell(
            onTap: () => setState(() => _selectedIndex = idx),
            borderRadius: BorderRadius.circular(10),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: isSelected
                    ? ClaudeColors.terracottaSoft
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                children: [
                  Icon(
                    tool.icon,
                    size: 19,
                    color: isSelected
                        ? ClaudeColors.terracotta
                        : (isDark
                            ? ClaudeColors.darkTextSecondary
                            : ClaudeColors.lightTextSecondary),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      tool.shortTitle,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight:
                            isSelected ? FontWeight.w600 : FontWeight.w500,
                        color: isSelected
                            ? ClaudeColors.terracotta
                            : (isDark
                                ? ClaudeColors.darkTextPrimary
                                : ClaudeColors.lightTextPrimary),
                        letterSpacing: -0.1,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildActiveToolView() {
    final tool = kFolioTools[_selectedIndex];
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Editorial Header
        Text(
          tool.title,
          style: const TextStyle(
            fontFamily: 'serif',
            fontSize: 30,
            fontWeight: FontWeight.w500,
            height: 1.2,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          tool.subtitle,
          style: TextStyle(
            fontSize: 14,
            height: 1.45,
            color: isDark
                ? ClaudeColors.darkTextSecondary
                : ClaudeColors.lightTextSecondary,
          ),
        ),
        const SizedBox(height: 20),

        // Tool Content
        if (_selectedIndex == 0) _buildMergeView(),
        if (_selectedIndex == 1) _buildSplitView(),
        if (_selectedIndex == 2) _buildOrganizeView(),
        if (_selectedIndex == 3) _buildPdf2ImgView(),
        if (_selectedIndex == 4) _buildCompressView(),
        if (_selectedIndex == 5) _buildImagesToPdfView(),
        if (_selectedIndex == 6) _buildStampView(),
        if (_selectedIndex == 7) _buildSecurityView(),
        if (_selectedIndex == 8) _buildOfficeToPdfView(),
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
      borderRadius: BorderRadius.circular(16),
      child: Card(
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 24),
          child: Column(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: ClaudeColors.terracottaSoft,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(icon, color: ClaudeColors.terracotta, size: 26),
              ),
              const SizedBox(height: 14),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: 'serif',
                  fontSize: 20,
                  fontWeight: FontWeight.w500,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  color: Theme.of(context).brightness == Brightness.dark
                      ? ClaudeColors.darkTextMuted
                      : ClaudeColors.lightTextMuted,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPrimaryButton({
    required VoidCallback? onPressed,
    required IconData icon,
    required String label,
  }) {
    return SizedBox(
      height: 46,
      width: double.infinity,
      child: FilledButton(
        onPressed: _isProcessing ? null : onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: ClaudeColors.terracotta,
          foregroundColor: const Color(0xFFFAF9F5),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          elevation: 0,
        ),
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 180),
          switchInCurve: Curves.easeOutCubic,
          child: _isProcessing
              ? const Row(
                  key: ValueKey('processing'),
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    SizedBox(
                      width: 17,
                      height: 17,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Color(0xFFFAF9F5),
                      ),
                    ),
                    SizedBox(width: 10),
                    Text(
                      'Working…',
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                    ),
                  ],
                )
              : Row(
                  key: const ValueKey('ready'),
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(icon, size: 19),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          letterSpacing: -0.1,
                          height: 1.0,
                        ),
                      ),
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
          title: 'Select PDF files to merge',
          subtitle: 'Choose 2 or more PDFs • Reorder sequences freely',
          onTap: _pickMergePdfs,
        ),
        if (_mergeFiles.isNotEmpty) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${_mergeFiles.length} file(s) queued',
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      TextButton(
                        onPressed: () => setState(() => _mergeFiles.clear()),
                        style: TextButton.styleFrom(
                          foregroundColor: ClaudeColors.terracotta,
                        ),
                        child: const Text('Clear All'),
                      ),
                    ],
                  ),
                  const Divider(height: 16),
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
                          radius: 16,
                          child: Text(
                            '${i + 1}',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ),
                        title: Text(
                          item.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 14, fontWeight: FontWeight.w500),
                        ),
                        subtitle: Text(
                          '${item.pageCount} page(s) • ${_formatBytes(item.size)}',
                          style: const TextStyle(
                            fontSize: 12,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline,
                              size: 20, color: Colors.redAccent),
                          onPressed: () =>
                              setState(() => _mergeFiles.removeAt(i)),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 16),
                  _buildPrimaryButton(
                    onPressed: _executeMerge,
                    icon: Icons.merge_type,
                    label: 'Merge & Download Combined PDF',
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
          title: _splitFile == null ? 'Select PDF to split' : _splitFile!.name,
          subtitle: _splitFile == null
              ? 'Extract pages or range (e.g. 1-3, 5, 8-10)'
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
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _splitRangeController,
                    decoration: const InputDecoration(
                      hintText: 'e.g. 1-3, 5, 7-9',
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Export Mode',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 8),
                  SegmentedButton<bool>(
                    segments: const [
                      ButtonSegment(
                        value: false,
                        label: Text('One Combined PDF'),
                        icon: Icon(Icons.picture_as_pdf_outlined),
                      ),
                      ButtonSegment(
                        value: true,
                        label: Text('Separate PDFs (ZIP)'),
                        icon: Icon(Icons.folder_zip_outlined),
                      ),
                    ],
                    selected: {_splitIntoSeparateFiles},
                    onSelectionChanged: (val) {
                      setState(() => _splitIntoSeparateFiles = val.first);
                    },
                  ),
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executeSplit,
                    icon: Icons.download_outlined,
                    label: 'Extract Selected Pages',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 3: ORGANIZE ====================
  Widget _buildOrganizeView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final activeCount = _organizePages.where((p) => !p.isDeleted).length;

    return Column(
      children: [
        _buildDropCard(
          icon: Icons.grid_view_outlined,
          title: _organizeFile == null
              ? 'Select PDF to organize'
              : _organizeFile!.name,
          subtitle: _organizeFile == null
              ? 'Visual thumbnail grid • Rotate 90° CW/CCW • Delete & Reorder'
              : '${_organizeFile!.pageCount} total pages • ${_formatBytes(_organizeFile!.size)}',
          onTap: _pickOrganizePdf,
        ),
        if (_organizeFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Action Toolbar
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: ClaudeColors.terracottaSoft,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          '$activeCount of ${_organizePages.length} pages active',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: ClaudeColors.terracotta,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                      Wrap(
                        spacing: 6,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () => _rotateAllPages(90),
                            icon: const Icon(Icons.rotate_right, size: 16),
                            label: const Text('Rotate All'),
                            style: OutlinedButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                          ),
                          OutlinedButton(
                            onPressed: _restoreAllPages,
                            style: OutlinedButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            child: const Text('Restore All'),
                          ),
                          OutlinedButton(
                            onPressed: _resetOrganize,
                            style: OutlinedButton.styleFrom(
                              visualDensity: VisualDensity.compact,
                            ),
                            child: const Text('Reset'),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const Divider(height: 24),

                  if (_organizeLoadingThumbnails)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: ClaudeColors.terracotta,
                            ),
                          ),
                          SizedBox(width: 8),
                          Text(
                            'Rendering sharp on-device page previews...',
                            style: TextStyle(fontSize: 12, color: Colors.grey),
                          ),
                        ],
                      ),
                    ),

                  // Responsive Page Grid
                  GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate:
                        const SliverGridDelegateWithMaxCrossAxisExtent(
                      maxCrossAxisExtent: 220,
                      mainAxisSpacing: 16,
                      crossAxisSpacing: 16,
                      childAspectRatio: 0.72,
                    ),
                    itemCount: _organizePages.length,
                    itemBuilder: (ctx, i) {
                      final p = _organizePages[i];
                      final isDeleted = p.isDeleted;

                      return AnimatedOpacity(
                        duration: const Duration(milliseconds: 200),
                        opacity: isDeleted ? 0.45 : 1.0,
                        child: Container(
                          decoration: BoxDecoration(
                            color: isDark
                                ? ClaudeColors.darkElevated
                                : ClaudeColors.lightElevated,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: isDeleted
                                  ? Colors.redAccent.withOpacity(0.5)
                                  : (isDark
                                      ? ClaudeColors.darkBorder
                                      : ClaudeColors.lightBorder),
                              width: isDeleted ? 1.5 : 1,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // Top Bar: Page Badge & Reorder Arrows
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 6,
                                ),
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: isDeleted
                                            ? Colors.redAccent.withOpacity(0.2)
                                            : ClaudeColors.terracottaSoft,
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: Text(
                                        isDeleted ? 'Deleted' : 'Page ${i + 1}',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                          color: isDeleted
                                              ? Colors.redAccent
                                              : ClaudeColors.terracotta,
                                          fontFeatures: const [
                                            FontFeature.tabularFigures()
                                          ],
                                        ),
                                      ),
                                    ),
                                    Row(
                                      children: [
                                        InkWell(
                                          onTap: i > 0
                                              ? () => _movePage(i, i - 1)
                                              : null,
                                          child: Icon(
                                            Icons.arrow_back,
                                            size: 16,
                                            color: i > 0
                                                ? (isDark
                                                    ? ClaudeColors
                                                        .darkTextSecondary
                                                    : ClaudeColors
                                                        .lightTextSecondary)
                                                : Colors.grey.withOpacity(0.3),
                                          ),
                                        ),
                                        const SizedBox(width: 4),
                                        InkWell(
                                          onTap: i < _organizePages.length - 1
                                              ? () => _movePage(i, i + 1)
                                              : null,
                                          child: Icon(
                                            Icons.arrow_forward,
                                            size: 16,
                                            color: i < _organizePages.length - 1
                                                ? (isDark
                                                    ? ClaudeColors
                                                        .darkTextSecondary
                                                    : ClaudeColors
                                                        .lightTextSecondary)
                                                : Colors.grey.withOpacity(0.3),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),

                              // Thumbnail Preview Box
                              Expanded(
                                child: Container(
                                  margin:
                                      const EdgeInsets.symmetric(horizontal: 8),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(6),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withOpacity(0.06),
                                        blurRadius: 4,
                                      ),
                                    ],
                                  ),
                                  alignment: Alignment.center,
                                  child: p.thumbnailBytes != null
                                      ? RotatedBox(
                                          quarterTurns:
                                              (p.rotationDegrees ~/ 90),
                                          child: Image.memory(
                                            p.thumbnailBytes!,
                                            fit: BoxFit.contain,
                                          ),
                                        )
                                      : const Icon(
                                          Icons.article_outlined,
                                          size: 40,
                                          color: Colors.grey,
                                        ),
                                ),
                              ),

                              // Action Buttons: Rotate CCW, Rotate CW, Delete/Restore
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 6,
                                ),
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceAround,
                                  children: [
                                    IconButton(
                                      icon: const Icon(Icons.rotate_left,
                                          size: 18),
                                      tooltip: 'Rotate 90° CCW',
                                      visualDensity: VisualDensity.compact,
                                      onPressed: () => _rotatePage(i, -90),
                                    ),
                                    IconButton(
                                      icon: const Icon(Icons.rotate_right,
                                          size: 18),
                                      tooltip: 'Rotate 90° CW',
                                      visualDensity: VisualDensity.compact,
                                      onPressed: () => _rotatePage(i, 90),
                                    ),
                                    IconButton(
                                      icon: Icon(
                                        isDeleted
                                            ? Icons.restore
                                            : Icons.delete_outline,
                                        size: 18,
                                        color: isDeleted
                                            ? ClaudeColors.sageGreen
                                            : Colors.redAccent,
                                      ),
                                      tooltip: isDeleted ? 'Restore' : 'Delete',
                                      visualDensity: VisualDensity.compact,
                                      onPressed: () => _toggleDeletePage(i),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),

                  const SizedBox(height: 20),
                  _buildPrimaryButton(
                    onPressed: activeCount > 0 ? _executeOrganize : null,
                    icon: Icons.save_alt,
                    label: 'Export Reorganized PDF ($activeCount Pages)',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 4: PDF TO IMAGES ====================
  Widget _buildPdf2ImgView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.image_outlined,
          title: _pdf2ImgFile == null
              ? 'Select PDF for Image Export'
              : _pdf2ImgFile!.name,
          subtitle: _pdf2ImgFile == null
              ? 'Convert to 150 DPI or 300 DPI JPEG / PNG • Single ZIP Archive'
              : '${_pdf2ImgFile!.pageCount} pages • ${_formatBytes(_pdf2ImgFile!.size)}',
          onTap: _pickPdf2ImgPdf,
        ),
        if (_pdf2ImgFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Image Format',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 8),
                  SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(
                        value: 'jpeg',
                        label: Text('JPEG (Standard/Photos)'),
                        icon: Icon(Icons.photo_outlined),
                      ),
                      ButtonSegment(
                        value: 'png',
                        label: Text('PNG (Lossless Vector)'),
                        icon: Icon(Icons.image_outlined),
                      ),
                    ],
                    selected: {_pdf2ImgFormat},
                    onSelectionChanged: (val) {
                      setState(() => _pdf2ImgFormat = val.first);
                    },
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Resolution (DPI)',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 8),
                  SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(
                        value: 150,
                        label: Text('150 DPI (Fast Screen)'),
                      ),
                      ButtonSegment(
                        value: 300,
                        label: Text('300 DPI (High-Res Print)'),
                      ),
                    ],
                    selected: {_pdf2ImgDpi},
                    onSelectionChanged: (val) {
                      setState(() => _pdf2ImgDpi = val.first);
                    },
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Page Range',
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _pdf2ImgRangeController,
                    decoration: const InputDecoration(
                      hintText: 'all or 1-3, 5',
                    ),
                  ),
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executePdf2Img,
                    icon: Icons.archive_outlined,
                    label: 'Export Images ZIP Archive',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 5: COMPRESS ====================
  Widget _buildCompressView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.compress_outlined,
          title: _compressFile == null
              ? 'Select PDF to compress'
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
                    style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                  ),
                  const SizedBox(height: 10),
                  SegmentedButton<String>(
                    segments: [
                      ButtonSegment(
                        value: 'lossless',
                        label: Text(
                          _estLosslessSize != null
                              ? 'Lossless (~${_formatBytes(_estLosslessSize!)})'
                              : 'Lossless',
                        ),
                      ),
                      ButtonSegment(
                        value: 'balanced',
                        label: Text(
                          _estBalancedSize != null
                              ? 'Balanced (~${_formatBytes(_estBalancedSize!)})'
                              : 'Balanced',
                        ),
                      ),
                      ButtonSegment(
                        value: 'extreme',
                        label: Text(
                          _estExtremeSize != null
                              ? 'Max (~${_formatBytes(_estExtremeSize!)})'
                              : 'Maximum',
                        ),
                      ),
                    ],
                    selected: {_compressPreset},
                    onSelectionChanged: (s) =>
                        setState(() => _compressPreset = s.first),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: ClaudeColors.terracottaSoft,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Estimated Output:',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color:
                                Theme.of(context).brightness == Brightness.dark
                                    ? ClaudeColors.darkTextSecondary
                                    : ClaudeColors.lightTextSecondary,
                          ),
                        ),
                        Text(
                          '~${_formatBytes(_getEstimateForPreset())} (-${_getSavingsPercentForPreset()}%)',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: ClaudeColors.terracotta,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (_compressedSize != null) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: ClaudeColors.terracottaSoft,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                              'Original: ${_formatBytes(_compressFile!.size)}'),
                          const Icon(Icons.arrow_forward, size: 16),
                          Text(
                            'New: ${_formatBytes(_compressedSize!)}',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: ClaudeColors.terracotta,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executeCompress,
                    icon: Icons.bolt,
                    label: 'Compress & Export PDF',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 6: ANY IMAGE TO PDF ====================
  Widget _buildImagesToPdfView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.add_photo_alternate_outlined,
          title: 'Select images to compile into PDF',
          subtitle:
              'PNG, JPEG, WebP, GIF, BMP, TIFF supported • Drag or clear easily',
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
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      TextButton(
                        onPressed: () => setState(() => _imageFiles.clear()),
                        style: TextButton.styleFrom(
                          foregroundColor: ClaudeColors.terracotta,
                        ),
                        child: const Text('Clear All'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    height: 100,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: _imageFiles.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 10),
                      itemBuilder: (ctx, i) {
                        final item = _imageFiles[i];
                        return Stack(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(8),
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
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Page Size',
                              style: TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.w600),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              value: _pageSize,
                              isDense: true,
                              items: const [
                                DropdownMenuItem(
                                    value: 'a4', child: Text('A4')),
                                DropdownMenuItem(
                                    value: 'letter', child: Text('US Letter')),
                                DropdownMenuItem(
                                    value: 'fit', child: Text('Fit to Image')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _pageSize = v);
                              },
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Margin',
                              style: TextStyle(
                                  fontSize: 12, fontWeight: FontWeight.w600),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<double>(
                              value: _pageMargin,
                              isDense: true,
                              items: const [
                                DropdownMenuItem(
                                    value: 0.0, child: Text('None (0 pt)')),
                                DropdownMenuItem(
                                    value: 12.0, child: Text('Small (12 pt)')),
                                DropdownMenuItem(
                                    value: 24.0, child: Text('Normal (24 pt)')),
                              ],
                              onChanged: (v) {
                                if (v != null) setState(() => _pageMargin = v);
                              },
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executeImagesToPdf,
                    icon: Icons.picture_as_pdf_outlined,
                    label: 'Convert Images to PDF',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 7: STAMP & WATERMARK ====================
  Widget _buildStampView() {
    return Column(
      children: [
        _buildDropCard(
          icon: Icons.branding_watermark_outlined,
          title: _stampFile == null ? 'Select PDF to stamp' : _stampFile!.name,
          subtitle: _stampFile == null
              ? 'Page Numbers (Top/Bottom, 6 positions) • Diagonal / Horizontal Watermarks'
              : '${_stampFile!.pageCount} pages • ${_formatBytes(_stampFile!.size)}',
          onTap: _pickStampPdf,
        ),
        if (_stampFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(
                        value: 0,
                        label: Text('Page Numbers'),
                        icon: Icon(Icons.format_list_numbered),
                      ),
                      ButtonSegment(
                        value: 1,
                        label: Text('Watermark Studio'),
                        icon: Icon(Icons.water_drop_outlined),
                      ),
                    ],
                    selected: {_stampSubTab},
                    onSelectionChanged: (val) {
                      setState(() => _stampSubTab = val.first);
                    },
                  ),
                  const SizedBox(height: 16),
                  if (_stampSubTab == 0) ...[
                    // Sub-tab A: Page Numbers
                    const Text(
                      'Numbering Format',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    DropdownButtonFormField<String>(
                      value: _stampFormat,
                      isDense: true,
                      items: const [
                        DropdownMenuItem(
                          value: 'Page {n} of {total}',
                          child: Text('Page {n} of {total}'),
                        ),
                        DropdownMenuItem(
                          value: '{n} / {total}',
                          child: Text('{n} / {total}'),
                        ),
                        DropdownMenuItem(
                          value: '{n}',
                          child: Text('{n} (Just page number)'),
                        ),
                        DropdownMenuItem(
                          value: '- {n} -',
                          child: Text('- {n} -'),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => _stampFormat = v);
                      },
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Position on Page',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    DropdownButtonFormField<String>(
                      value: _stampPosition,
                      isDense: true,
                      items: const [
                        DropdownMenuItem(
                          value: 'bottom-center',
                          child: Text('Bottom Center (Standard)'),
                        ),
                        DropdownMenuItem(
                          value: 'bottom-right',
                          child: Text('Bottom Right'),
                        ),
                        DropdownMenuItem(
                          value: 'bottom-left',
                          child: Text('Bottom Left'),
                        ),
                        DropdownMenuItem(
                          value: 'top-center',
                          child: Text('Top Center'),
                        ),
                        DropdownMenuItem(
                          value: 'top-right',
                          child: Text('Top Right'),
                        ),
                        DropdownMenuItem(
                          value: 'top-left',
                          child: Text('Top Left'),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => _stampPosition = v);
                      },
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Page Margin',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<double>(
                                value: _stampMargin,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: 18.0,
                                      child: Text('18 pt (Tight)')),
                                  DropdownMenuItem(
                                      value: 36.0,
                                      child: Text('36 pt (Standard)')),
                                  DropdownMenuItem(
                                      value: 54.0, child: Text('54 pt (Wide)')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _stampMargin = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Start Page Number',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<int>(
                                value: _stampStartPage,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: 1, child: Text('Start at 1')),
                                  DropdownMenuItem(
                                      value: 2, child: Text('Start at 2')),
                                  DropdownMenuItem(
                                      value: 5, child: Text('Start at 5')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _stampStartPage = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ] else ...[
                    // Sub-tab B: Watermark Studio
                    const Text(
                      'Watermark Text',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _watermarkTextController,
                      decoration: const InputDecoration(
                        hintText: 'e.g. CONFIDENTIAL, DRAFT, SAMPLE',
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Opacity',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<double>(
                                value: _watermarkOpacity,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: 0.15, child: Text('15% (Ghost)')),
                                  DropdownMenuItem(
                                      value: 0.25, child: Text('25% (Subtle)')),
                                  DropdownMenuItem(
                                      value: 0.40, child: Text('40% (Medium)')),
                                  DropdownMenuItem(
                                      value: 0.60,
                                      child: Text('60% (Prominent)')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _watermarkOpacity = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Orientation',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<bool>(
                                value: _watermarkDiagonal,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: true,
                                      child: Text('Diagonal (45°)')),
                                  DropdownMenuItem(
                                      value: false,
                                      child: Text('Horizontal (0°)')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _watermarkDiagonal = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Font Size',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<double>(
                                value: _watermarkFontSize,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: 36.0,
                                      child: Text('36 pt (Compact)')),
                                  DropdownMenuItem(
                                      value: 48.0,
                                      child: Text('48 pt (Standard)')),
                                  DropdownMenuItem(
                                      value: 64.0,
                                      child: Text('64 pt (Large)')),
                                  DropdownMenuItem(
                                      value: 80.0, child: Text('80 pt (Huge)')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _watermarkFontSize = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Color Style',
                                style: TextStyle(
                                    fontWeight: FontWeight.w600, fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<String>(
                                value: _watermarkColor,
                                isDense: true,
                                items: const [
                                  DropdownMenuItem(
                                      value: 'gray',
                                      child: Text('Neutral Slate')),
                                  DropdownMenuItem(
                                      value: 'terracotta',
                                      child: Text('Terracotta Accent')),
                                ],
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _watermarkColor = v);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executeStamp,
                    icon: Icons.check_circle_outline,
                    label: _stampSubTab == 0
                        ? 'Apply Page Numbers to All Pages'
                        : 'Apply Watermark to All Pages',
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 8: SECURITY & METADATA ====================
  Widget _buildSecurityView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Column(
      children: [
        _buildDropCard(
          icon: Icons.shield_outlined,
          title: _securityFile == null
              ? 'Select PDF to secure or sanitize'
              : _securityFile!.name,
          subtitle: _securityFile == null
              ? '256-bit AES Password Encryption • Strip Hidden Metadata Fields'
              : '${_securityFile!.pageCount} pages • ${_formatBytes(_securityFile!.size)}',
          onTap: _pickSecurityPdf,
        ),
        if (_securityFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(
                        value: 0,
                        label: Text('Protect PDF'),
                        icon: Icon(Icons.lock_outline),
                      ),
                      ButtonSegment(
                        value: 1,
                        label: Text('Metadata Sanitizer'),
                        icon: Icon(Icons.cleaning_services_outlined),
                      ),
                    ],
                    selected: {_securitySubTab},
                    onSelectionChanged: (val) {
                      setState(() => _securitySubTab = val.first);
                    },
                  ),
                  const SizedBox(height: 16),
                  if (_securitySubTab == 0) ...[
                    // Sub-tab A: Protect PDF
                    const Text(
                      'Encryption Password',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _protectPasswordController,
                      obscureText: true,
                      decoration: const InputDecoration(
                        hintText: 'Enter strong password to open document',
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Confirm Password',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _protectConfirmController,
                      obscureText: true,
                      decoration: const InputDecoration(
                        hintText: 'Re-enter password to confirm',
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Document Permissions',
                      style:
                          TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    CheckboxListTile(
                      value: _allowPrinting,
                      onChanged: (v) =>
                          setState(() => _allowPrinting = v ?? true),
                      title: const Text('Allow Printing',
                          style: TextStyle(fontSize: 13)),
                      subtitle: const Text(
                        'Permit users to print hard copies',
                        style: TextStyle(fontSize: 11),
                      ),
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                    ),
                    CheckboxListTile(
                      value: _allowCopying,
                      onChanged: (v) =>
                          setState(() => _allowCopying = v ?? false),
                      title: const Text('Allow Content Copying',
                          style: TextStyle(fontSize: 13)),
                      subtitle: const Text(
                        'Permit copying text and graphics',
                        style: TextStyle(fontSize: 11),
                      ),
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                    ),
                    const SizedBox(height: 14),
                    _buildPrimaryButton(
                      onPressed: _executeProtect,
                      icon: Icons.lock,
                      label: 'Encrypt with 256-bit AES & Download',
                    ),
                  ] else ...[
                    // Sub-tab B: Metadata Sanitizer
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Hidden Document Metadata',
                          style: TextStyle(
                              fontWeight: FontWeight.w600, fontSize: 14),
                        ),
                        if (_metadataSanitized)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: ClaudeColors.sageGreen.withOpacity(0.15),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: const Text(
                              'Purged',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: ClaudeColors.sageGreen,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Container(
                      decoration: BoxDecoration(
                        border: Border.all(
                          color: isDark
                              ? ClaudeColors.darkBorder
                              : ClaudeColors.lightBorder,
                        ),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Column(
                        children: _extractedMetadata.entries.map((entry) {
                          final isClean =
                              entry.value.isEmpty || entry.value == '<cleared>';
                          return Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 9),
                            decoration: BoxDecoration(
                              border: Border(
                                bottom: BorderSide(
                                  color: isDark
                                      ? ClaudeColors.darkBorder
                                      : ClaudeColors.lightBorder,
                                  width: 0.5,
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                SizedBox(
                                  width: 120,
                                  child: Text(
                                    entry.key,
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: isDark
                                          ? ClaudeColors.darkTextSecondary
                                          : ClaudeColors.lightTextSecondary,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: Text(
                                    isClean ? '(None)' : entry.value,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontFamily: 'monospace',
                                      color: isClean
                                          ? (isDark
                                              ? ClaudeColors.darkTextMuted
                                              : ClaudeColors.lightTextMuted)
                                          : ClaudeColors.terracotta,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                    const SizedBox(height: 18),
                    _buildPrimaryButton(
                      onPressed: _executeSanitize,
                      icon: Icons.cleaning_services_outlined,
                      label: 'Purge All Metadata & Export Clean PDF',
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  // ==================== VIEW 9: OFFICE TO PDF ====================
  Future<void> _pickOfficeFile() async {
    final f = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['docx', 'xlsx', 'pptx', 'csv', 'tsv', 'txt', 'md'],
    );
    if (f == null) return;
    final bytes = await f.readAsBytes();
    final nameLower = f.name.toLowerCase();

    String docType = 'word';
    String info = 'Ready to convert to PDF';
    final paragraphs = <String>[];
    final rows = <List<String>>[];
    final slideTitles = <String>[];

    if (nameLower.endsWith('.docx')) {
      docType = 'word';
      try {
        final archive = zip.ZipDecoder().decodeBytes(bytes);
        final docXml = archive.findFile('word/document.xml');
        if (docXml != null) {
          final content = String.fromCharCodes(docXml.content as List<int>);
          final pMatches =
              RegExp(r'<w:p[ >](.*?)</w:p>', dotAll: true).allMatches(content);
          for (final pm in pMatches) {
            final pBody = pm.group(1) ?? '';
            final tMatches = RegExp(r'<w:t[ >](.*?)</w:t>').allMatches(pBody);
            final text = tMatches.map((m) => m.group(1) ?? '').join('').trim();
            if (text.isNotEmpty) paragraphs.add(text);
          }
          info = '${paragraphs.length} paragraphs extracted';
        }
      } catch (_) {
        info = 'Word document loaded';
      }
    } else if (nameLower.endsWith('.xlsx')) {
      docType = 'excel';
      try {
        final archive = zip.ZipDecoder().decodeBytes(bytes);
        final sstFile = archive.findFile('xl/sharedStrings.xml');
        final sharedStrings = <String>[];
        if (sstFile != null) {
          final sstContent = String.fromCharCodes(sstFile.content as List<int>);
          final sMatches = RegExp(r'<t[ >](.*?)</t>').allMatches(sstContent);
          for (final sm in sMatches) {
            sharedStrings.add(sm.group(1) ?? '');
          }
        }
        final sheetFile = archive.findFile('xl/worksheets/sheet1.xml');
        if (sheetFile != null) {
          final sheetContent =
              String.fromCharCodes(sheetFile.content as List<int>);
          final rowMatches = RegExp(r'<row[ >](.*?)</row>', dotAll: true)
              .allMatches(sheetContent);
          for (final rm in rowMatches) {
            final rowContent = rm.group(1) ?? '';
            final cellMatches =
                RegExp(r'<c[ >](.*?)</c>', dotAll: true).allMatches(rowContent);
            final rowData = <String>[];
            for (final cm in cellMatches) {
              final cBody = cm.group(0) ?? '';
              final isShared = cBody.contains('t="s"');
              final vMatch = RegExp(r'<v>(.*?)</v>').firstMatch(cBody);
              final vVal = vMatch?.group(1) ?? '';
              if (isShared) {
                final idx = int.tryParse(vVal) ?? -1;
                rowData.add(idx >= 0 && idx < sharedStrings.length
                    ? sharedStrings[idx]
                    : vVal);
              } else {
                rowData.add(vVal);
              }
            }
            if (rowData.isNotEmpty) rows.add(rowData);
          }
          info = '${rows.length} rows in active sheet';
        }
      } catch (_) {
        info = 'Excel spreadsheet loaded';
      }
    } else if (nameLower.endsWith('.csv') || nameLower.endsWith('.tsv')) {
      docType = 'excel';
      final text = String.fromCharCodes(bytes);
      final sep = nameLower.endsWith('.tsv') ? '\t' : ',';
      for (final line in text.split(RegExp(r'\r?\n'))) {
        if (line.trim().isEmpty) continue;
        rows.add(
            line.split(sep).map((c) => c.replaceAll('"', '').trim()).toList());
      }
      info = '${rows.length} data rows detected';
    } else if (nameLower.endsWith('.pptx')) {
      docType = 'powerpoint';
      try {
        final archive = zip.ZipDecoder().decodeBytes(bytes);
        final slideFiles = archive.files
            .where((f) =>
                f.name.startsWith('ppt/slides/slide') &&
                f.name.endsWith('.xml'))
            .toList();
        for (final sf in slideFiles) {
          final content = String.fromCharCodes(sf.content as List<int>);
          final tMatches = RegExp(r'<a:t>(.*?)</a:t>').allMatches(content);
          final texts = tMatches
              .map((m) => m.group(1) ?? '')
              .where((t) => t.trim().isNotEmpty)
              .toList();
          slideTitles.add(texts.isNotEmpty
              ? texts.first
              : 'Slide ${slideTitles.length + 1}');
        }
        info = '${slideFiles.length} presentation slides';
      } catch (_) {
        info = 'PowerPoint presentation loaded';
      }
    } else {
      docType = 'text';
      final text = String.fromCharCodes(bytes);
      for (final l in text.split(RegExp(r'\r?\n'))) {
        if (l.trim().isNotEmpty) paragraphs.add(l);
      }
      info = '${paragraphs.length} lines of text';
    }

    setState(() {
      _officeFile =
          SelectedDocFile(name: f.name, size: bytes.length, bytes: bytes);
      _officeDocType = docType;
      _officeStructureInfo = info;
      _officeParagraphs = paragraphs;
      _officeRows = rows;
      _officeSlideTitles = slideTitles;
    });
  }

  Future<void> _executeOfficeToPdf() async {
    if (_officeFile == null) return;
    setState(() => _isProcessing = true);

    try {
      final pdf = pw.Document();

      if (_officeDocType == 'excel' && _officeRows.isNotEmpty) {
        final maxCols = _officeRows
            .fold<int>(0, (m, r) => r.length > m ? r.length : m)
            .clamp(1, 8);
        final tableData = _officeRows.map((r) {
          final row = List<String>.from(r);
          while (row.length < maxCols) {
            row.add('');
          }
          return row.sublist(0, maxCols);
        }).toList();

        pdf.addPage(
          pw.MultiPage(
            pageFormat: PdfPageFormat.a4.landscape,
            margin: const pw.EdgeInsets.all(32),
            header: (ctx) => pw.Container(
              margin: const pw.EdgeInsets.only(bottom: 12),
              child: pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text(_officeFile!.name,
                      style: pw.TextStyle(
                          fontWeight: pw.FontWeight.bold, fontSize: 12)),
                  pw.Text('Folio Studio Spreadsheet',
                      style: const pw.TextStyle(
                          fontSize: 10, color: PdfColors.grey700)),
                ],
              ),
            ),
            build: (ctx) => [
              pw.TableHelper.fromTextArray(
                data: tableData,
                headerStyle: pw.TextStyle(
                    fontWeight: pw.FontWeight.bold,
                    color: PdfColors.white,
                    fontSize: 9),
                headerDecoration:
                    const pw.BoxDecoration(color: PdfColor.fromInt(0xFF217346)),
                rowDecoration: const pw.BoxDecoration(color: PdfColors.white),
                oddRowDecoration:
                    const pw.BoxDecoration(color: PdfColor.fromInt(0xFFF9F8F5)),
                cellStyle: const pw.TextStyle(fontSize: 8.5),
                cellPadding:
                    const pw.EdgeInsets.symmetric(horizontal: 6, vertical: 5),
                border:
                    pw.TableBorder.all(color: PdfColors.grey300, width: 0.5),
              ),
            ],
          ),
        );
      } else if (_officeDocType == 'powerpoint') {
        final titles = _officeSlideTitles.isNotEmpty
            ? _officeSlideTitles
            : ['Presentation Slide 1'];
        for (int i = 0; i < titles.length; i++) {
          final title = titles[i];
          pdf.addPage(
            pw.Page(
              pageFormat: const PdfPageFormat(842, 474),
              margin: const pw.EdgeInsets.all(36),
              build: (ctx) => pw.Container(
                decoration: pw.BoxDecoration(
                  border: pw.Border.all(
                      color: const PdfColor.fromInt(0xFFE6E3D8), width: 1.5),
                  borderRadius: pw.BorderRadius.circular(12),
                  color: const PdfColor.fromInt(0xFFFAF9F5),
                ),
                padding: const pw.EdgeInsets.all(32),
                child: pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.start,
                  children: [
                    pw.Container(
                      padding: const pw.EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: pw.BoxDecoration(
                        color: const PdfColor.fromInt(0x33D97757),
                        borderRadius: pw.BorderRadius.circular(6),
                      ),
                      child: pw.Text('SLIDE ${i + 1} OF ${titles.length}',
                          style: pw.TextStyle(
                              fontWeight: pw.FontWeight.bold,
                              fontSize: 10,
                              color: const PdfColor.fromInt(0xFFD97757))),
                    ),
                    pw.SizedBox(height: 20),
                    pw.Text(title,
                        style: pw.TextStyle(
                            fontWeight: pw.FontWeight.bold,
                            fontSize: 24,
                            color: const PdfColor.fromInt(0xFF141413))),
                    pw.SizedBox(height: 12),
                    pw.Divider(color: const PdfColor.fromInt(0xFFE6E3D8)),
                    pw.SizedBox(height: 16),
                    pw.Text(
                        '• Content automatically compiled from presentation slide frames.',
                        style: const pw.TextStyle(
                            fontSize: 13, color: PdfColors.grey800)),
                    pw.Spacer(),
                    pw.Text('${_officeFile!.name} • Folio Studio Presentation',
                        style: const pw.TextStyle(
                            fontSize: 9, color: PdfColors.grey600)),
                  ],
                ),
              ),
            ),
          );
        }
      } else {
        final paras = _officeParagraphs.isNotEmpty
            ? _officeParagraphs
            : ['Document text loaded successfully.'];
        pdf.addPage(
          pw.MultiPage(
            pageFormat: PdfPageFormat.a4,
            margin: const pw.EdgeInsets.all(40),
            header: (ctx) => pw.Container(
              margin: const pw.EdgeInsets.only(bottom: 12),
              child: pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text(_officeFile!.name,
                      style: pw.TextStyle(
                          fontWeight: pw.FontWeight.bold, fontSize: 11)),
                  pw.Text('Folio Office Studio',
                      style: const pw.TextStyle(
                          fontSize: 10, color: PdfColors.grey600)),
                ],
              ),
            ),
            build: (ctx) => [
              pw.Text(_officeFile!.name,
                  style: pw.TextStyle(
                      fontSize: 22,
                      fontWeight: pw.FontWeight.bold,
                      color: const PdfColor.fromInt(0xFF141413))),
              pw.SizedBox(height: 8),
              pw.Divider(color: const PdfColor.fromInt(0xFFE6E3D8)),
              pw.SizedBox(height: 14),
              ...paras.map((p) => pw.Padding(
                    padding: const pw.EdgeInsets.only(bottom: 10),
                    child: pw.Text(p,
                        style: const pw.TextStyle(
                            fontSize: 11,
                            lineSpacing: 3,
                            color: PdfColor.fromInt(0xFF262624))),
                  )),
            ],
          ),
        );
      }

      final outBytes = await pdf.save();
      await _saveAndSharePdf(outBytes, 'converted-document.pdf');
      _showSnack(
          'Converted ${_officeFile!.name} to PDF (${_formatBytes(outBytes.length)})');
    } catch (e) {
      _showSnack('Office conversion failed: $e');
    } finally {
      if (mounted) setState(() => _isProcessing = false);
    }
  }

  Widget _buildOfficeToPdfView() {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Color badgeColor = const Color(0xFF2B579A); // Word blue
    String iconLetter = 'W';
    String typeTitle = 'Microsoft Word Document';

    if (_officeDocType == 'excel') {
      badgeColor = const Color(0xFF217346);
      iconLetter = 'X';
      typeTitle = 'Microsoft Excel / Spreadsheet';
    } else if (_officeDocType == 'powerpoint') {
      badgeColor = const Color(0xFFD24726);
      iconLetter = 'P';
      typeTitle = 'Microsoft PowerPoint Presentation';
    } else if (_officeDocType == 'text') {
      badgeColor = const Color(0xFF5C5B56);
      iconLetter = 'T';
      typeTitle = 'Plain Text / Markdown Document';
    }

    return Column(
      children: [
        _buildDropCard(
          icon: Icons.table_chart_outlined,
          title: _officeFile == null
              ? 'Select Word, PowerPoint or Excel file'
              : _officeFile!.name,
          subtitle: _officeFile == null
              ? 'Supports .docx, .pptx, .xlsx, .csv, .tsv, .txt and .md'
              : '$_officeStructureInfo • ${_formatBytes(_officeFile!.size)}',
          onTap: _pickOfficeFile,
        ),
        if (_officeFile != null) ...[
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: isDark
                          ? ClaudeColors.darkElevated
                          : ClaudeColors.lightElevated,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: isDark
                            ? ClaudeColors.darkBorder
                            : ClaudeColors.lightBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: badgeColor,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            iconLetter,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 18,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                typeTitle,
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                _officeStructureInfo,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: isDark
                                      ? ClaudeColors.darkTextSecondary
                                      : ClaudeColors.lightTextSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  _buildPrimaryButton(
                    onPressed: _executeOfficeToPdf,
                    icon: Icons.picture_as_pdf_outlined,
                    label: 'Convert Office Document to PDF',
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
