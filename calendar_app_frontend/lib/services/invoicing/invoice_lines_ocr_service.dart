import 'dart:convert';
import 'dart:typed_data';

import 'package:hexora/models/invoice/invoice_line.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:hexora/services/invoicing/invoice_lines_api.dart';
import 'package:hexora/services/invoicing/invoice_lines_ocr_models.dart';
import 'package:hexora/services/invoicing/invoice_lines_ocr_normalizer.dart';
import 'package:http/http.dart' as http;

typedef OcrTelemetryHook = void Function(
  String event,
  Map<String, dynamic> payload,
);

typedef CreateInvoiceLineFn = Future<InvoiceLine> Function(
  String invoiceId,
  InvoiceLine line,
);

class InvoiceLinesOcrService {
  InvoiceLinesOcrService({
    InvoiceLinesApi? linesApi,
    http.Client? client,
    OcrTelemetryHook? telemetry,
  })  : _linesApi = linesApi ?? InvoiceLinesApi(),
        _client = client ?? http.Client(),
        _telemetry = telemetry;

  final InvoiceLinesApi _linesApi;
  final http.Client _client;
  final OcrTelemetryHook? _telemetry;

  Uri _extractUri(String invoiceId) => Uri.parse(
        '${ApiConstants.baseUrl}/invoices/$invoiceId/lines/extract-image',
      );

  Future<InvoiceAiChatResponse> chatAboutInvoice({
    required String invoiceId,
    required String message,
    required List<OcrExtractedLineDraft> draftLines,
    required String invoiceNote,
    required List<Map<String, String>> history,
    required String locale,
    String? groupingMode,
    OcrImageFile? file,
  }) async {
    final isEs = locale.toLowerCase().startsWith('es');
    final headers = await AuthenticatedHttpClient.authorizedHeaders(
      includeJsonContentType: false,
    );
    final authorization = headers['Authorization'];
    if (authorization == null || authorization.isEmpty) {
      throw OcrExtractionException(
        userMessage: isEs
            ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
            : 'Your session has expired. Sign in again.',
        debugMessage: 'Missing access token',
      );
    }
    final request = http.MultipartRequest(
      'POST',
      Uri.parse('${ApiConstants.baseUrl}/invoices/$invoiceId/lines/ai-chat'),
    );
    request.headers['Authorization'] = authorization;
    request.fields['message'] = message;
    request.fields['locale'] = locale;
    if (groupingMode != null) request.fields['groupingMode'] = groupingMode;
    request.fields['draftLines'] =
        jsonEncode(draftLines.map((e) => e.toJson()).toList());
    request.fields['invoiceNote'] = invoiceNote;
    request.fields['history'] = jsonEncode(history);
    if (file != null) {
      request.files.add(http.MultipartFile.fromBytes(
        'image',
        file.bytes,
        filename: file.fileName,
      ));
    }
    late final http.StreamedResponse streamed;
    try {
      streamed = await _client.send(request);
    } catch (error) {
      throw OcrExtractionException(
        userMessage: isEs
            ? 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
            : 'Could not connect to the server. Check your connection and try again.',
        debugMessage: error.toString(),
      );
    }
    final response = await http.Response.fromStream(streamed);
    dynamic decoded;
    try {
      decoded = response.body.isEmpty ? null : jsonDecode(response.body);
    } catch (error) {
      throw OcrExtractionException(
        statusCode: response.statusCode,
        userMessage: isEs
            ? 'No se pudo interpretar la respuesta de la IA.'
            : 'The AI response could not be read.',
        debugMessage: error.toString(),
      );
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = decoded is Map ? decoded['message']?.toString() : null;
      throw OcrExtractionException(
        statusCode: response.statusCode,
        userMessage: message ?? (isEs
            ? 'No se pudo preparar la revisión de la factura.'
            : 'Could not prepare the invoice revision.'),
        debugMessage: message ?? response.reasonPhrase ?? 'Request failed',
      );
    }
    final data = decoded is Map
        ? Map<String, dynamic>.from(decoded)
        : <String, dynamic>{};
    final rawLines = data['draftLines'];
    if (rawLines is! List) {
      throw OcrExtractionException(
        userMessage: isEs
            ? 'No se pudo interpretar la respuesta de la IA.'
            : 'The AI response could not be read.',
        debugMessage: 'Missing draftLines',
      );
    }
    return InvoiceAiChatResponse(
      reply: data['reply']?.toString() ?? '',
      invoiceNote: data['invoiceNote'] is String ? data['invoiceNote'] as String : null,
      requiresSingleInvoice: data['requiresSingleInvoice'] == true,
      hasMathCorrections: data['hasMathCorrections'] == true,
      outOfScope: data['outOfScope'] == true,
      draftLines: [
        for (var i = 0; i < rawLines.length; i++)
          normalizeExtractedLine(rawLines[i], i),
      ],
    );
  }

