import 'dart:typed_data';

import 'pdf_print_launcher_stub.dart'
    if (dart.library.html) 'pdf_print_launcher_web.dart';

/// Whether [printPdfBytes] can open a print dialog on this platform.
bool get canPrintPdfBytes => canPrintPdfBytesImpl;

/// Opens the platform print dialog for [bytes]. Returns false when the
/// browser refused, so callers can fall back to downloading the file.
Future<bool> printPdfBytes(Uint8List bytes) => printPdfBytesImpl(bytes);
