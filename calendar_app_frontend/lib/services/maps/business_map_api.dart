import 'dart:convert';

import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';

class ManualRouteStop {
  const ManualRouteStop({required this.clientId, required this.clientName, required this.latitude, required this.longitude, this.label});
  final String clientId;
  final String clientName;
  final double latitude;
  final double longitude;
  final String? label;

  factory ManualRouteStop.fromJson(Map<String, dynamic> json) => ManualRouteStop(
        clientId: '${json['clientId'] ?? ''}',
        clientName: '${json['clientName'] ?? ''}',
        latitude: (json['latitude'] as num).toDouble(),
        longitude: (json['longitude'] as num).toDouble(),
        label: json['label']?.toString(),
      );
}

class ManualBusinessRoute {
  const ManualBusinessRoute({required this.id, required this.name, required this.stops});
  final String id;
  final String name;
  final List<ManualRouteStop> stops;

  factory ManualBusinessRoute.fromJson(Map<String, dynamic> json) => ManualBusinessRoute(
        id: '${json['id'] ?? ''}',
        name: '${json['name'] ?? ''}',
        stops: (json['stops'] as List? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(ManualRouteStop.fromJson)
            .toList(growable: false),
      );
}

class BusinessMapApi {
  Uri _uri(String groupId, [String suffix = '']) => Uri.parse(
      '${ApiConstants.baseUrl}/groups/$groupId/time-tracking/manual-routes$suffix');

  Future<List<ManualBusinessRoute>> listRoutes(String groupId, {required String locale}) async {
    final response = await AuthenticatedHttpClient.get(
      _uri(groupId),
      headers: {'Accept-Language': locale},
    );
    if (response.statusCode != 200) throw Exception(_message(response.body));
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    return (body['routes'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ManualBusinessRoute.fromJson)
        .toList(growable: false);
  }

  Future<void> createRoute(String groupId, String name, List<String> clientIds, {required String locale}) async {
    final response = await AuthenticatedHttpClient.post(
      _uri(groupId),
      headers: {'Accept-Language': locale},
      body: jsonEncode({'name': name, 'clientIds': clientIds, 'locale': locale}),
    );
    if (response.statusCode != 201) throw Exception(_message(response.body));
  }

  Future<void> deleteRoute(String groupId, String routeId, {required String locale}) async {
    final response = await AuthenticatedHttpClient.delete(
      _uri(groupId, '/$routeId'),
      headers: {'Accept-Language': locale},
    );
    if (response.statusCode != 204) throw Exception(_message(response.body));
  }

  String _message(String body) {
    try {
      final decoded = jsonDecode(body) as Map<String, dynamic>;
      return '${decoded['message'] ?? decoded['error'] ?? 'Map request failed'}';
    } catch (_) {
      return 'Map request failed';
    }
  }
}
