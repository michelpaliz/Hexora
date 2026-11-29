// presentation/d-event-section/screens/actions/shared/form/sections/title_section.dart
import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/widgets/work_visit/sections/section_card_builder.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/widgets/work_visit_style.dart';

class TitleSection extends StatelessWidget {
  final String title;
  final SectionCardBuilder cardBuilder;
  final TextEditingController controller;
  final String? hintText;
  final int maxLength;

  const TitleSection({
    super.key,
    required this.title,
    required this.cardBuilder,
    required this.controller,
    this.hintText,
    this.maxLength = 120,
  });

  @override
  Widget build(BuildContext context) {
    return cardBuilder(
      title: title,
      child: TextField(
        controller: controller,
        textInputAction: TextInputAction.next,
        style: WorkVisitStyle.fieldTextStyle(context),
        maxLength: maxLength,
        decoration: WorkVisitStyle.fieldDecoration(
          context,
          hintText: hintText ?? '',
        ),
      ),
    );
  }
}
