const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole, requireTeacherAccess } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const teacherIdValidation = [
  param('id').isInt().withMessage('ID enseignant invalide')
];

// Obtenir les informations de l'enseignant connecté
router.get('/profile', authenticateToken, requireTeacherAccess, asyncHandler(async (req, res) => {
  const teacherInfo = await query(`
    SELECT 
      u.id, u.email, u.nom, u.prenom, u.telephone, u.date_naissance, u.photo_profil,
      e.specialite_principale as specialite, e.date_embauche
    FROM utilisateurs u
    JOIN enseignants e ON u.id = e.utilisateur_id
    WHERE u.id = ?
  `, [req.user.id]);

  if (teacherInfo.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Enseignant non trouvé'
    });
  }

  res.json({
    success: true,
    data: teacherInfo[0]
  });
}));

// Obtenir les classes de l'enseignant
router.get('/classes', authenticateToken, requireTeacherAccess, asyncHandler(async (req, res) => {
  const classes = await query(`
    SELECT DISTINCT
      c.id, c.nom, c.niveau, c.effectif_max,
      a.annee as annee_academique
    FROM classes c
    JOIN affectations af ON c.id = af.classe_id
    JOIN enseignants e ON af.enseignant_id = e.id
    JOIN annees_academiques a ON c.annee_academique_id = a.id
    WHERE e.utilisateur_id = ?
    ORDER BY c.nom
  `, [req.user.id]);

  res.json({
    success: true,
    data: classes
  });
}));

// Obtenir les matières de l'enseignant
router.get('/subjects', authenticateToken, requireTeacherAccess, asyncHandler(async (req, res) => {
  const subjects = await query(`
    SELECT DISTINCT
      m.id, m.nom, m.code, m.couleur,
      c.nom as classe_nom
    FROM matieres m
    JOIN affectations a ON m.id = a.matiere_id
    JOIN enseignants e ON a.enseignant_id = e.id
    JOIN classes c ON a.classe_id = c.id
    WHERE e.utilisateur_id = ?
    ORDER BY m.nom, c.nom
  `, [req.user.id]);

  res.json({
    success: true,
    data: subjects
  });
}));

// Obtenir les devoirs de l'enseignant
router.get('/assignments', authenticateToken, requireTeacherAccess, asyncHandler(async (req, res) => {
  const { classe_id, matiere_id } = req.query;
  let whereClause = 'e.utilisateur_id = ?';
  let params = [req.user.id];

  if (classe_id) {
    whereClause += ' AND d.classe_id = ?';
    params.push(classe_id);
  }

  if (matiere_id) {
    whereClause += ' AND d.matiere_id = ?';
    params.push(matiere_id);
  }

  const assignments = await query(`
    SELECT 
      d.id, d.titre, d.description, d.type, d.date_devoir, d.note_maximale, d.coefficient,
      m.nom as matiere_nom, m.code as matiere_code,
      c.nom as classe_nom,
      COUNT(n.id) as nombre_notes
    FROM devoirs d
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    JOIN enseignants e ON d.enseignant_id = e.id
    LEFT JOIN notes n ON d.id = n.devoir_id
    WHERE ${whereClause}
    GROUP BY d.id
    ORDER BY d.date_devoir DESC
  `, params);

  res.json({
    success: true,
    data: assignments
  });
}));

