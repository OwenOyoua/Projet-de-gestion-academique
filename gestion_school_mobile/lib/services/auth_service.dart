import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class AppConfig {
  // Use 10.0.2.2 for Android Emulator to access localhost of the host machine
  // Use localhost for iOS simulator or Web
  static const String apiBaseUrl = 'http://192.168.11.229:3000/api';
}

class StorageKeys {
  static const String token = 'token';
  static const String refreshToken = 'refreshToken';
  static const String userJson = 'userJson';
}

class AuthResult {
  const AuthResult({required this.user, required this.token, required this.refreshToken});

  final Map<String, dynamic> user;
  final String token;
  final String refreshToken;
}

class AuthService {
  AuthService({http.Client? client, FlutterSecureStorage? storage})
      : _client = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage();

  final http.Client _client;
  final FlutterSecureStorage _storage;

  Future<AuthResult> login({required String email, required String password}) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}/auth/login');
    try {
      final res = await _client.post(
        uri,
        headers: const {'Content-Type': 'application/json'},
        body: jsonEncode({'email': email, 'password': password}),
      );

      final payload = jsonDecode(res.body) as Map<String, dynamic>;
      if (res.statusCode < 200 || res.statusCode >= 300) {
        final message = (payload['message'] as String?) ?? 'Erreur de connexion';
        throw Exception(message);
      }

      final data = (payload['data'] as Map<String, dynamic>?) ?? const {};
      final user = (data['user'] as Map<String, dynamic>?) ?? const {};
      final token = (data['token'] as String?) ?? '';
      final refreshToken = (data['refreshToken'] as String?) ?? '';

      if (token.isEmpty) {
        throw Exception('Réponse serveur invalide');
      }

      await _storage.write(key: StorageKeys.token, value: token);
      await _storage.write(key: StorageKeys.refreshToken, value: refreshToken);
      await _storage.write(key: StorageKeys.userJson, value: jsonEncode(user));

      return AuthResult(user: user, token: token, refreshToken: refreshToken);
    } catch (e) {
      throw Exception('Erreur réseau : $e');
    }
  }

  Future<String?> getToken() => _storage.read(key: StorageKeys.token);

  Future<Map<String, dynamic>?> getStoredUser() async {
    final raw = await _storage.read(key: StorageKeys.userJson);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) return decoded;
    } catch (_) {}
    return null;
  }

  Future<Map<String, dynamic>> verify() async {
    final token = await getToken();
    if (token == null || token.isEmpty) {
      throw Exception('Non authentifié');
    }

    final uri = Uri.parse('${AppConfig.apiBaseUrl}/auth/verify');
    try {
      final res = await _client.get(uri, headers: {'Authorization': 'Bearer $token'});
      final payload = jsonDecode(res.body) as Map<String, dynamic>;

      if (res.statusCode < 200 || res.statusCode >= 300) {
        final message = (payload['message'] as String?) ?? 'Session invalide';
        throw Exception(message);
      }

      final data = (payload['data'] as Map<String, dynamic>?) ?? const {};
      final user = (data['user'] as Map<String, dynamic>?) ?? const {};
      await _storage.write(key: StorageKeys.userJson, value: jsonEncode(user));
      return user;
    } catch (e) {
      throw Exception('Erreur de vérification : $e');
    }
  }

  Future<void> logout() async {
    await _storage.deleteAll();
  }
}
