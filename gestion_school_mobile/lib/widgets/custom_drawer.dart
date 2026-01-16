import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../theme/app_theme.dart';

class CustomDrawer extends StatelessWidget {
  const CustomDrawer({
    super.key,
    required this.selectedIndex,
    required this.onItemSelected,
    required this.onLogout,
    required this.user,
  });

  final int selectedIndex;
  final Function(int) onItemSelected;
  final VoidCallback onLogout;
  final Map<String, dynamic> user;

  @override
  Widget build(BuildContext context) {
    final displayName = '${(user['prenom'] ?? '')} ${(user['nom'] ?? '')}'.trim();
    final matricule = user['matricule'] ?? 'N/A';
    final theme = Theme.of(context);

    return Drawer(
      backgroundColor: Colors.transparent,
      width: MediaQuery.of(context).size.width * 0.8,
      child: Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.only(
            topLeft: Radius.circular(60),
            bottomLeft: Radius.circular(60),
          ),
          boxShadow: [
            BoxShadow(color: Colors.black26, blurRadius: 40, offset: Offset(-10, 0))
          ],
        ),
        child: Column(
          children: [
            // Professional Header
            Container(
              padding: const EdgeInsets.fromLTRB(40, 80, 40, 40),
              decoration: BoxDecoration(
                color: AppTheme.primary.withOpacity(0.02),
                borderRadius: const BorderRadius.only(topLeft: Radius.circular(60)),
              ),
              child: Column(
                children: [
                  Container(
                    width: 90,
                    height: 90,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [AppTheme.primary, AppTheme.accent],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(color: AppTheme.primary.withOpacity(0.3), blurRadius: 20, offset: const Offset(0, 10))
                      ],
                    ),
                    child: Center(
                      child: Text(
                        displayName.isNotEmpty ? displayName[0].toUpperCase() : '?',
                        style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w900, color: Colors.white),
                      ),
                    ),
                  ).animate().scale(duration: 600.ms, curve: Curves.easeOutBack),
                  const SizedBox(height: 24),
                  Text(
                    displayName.toUpperCase(),
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary, letterSpacing: -0.5),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Matricule: $matricule',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: AppTheme.primary),
                  ),
                ],
              ),
            ),
            
            const SizedBox(height: 20),
            
            // Navigation Items
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                children: [
                   _DrawerItem(
                    icon: Icons.grid_view_rounded,
                    label: 'Dashboard',
                    isSelected: selectedIndex == 0,
                    onTap: () => onItemSelected(0),
                    index: 0,
                  ),
                  _DrawerItem(
                    icon: Icons.menu_book_rounded,
                    label: 'Mes Matières',
                    isSelected: selectedIndex == 2,
                    onTap: () => onItemSelected(2),
                    index: 1,
                  ),
                  _DrawerItem(
                    icon: Icons.auto_awesome_rounded,
                    label: 'Notes & Grades',
                    isSelected: selectedIndex == 3,
                    onTap: () => onItemSelected(3),
                    index: 2,
                  ),
                  _DrawerItem(
                    icon: Icons.history_rounded,
                    label: 'Historique',
                    isSelected: selectedIndex == 4,
                    onTap: () => onItemSelected(4),
                    index: 3,
                  ),
                ],
              ),
            ),
            
            // Bottom Action
            Padding(
              padding: const EdgeInsets.all(40),
              child: ElevatedButton.icon(
                onPressed: onLogout,
                icon: const Icon(Icons.logout_rounded, size: 18),
                label: const Text('DÉCONNEXION', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1, fontSize: 12)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.error.withOpacity(0.1),
                  foregroundColor: AppTheme.error,
                  minimumSize: const Size(double.infinity, 56),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DrawerItem extends StatelessWidget {
  const _DrawerItem({
    required this.icon,
    required this.label,
    required this.isSelected,
    required this.onTap,
    required this.index,
  });

  final IconData icon;
  final String label;
  final bool isSelected;
  final VoidCallback onTap;
  final int index;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: AnimatedContainer(
          duration: 300.ms,
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 20),
          decoration: BoxDecoration(
            color: isSelected ? AppTheme.primary : Colors.transparent,
            borderRadius: BorderRadius.circular(20),
            boxShadow: isSelected ? [
              BoxShadow(color: AppTheme.primary.withOpacity(0.3), blurRadius: 10, offset: const Offset(0, 4))
            ] : null,
          ),
          child: Row(
            children: [
              Icon(
                icon,
                color: isSelected ? Colors.white : AppTheme.textSecondary,
                size: 24,
              ),
              const SizedBox(width: 20),
              Text(
                label,
                style: TextStyle(
                  color: isSelected ? Colors.white : AppTheme.textPrimary,
                  fontWeight: isSelected ? FontWeight.w900 : FontWeight.bold,
                  fontSize: 16,
                ),
              ),
              if (isSelected) ...[
                const Spacer(),
                const Icon(Icons.chevron_right_rounded, color: Colors.white, size: 20),
              ]
            ],
          ),
        ),
      ),
    ).animate().fadeIn(delay: (400 + index * 100).ms).slideX(begin: 0.2);
  }
}
