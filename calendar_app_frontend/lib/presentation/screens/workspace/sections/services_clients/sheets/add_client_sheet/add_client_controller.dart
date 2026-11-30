import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/client_billing.dart';
import 'package:hexora/models/time_tracking/geofenced_visit.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/presentation/utils/address/spain_postal_code_autofill.dart';
import 'dart:developer' as devtools show log;

class AddClientController {
  static final RegExp _communityPrefixPattern = RegExp(
    r'^(c\.?\s*prop\.?|com\.?\s*de\.?\s*prop\.?|comp\.?\s*de\.?\s*prop\.?|comunidad\s+de\s+propietarios)\s+(.+)$',
    caseSensitive: false,
  );

  AddClientController({
    required this.api,
    required this.groupId,
    this.client,
  }) {
    _initFromClient();
    _savedServiceLocationValues = _serviceLocationValues;
  }

  final ClientsApi api;
  final String groupId;
  GroupClient? client;

  final formKey = GlobalKey<FormState>();

  // Contact
  final name = TextEditingController();
  final pdfAlias = TextEditingController();
  final pdfPrefix = TextEditingController();
  final phone = TextEditingController();
  final email = TextEditingController();

  // Classification (optional)
  final entityType = TextEditingController();
  final propertyKind = TextEditingController();
  final customerType = TextEditingController();
  final propertyType = TextEditingController();
  final propertyRelationship = TextEditingController();

  // Billing
  final billingLegalName = TextEditingController();
  final billingTaxId = TextEditingController();
  final billingStreet = TextEditingController();
  final billingExtra = TextEditingController();
  final billingCity = TextEditingController();
  final billingProvince = TextEditingController();
  final billingPostal = TextEditingController();
  final billingCountry = TextEditingController();
  final billingEmail = TextEditingController();
  final billingPhone = TextEditingController();
  final serviceLatitude = TextEditingController();
  final serviceLongitude = TextEditingController();
  final serviceRadius = TextEditingController(text: '75');
  final serviceLocationLabel = TextEditingController();
  String billingDocType = 'invoice';
  bool invoicesEnabled = true;
  bool receiptsEnabled = true;

  bool active = true;
  bool billingExpanded = false;
  bool serviceLocationExpanded = false;
  bool serviceLocationEnabled = false;
  late List<Object> _savedServiceLocationValues;
  bool saving = false;
  final Map<String, bool> _touched = {};

  bool get isEdit => client != null;

  List<Object> get _serviceLocationValues => [
        serviceLatitude.text.trim(),
        serviceLongitude.text.trim(),
        serviceRadius.text.trim(),
        serviceLocationLabel.text.trim(),
        serviceLocationEnabled,
      ];

  bool get serviceLocationChanged {
    final current = _serviceLocationValues;
    for (var index = 0; index < current.length; index++) {
      if (current[index] != _savedServiceLocationValues[index]) return true;
    }
    return false;
  }

