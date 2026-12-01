class MailOutgoingAttachment {
  final String? id;
  final String? storageKey;
  final String? filename;
  final String? contentType;
  final int? size;
  final String? presupuestoId;

  const MailOutgoingAttachment({
    this.id,
    this.storageKey,
    this.filename,
    this.contentType,
    this.size,
    this.presupuestoId,
  });

  Map<String, dynamic> toJson() {
    return {
      if (id != null) 'id': id,
      if (storageKey != null) 'storageKey': storageKey,
      if (filename != null) 'filename': filename,
      if (contentType != null) 'contentType': contentType,
      if (size != null) 'size': size,
      if (presupuestoId != null) 'presupuestoId': presupuestoId,
    };
  }
}

class MailSendRequest {
  final String? groupId;
  final String? replyToMessageId;
  final List<String> to;
  final List<String> cc;
  final List<String> bcc;
  final String subject;
  final String? textBody;
  final String? htmlBody;
  final List<MailOutgoingAttachment> attachments;
  final List<String> invoiceIds;
  final List<String> presupuestoIds;
  final List<String> receiptIds;
  final bool? attachInvoicePdf;
  final bool? attachPresupuestoPdf;
  final bool? attachReceiptPdf;
  final bool? includeInvoiceLinks;
  final bool? applyDefaultFooter;
  final String? footerId;
  final String? templateId;
  final String? locale;
  final Map<String, dynamic>? templateVars;

  const MailSendRequest({
    this.groupId,
    this.replyToMessageId,
    required this.to,
    this.cc = const [],
    this.bcc = const [],
    required this.subject,
    this.textBody,
    this.htmlBody,
    this.attachments = const [],
    this.invoiceIds = const [],
    this.presupuestoIds = const [],
    this.receiptIds = const [],
    this.attachInvoicePdf,
    this.attachPresupuestoPdf,
    this.attachReceiptPdf,
    this.includeInvoiceLinks,
    this.applyDefaultFooter,
    this.footerId,
    this.templateId,
    this.locale,
    this.templateVars,
  });

  Map<String, dynamic> toJson() {
    return {
      if (groupId != null && groupId!.isNotEmpty) 'groupId': groupId,
      if (replyToMessageId != null) 'replyToMessageId': replyToMessageId,
      'to': to,
      if (cc.isNotEmpty) 'cc': cc,
      if (bcc.isNotEmpty) 'bcc': bcc,
      'subject': subject,
      if (textBody != null) 'text': textBody,
      if (htmlBody != null) 'html': htmlBody,
      if (attachments.isNotEmpty)
        'attachments': attachments.map((e) => e.toJson()).toList(),
      if (invoiceIds.isNotEmpty) 'invoiceIds': invoiceIds,
      if (presupuestoIds.isNotEmpty) 'presupuestoIds': presupuestoIds,
      if (receiptIds.isNotEmpty) 'receiptIds': receiptIds,
      if (attachInvoicePdf != null) 'attachInvoicePdf': attachInvoicePdf,
      if (attachPresupuestoPdf != null)
        'attachPresupuestoPdf': attachPresupuestoPdf,
      if (attachReceiptPdf != null) 'attachReceiptPdf': attachReceiptPdf,
      if (includeInvoiceLinks != null)
        'includeInvoiceLinks': includeInvoiceLinks,
      if (applyDefaultFooter != null) 'applyDefaultFooter': applyDefaultFooter,
      if (footerId != null && footerId!.isNotEmpty) 'footerId': footerId,
      if (templateId != null && templateId!.isNotEmpty)
        'templateId': templateId,
      if (locale != null) 'locale': locale,
      if (templateVars != null && templateVars!.isNotEmpty)
        'templateVars': templateVars,
    };
  }
}

class MailReplyRequest {
  final String groupId;
  final String? subject;
  final String? textBody;
  final String? htmlBody;
  final bool applyDefaultFooter;
  final List<MailOutgoingAttachment> attachments;

  const MailReplyRequest({
    required this.groupId,
    this.subject,
    this.textBody,
    this.htmlBody,
    this.applyDefaultFooter = true,
    this.attachments = const [],
  });

  bool get hasContent =>
      (textBody ?? '').trim().isNotEmpty || (htmlBody ?? '').trim().isNotEmpty;

  Map<String, dynamic> toJson() {
    return {
      if (subject != null && subject!.trim().isNotEmpty)
        'subject': subject!.trim(),
      if (textBody != null) 'text': textBody,
      if (htmlBody != null) 'html': htmlBody,
      'groupId': groupId,
      'applyDefaultFooter': applyDefaultFooter,
      if (attachments.isNotEmpty)
        'attachments': attachments.map((e) => e.toJson()).toList(),
    };
  }
}

class MailForwardRequest {
  final List<String> to;
  final List<String> cc;
  final List<String> bcc;
  final String? textBody;
  final String? htmlBody;
  final bool? includeOriginalAttachments;
  final List<MailOutgoingAttachment> additionalAttachments;

  const MailForwardRequest({
    required this.to,
    this.cc = const [],
    this.bcc = const [],
    this.textBody,
    this.htmlBody,
    this.includeOriginalAttachments,
    this.additionalAttachments = const [],
  });

  Map<String, dynamic> toJson() {
    return {
      'to': to,
      if (cc.isNotEmpty) 'cc': cc,
      if (bcc.isNotEmpty) 'bcc': bcc,
      if (textBody != null) 'text': textBody,
      if (htmlBody != null) 'html': htmlBody,
      if (includeOriginalAttachments != null)
        'includeOriginalAttachments': includeOriginalAttachments,
      if (additionalAttachments.isNotEmpty)
        'additionalAttachments':
            additionalAttachments.map((e) => e.toJson()).toList(),
    };
  }
}
