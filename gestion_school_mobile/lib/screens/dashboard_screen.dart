import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:fl_chart/fl_chart.dart';
import '../providers/student_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/stat_card.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, required this.user});

  final Map<String, dynamic> user;

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<StudentProvider>(context);
    final theme = Theme.of(context);
    
    if (provider.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    final displayName = user['prenom'] ?? 'Étudiant';
    final className = user['nom_classe'] ?? 'Classe';
    
    // Extract averages for the chart
    final averagesData = provider.averages?['generalAverages'] as List? ?? [];
    double currentAvg = 0.0;
    String rank = '-';
    
    if (averagesData.isNotEmpty) {
      final last = averagesData.last;
      currentAvg = double.tryParse(last['moyenne_generale']?.toString() ?? '0') ?? 0.0;
      rank = last['rang_classe']?.toString() ?? '-';
    }

    return RefreshIndicator(
      onRefresh: () => provider.fetchAllData(),
      child: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          // Welcome Section
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Hello, $displayName 👋',
                      style: theme.textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w900,
                        color: AppTheme.textPrimary,
                        letterSpacing: -0.5,
                      ),
                    ),
                    Text(
                      'Votre parcours à : $className',
                      style: theme.textTheme.bodyMedium?.copyWith(
                         fontWeight: FontWeight.w600,
                         color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  color: AppTheme.primary.withOpacity(0.1),
                  shape: BoxShape.circle,
                ),
                padding: const EdgeInsets.all(4),
                child: const CircleAvatar(
                  radius: 28,
                  backgroundColor: AppTheme.primary,
                  child: Icon(Icons.person, color: Colors.white, size: 32),
                ),
              ),
            ],
          ).animate().fadeIn().slideX(begin: -0.1),
          
          const SizedBox(height: 32),
          
          // Chart Section
          Container(
            height: 220,
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [AppTheme.primary, AppTheme.primary.withOpacity(0.8)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(30),
              boxShadow: [
                BoxShadow(
                  color: AppTheme.primary.withOpacity(0.3),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                )
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Évolution Académique',
                  style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 10),
                Expanded(
                  child: LineChart(
                    LineChartData(
                      gridData: const FlGridData(show: false),
                      titlesData: const FlTitlesData(show: false),
                      borderData: FlBorderData(show: false),
                      lineBarsData: [
                        LineChartBarData(
                          spots: _getSpots(averagesData),
                          isCurved: true,
                          color: Colors.white,
                          barWidth: 4,
                          isStrokeCapRound: true,
                          dotData: const FlDotData(show: true),
                          belowBarData: BarAreaData(
                            show: true,
                            color: Colors.white.withOpacity(0.2),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ).animate().fadeIn(delay: 200.ms).scale(),

          const SizedBox(height: 32),

          // Cards Section
          Row(
            children: [
              Expanded(
                child: StatCard(
                  title: 'Moyenne',
                  value: currentAvg.toStringAsFixed(2),
                  icon: Icons.auto_graph_rounded,
                  color: AppTheme.secondary,
                  percent: currentAvg / 20,
                  subtitle: currentAvg >= 10 ? 'Félicitations' : 'Focus requis',
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: StatCard(
                  title: 'Rang',
                  value: rank != '-' ? '$rank°' : '-',
                  icon: Icons.workspace_premium_rounded,
                  color: AppTheme.accent,
                  percent: 0.8, // Static for rank feel
                  subtitle: 'Classe actuelle',
                ),
              ),
            ],
          ).animate().fadeIn(delay: 400.ms).slideY(begin: 0.1),

          const SizedBox(height: 32),

          // Recent Grades Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Évaluations Récentes',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: AppTheme.textPrimary,
                  letterSpacing: -0.5,
                ),
              ),
              TextButton(
                onPressed: () {},
                child: const Text('VOIR TOUT', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12)),
              ),
            ],
          ).animate().fadeIn(delay: 600.ms),

          const SizedBox(height: 12),

          // Grades List
          if (provider.grades.isEmpty)
             const Center(child: Text('Aucune note pour le moment'))
          else
            ...provider.grades.take(4).map((g) => _GradeTile(grade: g)).toList(),
          
          const SizedBox(height: 20),
        ],
      ),
    );
  }

  List<FlSpot> _getSpots(List data) {
    if (data.isEmpty) return [const FlSpot(0, 0)];
    return List.generate(data.length, (i) {
      final avg = double.tryParse(data[i]['moyenne_generale']?.toString() ?? '0') ?? 0.0;
      return FlSpot(i.toDouble(), avg);
    });
  }
}

class _GradeTile extends StatelessWidget {
  const _GradeTile({required this.grade});
  final Map<String, dynamic> grade;

  @override
  Widget build(BuildContext context) {
    final value = double.tryParse(grade['valeur']?.toString() ?? '0') ?? 0.0;
    final max = double.tryParse(grade['note_maximale']?.toString() ?? '20') ?? 20.0;
    final subject = grade['matiere_nom'] ?? '';
    final type = grade['titre'] ?? 'Devoir';
    
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.02), blurRadius: 10, offset: const Offset(0, 4))
        ],
        border: Border.all(color: Colors.grey.shade100),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: (value >= 10 ? AppTheme.secondary : AppTheme.error).withOpacity(0.1),
              borderRadius: BorderRadius.circular(15),
            ),
            child: Icon(
              value >= 10 ? Icons.check_circle_rounded : Icons.warning_rounded,
              color: value >= 10 ? AppTheme.secondary : AppTheme.error,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  subject,
                  style: const TextStyle(fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
                ),
                Text(
                  type,
                  style: const TextStyle(color: AppTheme.textSecondary, fontSize: 12, fontWeight: FontWeight.bold),
                ),
              ],
            ),
          ),
          Text(
            '${value.toStringAsFixed(1)}/$max',
            style: TextStyle(
              fontWeight: FontWeight.w900,
              fontSize: 18,
              color: value >= 10 ? AppTheme.secondary : AppTheme.error,
            ),
          ),
        ],
      ),
    ).animate().fadeIn().slideX(begin: 0.1);
  }
}
