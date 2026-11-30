import 'dart:async';
import 'dart:js_interop';
import 'dart:typed_data';

import 'package:web/web.dart' as html;

const bool canPrintPdfBytesImpl = true;

/// Loads the PDF into a hidden same-origin frame and prints that frame, so
/// the browser prints the document rather than the Hexora page.
Future<bool> printPdfBytesImpl(Uint8List bytes) {
  final blob = html.Blob(
      [bytes.toJS].toJS, html.BlobPropertyBag(type: 'application/pdf'));
  final url = html.URL.createObjectURL(blob);
  final frame = html.HTMLIFrameElement()
    ..title = 'PDF'
    ..style.position = 'fixed'
    ..style.right = '0'
    ..style.bottom = '0'
    ..style.width = '0'
    ..style.height = '0'
    ..style.border = '0';
  final completer = Completer<bool>();

  void cleanUp() {
    frame.remove();
    html.URL.revokeObjectURL(url);
  }

  frame.onload = ((html.Event _) {
    if (completer.isCompleted) return;
    try {
      final window = frame.contentWindow;
      if (window == null) {
        completer.complete(false);
        return;
      }
      window.focus();
      window.print();
      completer.complete(true);
    } catch (_) {
      completer.complete(false);
    }
  }).toJS;

  frame.src = url;
  html.document.body?.append(frame);
  // The print dialog keeps reading the frame while it is open.
  Timer(const Duration(minutes: 5), cleanUp);

  return completer.future.timeout(
    const Duration(seconds: 15),
    onTimeout: () {
      cleanUp();
      return false;
    },
  );
}
