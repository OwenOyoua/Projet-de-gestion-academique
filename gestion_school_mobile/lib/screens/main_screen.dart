import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../providers/student_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/custom_drawer.dart';
import 'dashboard_screen.dart';
import 'grades_screen.dart';
import 'history_screen.dart';
import 'subjects_screen.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  final PageController _pageController = PageController();
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Provider.of<StudentProvider>(context, listen: false).fetchAllData();
    });
  }

  void _onItemSelected(int index) {
    setState(() => _selectedIndex = index);
    _pageController.animateToPage(
      index,
      duration: 600.ms,
      curve: Curves.easeInOut,
    );
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;

    if (user == null) return const Scaffold(body: Center(child: CircularProgressIndicator()));

    return Scaffold(
      appBar: AppBar(
        title: Text(
          _getTitle(_selectedIndex),
          style: const TextStyle(fontWeight: FontWeight.w900),
        ),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        actions: [
          Builder(
            builder: (ctx) {
              return IconButton(
                onPressed: () => Scaffold.of(ctx).openEndDrawer(),
                icon: const Icon(Icons.apps_rounded, size: 28, color: AppTheme.primary),
              );
            },
          ),
          const SizedBox(width: 12),
        ],
      ),
      endDrawer: CustomDrawer(
        selectedIndex: _selectedIndex,
        onItemSelected: _onItemSelected,
        onLogout: () => authProvider.logout(),
        user: user,
      ),
      body: PageView(
        controller: _pageController,
        physics: const NeverScrollableScrollPhysics(),
        children: [
          DashboardScreen(user: user),
          const Center(child: Text("Emploi du temps")), // For index 1
          const SubjectsScreen(),
          const GradesScreen(),
          const HistoryScreen(),
        ],
      ),
    );
  }

  String _getTitle(int index) {
    switch (index) {
      case 0: return 'Tableau de Bord';
      case 1: return 'Emploi du temps';
      case 2: return 'Mes Matières';
      case 3: return 'Notes & Moyennes';
      case 4: return 'Historique';
      default: return 'Gestion Académique';
    }
  }
}
