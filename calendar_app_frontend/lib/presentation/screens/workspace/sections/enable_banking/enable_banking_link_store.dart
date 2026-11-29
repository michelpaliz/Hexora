import 'package:shared_preferences/shared_preferences.dart';

class EnableBankingLinkStatus {
  final bool? linked;
  final String? sessionId;
  final String? error;
  final DateTime? updatedAt;

  const EnableBankingLinkStatus({
    required this.linked,
    required this.sessionId,
    required this.error,
    required this.updatedAt,
  });

  bool get hasValue =>
      linked != null || (sessionId != null && sessionId!.isNotEmpty) || error != null;
}

class EnableBankingLinkStore {
  static String _key(String groupId, String field) =>
      'enable_banking.${groupId.trim()}.$field';

  static Future<void> save({
    required String groupId,
    required bool? linked,
    required String? sessionId,
    required String? error,
  }) async {
    if (groupId.trim().isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    final linkedKey = _key(groupId, 'linked');
    final sessionIdKey = _key(groupId, 'session_id');
    final errorKey = _key(groupId, 'error');
    if (linked == null) {
      await prefs.remove(linkedKey);
    } else {
      await prefs.setBool(linkedKey, linked);
    }
    if (sessionId == null || sessionId.isEmpty) {
      await prefs.remove(sessionIdKey);
    } else {
      await prefs.setString(sessionIdKey, sessionId);
    }
    if (error == null || error.isEmpty) {
      await prefs.remove(errorKey);
    } else {
      await prefs.setString(errorKey, error);
    }
    await prefs.setInt(
      _key(groupId, 'updated_at_ms'),
      DateTime.now().millisecondsSinceEpoch,
    );
  }

  static Future<EnableBankingLinkStatus> load(String groupId) async {
    if (groupId.trim().isEmpty) {
      return const EnableBankingLinkStatus(
        linked: null,
        sessionId: null,
        error: null,
        updatedAt: null,
      );
    }
    final prefs = await SharedPreferences.getInstance();
    final linkedKey = _key(groupId, 'linked');
    final linked = prefs.containsKey(linkedKey) ? prefs.getBool(linkedKey) : null;
    final sessionId = prefs.getString(_key(groupId, 'session_id'));
    final error = prefs.getString(_key(groupId, 'error'));
    final updatedAtMs = prefs.getInt(_key(groupId, 'updated_at_ms'));
    return EnableBankingLinkStatus(
      linked: linked,
      sessionId: sessionId,
      error: error,
      updatedAt: updatedAtMs == null ? null : DateTime.fromMillisecondsSinceEpoch(updatedAtMs),
    );
  }

  static Future<void> clear(String groupId) async {
    if (groupId.trim().isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_key(groupId, 'linked'));
    await prefs.remove(_key(groupId, 'session_id'));
    await prefs.remove(_key(groupId, 'error'));
    await prefs.remove(_key(groupId, 'updated_at_ms'));
  }
}
