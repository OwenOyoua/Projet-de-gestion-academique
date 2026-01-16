import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../providers/student_provider.dart';
import '../theme/app_theme.dart';

class GradesScreen extends StatelessWidget {
  const GradesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<StudentProvider>(context);
    final grades = provider.grades;

    if (provider.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (grades.isEmpty) {
      return const Center(child: Text("Aucune note trouvée."));
    }

    // Grouping by trimester if needed, but for now a unified list with style
    return RefreshIndicator(
      onRefresh: () => provider.fetchAllData(),
      child: ListView.builder(
        padding: const EdgeInsets.all(24),
        itemCount: grades.length,
        itemBuilder: (context, index) {
          final g = grades[index];
          return _GradeCard(grade: g, index: index);
        },
      ),
    );
  }
}

class _GradeCard extends StatelessWidget {
  const _GradeCard({required this.grade, required this.index});
  final Map<String, dynamic> grade;
  final int index;

  @override
  Widget build(BuildContext context) {
    final value = double.tryParse(grade['valeur']?.toString() ?? '0') ?? 0.0;
    final max = double.tryParse(grade['note_maximale']?.toString() ?? '20') ?? 20.0;
    final subject = grade['matiere_nom'] ?? '';
    final type = grade['titre'] ?? 'Évaluation';
    final date = grade['date_devoir'] ?? '';
    final coef = grade['coefficient'] ?? 1;

    final bool isPass = value >= (max / 2);
    final color = isPass ? AppTheme.secondary : AppTheme.error;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(25),
        border: Border.all(color: Colors.grey.shade50),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.02), blurRadius: 15, offset: const Offset(0, 5))
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Center(
                child: Text(
                  value.toStringAsFixed(1),
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: color),
                ),
              ),
            ),
            const SizedBox(width: 20),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    subject,
                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16, color: AppTheme.textPrimary),
                  ),
                  Text(
                    '$type • Coef: $coef',
                    style: const TextStyle(color: AppTheme.textSecondary, fontSize: 12, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(Icons.calendar_today_rounded, size: 10, color: AppTheme.textSecondary),
                      const SizedBox(width: 4),
                      Text(
                        _formatDate(date),
                        style: const TextStyle(color: AppTheme.textSecondary, fontSize: 10, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: (isPass ? Colors.green : Colors.red).withOpacity(0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                isPass ? 'ADMIS' : 'ÉCHEC',
                style: TextStyle(
                  color: isPass ? Colors.green : Colors.red,
                  fontSize: 10,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
          ],
        ),
      ),
    ).animate().fadeIn(delay: (index * 50).ms).slideX(begin: 0.1);
  }

  String _formatDate(String? dateStr) {
    if (dateStr == null || dateStr.isEmpty) return '--';
    try {
      final dt = DateTime.parse(dateStr);
      return '${dt.day}/${dt.month}/${dt.year}';
    } catch (_) {
      return dateStr;
    }
  }
}
