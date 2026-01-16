const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const yearIdValidation = [
  param('id').isInt().withMessage('ID année académique invalide')
];

// Obtenir toutes les années académiques
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
  const { active_only, limit = 50, offset = 0 } = req.query;
  let whereClause = '1=1';
  let params = [];

  if (active_only === 'true') {
    whereClause += ' AND est_active = TRUE';
  }

  const years = await query(`
    SELECT 
      id, annee, date_debut, date_fin, est_active,
      COUNT(DISTINCT c.id) as nombre_classes,
      COUNT(DISTINCT t.id) as nombre_trimestres,
      created_at, updated_at
    FROM annees_academiques a
    LEFT JOIN classes c ON a.id = c.annee_academique_id
    LEFT JOIN trimestres t ON a.id = t.annee_academique_id
    WHERE ${whereClause}
    GROUP BY a.id
    ORDER BY a.annee DESC
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), parseInt(offset)]);

  const totalResult = await query(`
    SELECT COUNT(*) as total FROM annees_academiques WHERE ${whereClause}
  `, params);

  res.json({
    success: true,
    data: years,
    pagination: {
      total: totalResult[0].total,
      limit: parseInt(limit),
      offset: parseInt(offset),
      pages: Math.ceil(totalResult[0].total / limit)
    }
  });
}));

// Obtenir une année académique spécifique
router.get('/:id', authenticateToken, yearIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const year = await query(`
    SELECT 
      a.id, a.annee, a.date_debut, a.date_fin, a.est_active,
      COUNT(DISTINCT c.id) as nombre_classes,
      COUNT(DISTINCT t.id) as nombre_trimestres,
      a.created_at, a.updated_at
    FROM annees_academiques a
    LEFT JOIN classes c ON a.id = c.annee_academique_id
    LEFT JOIN trimestres t ON a.id = t.annee_academique_id
    WHERE a.id = ?
    GROUP BY a.id
  `, [id]);

  if (year.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Année académique non trouvée'
    });
  }

  res.json({
    success: true,
    data: year[0]
  });
}));

// Obtenir l'année académique active
router.get('/current/active', authenticateToken, asyncHandler(async (req, res) => {
  const year = await query(`
    SELECT 
      a.id, a.annee, a.date_debut, a.date_fin, a.est_active,
      COUNT(DISTINCT c.id) as nombre_classes,
      COUNT(DISTINCT t.id) as nombre_trimestres
    FROM annees_academiques a
    LEFT JOIN classes c ON a.id = c.annee_academique_id
    LEFT JOIN trimestres t ON a.id = t.annee_academique_id
    WHERE a.est_active = TRUE
    GROUP BY a.id
    LIMIT 1
  `);

  if (year.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Aucune année académique active'
    });
  }

  res.json({
    success: true,
    data: year[0]
  });
}));

// Obtenir les trimestres d'une année académique
router.get('/:id/trimesters', authenticateToken, yearIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const trimesters = await query(`
    SELECT 
      t.id, t.numero, t.nom, t.date_debut, t.date_fin, t.est_actif,
      t.created_at, t.updated_at
    FROM trimestres t
    WHERE t.annee_academique_id = ?
    ORDER BY t.numero ASC
  `, [id]);

  res.json({
    success: true,
    data: trimesters
  });
}));

// Obtenir les classes d'une année académique
router.get('/:id/classes', authenticateToken, yearIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const classes = await query(`
    SELECT 
      c.id, c.nom, c.niveau, c.effectif_max,
      COUNT(DISTINCT i.etudiant_id) as nombre_etudiants,
      c.created_at, c.updated_at
    FROM classes c
    LEFT JOIN inscriptions i ON c.id = i.classe_id AND i.annee_academique_id = c.annee_academique_id
    WHERE c.annee_academique_id = ?
    GROUP BY c.id
    ORDER BY c.niveau, c.nom
  `, [id]);

  res.json({
    success: true,
    data: classes
  });
}));

// Créer une année académique (admin uniquement)
router.post('/', authenticateToken, requireRole('ADMINISTRATEUR'), [
  body('annee').notEmpty().withMessage('L\'année est requise').matches(/^\d{4}-\d{4}$/).withMessage('Format année invalide (exemple: 2024-2025)'),
  body('date_debut').isISO8601().withMessage('Date de début invalide'),
  body('date_fin').isISO8601().withMessage('Date de fin invalide'),
  body('est_active').isBoolean().withMessage('est_active doit être un booléen')
], validationHandler, asyncHandler(async (req, res) => {
  const { annee, date_debut, date_fin, est_active } = req.body;

  // Vérifier si l'année existe déjà
  const existing = await query('SELECT id FROM annees_academiques WHERE annee = ?', [annee]);
  if (existing.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Cette année académique existe déjà'
    });
  }

  // Si cette année est active, désactiver les autres
  if (est_active) {
    await query('UPDATE annees_academiques SET est_active = FALSE WHERE est_active = TRUE');
  }

  const result = await query(`
    INSERT INTO annees_academiques (annee, date_debut, date_fin, est_active, created_at)
    VALUES (?, ?, ?, ?, NOW())
  `, [annee, date_debut, date_fin, est_active ? 1 : 0]);

  res.status(201).json({
    success: true,
    data: { id: result.insertId },
    message: 'Année académique créée avec succès'
  });
}));

// Mettre à jour une année académique (admin uniquement)
router.put('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), [
  param('id').isInt().withMessage('ID année académique invalide'),
  body('annee').optional().matches(/^\d{4}-\d{4}$/).withMessage('Format année invalide'),
  body('date_debut').optional().isISO8601().withMessage('Date de début invalide'),
  body('date_fin').optional().isISO8601().withMessage('Date de fin invalide'),
  body('est_active').optional().isBoolean().withMessage('est_active doit être un booléen')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { annee, date_debut, date_fin, est_active } = req.body;

  // Vérifier que l'année existe
  const yearExists = await query('SELECT id FROM annees_academiques WHERE id = ?', [id]);
  if (yearExists.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Année académique non trouvée'
    });
  }

  // Si cette année devient active, désactiver les autres
  if (est_active === true) {
    await query('UPDATE annees_academiques SET est_active = FALSE WHERE id != ?', [id]);
  }

  await query(`
    UPDATE annees_academiques 
    SET annee = COALESCE(?, annee),
        date_debut = COALESCE(?, date_debut),
        date_fin = COALESCE(?, date_fin),
        est_active = COALESCE(?, est_active),
        updated_at = NOW()
    WHERE id = ?
  `, [annee, date_debut, date_fin, est_active !== undefined ? (est_active ? 1 : 0) : null, id]);

  res.json({
    success: true,
    message: 'Année académique mise à jour avec succès'
  });
}));

// Activer une année académique (admin uniquement)
router.patch('/:id/activate', authenticateToken, requireRole('ADMINISTRATEUR'), yearIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier que l'année existe
  const yearExists = await query('SELECT id FROM annees_academiques WHERE id = ?', [id]);
  if (yearExists.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Année académique non trouvée'
    });
  }

  // Désactiver toutes les autres années
  await query('UPDATE annees_academiques SET est_active = FALSE');

  // Activer l'année demandée
  await query('UPDATE annees_academiques SET est_active = TRUE WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Année académique activée avec succès'
  });
}));

// Supprimer une année académique (admin uniquement)
router.delete('/:id', authenticateToken, requireRole('ADMINISTRATEUR'), yearIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier que l'année existe
  const yearExists = await query('SELECT id FROM annees_academiques WHERE id = ?', [id]);
  if (yearExists.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Année académique non trouvée'
    });
  }

  // Vérifier si l'année est active
  const activeYear = await query('SELECT est_active FROM annees_academiques WHERE id = ?', [id]);
  if (activeYear[0].est_active) {
    return res.status(400).json({
      success: false,
      message: 'Impossible de supprimer l\'année académique active'
    });
  }

  // Vérifier si des données sont associées
  const dataCheck = await query(`
    SELECT COUNT(*) as count FROM (
      SELECT 1 FROM classes WHERE annee_academique_id = ?
      UNION ALL
      SELECT 1 FROM trimestres WHERE annee_academique_id = ?
      UNION ALL
      SELECT 1 FROM inscriptions WHERE annee_academique_id = ?
      UNION ALL
      SELECT 1 FROM affectations WHERE annee_academique_id = ?
    ) as data
  `, [id, id, id, id]);

  if (dataCheck[0].count > 0) {
    return res.status(400).json({
      success: false,
      message: 'Impossible de supprimer une année académique avec des données associées'
    });
  }

  await query('DELETE FROM annees_academiques WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Année académique supprimée avec succès'
  });
}));

module.exports = router;
