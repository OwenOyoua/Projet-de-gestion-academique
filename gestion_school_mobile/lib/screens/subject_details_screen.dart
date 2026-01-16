import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:provider/provider.dart';
import '../providers/student_provider.dart';
import '../theme/app_theme.dart';

class SubjectDetailsScreen extends StatefulWidget {
  final Map<String, dynamic> subject;
  final Color color;

  const SubjectDetailsScreen({
    super.key,
    required this.subject,
    required this.color,
  });

  @override
  State<SubjectDetailsScreen> createState() => _SubjectDetailsScreenState();
}

class _SubjectDetailsScreenState extends State<SubjectDetailsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final matiereId = widget.subject['id'];
      if (matiereId != null) {
        Provider.of<StudentProvider>(context, listen: false)
            .fetchGrades(matiereId: matiereId);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<StudentProvider>(context);
    final subjectName = widget.subject['nom'] ?? 'Détails';
    final teacher = '${widget.subject['enseignant_prenom'] ?? ''} ${widget.subject['enseignant_nom'] ?? ''}'.trim();
    
    // Filter grades locally if they were already fetched or use the provider's grades if just fetched
    // To be safe, we'll use the provider's grades which we just triggered to refresh
    final subjectGrades = provider.grades.where((g) => g['matiere_id'] == widget.subject['id']).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(subjectName, style: const TextStyle(fontWeight: FontWeight.w900)),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header Info
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [widget.color, widget.color.withOpacity(0.8)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(30),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        widget.subject['code'] ?? '',
                        style: const TextStyle(color: Colors.white70, fontWeight: FontWeight.bold),
                      ),
                      Text(
                        'Coef: ${widget.subject['coefficient'] ?? 1}',
                        style: const TextStyle(color: Colors.white70, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    subjectName,
                    style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: Colors.white),
                  ),
                  const SizedBox(height: 8),
                  if (teacher.isNotEmpty)
                    Row(
                      children: [
                        const Icon(Icons.person, color: Colors.white70, size: 16),
                        const SizedBox(width: 8),
                        Text(teacher, style: const TextStyle(color: Colors.white70, fontWeight: FontWeight.w600)),
                      ],
                    ),
                ],
              ),
            ).animate().fadeIn().scale(curve: Curves.easeOutBack),

            const SizedBox(height: 32),
            
            const Text(
              'Mes Notes',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
            ),
            const SizedBox(height: 16),

            if (provider.isLoading)
              const Center(child: CircularProgressIndicator())
            else if (subjectGrades.isEmpty)
              const Center(
                child: Padding(
                  padding: EdgeInsets.only(top: 40),
                  child: Text("Aucune note enregistrée pour cette matière."),
                ),
              )
            else
              ListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: subjectGrades.length,
                itemBuilder: (context, index) {
                  final grade = subjectGrades[index];
                  final note = double.tryParse(grade['valeur']?.toString() ?? '0') ?? 0.0;
                  final type = grade['type_evaluation'] ?? 'Évaluation';
                  
                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [
                        BoxShadow(color: Colors.black.withOpacity(0.02), blurRadius: 10, offset: const Offset(0, 4))
                      ],
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 50,
                          height: 50,
                          decoration: BoxDecoration(
                            color: (note >= 10 ? AppTheme.secondary : AppTheme.error).withOpacity(0.1),
                            shape: BoxShape.circle,
                          ),
                          child: Center(
                            child: Text(
                              note.toStringAsFixed(1),
                              style: TextStyle(
                                color: note >= 10 ? AppTheme.secondary : AppTheme.error,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                type,
                                style: const TextStyle(fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
                              ),
                              Text(
                                grade['date'] != null ? 'Le ${grade['date']}' : '',
                                style: const TextStyle(color: AppTheme.textSecondary, fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                        if (grade['coefficient'] != null)
                          Text(
                            'x${grade['coefficient']}',
                            style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.textSecondary),
                          ),
                      ],
                    ),
                  ).animate().fadeIn(delay: (index * 50).ms).slideX(begin: 0.1);
                },
              ),
          ],
        ),
      ),
    );
  }
}