  void _initFromClient() {
    final c = client;
    if (c == null) return;

    name.text = c.name;
    pdfAlias.text = c.pdfAlias ?? '';
    pdfPrefix.text = c.pdfPrefix ?? '';
    phone.text = c.phone ?? '';
    email.text = c.email ?? '';
    entityType.text = c.entityType ?? '';
    propertyKind.text = c.propertyKind ?? '';
    customerType.text = c.customerType ?? _legacyCustomerType(c.entityType);
    propertyType.text = c.propertyType ?? _legacyPropertyType(c.propertyKind);
    propertyRelationship.text = c.propertyRelationship ??
        _legacyRelationship(c.entityType, c.propertyKind);
    active = c.isActive;
    invoicesEnabled = c.supportsInvoices;
    receiptsEnabled = c.supportsReceipts;

    final b = c.billing;
    if (b != null) {
      billingLegalName.text = b.legalName ?? c.name;
      billingTaxId.text = b.taxId ?? '';
      billingStreet.text = b.addressStreet ?? '';
      billingExtra.text = b.addressExtra ?? '';
      billingCity.text = b.addressCity ?? '';
      billingProvince.text = b.addressProvince ?? '';
      billingPostal.text = b.addressPostalCode ?? '';
      billingCountry.text = b.addressCountry ?? '';
      billingEmail.text = b.email ?? (c.email ?? '');
      billingPhone.text = b.phone ?? (c.phone ?? '');
      billingExpanded = b.hasData;
      billingDocType = b.documentType ?? 'invoice';
    } else {
      // Nudge users to reuse contact details
      billingLegalName.text = c.name;
      billingEmail.text = c.email ?? '';
      billingPhone.text = c.phone ?? '';
    }
    if (!invoicesEnabled && receiptsEnabled) billingDocType = 'receipt';
    if (invoicesEnabled && !receiptsEnabled) billingDocType = 'invoice';

    final serviceLocation = c.serviceLocation;
    if (serviceLocation != null) {
      serviceLatitude.text = serviceLocation.latitude.toStringAsFixed(6);
      serviceLongitude.text = serviceLocation.longitude.toStringAsFixed(6);
      serviceRadius.text = serviceLocation.radiusMeters.toStringAsFixed(0);
      serviceLocationLabel.text = serviceLocation.label ?? '';
      serviceLocationEnabled = serviceLocation.isEnabled;
      serviceLocationExpanded = true;
    }

    autofillBillingAddressFromPostalCode();
  }

  List<String> get documentTypes => [
        if (invoicesEnabled) 'invoice',
        if (receiptsEnabled) 'receipt',
      ];

  bool get hasDocumentType => invoicesEnabled || receiptsEnabled;

  void setInvoicesEnabled(bool value) {
    invoicesEnabled = value;
    if (!invoicesEnabled && receiptsEnabled) billingDocType = 'receipt';
  }

  void setReceiptsEnabled(bool value) {
    receiptsEnabled = value;
    if (!receiptsEnabled && invoicesEnabled) billingDocType = 'invoice';
  }

  String _legacyCustomerType(String? value) {
    final v = (value ?? '').trim().toLowerCase();
    if (v == 'community' ||
        v.contains('comunidad') ||
        {
          'c.prop.',
          'c.prop',
          'com. de prop.',
          'com. de prop',
          'com.de prop.',
          'com.de prop',
          'comp.de.prop.',
          'comp.de.prop',
        }.contains(v)) {
      return 'community';
    }
    if (v == 'company' || v == 'empresa') return 'company';
    if (v == 'particular') return 'particular';
    return '';
  }

  String _legacyPropertyType(String? value) {
    final v = (value ?? '').trim().toLowerCase();
    if (v == 'chalet') return 'chalet';
    if (v == 'hotel') return 'hotel';
    return '';
  }

  String _legacyRelationship(String? first, String? second) {
    final values = [first, second].map((v) => (v ?? '').trim().toLowerCase());
    return values.contains('propietario') ? 'owner' : '';
  }

  String get pdfBillingNamePreview {
    final billingName = billingLegalName.text.trim().isEmpty
        ? name.text.trim()
        : billingLegalName.text.trim();
    final prefix = pdfPrefix.text.trim();
    if (prefix.isEmpty || billingName.isEmpty) return billingName;
    final embedded = _communityPrefixPattern.firstMatch(billingName);
    if (embedded != null &&
        _communityPrefixPattern.hasMatch('$prefix Example')) {
      return '$prefix ${embedded.group(2)}';
    }
    final samePrefix = billingName.toLowerCase() == prefix.toLowerCase() ||
        billingName.toLowerCase().startsWith('${prefix.toLowerCase()} ');
    return samePrefix ? billingName : '$prefix $billingName';
  }

  String? get embeddedBillingPrefix => _communityPrefixPattern
      .firstMatch(billingLegalName.text.trim())
      ?.group(1);

  String? get embeddedBillingRemainder => _communityPrefixPattern
      .firstMatch(billingLegalName.text.trim())
      ?.group(2);

