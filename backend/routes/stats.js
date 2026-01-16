const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Obtenir les statistiques générales (admin uniquement)
router.get('/dashboard', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  // Statistiques générales
  const [totalStudents, totalTeachers, totalClasses, totalSubjects] = await Promise.all([
    query('SELECT COUNT(*) as count FROM etudiants'),
    query('SELECT COUNT(*) as count FROM enseignants'),
    query('SELECT COUNT(*) as count FROM classes'),
    query('SELECT COUNT(*) as count FROM matieres')
  ]);

  // Statistiques par année académique
  const academicYears = await query(`
    SELECT 
      a.id, a.annee, a.est_active,
      COUNT(DISTINCT e.id) as nombre_etudiants,
      COUNT(DISTINCT c.id) as nombre_classes,
      COUNT(DISTINCT en.id) as nombre_enseignants
    FROM annees_academiques a
    LEFT JOIN etudiants e ON a.id = e.annee_academique_id
    LEFT JOIN classes c ON a.id = c.annee_academique_id
    LEFT JOIN affectations af ON a.id = af.annee_academique_id
    LEFT JOIN enseignants en ON af.enseignant_id = en.id
    GROUP BY a.id, a.annee, a.est_active
    ORDER BY a.annee DESC
  `);

  // Répartition des étudiants par classe
  const studentsByClass = await query(`
    SELECT 
      c.id, c.nom, c.niveau, c.effectif_max,
      COUNT(e.id) as nombre_etudiants,
      ROUND((COUNT(e.id) / c.effectif_max) * 100, 1) as taux_occupation
    FROM classes c
    LEFT JOIN etudiants e ON c.id = e.classe_actuelle_id
    GROUP BY c.id, c.nom, c.niveau, c.effectif_max
    ORDER BY c.niveau, c.nom
  `);

  // Répartition des enseignants par spécialité
  const teachersBySpecialty = await query(`
    SELECT 
      specialite_principale,
      COUNT(*) as nombre_enseignants
    FROM enseignants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE u.statut = 'ACTIF'
    GROUP BY specialite_principale
    ORDER BY nombre_enseignants DESC
  `);

  // Moyennes générales par trimestre
  const averagesByTrimester = await query(`
    SELECT 
      t.id, t.nom, t.numero,
      AVG(mt.moyenne_generale) as moyenne_generale,
      COUNT(mt.id) as nombre_etudiants_notes,
      MIN(mt.moyenne_generale) as note_minimale,
      MAX(mt.moyenne_generale) as note_maximale
    FROM trimestres t
    LEFT JOIN moyennes_trimestrielles mt ON t.id = mt.trimestre_id
    WHERE t.annee_academique_id = (SELECT id FROM annees_academiques WHERE est_active = TRUE)
    GROUP BY t.id, t.nom, t.numero
    ORDER BY t.numero
  `);

  res.json({
    success: true,
    data: {
      overview: {
        totalStudents: totalStudents[0].count,
        totalTeachers: totalTeachers[0].count,
        totalClasses: totalClasses[0].count,
        totalSubjects: totalSubjects[0].count
      },
      academicYears,
      studentsByClass,
      teachersBySpecialty,
      averagesByTrimester
    }
  });
}));

