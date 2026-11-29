import 'package:flutter/widgets.dart';
import 'package:hexora/l10n/build_context_locale.dart';
import 'package:hexora/services/shared/backend_api_exception.dart';

String timeTrackingErrorMessage(BuildContext context, Object error) {
  final isSpanish = context.isSpanishLocale;
  if (error is BackendApiException) {
    switch (error.statusCode) {
      case 401:
        return isSpanish
            ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
            : 'Your session has expired. Sign in again.';
      case 403:
        return isSpanish
            ? 'No tienes permiso para acceder a estos datos de trabajadores y pagos.'
            : 'You do not have permission to access this worker and pay data.';
      case 404:
        return isSpanish
            ? 'Aún no hay datos de tiempo y pagos para esta empresa.'
            : 'There is no Time & Pay data for this business yet.';
      default:
        if (error.statusCode >= 500) {
          return isSpanish
              ? 'No se pudo cargar Tiempo y pagos. Inténtalo de nuevo.'
              : 'Time & Pay could not be loaded. Try again.';
        }
    }
  }
  return isSpanish
      ? 'No se pudo completar la operación. Inténtalo de nuevo.'
      : 'The operation could not be completed. Try again.';
}