  String get pdfAliasPreview {
    final alias = pdfAlias.text.trim();
    if (alias.isEmpty) return '';
    final displayName = pdfBillingNamePreview;
    final shortName =
        _communityPrefixPattern.firstMatch(displayName)?.group(2) ??
            displayName;
    final names = [billingLegalName.text.trim(), displayName, shortName];
    return names.any((value) => value.toLowerCase() == alias.toLowerCase())
        ? ''
        : alias;
  }

  ClientBilling? billingFromInputs({bool includeNulls = false}) {
    final billing = ClientBilling(
      legalName: billingLegalName.text,
      taxId: billingTaxId.text,
      addressStreet: billingStreet.text,
      addressExtra: billingExtra.text,
      addressCity: billingCity.text,
      addressProvince: billingProvince.text,
      addressPostalCode: billingPostal.text,
      addressCountry: billingCountry.text,
      email: billingEmail.text,
      phone: billingPhone.text,
      documentType: billingDocType,
    );
    final payload = billing.toPayload(includeNulls: includeNulls);
    return payload == null ? null : billing;
  }

  Map<String, dynamic>? billingPayload({bool includeNulls = false}) =>
      billingFromInputs(includeNulls: includeNulls)
          ?.toPayload(includeNulls: includeNulls);

  bool get hasBillingData =>
      billingFromInputs(includeNulls: false)?.hasData ?? false;

  // Fiscal completeness is validated when an invoice is issued. A customer
  // record itself only requires a name and at least one document workflow.
  List<String> get billingRequiredKeys => const [];

  int get billingRequiredTotal => billingRequiredKeys.length;

  int get billingCompletedCount =>
      billingRequiredKeys.where(isBillingFieldFilled).length;

  bool isBillingFieldFilled(String key) =>
      _billingControllerFor(key)?.text.trim().isNotEmpty ?? false;

  bool isBillingRequired(String key) => billingRequiredKeys.contains(key);

  TextEditingController? _billingControllerFor(String key) {
    switch (key) {
      case 'billingLegalName':
        return billingLegalName;
      case 'billingTaxId':
        return billingTaxId;
      case 'billingStreet':
        return billingStreet;
      case 'billingCity':
        return billingCity;
      case 'billingPostal':
        return billingPostal;
      case 'billingCountry':
        return billingCountry;
      case 'billingEmail':
        return billingEmail;
      case 'billingPhone':
        return billingPhone;
      default:
        return null;
    }
  }

  void markTouched(String key) {
    _touched[key] = true;
  }

  void autofillBillingAddressFromPostalCode() {
    final autofill = inferSpainPostalAutofill(
      postalCode: billingPostal.text,
      currentCountry: billingCountry.text,
    );
    if (autofill == null) return;

    if (billingProvince.text.trim() != autofill.province) {
      billingProvince.text = autofill.province;
    }
    if (billingCountry.text.trim().isEmpty) {
      billingCountry.text = autofill.country;
    }
  }

  bool shouldShowError(String key, bool force) =>
      force || (_touched[key] ?? false);

  void dispose() {
    for (final c in [
      name,
      pdfAlias,
      pdfPrefix,
      phone,
      email,
      entityType,
      propertyKind,
      customerType,
      propertyType,
      propertyRelationship,
      billingLegalName,
      billingTaxId,
      billingStreet,
      billingExtra,
      billingCity,
      billingProvince,
      billingPostal,
      billingCountry,
      billingEmail,
      billingPhone,
      serviceLatitude,
      serviceLongitude,
      serviceRadius,
      serviceLocationLabel,
    ]) {
      c.dispose();
    }
  }

