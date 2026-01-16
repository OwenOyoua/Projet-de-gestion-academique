import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../providers/student_provider.dart';
import '../theme/app_theme.dart';
import 'subject_details_screen.dart';

class SubjectsScreen extends StatelessWidget {
  const SubjectsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<StudentProvider>(context);
    final subjects = provider.subjects;

    if (provider.isLoading && subjects.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (subjects.isEmpty) {
      return const Center(child: Text("Aucune matière trouvée."));
    }

    return ListView.builder(
      padding: const EdgeInsets.all(24),
      itemCount: subjects.length,
      itemBuilder: (context, index) {
        final s = subjects[index];
        return _SubjectCard(subject: s, index: index);
      },
    );
  }
}

class _SubjectCard extends StatelessWidget {
  const _SubjectCard({required this.subject, required this.index});
  final Map<String, dynamic> subject;
  final int index;

  @override
  Widget build(BuildContext context) {
    final name = subject['nom'] ?? '';
    final code = subject['code'] ?? '';
    final coef = subject['coefficient'] ?? 1;
    final teacher = '${subject['enseignant_prenom'] ?? ''} ${subject['enseignant_nom'] ?? ''}';
    final avg = double.tryParse(subject['moyenne']?.toString() ?? '0') ?? 0.0;

    // Custom color based on index for variety
    final List<Color> colors = [Colors.blue, AppTheme.secondary, Colors.orange, Colors.purple, Colors.pink, Colors.indigo];
    final color = colors[index % colors.length];

    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(30),
        boxShadow: [
          BoxShadow(color: color.withOpacity(0.05), blurRadius: 20, offset: const Offset(0, 10))
        ],
        border: Border.all(color: Colors.grey.shade50),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(30),
        child: Stack(
          children: [
            Positioned(
              right: -20,
              top: -20,
              child: Icon(Icons.menu_book, size: 100, color: color.withOpacity(0.05)),
            ),
            Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                    Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                        color: color.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                        code,
                        style: TextStyle(color: color, fontWeight: FontWeight.w900, fontSize: 10, letterSpacing: 1),
                        ),
                    ),
                    Text(
                        'COEF: $coef',
                        style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 12, color: AppTheme.textSecondary),
                    ),
                    ],
                ),
                const SizedBox(height: 16),
                Text(
                    name,
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary, letterSpacing: -0.5),
                ),
                const SizedBox(height: 4),
                Row(
                    children: [
                    const Icon(Icons.person_outline, size: 14, color: AppTheme.textSecondary),
                    const SizedBox(width: 4),
                    Text(
                        teacher.trim().isEmpty ? 'Enseignant non assigné' : teacher,
                        style: const TextStyle(color: AppTheme.textSecondary, fontWeight: FontWeight.bold, fontSize: 12),
                    ),
                    ],
                ),
                const SizedBox(height: 24),
                Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                    Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                        const Text('MOYENNE', style: TextStyle(color: AppTheme.textSecondary, fontSize: 10, fontWeight: FontWeight.bold)),
                        Text(
                            avg > 0 ? avg.toStringAsFixed(2) : '--',
                            style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: color),
                        ),
                        ],
                    ),
                    ElevatedButton(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (context) => SubjectDetailsScreen(subject: subject, color: color),
                            ),
                          );
                        },
                        style: ElevatedButton.styleFrom(
                        backgroundColor: color,
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
                        ),
                        child: const Text('DÉTAILS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: Colors.white)),
                    ),
                    ],
                ),
                ],
              ),
            ),
          ],
        ),
      ),
    ).animate().fadeIn(delay: (index * 100).ms, duration: 600.ms).slideY(begin: 0.2);
  }
}
