import 'package:hexora/models/documents/private_document.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/documents/private_documents_api.dart';
import 'package:hexora/services/expenses/expenses_api.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';

/// Business-scoped Home metrics shared by the desktop dashboard and the
/// unified mobile Home, so equivalent figures always come from one definition.
class BusinessHomeSummary {
  const BusinessHomeSummary({
    required this.invoices,
    required this.paid,
    required this.pending,
    required this.activeClients,
    required this.recentInvoices,
    this.invoicesFailed = false,
    this.clientsFailed = false,
  });

  /// All invoices returned for the business.
  final int invoices;

  /// Invoices with a paid status or any registered payment (existing rule).
  final int paid;

  /// `invoices - paid` (existing rule).
  final int pending;

  /// Active clients only. This matches the Clients list, which hides inactive
  /// clients by default.
  final int activeClients;

  /// Most recent invoices by issue date (up to four).
  final List<Invoice> recentInvoices;

  final bool invoicesFailed;
  final bool clientsFailed;
}

/// Current-month totals from the existing invoice and expense summary
/// endpoints. A null amount means that source could not be loaded.
class BusinessFinanceSnapshot {
  const BusinessFinanceSnapshot({
    required this.from,
    required this.toExclusive,
    this.income,
    this.expenses,
  });

  final DateTime from;
  final DateTime toExclusive;
  final double? income;
  final double? expenses;
}

abstract class BusinessHomeDataSource {
  Future<BusinessHomeSummary> loadSummary(String groupId);
  Future<BusinessFinanceSnapshot> loadMonthFinance(
    String groupId, {
    DateTime? now,
  });
  Future<List<PrivateDocument>> loadRecentDocuments(String groupId);
}

class ApiBusinessHomeDataSource implements BusinessHomeDataSource {
  ApiBusinessHomeDataSource({
    InvoicesApi? invoicesApi,
    ClientsApi? clientsApi,
    ExpensesApi? expensesApi,
    PrivateDocumentsApi? documentsApi,
  })  : _invoices = invoicesApi,
        _clients = clientsApi,
        _expenses = expensesApi,
        _documents = documentsApi;

  final InvoicesApi? _invoices;
  final ClientsApi? _clients;
  final ExpensesApi? _expenses;
  final PrivateDocumentsApi? _documents;

  /// Concurrent requests for the same business share one in-flight load.
  static final Map<String, Future<BusinessHomeSummary>> _inFlightSummaries = {};

  @override
  Future<BusinessHomeSummary> loadSummary(String groupId) {
    final key = groupId.trim();
    final pending = _inFlightSummaries[key];
    if (pending != null) return pending;
    final future = _loadSummary(key);
    _inFlightSummaries[key] = future;
    future.whenComplete(() {
      if (identical(_inFlightSummaries[key], future)) {
        _inFlightSummaries.remove(key);
      }
    }).ignore();
    return future;
  }

  Future<BusinessHomeSummary> _loadSummary(String groupId) async {
    var invoices = 0, paid = 0, clients = 0;
    var recent = const <Invoice>[];
    var invoicesFailed = false, clientsFailed = false;
    await Future.wait([
      () async {
        try {
          final list = await (_invoices ?? InvoicesApi()).listByGroup(groupId);
          invoices = list.length;
          paid = list.where(isInvoiceCountedAsPaid).length;
          recent = ([...list]..sort((a, b) => (b.issueDate ?? DateTime(0))
                  .compareTo(a.issueDate ?? DateTime(0))))
              .take(4)
              .toList(growable: false);
        } catch (_) {
          invoicesFailed = true;
        }
      }(),
      () async {
        try {
          final list = await (_clients ?? ClientsApi())
              .list(groupId: groupId, active: true);
          clients = list.length;
        } catch (_) {
          clientsFailed = true;
        }
      }(),
    ]);
    return BusinessHomeSummary(
      invoices: invoices,
      paid: paid,
      pending: invoices - paid,
      activeClients: clients,
      recentInvoices: recent,
      invoicesFailed: invoicesFailed,
      clientsFailed: clientsFailed,
    );
  }

  @override
  Future<BusinessFinanceSnapshot> loadMonthFinance(
    String groupId, {
    DateTime? now,
  }) async {
    final today = now ?? DateTime.now();
    final from = DateTime(today.year, today.month, 1);
    final toExclusive = DateTime(today.year, today.month + 1, 1);
    // Same calendar-period convention as the VAT summary view.
    final fromParam = _apiDate(from);
    final toParam = _apiDate(toExclusive);
    double? income, expenses;
    await Future.wait([
      () async {
        try {
          final summary = await (_invoices ?? InvoicesApi()).getSummary(
            groupId: groupId,
            status: 'issued',
            from: fromParam,
            to: toParam,
            currency: 'EUR',
          );
          income = parseSummaryAmount(summary['total']);
        } catch (_) {}
      }(),
      () async {
        try {
          final summary = await (_expenses ?? ExpensesApi()).summaryTotals(
            groupId: groupId,
            from: fromParam,
            to: toParam,
            currency: 'EUR',
          );
          expenses = parseSummaryAmount(summary['total']);
        } catch (_) {}
      }(),
    ]);
    return BusinessFinanceSnapshot(
      from: from,
      toExclusive: toExclusive,
      income: income,
      expenses: expenses,
    );
  }

  @override
  Future<List<PrivateDocument>> loadRecentDocuments(String groupId) async {
    final list =
        await (_documents ?? PrivateDocumentsApi()).list(groupId: groupId);
    final sorted = [...list]..sort((a, b) =>
        (b.createdAt ?? DateTime(0)).compareTo(a.createdAt ?? DateTime(0)));
    return sorted.take(3).toList(growable: false);
  }

  static String _apiDate(DateTime d) => '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';
}

/// Existing Home rule: a paid status or any registered payment counts as paid.
bool isInvoiceCountedAsPaid(Invoice invoice) {
  final status = (invoice.paymentStatus ?? '').toLowerCase();
  return status == 'paid' ||
      status == 'pagada' ||
      (invoice.paidAmount ?? 0) > 0;
}

double? parseSummaryAmount(Object? raw) {
  if (raw is num) return raw.toDouble();
  if (raw is String) return double.tryParse(raw.trim().replaceAll(',', '.'));
  return null;
}