// Statistiques pour les enseignants
router.get('/teacher', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  let teacherId;

  if (req.user.role === 'ENSEIGNANT') {
    const teacher = await query('SELECT id FROM enseignants WHERE utilisateur_id = ?', [req.user.id]);
    if (teacher.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Enseignant non trouvé'
      });
    }
    teacherId = teacher[0].id;
  } else {
    teacherId = req.query.teacherId;
    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: 'ID enseignant requis'
      });
    }
  }

  // Classes et matières de l'enseignant
  const assignments = await query(`
    SELECT 
      a.id, a.classe_id, a.matiere_id,
      c.nom as nom_classe, c.niveau,
      m.nom as nom_matiere, m.code, m.couleur,
      COUNT(DISTINCT e.id) as nombre_etudiants,
      COUNT(DISTINCT d.id) as nombre_devoirs
    FROM affectations a
    JOIN classes c ON a.classe_id = c.id
    JOIN matieres m ON a.matiere_id = m.id
    LEFT JOIN inscriptions i ON c.id = i.classe_id
    LEFT JOIN etudiants e ON i.etudiant_id = e.id
    LEFT JOIN devoirs d ON a.classe_id = d.classe_id AND a.matiere_id = d.matiere_id AND a.enseignant_id = d.enseignant_id
    WHERE a.enseignant_id = ? AND a.annee_academique_id = (SELECT id FROM annees_academiques WHERE est_active = TRUE)
    GROUP BY a.id, c.id, m.id
    ORDER BY c.niveau, c.nom, m.nom
  `, [teacherId]);

  // Statistiques des notes
  const gradesStats = await query(`
    SELECT 
      m.nom as matiere_nom,
      COUNT(n.id) as nombre_notes,
      AVG(n.valeur) as moyenne_notes,
      MIN(n.valeur) as note_minimale,
      MAX(n.valeur) as note_maximale,
      COUNT(CASE WHEN n.valeur >= 10 THEN 1 END) as nombre_admis,
      ROUND((COUNT(CASE WHEN n.valeur >= 10 THEN 1 END) / COUNT(n.id)) * 100, 1) as taux_reussite
    FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    JOIN matieres m ON d.matiere_id = m.id
    WHERE d.enseignant_id = ?
    GROUP BY m.id, m.nom
    ORDER BY m.nom
  `, [teacherId]);

  // Devoirs récents
  const recentAssignments = await query(`
    SELECT 
      d.id, d.titre, d.type, d.date_devoir, d.note_maximale,
      m.nom as matiere_nom, m.code,
      c.nom as nom_classe,
      COUNT(n.id) as nombre_notes_saisies,
      COUNT(e.id) as nombre_etudiants_total
    FROM devoirs d
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    LEFT JOIN notes n ON d.id = n.devoir_id
    LEFT JOIN inscriptions i ON c.id = i.classe_id
    LEFT JOIN etudiants e ON i.etudiant_id = e.id
    WHERE d.enseignant_id = ? AND d.date_devoir >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    GROUP BY d.id, m.id, c.id
    ORDER BY d.date_devoir DESC
    LIMIT 10
  `, [teacherId]);

  res.json({
    success: true,
    data: {
      assignments,
      gradesStats,
      recentAssignments
    }
  });
}));

