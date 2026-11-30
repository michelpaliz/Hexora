/// Abstraction for auth HTTP calls.
/// Keeps `AuthProvider` clean and testable.
abstract class IAuthApiClient {
  Future<Map<String, dynamic>> register({
    required String name,
    required String userName,
    required String email,
    required String password,
    String? invitationToken,
    String? referralCode,
  });

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
  });

  Future<Map<String, dynamic>> profile({
    required String accessToken,
  });

  Future<Map<String, dynamic>> refresh({
    required String refreshToken,
  });

  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  });

  Future<Map<String, dynamic>> forgotPassword({
    required String email,
  });

  Future<Map<String, dynamic>> resetPassword({
    required String token,
    required String newPassword,
  });

  Future<Map<String, dynamic>> verifyEmail({required String token});

  Future<Map<String, dynamic>> resendVerification({
    required String email,
    String? invitationToken,
  });
}
