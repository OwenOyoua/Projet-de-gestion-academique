const bcrypt = require('bcryptjs');
const { query } = require('../config/database');

async function initializeData() {
  try {
    console.log('🌱 Initialisation des données de base...');

    // Créer l'administrateur par défaut
    const hashedPassword = await bcrypt.hash('admin123', 12);
    
    await query(`
      INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, role, statut, created_at)
      VALUES (?, ?, ?, ?, 'ADMINISTRATEUR', 'ACTIF', NOW())
      ON DUPLICATE KEY UPDATE mot_de_passe = VALUES(mot_de_passe)
    `, ['admin@ecole.com', hashedPassword, 'Admin', 'Système']);

    const adminId = await query('SELECT id FROM utilisateurs WHERE email = ?', ['admin@ecole.com']);

    await query(`
      INSERT INTO enseignants (utilisateur_id, matricule, specialite_principale, date_embauche)
      VALUES (?, 'ADMIN001', 'Administration', CURDATE())
      ON DUPLICATE KEY UPDATE specialite_principale = VALUES(specialite_principale)
    `, [adminId[0].id]);

    // Créer un enseignant de test
    const teacherPassword = await bcrypt.hash('password123', 12);
    
    await query(`
      INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, role, statut, created_at)
      VALUES (?, ?, ?, ?, 'ENSEIGNANT', 'ACTIF', NOW())
      ON DUPLICATE KEY UPDATE mot_de_passe = VALUES(mot_de_passe)
    `, ['enseignant@ecole.com', teacherPassword, 'Dupont', 'Jean']);

    const teacherId = await query('SELECT id FROM utilisateurs WHERE email = ?', ['enseignant@ecole.com']);

    await query(`
      INSERT INTO enseignants (utilisateur_id, matricule, specialite_principale, date_embauche)
      VALUES (?, 'ENS001', 'Mathématiques', CURDATE())
      ON DUPLICATE KEY UPDATE specialite_principale = VALUES(specialite_principale)
    `, [teacherId[0].id]);

    // Créer un étudiant de test
    const studentPassword = await bcrypt.hash('password123', 12);
    
    await query(`
      INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, role, statut, date_naissance, created_at)
      VALUES (?, ?, ?, ?, 'ETUDIANT', 'ACTIF', '2005-03-15', NOW())
      ON DUPLICATE KEY UPDATE mot_de_passe = VALUES(mot_de_passe)
    `, ['etudiant@ecole.com', studentPassword, 'Martin', 'Sophie']);

    const studentId = await query('SELECT id FROM utilisateurs WHERE email = ?', ['etudiant@ecole.com']);

    await query(`
      INSERT INTO etudiants (utilisateur_id, matricule, date_inscription, classe_actuelle_id, annee_academique_id)
      VALUES (?, ?, CURDATE(), 1, 1)
      ON DUPLICATE KEY UPDATE matricule = VALUES(matricule)
    `, [studentId[0].id]);

    console.log('✅ Données initialisées avec succès !');
    console.log('📝 Comptes créés :');
    console.log('   Admin: admin@ecole.com / admin123');
    console.log('   Enseignant: enseignant@ecole.com / password123');
    console.log('   Étudiant: etudiant@ecole.com / password123');

  } catch (error) {
    console.error('❌ Erreur lors de l\'initialisation:', error);
  }
}

// Exécuter si ce fichier est appelé directement
if (require.main === module) {
  initializeData().then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { initializeData };