// Statistiques pour les étudiants
router.get('/student', authenticateToken, requireRole(['ETUDIANT', 'ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  let studentId;

  if (req.user.role === 'ETUDIANT') {
    const student = await query('SELECT id FROM etudiants WHERE utilisateur_id = ?', [req.user.id]);
    if (student.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Étudiant non trouvé'
      });
    }
    studentId = student[0].id;
  } else {
    studentId = req.query.studentId;
    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: 'ID étudiant requis'
      });
    }
  }

  // Informations générales
  const studentInfo = await query(`
    SELECT 
      e.matricule,
      u.nom, u.prenom,
      c.nom as nom_classe, c.niveau,
      a.annee as annee_academique
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON e.classe_actuelle_id = c.id
    LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
    WHERE e.id = ?
  `, [studentId]);

  // Performances par matière
  const performanceBySubject = await query(`
    SELECT 
      m.id, m.nom, m.code, m.couleur,
      SUM(n.valeur * d.coefficient) / SUM(d.coefficient) as moyenne_generale,
      COUNT(n.id) as nombre_notes,
      MIN(n.valeur) as note_minimale,
      MAX(n.valeur) as note_maximale,
      c.coefficient as coefficient_matiere,
      CASE 
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 16 THEN 'EXCELLENT'
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 14 THEN 'TRES_BIEN'
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 12 THEN 'BIEN'
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 10 THEN 'ASSEZ_BIEN'
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 8 THEN 'PASSABLE'
        WHEN SUM(n.valeur * d.coefficient) / SUM(d.coefficient) >= 6 THEN 'INSUFFISANT'
        ELSE 'A_AMELIORER'
      END as appreciation
    FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    JOIN matieres m ON d.matiere_id = m.id
    JOIN coefficients c ON m.id = c.matiere_id
    JOIN classes cl ON c.classe_id = cl.id
    WHERE n.etudiant_id = ? AND cl.id = (SELECT classe_actuelle_id FROM etudiants WHERE id = ?)
    GROUP BY m.id, c.coefficient
    ORDER BY moyenne_generale DESC
  `, [studentId, studentId]);

  // Évolution des moyennes par trimestre
  const evolutionByTrimester = await query(`
    SELECT 
      t.id, t.nom, t.numero,
      COALESCE(mt.moyenne_generale, 0) as moyenne_generale,
      mt.rang_classe,
      mt.appreciation_generale,
      COUNT(DISTINCT d.id) as nombre_devoirs
    FROM trimestres t
    LEFT JOIN moyennes_trimestrielles mt ON t.id = mt.trimestre_id AND mt.etudiant_id = ?
    LEFT JOIN devoirs d ON t.id = d.trimestre_id
    LEFT JOIN notes n ON d.id = n.devoir_id AND n.etudiant_id = ?
    WHERE t.annee_academique_id = (SELECT annee_academique_id FROM etudiants WHERE id = ?)
    GROUP BY t.id, mt.moyenne_generale, mt.rang_classe, mt.appreciation_generale
    ORDER BY t.numero
  `, [studentId, studentId, studentId]);

  // Réussite par type de devoir
  const successByAssignmentType = await query(`
    SELECT 
      d.type,
      COUNT(n.id) as nombre_notes,
      AVG(n.valeur) as moyenne,
      COUNT(CASE WHEN n.valeur >= 10 THEN 1 END) as nombre_admis,
      ROUND((COUNT(CASE WHEN n.valeur >= 10 THEN 1 END) / COUNT(n.id)) * 100, 1) as taux_reussite
    FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    WHERE n.etudiant_id = ?
    GROUP BY d.type
    ORDER BY taux_reussite DESC
  `, [studentId]);

  res.json({
    success: true,
    data: {
      studentInfo: studentInfo[0] || {},
      performanceBySubject,
      evolutionByTrimester,
      successByAssignmentType
    }
  });
}));

// Statistiques des connexions
router.get('/connections', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { period = '7' } = req.query; // par défaut 7 jours

  const connections = await query(`
    SELECT 
      DATE(u.dernier_connexion) as date,
      COUNT(*) as nombre_connexions,
      COUNT(DISTINCT u.id) as nombre_utilisateurs_uniques,
      SUM(CASE WHEN u.role = 'ETUDIANT' THEN 1 ELSE 0 END) as nombre_etudiants,
      SUM(CASE WHEN u.role = 'ENSEIGNANT' THEN 1 ELSE 0 END) as nombre_enseignants,
      SUM(CASE WHEN u.role = 'ADMINISTRATEUR' THEN 1 ELSE 0 END) as nombre_administrateurs
    FROM utilisateurs u
    WHERE u.dernier_connexion >= DATE_SUB(NOW(), INTERVAL ? DAY)
      AND u.dernier_connexion IS NOT NULL
    GROUP BY DATE(u.dernier_connexion)
    ORDER BY date DESC
  `, [period]);

  // Statistiques par rôle
  const statsByRole = await query(`
    SELECT 
      role,
      COUNT(*) as total_utilisateurs,
      COUNT(CASE WHEN dernier_connexion >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as actifs_7_jours,
      COUNT(CASE WHEN dernier_connexion >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as actifs_30_jours,
      COUNT(CASE WHEN statut = 'ACTIF' THEN 1 END) as actifs
    FROM utilisateurs
    GROUP BY role
  `);

  res.json({
    success: true,
    data: {
      connections,
      statsByRole
    }
  });
}));

module.exports = router;
