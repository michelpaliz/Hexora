import 'package:hexora/presentation/shared/widgets/navigation_popup_menu_item.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:intl/intl.dart';
import 'package:hexora/models/notifications/notification_localization.dart';
import 'package:hexora/models/notifications/notification_user.dart';
import 'package:hexora/presentation/screens/notifications/show-notifications/utils/notification_category_meta.dart';
import 'package:hexora/presentation/screens/notifications/show-notifications/utils/event_args_helper.dart';
import 'package:hexora/presentation/screens/notifications/show-notifications/utils/notification_formatting.dart';
import 'package:hexora/presentation/screens/notifications/show-notifications/utils/notification_payload_helper.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/shared/widgets/notifications/hexora_notification_components.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';

/// The detail page returns an intent; the host owns persistence and navigation.
enum NotificationDetailAction { open, markRead, confirm, decline, delete }

class MobileNotificationTile extends StatelessWidget {
  const MobileNotificationTile(
      {super.key, required this.notification, required this.onTap});
  final NotificationUser notification;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final loc = AppLocalizations.of(context)!;
    final meta = resolveNotifMeta(notification, cs);
    return HexoraNotificationCard(
      icon: meta.icon,
      iconColor: meta.color,
      title: notification.getLocalizedTitle(loc),
      description: notification.getLocalizedMessage(loc),
      timestamp: formatTimeDifference(notification.timestamp, context),
      unread: !notification.isRead,
      compact: true,
      onTap: onTap,
      trailing: Icon(Icons.chevron_right_rounded,
          color: cs.onSurfaceVariant, size: 20),
    );
  }
}

class NotificationDetailPage extends StatelessWidget {
  const NotificationDetailPage(
      {super.key, required this.notification, this.openLabel});
  final NotificationUser notification;
  final String? openLabel;

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context)!;
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final locale = Localizations.localeOf(context).toString();
    final document = documentIssuedNotification(notification);
    final event = EventArgsHelper(notification.args);
    final actionable = notification.category == Category.groupInvitation ||
        notification.questionsAndAnswers.isNotEmpty;
    void finish(NotificationDetailAction action) =>
        Navigator.pop(context, action);
    Widget field(String label, String value) => Padding(
          padding: const EdgeInsets.only(top: 16),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label,
                style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant)),
            const SizedBox(height: 4),
            SelectableText(value,
                style: text.bodyLarge?.copyWith(
                    color: cs.onSurface, fontWeight: FontWeight.w600)),
          ]),
        );
    return Scaffold(
      appBar: HexoraMobileAppBar(
          title: es ? 'Notificación' : 'Notification',
          actions: [
            PopupMenuButton<NotificationDetailAction>(
              tooltip: es ? 'Más opciones' : 'More options',
              onSelected: (action) async {
                if (action == NotificationDetailAction.delete) {
                  final confirmed = await showHexoraDialog<bool>(
                      context: context,
                      builder: (context) => AlertDialog(
                            title: Text(loc.confirmation),
                            content: Text(loc.removeConfirmation),
                            actions: [
                              TextButton(
                                  onPressed: () =>
                                      Navigator.pop(context, false),
                                  child: Text(loc.cancel)),
                              TextButton(
                                  onPressed: () => Navigator.pop(context, true),
                                  child: Text(loc.confirm))
                            ],
                          ));
                  if (confirmed != true || !context.mounted) return;
                }
                if (context.mounted) finish(action);
              },
              itemBuilder: (_) => [
                if (!notification.isRead)
                  NavigationPopupMenuItem(
                      value: NotificationDetailAction.markRead,
                      child: Text(es ? 'Marcar como leída' : 'Mark as read')),
                NavigationPopupMenuItem(
                    value: NotificationDetailAction.delete,
                    child: Text(
                        es ? 'Eliminar notificación' : 'Delete notification')),
              ],
            ),
          ]),
      body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(20), children: [
        Text(notification.getLocalizedTitle(loc),
            style: text.headlineSmall
                ?.copyWith(color: cs.onSurface, fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        Text(
            DateFormat.yMMMd(locale)
                .add_Hm()
                .format(notification.timestamp.toLocal()),
            style: text.bodySmall),
        const SizedBox(height: 20),
        SelectableText(notification.getLocalizedMessage(loc),
            style: text.bodyLarge?.copyWith(color: cs.onSurface, height: 1.5)),
        if (isIssuedDocumentNotification(notification)) ...[
          if (document.documentNumber != null)
            field(es ? 'Documento' : 'Document', document.documentNumber!),
          if (document.clientName != null)
            field(es ? 'Cliente' : 'Client', document.clientName!),
          if (document.amount != null)
            field(
                es ? 'Importe' : 'Amount',
                NumberFormat.simpleCurrency(
                        locale: locale, name: document.currency ?? 'EUR')
                    .format(document.amount)),
          if (document.issuedAt != null)
            field(
                es ? 'Emitido' : 'Issued',
                DateFormat.yMMMd(locale)
                    .add_Hm()
                    .format(document.issuedAt!.toLocal())),
          if (document.senderName != null)
            field(es ? 'Emisor' : 'Sender', document.senderName!),
        ],
        if (isEventNotification(notification) ||
            isConcurrentEventNotification(notification)) ...[
          if (event.eventTitle != null)
            field(es ? 'Evento' : 'Event', event.eventTitle!),
          if (event.formattedStartDate(locale) != null)
            field(es ? 'Inicio' : 'Start', event.formattedStartDate(locale)!),
          if (event.formattedEndDate(locale) != null)
            field(es ? 'Fin' : 'End', event.formattedEndDate(locale)!),
          if (event.location != null)
            field(es ? 'Ubicación' : 'Location', event.location!),
          if (event.createdByName != null)
            field(es ? 'Organizador' : 'Organizer', event.createdByName!),
        ],
        const SizedBox(height: 24),
        if (actionable) ...[
          FilledButton(
              onPressed: () => finish(NotificationDetailAction.confirm),
              child: Text(loc.confirm)),
          const SizedBox(height: 8),
          OutlinedButton(
              onPressed: () => finish(NotificationDetailAction.decline),
              child: Text(loc.cancel)),
        ],
      ])),
      bottomNavigationBar: openLabel == null &&
              (notification.isRead || actionable)
          ? null
          : SafeArea(
              minimum: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: FilledButton.icon(
                onPressed: () => finish(openLabel != null
                    ? NotificationDetailAction.open
                    : NotificationDetailAction.markRead),
                icon: Icon(openLabel != null
                    ? Icons.arrow_forward_rounded
                    : Icons.done_rounded),
                label: Text(
                    openLabel ?? (es ? 'Marcar como leída' : 'Mark as read')),
              ),
            ),
    );
  }
}