  Future<GroupClient> save() async {
    final trimmedName = name.text.trim();
    if (trimmedName.isEmpty) {
      throw ArgumentError('El nombre del cliente es obligatorio.');
    }
    if (!hasDocumentType) {
      throw ArgumentError('Selecciona Facturas, Recibos o ambos.');
    }
    // Send only non-null billing fields to avoid backend wiping values.
    final billingPatch = billingPayload(includeNulls: false);

    String? norm(String s) {
      final v = s.trim().toLowerCase();
      return v.isEmpty ? null : v;
    }

    if (isEdit) {
      final patch = <String, dynamic>{
        'name': trimmedName,
        'pdfAlias': pdfAlias.text.trim().isEmpty ? null : pdfAlias.text.trim(),
        'pdfPrefix':
            pdfPrefix.text.trim().isEmpty ? null : pdfPrefix.text.trim(),
        'customerType': norm(customerType.text),
        'propertyType': norm(propertyType.text),
        'propertyRelationship': norm(propertyRelationship.text),
        'isActive': active,
        'documentTypes': documentTypes,
        'contact': {
          'phone': phone.text.trim().isEmpty ? null : phone.text.trim(),
          'email': email.text.trim().isEmpty ? null : email.text.trim(),
        },
      };
      if (billingPatch != null) patch['billing'] = billingPatch;

      devtools.log('PATCH /clients/${client!.id} payload=$patch',
          name: 'AddClientController');
      return api.updateFields(client!.id, patch);
    }

    devtools.log(
        'POST /clients payload name=$trimmedName groupId=$groupId billing=$billingPatch',
        name: 'AddClientController');
    return api.create(
      GroupClient(
        id: '',
        name: trimmedName,
        pdfAlias: pdfAlias.text.trim().isEmpty ? null : pdfAlias.text.trim(),
        pdfPrefix: pdfPrefix.text.trim().isEmpty ? null : pdfPrefix.text.trim(),
        groupId: groupId,
        entityType: norm(entityType.text),
        propertyKind: norm(propertyKind.text),
        customerType: norm(customerType.text),
        propertyType: norm(propertyType.text),
        propertyRelationship: norm(propertyRelationship.text),
        phone: phone.text.trim().isEmpty ? null : phone.text.trim(),
        email: email.text.trim().isEmpty ? null : email.text.trim(),
        documentTypes: documentTypes,
        isActive: active,
        billing: billingFromInputs(),
        createdAt: DateTime.now(),
      ),
    );
  }

  String? serviceLocationValidationError() {
    if (!serviceLocationChanged) return null;
    final latitude = double.tryParse(serviceLatitude.text.trim());
    final longitude = double.tryParse(serviceLongitude.text.trim());
    final radius = double.tryParse(serviceRadius.text.trim());
    final hasAnyCoordinate = serviceLatitude.text.trim().isNotEmpty ||
        serviceLongitude.text.trim().isNotEmpty;
    if (!hasAnyCoordinate && client?.serviceLocation == null) return null;
    if (latitude == null || latitude < -90 || latitude > 90) {
      return 'La latitud debe estar entre -90 y 90.';
    }
    if (longitude == null || longitude < -180 || longitude > 180) {
      return 'La longitud debe estar entre -180 y 180.';
    }
    if (latitude == 0 && longitude == 0) {
      return 'Configura una ubicación válida; 0,0 no se guardará.';
    }
    if (radius == null || radius < 10 || radius > 1000) {
      return 'El radio debe estar entre 10 y 1.000 metros.';
    }
    return null;
  }

  Future<GroupClient> saveServiceLocation(GroupClient saved) async {
    if (client == null || !serviceLocationChanged) return saved;
    final latitude = double.tryParse(serviceLatitude.text.trim());
    final longitude = double.tryParse(serviceLongitude.text.trim());
    final radius = double.tryParse(serviceRadius.text.trim());
    if (latitude == null || longitude == null || radius == null) return saved;
    final location = await api.updateServiceLocation(
      saved.id,
      ClientServiceLocation(
        clientId: saved.id,
        clientName: saved.name,
        latitude: latitude,
        longitude: longitude,
        radiusMeters: radius,
        label: serviceLocationLabel.text.trim().isEmpty
            ? null
            : serviceLocationLabel.text.trim(),
        isEnabled: serviceLocationEnabled,
      ),
    );
    _savedServiceLocationValues = _serviceLocationValues;
    return saved.copyWith(serviceLocation: location);
  }
}
