class SubscriptionMoney {
  const SubscriptionMoney({required this.amount, required this.currency});

  final double amount;
  final String currency;

  factory SubscriptionMoney.fromJson(Map<String, dynamic> json) =>
      SubscriptionMoney(
        amount: (json['amount'] as num).toDouble(),
        currency: json['currency'].toString().trim().toUpperCase(),
      );
}

class PremiumEntitlementDetails {
  const PremiumEntitlementDetails({
    required this.key,
    required this.status,
    this.activatedAt,
    this.expiresAt,
    this.price,
    this.billingConditions,
  });

  final String key;
  final String status;
  final DateTime? activatedAt;
  final DateTime? expiresAt;
  final SubscriptionMoney? price;
  final String? billingConditions;

  factory PremiumEntitlementDetails.fromJson(Map<String, dynamic> json) =>
      PremiumEntitlementDetails(
        key: json['key']?.toString() ?? '',
        status: json['status']?.toString().toLowerCase() ?? '',
        activatedAt: parseSubscriptionDate(json['activatedAt']),
        expiresAt: parseSubscriptionDate(json['expiresAt']),
        price: _money(json['price']),
        billingConditions: _text(json['billingConditions']),
      );
}

class GroupSubscription {
  const GroupSubscription({
    this.planName,
    this.status,
    this.activatedAt,
    this.freePeriodStartsAt,
    this.freePeriodEndsAt,
    this.currentPeriodStartsAt,
    this.currentPeriodEndsAt,
    this.renewalConditions,
    this.basePrice,
    this.billingFrequency,
    this.nextPaymentAt,
    this.paymentMethodLabel,
    this.discountLabel,
    this.premiumEntitlements = const [],
  });

  final String? planName;
  final String? status;
  final DateTime? activatedAt;
  final DateTime? freePeriodStartsAt;
  final DateTime? freePeriodEndsAt;
  final DateTime? currentPeriodStartsAt;
  final DateTime? currentPeriodEndsAt;
  final String? renewalConditions;
  final SubscriptionMoney? basePrice;
  final String? billingFrequency;
  final DateTime? nextPaymentAt;
  final String? paymentMethodLabel;
  final String? discountLabel;
  final List<PremiumEntitlementDetails> premiumEntitlements;

  factory GroupSubscription.fromJson(Map<String, dynamic> json) {
    final rawEntitlements = json['premiumEntitlements'];
    return GroupSubscription(
      planName: _text(json['planName']),
      status: _text(json['status'])?.toLowerCase(),
      activatedAt: parseSubscriptionDate(json['activatedAt']),
      freePeriodStartsAt: parseSubscriptionDate(json['freePeriodStartsAt']),
      freePeriodEndsAt: parseSubscriptionDate(json['freePeriodEndsAt']),
      currentPeriodStartsAt:
          parseSubscriptionDate(json['currentPeriodStartsAt']),
      currentPeriodEndsAt: parseSubscriptionDate(json['currentPeriodEndsAt']),
      renewalConditions: _text(json['renewalConditions']),
      basePrice: _money(json['basePrice']),
      billingFrequency: _text(json['billingFrequency']),
      nextPaymentAt: parseSubscriptionDate(json['nextPaymentAt']),
      paymentMethodLabel: _text(json['paymentMethodLabel']),
      discountLabel: _text(json['discountLabel']),
      premiumEntitlements: rawEntitlements is List
          ? rawEntitlements
              .whereType<Map>()
              .map((item) => PremiumEntitlementDetails.fromJson(
                    Map<String, dynamic>.from(item),
                  ))
              .where((item) => item.key.isNotEmpty)
              .toList(growable: false)
          : const [],
    );
  }

  PremiumEntitlementDetails? entitlement(String key) {
    for (final item in premiumEntitlements) {
      if (item.key == key) return item;
    }
    return null;
  }
}

DateTime? parseSubscriptionDate(dynamic value) {
  if (value == null) return null;
  if (value is DateTime) return value;
  if (value is Map && value[r'$date'] != null) {
    return parseSubscriptionDate(value[r'$date']);
  }
  if (value is String) return DateTime.tryParse(value);
  if (value is num) {
    return DateTime.fromMillisecondsSinceEpoch(value.toInt());
  }
  return null;
}

SubscriptionMoney? _money(dynamic value) {
  if (value is! Map || value['amount'] is! num) return null;
  final currency = _text(value['currency']);
  if (currency == null) return null;
  return SubscriptionMoney.fromJson(Map<String, dynamic>.from(value));
}

String? _text(dynamic value) {
  final text = value?.toString().trim();
  return text == null || text.isEmpty ? null : text;
}