// Créer un devoir
router.post('/assignments', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
  body('titre').notEmpty().withMessage('Le titre est requis'),
  body('description').optional().isString(),
  body('type').isIn(['DEVOIR_SURVEILLE', 'INTERROGATION', 'EXAMEN', 'TP', 'AUTRE']).withMessage('Type invalide'),
  body('date_devoir').isISO8601().withMessage('Date invalide'),
  body('note_maximale').isFloat({ min: 0 }).withMessage('Note maximale invalide'),
  body('coefficient').isFloat({ min: 0 }).withMessage('Coefficient invalide'),
  body('classe_id').isInt().withMessage('ID classe invalide'),
  body('matiere_id').isInt().withMessage('ID matière invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { titre, description, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id } = req.body;

  // Vérifier que l'enseignant a accès à cette classe et matière
  const accessCheck = await query(`
    SELECT 1 FROM affectations a
    JOIN enseignants e ON a.enseignant_id = e.id
    WHERE e.utilisateur_id = ? AND a.classe_id = ? AND a.matiere_id = ?
  `, [req.user.id, classe_id, matiere_id]);

  if (accessCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à cette classe ou matière'
    });
  }

  // Récupérer l'ID de l'enseignant
  const teacherInfo = await query('SELECT id FROM enseignants WHERE utilisateur_id = ?', [req.user.id]);
  const enseignant_id = teacherInfo[0].id;

  // Récupérer le trimestre actif
  const trimestre = await query('SELECT id FROM trimestres WHERE est_actif = TRUE LIMIT 1');
  const trimestre_id = trimestre.length > 0 ? trimestre[0].id : 1;

  const result = await query(`
    INSERT INTO devoirs (titre, description, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id, enseignant_id, trimestre_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [titre, description, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id, enseignant_id, trimestre_id]);

  res.status(201).json({
    success: true,
    data: { id: result.insertId }
  });
}));

// Obtenir les étudiants d'une classe
router.get('/classes/:classId/students', authenticateToken, requireTeacherAccess, [
  param('classId').isInt().withMessage('ID classe invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { classId } = req.params;

  // Vérifier que l'enseignant a accès à cette classe
  const accessCheck = await query(`
    SELECT 1 FROM affectations a
    JOIN enseignants e ON a.enseignant_id = e.id
    WHERE e.utilisateur_id = ? AND a.classe_id = ?
  `, [req.user.id, classId]);

  if (accessCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à cette classe'
    });
  }

  const students = await query(`
    SELECT 
      e.id, e.matricule,
      u.nom, u.prenom, u.email, u.telephone,
      u.statut
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE e.classe_actuelle_id = ?
    ORDER BY u.nom, u.prenom
  `, [classId]);

  res.json({
    success: true,
    data: students
  });
}));

// Saisir des notes
router.post('/assignments/:assignmentId/grades', authenticateToken, requireTeacherAccess, [
  param('assignmentId').isInt().withMessage('ID devoir invalide'),
  body('grades').isArray().withMessage('Les notes doivent être un tableau'),
  body('grades.*.etudiant_id').isInt().withMessage('ID étudiant invalide'),
  body('grades.*.valeur').isFloat({ min: 0, max: 20 }).withMessage('Note invalide (0-20)'),
  body('grades.*.appreciation').optional().isString()
], validationHandler, asyncHandler(async (req, res) => {
  const { assignmentId } = req.params;
  const { grades } = req.body;

  // Vérifier que l'enseignant a accès à ce devoir
  const assignmentCheck = await query(`
    SELECT 1 FROM devoirs d
    WHERE d.id = ? AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)
  `, [assignmentId, req.user.id]);

  if (assignmentCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à ce devoir'
    });
  }

  // Insérer les notes en lot
  const values = grades.map(g => [g.etudiant_id, assignmentId, g.valeur, g.appreciation || '', req.user.id]);

  await query(`
    INSERT INTO notes (etudiant_id, devoir_id, valeur, appreciation, enseignant_id, date_saisie)
    VALUES ?
    ON DUPLICATE KEY UPDATE
    valeur = VALUES(valeur),
    appreciation = VALUES(appreciation),
    date_saisie = VALUES(date_saisie)
  `, [values]);

  res.json({
    success: true,
    message: 'Notes enregistrées avec succès'
  });
}));

// Routes administratives (Admin uniquement)

// Lister tous les enseignants
router.get('/', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = '1=1';
  let params = [];

  if (search) {
    whereClause += ' AND (u.nom LIKE ? OR u.prenom LIKE ? OR e.matricule LIKE ? OR u.email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const teachers = await query(`
    SELECT 
      e.id, e.matricule, e.specialite_principale, e.date_embauche,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.statut, u.photo_profil
    FROM enseignants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE ${whereClause}
    ORDER BY u.nom, u.prenom
    LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}
  `, params);

  const totalResult = await query(`
    SELECT COUNT(*) as total
    FROM enseignants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE ${whereClause}
  `, params);

  res.json({
    success: true,
    data: {
      teachers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalResult[0].total,
        pages: Math.ceil(totalResult[0].total / limit)
      }
    }
  });
}));

// Obtenir un enseignant spécifique
router.get('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), [
  param('id').isInt().withMessage('ID enseignant invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const teacher = await query(`
    SELECT 
      e.id, e.matricule, e.specialite_principale, e.date_embauche,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.date_naissance, u.photo_profil, u.statut,
      u.created_at, u.updated_at
    FROM enseignants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE e.id = ?
  `, [id]);

  if (teacher.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Enseignant non trouvé'
    });
  }

  res.json({
    success: true,
    data: teacher[0]
  });
}));

// Créer un enseignant
router.post('/', authenticateToken, requireRole(['ADMINISTRATEUR']), [
  body('email').isEmail().withMessage('Email invalide'),
  body('password').optional().isLength({ min: 6 }), // Password optional if auto-generated
  body('nom').notEmpty(),
  body('prenom').notEmpty()
], validationHandler, asyncHandler(async (req, res) => {
  const { email, password, nom, prenom, telephone, specialite, date_embauche } = req.body;

  // Check email
  const existing = await query('SELECT id FROM utilisateurs WHERE email = ?', [email]);
  if (existing.length > 0) return res.status(400).json({ message: 'Email déjà utilisé' });

  const bcrypt = require('bcryptjs');
  const pwd = password || '123456'; // Default password
  const hashed = await bcrypt.hash(pwd, 12);

  const userResult = await query(
    'INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, telephone, role, statut) VALUES (?, ?, ?, ?, ?, "ENSEIGNANT", "ACTIF")',
    [email || '', hashed, nom, prenom, telephone]
  );

  const userId = userResult.insertId;
  const matricule = `ENS${String(userId).padStart(6, '0')}`;

  const teacherResult = await query(
    'INSERT INTO enseignants (utilisateur_id, matricule, specialite_principale, date_embauche) VALUES (?, ?, ?, ?)',
    [userId, matricule, specialite || 'Général', date_embauche || new Date()]
  );

  res.status(201).json({ success: true, message: 'Enseignant créé', data: { id: teacherResult.insertId } });
}));

// Mettre à jour un enseignant
router.put('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nom, prenom, email, telephone, statut } = req.body;

  // Get user ID
  const teachers = await query('SELECT utilisateur_id FROM enseignants WHERE id = ?', [id]);
  if (teachers.length === 0) return res.status(404).json({ message: 'Enseignant non trouvé' });
  const userId = teachers[0].utilisateur_id;

  await query(
    'UPDATE utilisateurs SET nom = ?, prenom = ?, email = ?, telephone = ?, statut = ? WHERE id = ?',
    [nom, prenom, email, telephone, statut || 'ACTIF', userId]
  );

  res.json({ success: true, message: 'Enseignant mis à jour' });
}));

// Supprimer un enseignant
router.delete('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  // Get user ID first
  const teachers = await query('SELECT utilisateur_id FROM enseignants WHERE id = ?', [id]);
  if (teachers.length === 0) return res.status(404).json({ message: 'Enseignant non trouvé' });

  // Delete teacher (cascade might not be set on user deletion in all DBs, so deleting entity first is safer usually, or user first if cascade is ON)
  // Assuming cascade on DELETE USER:
  await query('DELETE FROM utilisateurs WHERE id = ?', [teachers[0].utilisateur_id]);

  res.json({ success: true, message: 'Enseignant supprimé' });
}));

// Saisie des notes simplifiée (Création devoir + notes)
router.post('/grades', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { classId, subjectId, type, date, maxScore, grades, trimester } = req.body;

  // 1. Create Assignment
  const assignmentResult = await query(
    'INSERT INTO devoirs (titre, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id, enseignant_id, trimestre_id, statut) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, "TERMINÉ")',
    [`Evaluation ${type} du ${date}`, type || 'Devoir', date, maxScore || 20, 1, classId, subjectId, req.user.id, trimester || 1] // Default trimester to 1 if not sent
  );

  const assignmentId = assignmentResult.insertId;

  // 2. Insert Grades
  if (grades && grades.length > 0) {
    const values = grades.map(g => [g.studentId, assignmentId, g.value, g.comment || '', req.user.id, new Date()]);

    await query(
      'INSERT INTO notes (etudiant_id, devoir_id, valeur, appreciation, enseignant_id, date_saisie) VALUES ?',
      [values]
    );
  }

  res.status(201).json({ success: true, message: 'Notes et devoir enregistrés', data: { assignmentId } });
}));

module.exports = router;
