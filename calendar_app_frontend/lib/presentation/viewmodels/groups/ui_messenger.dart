import 'dart:async';

import 'package:hexora/presentation/shared/widgets/feedback/snack_helper.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/utils/errors/group_membership_error_mapper.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/premium_upgrade_dialog.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/services/groups/errors/group_limit_exception.dart';
import 'package:hexora/services/shared/backend_api_exception.dart';
import 'package:http/http.dart' as http;

abstract class UiMessenger {
  void showSnack(String message);
  Future<void> showError(String message);
  Future<void> showGroupCreationError(Object error);
  Future<void> showPremiumRequired(GroupMembershipErrorContext errorContext);
  Future<void> showManagedGroupLimit(GroupMembershipErrorContext errorContext);
  Future<void> showOwnedBusinessLimit(int limit);
  void pop(); // for simple back/close
}

// Flutter adapter the widget will provide to the VM
class MaterialUiMessenger implements UiMessenger {
  final BuildContext context;
  MaterialUiMessenger(this.context);

  @override
  void showSnack(String message) {
    if (!context.mounted) return;
    final l = AppLocalizations.of(context)!;
    switch (message) {
      case 'Group updated!':
        showSuccessSnack(context, l.groupEdited);
      case 'Group created!':
        showSuccessSnack(context, l.groupSaved);
      default:
        showInfoSnack(context, message);
    }
  }

  @override
  Future<void> showError(String message) async {
    if (!context.mounted) return;
    final l = AppLocalizations.of(context)!;
    final localized = switch (message) {
      'Name and description are required' => l.requiredTextFields,
      'Failed to update group' => l.failedToEditGroup,
      'Failed to create group' => l.failedToCreateGroup,
      _ => message,
    };
    showErrorSnack(context, localized);
  }

  @override
  Future<void> showGroupCreationError(Object error) async {
    if (!context.mounted) return;
    final isSpanish =
        Localizations.localeOf(context).languageCode.toLowerCase() == 'es';
    await _showBusinessErrorDialog(
      isSpanish ? 'No se pudo crear el negocio' : 'Business was not created',
      groupCreationErrorMessage(error, isSpanish: isSpanish),
      isSpanish: isSpanish,
    );
  }

  Future<void> _showBusinessErrorDialog(
    String title,
    String message, {
    required bool isSpanish,
  }) async {
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        icon: Icon(Icons.error_outline_rounded,
            color: Theme.of(dialogContext).colorScheme.error),
        title: Text(title),
        content: Text(
            '$message\n\n${isSpanish ? 'Tus datos siguen guardados en el formulario para que puedas corregirlos y volver a intentarlo.' : 'Your entries are still in the form so you can correct them and try again.'}'),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(isSpanish ? 'Entendido' : 'Got it'),
          ),
        ],
      ),
    );
  }

  @override
  Future<void> showPremiumRequired(
      GroupMembershipErrorContext errorContext) async {
    final l = AppLocalizations.of(context)!;
    await showPremiumUpgradeDialog(
      context,
      message: GroupMembershipErrorMapper.messageFor(l, errorContext),
    );
  }

  @override
  Future<void> showManagedGroupLimit(
      GroupMembershipErrorContext errorContext) async {
    final l = AppLocalizations.of(context)!;
    final message =
        GroupMembershipErrorMapper.managedLimitMessageFor(l, errorContext);
    if (errorContext == GroupMembershipErrorContext.createGroup) {
      final isSpanish =
          Localizations.localeOf(context).languageCode.toLowerCase() == 'es';
      await _showBusinessErrorDialog(
        isSpanish ? 'Límite de negocios alcanzado' : 'Business limit reached',
        message,
        isSpanish: isSpanish,
      );
    } else {
      await showError(message);
    }
  }

  @override
  Future<void> showOwnedBusinessLimit(int limit) async {
    if (!context.mounted) return;
    final isSpanish =
        Localizations.localeOf(context).languageCode.toLowerCase() == 'es';
    await _showBusinessErrorDialog(
      isSpanish ? 'Límite de negocios alcanzado' : 'Business limit reached',
      isSpanish
          ? 'Puedes tener un máximo de $limit negocios propios.'
          : 'You can own a maximum of $limit businesses.',
      isSpanish: isSpanish,
    );
  }

  @override
  void pop() => Navigator.of(context).pop();
}

String groupCreationErrorMessage(Object error, {required bool isSpanish}) {
  if (error is GroupLimitException) return error.message;
  if (error is BackendApiException) {
    if (error.statusCode == 401) {
      return isSpanish
          ? 'Tu sesión ha caducado. Inicia sesión de nuevo y vuelve a intentarlo.'
          : 'Your session has expired. Sign in again and try once more.';
    }
    if (error.statusCode == 403) {
      return isSpanish
          ? 'Tu cuenta no tiene permiso para crear este negocio.'
          : 'Your account does not have permission to create this business.';
    }
    if (error.statusCode == 429) {
      return isSpanish
          ? 'Se han realizado demasiados intentos. Espera un momento y vuelve a intentarlo.'
          : 'There have been too many attempts. Wait a moment and try again.';
    }
    if (error.statusCode >= 500) {
      return isSpanish
          ? 'El servicio no está disponible temporalmente. Inténtalo de nuevo en unos minutos.'
          : 'The service is temporarily unavailable. Try again in a few minutes.';
    }

    final detail = error.message.trim();
    final isUsefulDetail = detail.isNotEmpty &&
        detail != 'Failed to create group' &&
        detail != 'Request failed' &&
        detail.length <= 300 &&
        !detail.toLowerCase().contains('<html');
    if (isUsefulDetail) {
      return isSpanish
          ? 'El servidor rechazó la solicitud: $detail'
          : 'The server rejected the request: $detail';
    }
  }
  if (error is TimeoutException || error is http.ClientException) {
    return isSpanish
        ? 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
        : 'Could not connect to the server. Check your connection and try again.';
  }
  return isSpanish
      ? 'Se produjo un error inesperado al crear el negocio. Vuelve a intentarlo.'
      : 'An unexpected error occurred while creating the business. Try again.';
}
