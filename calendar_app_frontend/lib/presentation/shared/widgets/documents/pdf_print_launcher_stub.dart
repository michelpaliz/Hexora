import 'dart:typed_data';

// Native apps have no print integration; download or share the PDF instead.
const bool canPrintPdfBytesImpl = false;

Future<bool> printPdfBytesImpl(Uint8List bytes) async => false;