  Future<Uint8List> previewAiProposalPdf({
    required String invoiceId,
    required List<OcrExtractedLineDraft> draftLines,
    required String invoiceNote,
    required String locale,
    required double discountAmount,
    required double discountPercent,
    String? groupingMode,
    List<Map<String, dynamic>>? organizationBlocks,
  }) async {
    final isEs = locale.toLowerCase().startsWith('es');
    final response = await AuthenticatedHttpClient.post(
      Uri.parse('${ApiConstants.baseUrl}/invoices/$invoiceId/lines/ai-preview'),
      client: _client,
      body: jsonEncode({
        'draftLines': draftLines.map((line) => line.toJson()).toList(),
        'invoiceNote': invoiceNote,
        'locale': locale,
        'discountAmount': discountAmount,
        'discountPercent': discountPercent,
        if (groupingMode != null) 'groupingMode': groupingMode,
        if (organizationBlocks != null) 'organizationBlocks': organizationBlocks,
      }),
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OcrExtractionException(
        statusCode: response.statusCode,
        userMessage: isEs
            ? 'No se pudo generar el PDF de la propuesta. Inténtalo de nuevo.'
            : 'Could not generate the proposal PDF. Please try again.',
        debugMessage: response.reasonPhrase ?? 'Preview request failed',
      );
    }
    if (response.bodyBytes.length < 5 ||
        ascii.decode(response.bodyBytes.sublist(0, 5), allowInvalid: true) !=
            '%PDF-') {
      throw OcrExtractionException(
        userMessage: isEs
            ? 'La vista previa PDF no es válida. Inténtalo de nuevo.'
            : 'The PDF preview is invalid. Please try again.',
        debugMessage: 'Invalid PDF response',
      );
    }
    return response.bodyBytes;
  }

  Future<OcrExtractResponse> extractInvoiceLinesFromImage({
    required String invoiceId,
    required OcrImageFile file,
    double? defaultTaxRate,
  }) async {
    _telemetry?.call('extraction_started', {
      'invoiceId': invoiceId,
      'fileName': file.fileName,
      if (defaultTaxRate != null) 'defaultTaxRate': defaultTaxRate,
    });

    try {
      final authHeaders = await AuthenticatedHttpClient.authorizedHeaders(
        includeJsonContentType: false,
      );
      final auth = authHeaders['Authorization'];
      if (auth == null || auth.isEmpty) {
        throw const OcrExtractionException(
          userMessage: 'No se pudo procesar la imagen.',
          debugMessage: 'Missing access token',
        );
      }

      final req = http.MultipartRequest('POST', _extractUri(invoiceId));
      req.headers['Authorization'] = auth;
      req.fields['method'] = 'openai';
      if (defaultTaxRate != null) {
        req.fields['defaultTaxRate'] = defaultTaxRate.toString();
      }
      req.files.add(http.MultipartFile.fromBytes(
        'image',
        file.bytes,
        filename: file.fileName,
      ));

      final streamed = await _client.send(req);
      final response = await http.Response.fromStream(streamed);

      dynamic decoded;
      if (response.body.isNotEmpty) {
        try {
          decoded = jsonDecode(response.body);
        } catch (_) {
          decoded = response.body;
        }
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        String backendMessage = response.reasonPhrase ?? 'Request failed';
        if (decoded is Map && decoded['message'] != null) {
          backendMessage = decoded['message'].toString();
        } else if (decoded is Map && decoded['error'] != null) {
          backendMessage = decoded['error'].toString();
        } else if (decoded is String && decoded.trim().isNotEmpty) {
          backendMessage = decoded.trim();
        }

        final normalizedMessage = backendMessage.toLowerCase();
        final errorCode = decoded is Map
            ? (decoded['code'] ?? decoded['errorCode'])?.toString().trim()
            : null;
        String userMessage;
        if (response.statusCode == 404 && errorCode == 'INVOICE_NOT_FOUND') {
          userMessage = 'Factura no encontrada.';
        } else if (response.statusCode == 400 ||
            errorCode == 'INVALID_IMAGE' ||
            errorCode == 'UNSUPPORTED_IMAGE') {
          userMessage = 'No se pudo procesar la imagen.';
        } else if (response.statusCode == 429) {
          userMessage =
              'Demasiadas solicitudes. Espera un momento y reintenta.';
        } else if (response.statusCode == 404 ||
            response.statusCode == 501 ||
            response.statusCode == 503 ||
            response.statusCode >= 500) {
          userMessage =
              'El servicio de extracción no está disponible. Inténtalo de nuevo más tarde.';
        } else if (normalizedMessage.contains('invalid invoiceid') ||
            normalizedMessage.contains('image file is required')) {
          userMessage = 'No se pudo procesar la imagen.';
        } else {
          userMessage = 'No se pudo procesar la imagen.';
        }

        throw OcrExtractionException(
          statusCode: response.statusCode,
          userMessage: userMessage,
          debugMessage: backendMessage,
        );
      }

      final normalized = normalizeExtractResponse(decoded);
      _telemetry?.call('extraction_completed', {
        'invoiceId': invoiceId,
        'lineCount': normalized.lineCount,
        'confidence': normalized.confidence,
      });
      return normalized;
    } on OcrExtractionException catch (e) {
      _telemetry?.call('extraction_failed', {
        'invoiceId': invoiceId,
        'statusCode': e.statusCode,
        'error': e.debugMessage,
      });
      rethrow;
    } catch (e) {
      _telemetry?.call('extraction_failed', {
        'invoiceId': invoiceId,
        'error': e.toString(),
      });
      throw OcrExtractionException(
        userMessage: 'No se pudo procesar la imagen.',
        debugMessage: e.toString(),
      );
    }
  }

