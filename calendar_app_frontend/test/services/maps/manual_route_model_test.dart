import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/services/maps/maps_api.dart';

void main() {
  test('parses saved manual routes returned by the backend', () {
    final route = ManualRoute.fromJson(const {
      'id': 'route-1',
      'name': 'North route',
      'stops': [
        {
          'clientId': 'client-1',
          'clientName': 'First client',
          'latitude': 38.84,
          'longitude': 0.10,
          'label': 'Dénia',
        },
        {
          'clientId': 'client-2',
          'clientName': 'Second client',
          'latitude': 38.70,
          'longitude': 0.05,
        },
      ],
    });

    expect(route.id, 'route-1');
    expect(route.stops, hasLength(2));
    expect(route.stops.first.clientName, 'First client');
    expect(route.stops.first.label, 'Dénia');
  });
}
