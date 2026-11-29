import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/viewmodels/groups/ui_messenger.dart';
import 'package:hexora/services/shared/backend_api_exception.dart';

void main() {
  test('business creation errors preserve useful backend details', () {
    const error = BackendApiException(
      statusCode: 422,
      code: 'INVITATION_INVALID',
      message: 'The owner cannot be invited to their own business.',
    );

    expect(
      groupCreationErrorMessage(error, isSpanish: false),
      contains('The owner cannot be invited to their own business.'),
    );
  });

  test('business creation errors replace server failures with guidance', () {
    const error = BackendApiException(
      statusCode: 503,
      message: 'Internal database connection details',
    );

    expect(
      groupCreationErrorMessage(error, isSpanish: false),
      'The service is temporarily unavailable. Try again in a few minutes.',
    );
  });
}
