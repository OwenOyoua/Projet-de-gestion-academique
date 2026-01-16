import 'dart:convert';
import 'package:http/http.dart' as http;
import 'auth_service.dart';

class StudentApi {
  StudentApi({http.Client? client, AuthService? auth})
      : _client = client ?? http.Client(),
        _auth = auth ?? AuthService();

  final http.Client _client;
  final AuthService _auth;

  Future<Map<String, dynamic>> getProfile() => _getJsonMap('/students/profile');
  Future<List<dynamic>> getSubjects() => _getJsonList('/students/subjects');
  Future<List<dynamic>> getGrades({int? trimestreId, int? matiereId}) {
     String query = '';
     if (trimestreId != null) query += 'trimestre_id=$trimestreId&';
     if (matiereId != null) query += 'matiere_id=$matiereId&';
     return _getJsonList('/students/grades?$query');
  }
  Future<Map<String, dynamic>> getAverages({int? trimestreId}) {
    String query = '';
     if (trimestreId != null) query += 'trimestre_id=$trimestreId';
    return _getJsonMap('/students/averages?$query');
  }
  Future<List<dynamic>> getHistory() => _getJsonList('/students/history');

  Future<Map<String, dynamic>> _getJsonMap(String path) async {
    final payload = await _get(path);
    final data = payload['data'];
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    throw Exception('Format de données invalide');
  }

  Future<List<dynamic>> _getJsonList(String path) async {
    final payload = await _get(path);
    final data = payload['data'];
    if (data is List) return data;
    throw Exception('Format de données invalide');
  }

  Future<Map<String, dynamic>> _get(String path) async {
    final token = await _auth.getToken();
    if (token == null || token.isEmpty) throw Exception('Non authentifié');

    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    try {
      final res = await _client.get(uri, headers: {'Authorization': 'Bearer $token'});
      final payload = jsonDecode(res.body) as Map<String, dynamic>;

      if (res.statusCode < 200 || res.statusCode >= 300) {
        final message = (payload['message'] as String?) ?? 'Erreur serveur';
        throw Exception(message);
      }

      return payload;
    } catch (e) {
      throw Exception('Erreur API : $e');
    }
  }
}
