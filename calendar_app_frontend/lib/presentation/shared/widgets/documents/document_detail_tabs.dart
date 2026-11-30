import 'package:flutter/material.dart';

/// Shared summary-first navigation for commercial document side panels.
class DocumentDetailTabs extends StatefulWidget {
  const DocumentDetailTabs(
      {super.key,
      required this.data,
      required this.lines,
      required this.preview,
      required this.history,
      required this.dataLabel,
      required this.linesLabel});
  final Widget data, lines, preview, history;
  final String dataLabel, linesLabel;

  @override
  State<DocumentDetailTabs> createState() => _DocumentDetailTabsState();
}

class _DocumentDetailTabsState extends State<DocumentDetailTabs> {
  int _section = 0;

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    return DefaultTabController(
      length: 3,
      child: Column(children: [
        TabBar(
          labelColor: cs.primary,
          unselectedLabelColor: cs.onSurfaceVariant,
          indicatorColor: cs.primary,
          tabs: [
            Tab(text: es ? 'Resumen' : 'Summary'),
            Tab(text: es ? 'Vista previa' : 'Preview'),
            Tab(text: es ? 'Historial' : 'History')
          ],
        ),
        Expanded(
            child: TabBarView(children: [
          Column(children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                    color: cs.primary.withValues(alpha: .07),
                    borderRadius: BorderRadius.circular(12)),
                child: Row(children: [
                  for (final entry
                      in [widget.dataLabel, widget.linesLabel].asMap().entries)
                    Expanded(
                        child: TextButton(
                      onPressed: () => setState(() => _section = entry.key),
                      style: TextButton.styleFrom(
                          backgroundColor: _section == entry.key
                              ? cs.surface
                              : Colors.transparent,
                          foregroundColor: _section == entry.key
                              ? cs.primary
                              : cs.onSurfaceVariant,
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8))),
                      child: Text(entry.value, textAlign: TextAlign.center),
                    )),
                ]),
              ),
            ),
            Expanded(child: _section == 0 ? widget.data : widget.lines),
          ]),
          widget.preview,
          widget.history,
        ])),
      ]),
    );
  }
}

class DocumentSummaryRow extends StatelessWidget {
  const DocumentSummaryRow(
      {super.key,
      required this.label,
      required this.value,
      this.icon = Icons.description_outlined});
  final String label, value;
  final IconData icon;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
          color: cs.primary.withValues(alpha: .045),
          borderRadius: BorderRadius.circular(12)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 18, color: cs.primary),
        const SizedBox(width: 10),
        Expanded(child: Text(label)),
        const SizedBox(width: 10),
        Flexible(
            child: Text(value,
                textAlign: TextAlign.end,
                style: const TextStyle(fontWeight: FontWeight.w700))),
      ]),
    );
  }
}
