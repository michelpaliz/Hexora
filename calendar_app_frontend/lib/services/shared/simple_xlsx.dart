import 'dart:convert';
import 'dart:typed_data';

import 'package:archive/archive.dart';

/// Writes a single-sheet XLSX with a bold, frozen header row and an
/// auto-filter. Strings are stored as inline text so document numbers are
/// never reinterpreted; numbers use a two-decimal format. Supports up to 26
/// columns.
Uint8List buildSimpleXlsx({
  required List<List<Object?>> rows,
  required String sheetName,
  List<double> columnWidths = const [],
}) {
  final columnCount = rows.isEmpty ? 1 : rows.first.length;
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel =
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  String escape(String text) => const HtmlEscape().convert(
        text.replaceAll(
            RegExp(r'[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]'), ''),
      );
  final sheet = StringBuffer('<worksheet xmlns="$ns">'
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      '<cols>');
  for (var col = 0; col < columnWidths.length; col++) {
    sheet.write('<col min="${col + 1}" max="${col + 1}" '
        'width="${columnWidths[col]}" customWidth="1"/>');
  }
  sheet.write('</cols><sheetData>');
  for (var row = 0; row < rows.length; row++) {
    sheet.write('<row r="${row + 1}">');
    for (var col = 0; col < rows[row].length; col++) {
      final address = '${String.fromCharCode(65 + col)}${row + 1}';
      final value = rows[row][col];
      if (value == null) continue;
      if (value is num) {
        if (value.isFinite) {
          sheet.write('<c r="$address" s="2"><v>$value</v></c>');
        }
      } else {
        // Explicit strings keep document numbers intact and never become formulas.
        sheet.write('<c r="$address" t="inlineStr" s="${row == 0 ? 1 : 0}">'
            '<is><t xml:space="preserve">${escape(value.toString())}</t></is></c>');
      }
    }
    sheet.write('</row>');
  }
  sheet.write(
      '</sheetData><autoFilter ref="A1:${String.fromCharCode(64 + columnCount)}${rows.length}"/></worksheet>');
  final files = <String, String>{
    '[Content_Types].xml':
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels':
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="$rel/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="$ns" xmlns:r="$rel"><sheets>'
        '<sheet name="${escape(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="$rel/worksheet" Target="worksheets/sheet1.xml"/>'
            '<Relationship Id="rId2" Type="$rel/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<styleSheet xmlns="$ns">'
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
        '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml': sheet.toString(),
  };
  final archive = Archive();
  for (final entry in files.entries) {
    final bytes = utf8.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${entry.value}');
    archive.addFile(ArchiveFile(entry.key, bytes.length, bytes));
  }
  return Uint8List.fromList(ZipEncoder().encode(archive));
}
