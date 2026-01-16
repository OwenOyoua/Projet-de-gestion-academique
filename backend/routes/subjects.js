const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const subjectIdValidation = [
  param('id').isInt().withMessage('ID matière invalide')
];

// Obtenir toutes les matières
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
  const subjects = await query(`
    SELECT 
      m.id, m.nom, m.code, m.description, m.couleur,
      COUNT(DISTINCT a.enseignant_id) as nombre_enseignants
    FROM matieres m
    LEFT JOIN affectations a ON m.id = a.matiere_id
    GROUP BY m.id
    ORDER BY m.nom
  `);

  res.json({
    success: true,
    data: subjects
  });
}));

// Obtenir une matière spécifique
router.get('/:id', authenticateToken, subjectIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const subject = await query(`
    SELECT 
      m.id, m.nom, m.code, m.description, m.couleur,
      m.created_at,
      COUNT(DISTINCT a.enseignant_id) as nombre_enseignants
    FROM matieres m
    LEFT JOIN affectations a ON m.id = a.matiere_id
    WHERE m.id = ?
    GROUP BY m.id
  `, [id]);

  if (subject.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Matière non trouvée'
    });
  }

  res.json({
    success: true,
    data: subject[0]
  });
}));

// Obtenir les enseignants d'une matière
router.get('/:id/teachers', authenticateToken, subjectIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const teachers = await query(`
    SELECT DISTINCT
      e.id, e.date_embauche, e.specialite_principale,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.photo_profil,
      c.nom as classe_nom
    FROM affectations a
    JOIN enseignants e ON a.enseignant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON a.classe_id = c.id
    WHERE a.matiere_id = ?
    ORDER BY u.nom, u.prenom
  `, [id]);

  res.json({
    success: true,
    data: teachers
  });
}));

// Créer une matière (admin uniquement)
router.post('/', authenticateToken, requireRole('ADMINISTRATEUR'), [
  body('nom').notEmpty().withMessage('Le nom est requis'),
  body('code').notEmpty().withMessage('Le code est requis'),
  body('description').optional().isString(),
  body('couleur').optional().isHexColor().withMessage('Couleur invalide'),
  body('niveau').isIn(['COLLEGE', 'LYCEE']).withMessage('Niveau invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { nom, code, description, couleur } = req.body;

  // Vérifier si le code existe déjà
  const existing = await query('SELECT id FROM matieres WHERE code = ?', [code]);
  if (existing.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Ce code de matière existe déjà'
    });
  }

  const result = await query(`
    INSERT INTO matieres (nom, code, description, couleur, created_at)
    VALUES (?, ?, ?, ?, NOW())
  `, [nom, code, description, couleur || '#3498db']);

  res.status(201).json({
    success: true,
    data: { id: result.insertId }
  });
}));

// Mettre à jour une matière (admin uniquement)
router.put('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID matière invalide'),
  body('nom').optional().notEmpty().withMessage('Le nom ne peut pas être vide'),
  body('code').optional().notEmpty().withMessage('Le code ne peut pas être vide'),
  body('description').optional().isString(),
  body('couleur').optional().isHexColor().withMessage('Couleur invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nom, code, description, couleur } = req.body;

  // Vérifier si le nouveau code existe déjà (si différent)
  if (code) {
    const existing = await query('SELECT id FROM matieres WHERE code = ? AND id != ?', [code, id]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ce code de matière existe déjà'
      });
    }
  }

  await query(`
    UPDATE matieres 
    SET nom = COALESCE(?, nom),
        code = COALESCE(?, code),
        description = COALESCE(?, description),
        couleur = COALESCE(?, couleur),
        updated_at = NOW()
    WHERE id = ?
  `, [nom, code, description, couleur, id]);

  res.json({
    success: true,
    message: 'Matière mise à jour avec succès'
  });
}));

// Supprimer une matière (admin uniquement)
router.delete('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), subjectIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier si la matière est utilisée
  const usageCheck = await query(`
    SELECT COUNT(*) as count FROM (
      SELECT 1 FROM devoirs WHERE matiere_id = ?
      UNION ALL
      SELECT 1 FROM affectations WHERE matiere_id = ?
      UNION ALL
      SELECT 1 FROM coefficients WHERE matiere_id = ?
    ) as usage
  `, [id, id, id]);

  if (usageCheck[0].count > 0) {
    return res.status(400).json({
      success: false,
      message: 'Impossible de supprimer une matière utilisée dans des devoirs ou affectations'
    });
  }

  await query('DELETE FROM matieres WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Matière supprimée avec succès'
  });
}));

// Affecter un enseignant à une matière (via affectations)
router.post('/:id/teachers', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID matière invalide'),
  body('enseignant_id').isInt().withMessage('ID enseignant invalide'),
  body('classe_id').isInt().withMessage('ID classe invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { enseignant_id, classe_id } = req.body;

  // Vérifier si l'affectation existe déjà
  const existing = await query(`
    SELECT 1 FROM affectations 
    WHERE matiere_id = ? AND enseignant_id = ? AND classe_id = ?
  `, [id, enseignant_id, classe_id]);

  if (existing.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Cet enseignant est déjà affecté à cette matière pour cette classe'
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
  `, [enseignant_id, classe_id, id, academicYear[0].id]);

  res.status(201).json({
    success: true,
    message: 'Enseignant affecté à la matière avec succès'
  });
}));

// Retirer un enseignant d'une matière
router.delete('/:id/teachers/:teacherId', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID matière invalide'),
  param('teacherId').isInt().withMessage('ID enseignant invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id, teacherId } = req.params;

  await query(`
    DELETE FROM affectations 
    WHERE matiere_id = ? AND enseignant_id = ?
  `, [id, teacherId]);

  res.json({
    success: true,
    message: 'Enseignant retiré de la matière avec succès'
  });
}));

module.exports = router;
