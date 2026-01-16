import 'package:flutter/material.dart';
import '../services/student_api.dart';

class StudentProvider with ChangeNotifier {
  final StudentApi _api = StudentApi();
  
  Map<String, dynamic>? _profile;
  List<dynamic> _subjects = [];
  List<dynamic> _grades = [];
  Map<String, dynamic>? _averages;
  List<dynamic> _history = [];
  
  bool _isLoading = false;
  String? _error;

  Map<String, dynamic>? get profile => _profile;
  List<dynamic> get subjects => _subjects;
  List<dynamic> get grades => _grades;
  Map<String, dynamic>? get averages => _averages;
  List<dynamic> get history => _history;
  bool get isLoading => _isLoading;
  String? get error => _error;

  Future<void> fetchAllData() async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        _api.getProfile(),
        _api.getSubjects(),
        _api.getGrades(),
        _api.getAverages(),
        _api.getHistory(),
      ]);

      _profile = results[0] as Map<String, dynamic>;
      _subjects = results[1] as List<dynamic>;
      _grades = results[2] as List<dynamic>;
      _averages = results[3] as Map<String, dynamic>;
      _history = results[4] as List<dynamic>;
      
      _isLoading = false;
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchAverages({int? trimestreId}) async {
    try {
      _averages = await _api.getAverages(trimestreId: trimestreId);
      notifyListeners();
    } catch (e) {
      _error = e.toString();
    }
  }

  Future<void> fetchGrades({int? trimestreId, int? matiereId}) async {
    try {
      _grades = await _api.getGrades(trimestreId: trimestreId, matiereId: matiereId);
      notifyListeners();
    } catch (e) {
      _error = e.toString();
    }
  }
}
