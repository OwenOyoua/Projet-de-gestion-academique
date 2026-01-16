const express = require('express');
const { body, param, query: queryValidator, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const classIdValidation = [
  param('id').isInt().withMessage('ID classe invalide')
];

// Obtenir toutes les classes (Liste simple pour dropdowns)
router.get('/all', authenticateToken, asyncHandler(async (req, res) => {
  const classes = await query('SELECT id, nom, niveau FROM classes ORDER BY niveau, nom');
  res.json({ success: true, data: classes });
}));

// Obtenir toutes les classes (avec filtres, pagination potentielle)
router.get('/', authenticateToken, requireRole(['ADMINISTRATEUR', 'ENSEIGNANT']), asyncHandler(async (req, res) => {
  const { niveau, annee_academique_id } = req.query;
  let whereClause = '1=1';
  let params = [];

  if (niveau) {
    whereClause += ' AND c.niveau = ?';
    params.push(niveau);
  }

  if (annee_academique_id) {
    whereClause += ' AND c.annee_academique_id = ?';
    params.push(annee_academique_id);
  }

  const classes = await query(`
    SELECT 
      c.id, c.nom, c.niveau, c.effectif_max,
      c.created_at,
      a.annee as annee_academique,
      COUNT(e.id) as effectif_actuel
    FROM classes c
    LEFT JOIN annees_academiques a ON c.annee_academique_id = a.id
    LEFT JOIN etudiants e ON c.id = e.classe_actuelle_id
    LEFT JOIN utilisateurs u ON e.utilisateur_id = u.id AND u.statut = 'ACTIF'
    WHERE ${whereClause}
    GROUP BY c.id
    ORDER BY c.niveau, c.nom
  `, params);

  res.json({
    success: true,
    data: classes
  });
}));

// Obtenir une classe spécifique
router.get('/:id', authenticateToken, classIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const classInfo = await query(`
    SELECT 
      c.id, c.nom, c.niveau, c.effectif_max,
      c.created_at,
      a.annee as annee_academique
    FROM classes c
    JOIN annees_academiques a ON c.annee_academique_id = a.id
    WHERE c.id = ?
  `, [id]);

  if (classInfo.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Classe non trouvée'
    });
  }

  res.json({
    success: true,
    data: classInfo[0]
  });
}));

// Obtenir les étudiants d'une classe
router.get('/:id/students', authenticateToken, classIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const students = await query(`
    SELECT 
      e.id, e.matricule, e.date_inscription,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.date_naissance, u.photo_profil, u.statut,
      u.created_at
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE e.classe_actuelle_id = ?
    ORDER BY u.nom, u.prenom
  `, [id]);

  res.json({
    success: true,
    data: students
  });
}));

// Obtenir les enseignants d'une classe
router.get('/:id/teachers', authenticateToken, classIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const teachers = await query(`
    SELECT 
      e.id, e.matricule, e.specialite_principale, e.date_embauche,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.photo_profil,
      m.nom as matiere_nom, m.code as matiere_code
    FROM affectations a
    JOIN enseignants e ON a.enseignant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    JOIN matieres m ON a.matiere_id = m.id
    WHERE a.classe_id = ?
    ORDER BY u.nom, u.prenom
  `, [id]);

  res.json({
    success: true,
    data: teachers
  });
}));

// Obtenir les matières d'une classe
router.get('/:id/subjects', authenticateToken, classIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const subjects = await query(`
    SELECT DISTINCT
      m.id, m.nom, m.code, m.couleur,
      c.coefficient
    FROM matieres m
    JOIN coefficients c ON m.id = c.matiere_id
    WHERE c.classe_id = ?
    ORDER BY m.nom
  `, [id]);

  res.json({
    success: true,
    data: subjects
  });
}));

