import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/time_tracking/time_entry.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/services/time_tracking/repository/time_tracking_repository.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/shared/widgets/feedback/snack_helper.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/actions_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/notes_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/time_entry_header_strip.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/time_pickers_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/time_summary_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/worker_selection_section.dart';
import 'package:hexora/theme/colors/theme_colors.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

class CreateTimeEntryScreen extends StatefulWidget {
  const CreateTimeEntryScreen({
    super.key,
    required this.group,
    required this.workers,
    this.embedded = false,
    this.initialSelectedIds,
    this.onCreated,
    this.onCancel,
    this.showHeader = true,
    this.fixedWorker,
  }) : assert(workers.length > 0);

  final Group group;
  final List<Worker> workers;
  final bool embedded;
  final Set<String>? initialSelectedIds;
  final VoidCallback? onCreated;
  final VoidCallback? onCancel;
  final bool showHeader;
  final Worker? fixedWorker;

  @override
  State<CreateTimeEntryScreen> createState() => _CreateTimeEntryScreenState();
}

class _CreateTimeEntryScreenState extends State<CreateTimeEntryScreen> {
  late Set<String> _selectedWorkerIds;
  late DateTime _start;
  late DateTime _end;
  late TextEditingController _notesCtrl;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _selectedWorkerIds = widget.fixedWorker != null
        ? {widget.fixedWorker!.id}
        : widget.initialSelectedIds != null
            ? Set<String>.from(widget.initialSelectedIds!)
            : {widget.workers.first.id};
    final now = DateTime.now();
    _end = now;
    _start = now.subtract(const Duration(hours: 1));
    _notesCtrl = TextEditingController();
  }

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  DateTime _endOnStartDate(DateTime start) {
    final syncedEnd = DateTime(
      start.year,
      start.month,
      start.day,
      _end.hour,
      _end.minute,
    );
    return !syncedEnd.isAfter(start)
        ? start.add(const Duration(hours: 1))
        : syncedEnd;
  }

  Future<void> _pickDateTime(bool isStart) async {
    final l = AppLocalizations.of(context)!;
    final initial = isStart ? _start : _end;

    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (pickedDate == null) return;
    if (!mounted) return;

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial),
      helpText: isStart ? l.startTime : l.endTime,
    );
    if (pickedTime == null) return;

    final localDateTime = DateTime(
      pickedDate.year,
      pickedDate.month,
      pickedDate.day,
      pickedTime.hour,
      pickedTime.minute,
    );

    setState(() {
      if (isStart) {
        _start = localDateTime;
        _end = _endOnStartDate(_start);
      } else {
        _end = localDateTime;
      }
    });
  }

  Future<void> _save() async {
    final l = AppLocalizations.of(context)!;
    if (_selectedWorkerIds.isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.workerRequiredError)));
      return;
    }
    if (!_end.isAfter(_start)) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.invalidTimeRange)));
      return;
    }

    setState(() => _saving = true);
    try {
      final repo = context.read<ITimeTrackingRepository>();
      final token = await context.read<UserDomain>().getAuthToken();
      final selected = widget.fixedWorker != null
          ? [widget.fixedWorker!]
          : widget.workers
              .where((w) => _selectedWorkerIds.contains(w.id))
              .toList();

      for (final w in selected) {
        final entry = TimeEntry.newEntry(
          workerId: w.id,
          start: _start.toUtc(),
          end: _end.toUtc(),
          notes: _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
        );
        await repo.createTimeEntry(widget.group.id, entry, token);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.timeEntryCreated)));
      widget.onCreated?.call();
      if (widget.embedded) {
        final now = DateTime.now();
        setState(() {
          _notesCtrl.clear();
          _end = now;
          _start = now.subtract(const Duration(hours: 1));
        });
      } else {
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (!mounted) return;
      showFailureSnack(
        context,
        e,
        title: l.localeName.startsWith('es')
            ? 'No se pudieron registrar las horas'
            : 'Could not add the time entry',
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final locale = Localizations.localeOf(context).toLanguageTag();
    final dateFormat = DateFormat.yMMMd(locale);
    final timeFormat = DateFormat.Hm(locale);
    final selectedWorkers =
        widget.workers.where((w) => _selectedWorkerIds.contains(w.id)).toList();
    final cs = Theme.of(context).colorScheme;

    void cancel() {
      if (widget.onCancel != null) {
        widget.onCancel!();
      } else if (Navigator.of(context).canPop()) {
        Navigator.of(context).pop(false);
      }
    }

    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.embedded && widget.showHeader)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 2, 12, 0),
            child: TimeEntryHeaderStrip(
              l: l,
              t: t,
              worker: widget.fixedWorker,
              onBack: cancel,
            ),
          ),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (widget.fixedWorker == null) ...[
                  WorkerSelectionSection(
                    workers: widget.workers,
                    selectedIds: _selectedWorkerIds,
                    onSelectAll: () => setState(
                      () => _selectedWorkerIds =
                          widget.workers.map((w) => w.id).toSet(),
                    ),
                    onClear: () => setState(() => _selectedWorkerIds.clear()),
                    onToggle: (id, selected) => setState(() {
                      if (selected) {
                        _selectedWorkerIds.add(id);
                      } else {
                        _selectedWorkerIds.remove(id);
                      }
                    }),
                  ),
                  const SizedBox(height: 10),
                ],
                TimeSummarySection(
                  start: _start,
                  end: _end,
                  dateFormat: dateFormat,
                  timeFormat: timeFormat,
                  selectedCount: widget.fixedWorker == null
                      ? selectedWorkers.length
                      : null,
                ),
                const SizedBox(height: 12),
                TimePickersSection(
                  l: l,
                  t: t,
                  start: _start,
                  end: _end,
                  dateFormat: dateFormat,
                  timeFormat: timeFormat,
                  onPickStart: () => _pickDateTime(true),
                  onPickEnd: () => _pickDateTime(false),
                ),
                const SizedBox(height: 12),
                NotesSection(
                  controller: _notesCtrl,
                  l: l,
                  t: t,
                ),
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 10),
          child: ActionsSection(
            l: l,
            saving: _saving,
            onSave: _save,
            onCancel: cancel,
          ),
        ),
      ],
    );

    if (widget.embedded) {
      return content;
    }

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: widget.fixedWorker == null,
        backgroundColor: hexoraTopBarColor(context, desktop: cs.surface),
        surfaceTintColor: Colors.transparent,
        scrolledUnderElevation: 0,
        iconTheme: IconThemeData(color: ThemeColors.textPrimary(context)),
        titleSpacing: widget.fixedWorker == null ? null : 8,
        title: widget.fixedWorker != null
            ? TimeEntryHeaderStrip(
                l: l,
                t: t,
                worker: widget.fixedWorker,
                onBack: cancel,
              )
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    l.addTimeEntryCta,
                    style: t.titleLarge.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(width: 6),
                  Tooltip(
                    message: l.localeName.startsWith('es')
                        ? 'Selecciona los trabajadores y el horario que quieres registrar.'
                        : 'Select the workers and schedule you want to register.',
                    child: Icon(Icons.info_outline_rounded,
                        size: 18, color: cs.onSurfaceVariant),
                  ),
                ],
              ),
      ),
      body: content,
    );
  }
}