  Future<InvoiceLine> createInvoiceLine(
    String invoiceId,
    OcrExtractedLineDraft line,
  ) {
    final payload = InvoiceLine(
      invoiceId: invoiceId,
      position: line.position,
      description: line.description,
      quantity: line.quantity,
      unit: line.unit,
      unitLabel: line.unitLabel,
      unitPrice: line.unitPrice,
      taxRate: line.taxRate,
      lineSubtotal: line.lineSubtotal,
      lineTax: line.lineTax,
      lineTotal: line.lineTotal,
      conceptTitle: line.conceptTitle,
      conceptItems: line.conceptItems,
      serviceDate: line.serviceDate,
      isCompositeConcept: line.isCompositeConcept,
      parseMethod: line.parseMethod,
    );
    return _linesApi.create(invoiceId, payload);
  }

  Future<OcrBulkSaveResult> createInvoiceLinesBulk(
    String invoiceId,
    List<OcrExtractedLineDraft> draftLines, {
    CreateInvoiceLineFn? createFn,
  }) async {
    final creator = createFn ??
        (String id, InvoiceLine line) async {
          return _linesApi.create(id, line);
        };

    _telemetry?.call('save_started', {
      'invoiceId': invoiceId,
      'lineCount': draftLines.length,
    });

    final sorted = List<OcrExtractedLineDraft>.from(draftLines)
      ..sort((a, b) => a.position.compareTo(b.position));

    final success = <OcrExtractedLineDraft>[];
    final failed = <OcrSaveFailure>[];

    for (var i = 0; i < sorted.length; i++) {
      final line = normalizeExtractedLine(sorted[i].toJson(), i);

      final validation = _validateLine(line);
      if (validation != null) {
        failed.add(OcrSaveFailure(index: i, line: line, reason: validation));
        continue;
      }

      try {
        final payload = InvoiceLine(
          invoiceId: invoiceId,
          position: line.position,
          description: line.description,
          quantity: line.quantity,
          unit: line.unit,
          unitLabel: line.unitLabel,
          unitPrice: line.unitPrice,
          taxRate: line.taxRate,
          lineSubtotal: line.lineSubtotal,
          lineTax: line.lineTax,
          lineTotal: line.lineTotal,
          conceptTitle: line.conceptTitle,
          conceptItems: line.conceptItems,
          serviceDate: line.serviceDate,
          isCompositeConcept: line.isCompositeConcept,
          parseMethod: line.parseMethod,
        );
        await creator(invoiceId, payload);
        success.add(line);
      } catch (e) {
        failed.add(OcrSaveFailure(
          index: i,
          line: line,
          reason: e.toString(),
        ));
      }
    }

    final result = OcrBulkSaveResult(success: success, failed: failed);
    _telemetry?.call('save_completed', {
      'invoiceId': invoiceId,
      'savedCount': result.savedCount,
      'failedCount': result.failedCount,
    });
    return result;
  }

  String? _validateLine(OcrExtractedLineDraft line) {
    if (line.description.trim().isEmpty) return 'Description is required';
    if (line.quantity <= 0) return 'Quantity must be greater than 0';
    if (line.unitPrice < 0) return 'Unit price must be >= 0';
    if (line.taxRate < 0) return 'Tax rate must be >= 0';
    return null;
  }
}
