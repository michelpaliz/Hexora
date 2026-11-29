import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_scope.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:provider/provider.dart';

/// Presents premium access only in response to a current, explicit user action.
///
/// Premium permission evaluation belongs to policy/API layers and must never
/// call this coordinator automatically. The interaction handler that initiated
/// navigation owns the decision to request presentation.
class PremiumRequiredHandler {
  PremiumRequiredHandler._();

  static bool _dialogOpen = false;
  static int _requestRevision = 0;

  static void handleUserAction(
    BuildContext sourceContext,
    String rawFeature,
    String requestedGroupId, {
    required String event,
  }) {
    final revision = ++_requestRevision;
    final feature = _parseFeature(rawFeature);
    final route = ModalRoute.of(sourceContext);
    final tabScope = WorkspaceTabScope.maybeOf(sourceContext);
    final sourceTab = tabScope?.tab.identity;
    final manager = tabScope?.manager;
    final selectedGroup = sourceContext.read<GroupDomain?>()?.currentGroup;

    _log(
      'request',
      event: event,
      feature: rawFeature,
      route: route?.settings.name,
      tab: sourceTab?.value,
      businessId: requestedGroupId,
    );

    if (feature == null ||
        selectedGroup?.id != requestedGroupId ||
        _dialogOpen) {
      _log(
        'ignored-initial',
        event: event,
        feature: rawFeature,
        route: route?.settings.name,
        tab: sourceTab?.value,
        businessId: requestedGroupId,
      );
      return;
    }

    // Defer presentation one microtask so rapid tab/business navigation can
    // invalidate the request before a route is added to the navigator.
    Future<void>(() async {
      final currentGroup = sourceContext.mounted
          ? sourceContext.read<GroupDomain?>()?.currentGroup
          : null;
      final tabStillActive = sourceTab == null ||
          (manager?.activeIdentity == sourceTab &&
              manager?.activeTab?.section == tabScope?.tab.section);
      final routeStillRelevant = route == null || route.isCurrent;
      if (!sourceContext.mounted ||
          revision != _requestRevision ||
          currentGroup?.id != requestedGroupId ||
          !tabStillActive ||
          !routeStillRelevant ||
          _dialogOpen) {
        _log(
          'cancelled-stale',
          event: event,
          feature: rawFeature,
          route: route?.settings.name,
          tab: manager?.activeIdentity?.value,
          businessId: currentGroup?.id,
        );
        return;
      }

      _dialogOpen = true;
      _log(
        'presented',
        event: event,
        feature: rawFeature,
        route: route?.settings.name,
        tab: sourceTab?.value,
        businessId: requestedGroupId,
      );
      try {
        await Navigator.of(sourceContext, rootNavigator: true).push<void>(
          MaterialPageRoute<void>(
            settings: RouteSettings(
              name: '/premium-request/${feature.name}',
              arguments: <String, String>{
                'businessId': requestedGroupId,
                'event': event,
              },
            ),
            builder: (_) => PremiumFeatureRequestScreen(
              feature: feature,
              group: currentGroup,
            ),
          ),
        );
      } finally {
        _dialogOpen = false;
        _log(
          'dismissed',
          event: event,
          feature: rawFeature,
          route: route?.settings.name,
          tab: manager?.activeIdentity?.value,
          businessId: requestedGroupId,
        );
      }
    });
  }

  /// Invalidates a deferred prompt when its navigation/business context ends.
  static void invalidatePending(String event) {
    ++_requestRevision;
    _log('invalidated', event: event);
  }

  static PremiumFeatureRequest? _parseFeature(String value) {
    final normalized =
        value.trim().toLowerCase().replaceAll(RegExp(r'[^a-z]'), '');
    return switch (normalized) {
      'email' || 'premiumemail' => PremiumFeatureRequest.email,
      'banking' || 'premiumbanking' => PremiumFeatureRequest.banking,
      'aichat' || 'premiumaichat' => PremiumFeatureRequest.aiChat,
      'teamchat' || 'premiumteamchat' => PremiumFeatureRequest.teamChat,
      _ => null,
    };
  }

  static void _log(
    String outcome, {
    required String event,
    String? feature,
    String? route,
    String? tab,
    String? businessId,
  }) {
    if (!kDebugMode) return;
    debugPrint(
      '[PremiumAccess] $outcome event=$event feature=${feature ?? '-'} '
      'route=${route ?? '-'} tab=${tab ?? '-'} '
      'business=${businessId ?? '-'}',
    );
  }
}
