import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:http/http.dart' as http;

void main() {
  test('premium API responses are evaluated without presentation side effects',
      () {
    final response = http.Response(
      '{"code":"PREMIUM_FEATURE_REQUIRED","feature":"banking"}',
      403,
    );

    final requirement = AuthenticatedHttpClient.premiumRequirementFromResponse(
      response,
      requestUri: Uri.parse(
        'https://example.test/groups/business-a/statements/imports',
      ),
    );

    expect(requirement?.feature, 'banking');
    expect(requirement?.groupId, 'business-a');
  });

  test('normal authorization failures are not premium requirements', () {
    final response = http.Response('{"message":"Forbidden"}', 403);

    expect(
      AuthenticatedHttpClient.premiumRequirementFromResponse(response),
      isNull,
    );
  });
}
