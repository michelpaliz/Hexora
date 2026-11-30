import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/statements/analytics/statements_analytics_controller.dart';
import 'package:hexora/services/statements/statements_api.dart';

class _PartiallyFailingStatementsApi extends StatementsApi {
  final List<int?> requestedTopValues = [];

  @override
  Future<List<Map<String, dynamic>>> listImports() async => [
        {'batchId': 'available'},
        {'batchId': 'unavailable'},
      ];

  @override
  Future<Map<String, dynamic>> analyticsSummary({
    required String batchId,
    int? year,
    int? month,
    int? top,
    String? dateFrom,
    String? dateTo,
  }) async {
    requestedTopValues.add(top);
    if (batchId == 'unavailable') {
      throw Exception('network unavailable');
    }
    return {
      'years': [
        {
          'year': 2026,
          'income': 1200,
          'expense': 400,
          'net': 800,
          'count': 3,
        },
      ],
      'months': const [],
      'topMerchants': const {'expense': [], 'income': []},
    };
  }
}

class _DelayedAnalyticsApi extends StatementsApi {
  final summaryGate = Completer<void>();
  int importRequests = 0;

  @override
  Future<List<Map<String, dynamic>>> listImports() async {
    importRequests += 1;
    return [
      {'batchId': 'batch-1'},
    ];
  }

  @override
  Future<Map<String, dynamic>> analyticsSummary({
    required String batchId,
    int? year,
    int? month,
    int? top,
    String? dateFrom,
    String? dateTo,
  }) async {
    await summaryGate.future;
    return {
      'years': const [],
      'months': const [],
      'topMerchants': const {'expense': [], 'income': []},
    };
  }
}

void main() {
  test('dashboard summary survives one unavailable statement batch', () async {
    final api = _PartiallyFailingStatementsApi();
    final controller = StatementsAnalyticsController(
      api: api,
      loadDerivedData: false,
    );

    await controller.loadBatches();

    expect(controller.hasLoadedSummary, isTrue);
    expect(controller.summaryError, isNull);
    expect(controller.years, hasLength(1));
    expect(api.requestedTopValues, everyElement(20));

    controller.dispose();
  });

  test('batch selector is ready before summaries and is reused on return',
      () async {
    final api = _DelayedAnalyticsApi();
    final controller = StatementsAnalyticsController(
      api: api,
      loadDerivedData: false,
    );

    final initialLoad = controller.loadBatches();
    await Future<void>.delayed(Duration.zero);

    expect(controller.hasLoadedBatches, isTrue);
    expect(controller.loadingBatches, isFalse);
    expect(controller.loadingSummary, isTrue);
    expect(controller.selectedBatchId, 'all');

    api.summaryGate.complete();
    await initialLoad;
    await controller.loadBatches();

    expect(api.importRequests, 1);
    expect(controller.hasLoadedSummary, isTrue);

    controller.dispose();
  });
}