// Créer une classe (admin uniquement)
router.post('/', authenticateToken, requireRole('ADMINISTRATEUR'), [
  body('nom').notEmpty().withMessage('Le nom est requis'),
  body('niveau').isIn(['6EME', '5EME', '4EME', '3EME', 'SECONDE', 'PREMIERE', 'TERMINALE']).withMessage('Niveau invalide'),
  body('effectif_max').isInt({ min: 1 }).withMessage('Effectif maximum invalide'),
  body('annee_academique_id').isInt().withMessage('ID année académique invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { nom, niveau, effectif_max, annee_academique_id } = req.body;

  const result = await query(`
    INSERT INTO classes (nom, niveau, effectif_max, annee_academique_id, created_at)
    VALUES (?, ?, ?, ?, NOW())
  `, [nom, niveau, effectif_max, annee_academique_id]);

  res.status(201).json({
    success: true,
    data: { id: result.insertId }
  });
}));

// Mettre à jour une classe (admin uniquement)
router.put('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID classe invalide'),
  body('nom').optional().notEmpty().withMessage('Le nom ne peut pas être vide'),
  body('niveau').optional().isIn(['6EME', '5EME', '4EME', '3EME', 'SECONDE', 'PREMIERE', 'TERMINALE']).withMessage('Niveau invalide'),
  body('effectif_max').optional().isInt({ min: 1 }).withMessage('Effectif maximum invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nom, niveau, effectif_max } = req.body;

  await query(`
    UPDATE classes 
    SET nom = COALESCE(?, nom),
        niveau = COALESCE(?, niveau),
        effectif_max = COALESCE(?, effectif_max),
        updated_at = NOW()
    WHERE id = ?
  `, [nom, niveau, effectif_max, id]);

  res.json({
    success: true,
    message: 'Classe mise à jour avec succès'
  });
}));

// Supprimer une classe (admin uniquement)
router.delete('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), classIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier si la classe a des étudiants
  const studentCount = await query('SELECT COUNT(*) as count FROM etudiants WHERE classe_actuelle_id = ?', [id]);

  if (studentCount[0].count > 0) {
    return res.status(400).json({
      success: false,
      message: 'Impossible de supprimer une classe avec des étudiants'
    });
  }

  await query('DELETE FROM classes WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Classe supprimée avec succès'
  });
}));

// Affecter un enseignant à une classe (via affectations)
router.post('/:id/teachers', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID classe invalide'),
  body('enseignant_id').isInt().withMessage('ID enseignant invalide'),
  body('matiere_id').isInt().withMessage('ID matière invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { enseignant_id, matiere_id } = req.body;

  // Vérifier si l'affectation existe déjà
  const existing = await query(`
    SELECT 1 FROM affectations 
    WHERE classe_id = ? AND enseignant_id = ? AND matiere_id = ?
  `, [id, enseignant_id, matiere_id]);

  if (existing.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Cet enseignant est déjà affecté à cette matière dans cette classe'
    });
  }

  // Récupérer l'année académique actuelle
  const academicYear = await query('SELECT id FROM annees_academiques WHERE est_active = TRUE LIMIT 1');
  if (academicYear.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Aucune année académique active'
    });
  }

  await query(`
    INSERT INTO affectations (enseignant_id, classe_id, matiere_id, annee_academique_id)
    VALUES (?, ?, ?, ?)
  `, [enseignant_id, id, matiere_id, academicYear[0].id]);

  res.status(201).json({
    success: true,
    message: 'Enseignant affecté avec succès'
  });
}));

// Retirer un enseignant d'une classe
router.delete('/:id/teachers/:teacherId', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID classe invalide'),
  param('teacherId').isInt().withMessage('ID enseignant invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id, teacherId } = req.params;

  await query(`
    DELETE FROM affectations 
    WHERE classe_id = ? AND enseignant_id = ?
  `, [id, teacherId]);

  res.json({
    success: true,
    message: 'Enseignant retiré avec succès'
  });
}));

module.exports = router;
