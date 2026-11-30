import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/activity_analytics_dashboard.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/enum/insights_types.dart';

Event event({
  required DateTime start,
  required DateTime end,
  String? status,
  List<VisitService> services = const [],
}) =>
    Event(
      id: 'event-1',
      startDate: start,
      endDate: end,
      title: 'Visit',
      ownerId: 'owner-1',
      groupId: 'business-1',
      status: status,
      type: 'work_visit',
      clientId: 'client-1',
      primaryServiceId: 'service-1',
      visitServices: services,
    );

void main() {
  group('activity analytics ranges', () {
    final now = DateTime(2026, 11, 29, 12);

    test('orients the selected period around today for each data mode', () {
      final historical = resolveActivityInsightsRange(
        preset: RangePreset.m3,
        mode: ActivityDataMode.historical,
        now: now,
      );
      final planned = resolveActivityInsightsRange(
        preset: RangePreset.m3,
        mode: ActivityDataMode.planned,
        now: now,
      );

      expect(historical.start, DateTime(2026, 8, 29));
      expect(historical.end, DateTime(2026, 11, 29));
      expect(planned.start, DateTime(2026, 11, 29));
      expect(planned.end, DateTime(2027, 2, 28));
    });

    test('keeps custom dates unchanged', () {
      final custom = DateTimeRange(
        start: DateTime(2026, 5, 2),
        end: DateTime(2026, 5, 18),
      );
      expect(
        resolveActivityInsightsRange(
          preset: RangePreset.custom,
          mode: ActivityDataMode.historical,
          now: now,
          customRange: custom,
        ),
        custom,
      );
    });
  });

  group('activity analytics event semantics', () {
    final now = DateTime(2026, 11, 29, 12);
    final range = DateTimeRange(
      start: DateTime(2026, 11, 1),
      end: DateTime(2026, 11, 30),
    );

    test('separates ended and upcoming work and excludes cancellations', () {
      final ended = event(
        start: DateTime(2026, 11, 28, 9),
        end: DateTime(2026, 11, 28, 10),
      );
      final upcoming = event(
        start: DateTime(2026, 11, 30, 9),
        end: DateTime(2026, 11, 30, 10),
      );
      final cancelled = event(
        start: DateTime(2026, 11, 30, 9),
        end: DateTime(2026, 11, 30, 10),
        status: 'cancelled',
      );

      expect(
        activityEventMatchesMode(ended, ActivityDataMode.historical, now),
        isTrue,
      );
      expect(
        activityEventMatchesMode(upcoming, ActivityDataMode.planned, now),
        isTrue,
      );
      expect(
        activityEventMatchesMode(cancelled, ActivityDataMode.planned, now),
        isFalse,
      );
    });

    test('uses actual or planned service minutes for the selected mode', () {
      final work = event(
        start: DateTime(2026, 11, 28, 9),
        end: DateTime(2026, 11, 28, 11),
        services: const [
          VisitService(
            serviceId: 'service-1',
            plannedMinutes: 90,
            actualMinutes: 75,
          ),
          VisitService(
            serviceId: 'service-2',
            plannedMinutes: 30,
            actualMinutes: 20,
          ),
        ],
      );

      expect(
        activityEventMinutes(work, ActivityDataMode.historical, range),
        95,
      );
      expect(
        activityEventMinutes(work, ActivityDataMode.planned, range),
        120,
      );
    });

    test('falls back to the event duration when service minutes are absent',
        () {
      final work = event(
        start: DateTime(2026, 11, 28, 9),
        end: DateTime(2026, 11, 28, 10, 45),
      );
      expect(
        activityEventMinutes(work, ActivityDataMode.historical, range),
        105,
      );
    });
  });
}
