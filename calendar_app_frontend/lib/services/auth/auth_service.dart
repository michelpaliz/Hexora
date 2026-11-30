import 'package:flutter/foundation.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/services/auth/models/verification_result.dart';
import 'package:hexora/services/auth/repositories/auth_repository.dart';
import 'package:hexora/presentation/shared/jobs/ocr_import_jobs_store.dart';
import 'package:hexora/services/insights/insights_history_store.dart';

class AuthService with ChangeNotifier implements AuthRepository {
  final AuthRepository _repo;
  User? _user;

  AuthService(this._repo);

  @override
  User? get currentUser => _user;

  // Not an @override anymore (interface is getter-only)
  set currentUser(User? user) {
    if (!identical(user, _user)) {
      _user = user;
      notifyListeners();
    }
  }

  @override
  Future<void> initialize() =>
      _repo.initialize().then((_) => currentUser = _repo.currentUser);

  @override
  Future<User?> logIn({required String email, required String password}) =>
      _repo.logIn(email: email, password: password).then((u) {
        currentUser = u;
        return u;
      });

  @override
  Future<void> logOut() async {
    OcrImportJobsStore.instance.resetForSession();
    try {
      await _repo.logOut();
    } finally {
      try {
        await InsightsHistoryStore.clearForSignedOutSession();
      } finally {
        currentUser = null;
      }
    }
  }

  @override
  Future<String> createUser({
    required String name,
    required String userName,
    required String email,
    required String password,
    String? invitationToken,
    String? referralCode,
  }) =>
      _repo.createUser(
        name: name,
        userName: userName,
        email: email,
        password: password,
        invitationToken: invitationToken,
        referralCode: referralCode,
      );

  @override
  Future<User?> getCurrentUserModel() => Future.value(_user);

  @override
  Future<void> changePassword(
    String currentPassword,
    String newPassword,
    String confirmPassword,
  ) =>
      _repo.changePassword(currentPassword, newPassword, confirmPassword);

  @override
  Future<void> forgotPassword(String email) => _repo.forgotPassword(email);

  @override
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) =>
      _repo.resetPassword(token: token, newPassword: newPassword);

  @override
  Future<String?> getToken() => _repo.getToken();

  @override
  Future<void> sendEmailVerification() {
    return _repo.sendEmailVerification();
  }

  @override
  Future<void> resendVerificationEmail({
    required String email,
    String? invitationToken,
  }) =>
      _repo.resendVerificationEmail(
        email: email,
        invitationToken: invitationToken,
      );

  @override
  Future<VerificationResult> verifyEmailToken({required String token}) =>
      _repo.verifyEmailToken(token: token);

  // Optional UI sugar:
  bool get isAuthenticated => _user != null;
}
