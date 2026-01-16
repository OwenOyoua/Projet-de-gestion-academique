import 'package:flutter/material.dart';
import '../services/auth_service.dart';

class AuthProvider with ChangeNotifier {
  final AuthService _authService = AuthService();
  Map<String, dynamic>? _user;
  bool _isLoading = false;
  String? _error;

  Map<String, dynamic>? get user => _user;
  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get isAuthenticated => _user != null;

  Future<bool> login(String email, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final result = await _authService.login(email: email, password: password);
      if (result.user['role'] != 'ETUDIANT') {
        _error = 'Accès réservé aux étudiants.';
        await _authService.logout();
        _isLoading = false;
        notifyListeners();
        return false;
      }
      _user = result.user;
      _isLoading = false;
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString().replaceFirst('Exception: ', '');
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    await _authService.logout();
    _user = null;
    notifyListeners();
  }

  Future<bool> checkAuth() async {
    _isLoading = true;
    notifyListeners();
    try {
      final user = await _authService.verify();
      if (user['role'] == 'ETUDIANT') {
        _user = user;
        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        await _authService.logout();
        _user = null;
        _isLoading = false;
        notifyListeners();
        return false;
      }
    } catch (_) {
      _user = null;
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }
}
