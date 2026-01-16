const express = require('express');
const { body, param, query: queryValidator, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole, requireTeacherAccess } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const assignmentIdValidation = [
  param('id').isInt().withMessage('ID devoir invalide')
];

// Obtenir tous les devoirs
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
  const { classe_id, matiere_id, type, limit = 20, offset = 0 } = req.query;
  let whereClause = '1=1';
  let params = [];

  // Filtrer selon le rôle
  if (req.user.role === 'ETUDIANT') {
    whereClause += ' AND d.classe_id = (SELECT classe_actuelle_id FROM etudiants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  } else if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  if (classe_id) {
    whereClause += ' AND d.classe_id = ?';
    params.push(classe_id);
  }

  if (matiere_id) {
    whereClause += ' AND d.matiere_id = ?';
    params.push(matiere_id);
  }

  if (type) {
    whereClause += ' AND d.type = ?';
    params.push(type);
  }

  const assignments = await query(`
    SELECT 
      d.id, d.classe_id, d.matiere_id, d.enseignant_id,
      d.titre, d.description, d.type, d.date_devoir, d.note_maximale, d.coefficient,
      d.created_at, d.updated_at,
      m.nom as matiere_nom, m.code as matiere_code, m.couleur as matiere_couleur,
      c.nom as classe_nom, c.niveau as classe_niveau,
      u.nom as enseignant_nom, u.prenom as enseignant_prenom
    FROM devoirs d
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    JOIN enseignants e ON d.enseignant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE ${whereClause}
    ORDER BY d.date_devoir DESC
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), parseInt(offset)]);

  res.json({
    success: true,
    data: assignments
  });
}));

// Obtenir un devoir spécifique
router.get('/:id', authenticateToken, assignmentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  let whereClause = 'd.id = ?';
  let params = [id];

  // Filtrer selon le rôle
  if (req.user.role === 'ETUDIANT') {
    whereClause += ' AND d.classe_id = (SELECT classe_actuelle_id FROM etudiants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  } else if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const assignment = await query(`
    SELECT 
      d.id, d.classe_id, d.matiere_id, d.enseignant_id,
      d.titre, d.description, d.type, d.date_devoir, d.note_maximale, d.coefficient,
      d.created_at, d.updated_at,
      m.nom as matiere_nom, m.code as matiere_code, m.couleur as matiere_couleur,
      c.nom as classe_nom, c.niveau as classe_niveau,
      u.nom as enseignant_nom, u.prenom as enseignant_prenom
    FROM devoirs d
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    JOIN enseignants e ON d.enseignant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    WHERE ${whereClause}
  `, params);

  if (assignment.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Devoir non trouvé'
    });
  }

  res.json({
    success: true,
    data: assignment[0]
  });
}));

// Obtenir les notes d'un devoir
router.get('/:id/grades', authenticateToken, assignmentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  let whereClause = 'n.devoir_id = ?';
  let params = [id];

  // Filtrer selon le rôle
  if (req.user.role === 'ETUDIANT') {
    whereClause += ' AND n.etudiant_id = (SELECT id FROM etudiants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  } else if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const grades = await query(`
    SELECT 
      n.id, n.valeur, n.appreciation, n.date_saisie,
      e.id as etudiant_id, e.matricule,
      u.nom as etudiant_nom, u.prenom as etudiant_prenom
    FROM notes n
    JOIN etudiants e ON n.etudiant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    JOIN devoirs d ON n.devoir_id = d.id
    WHERE ${whereClause}
    ORDER BY u.nom, u.prenom
  `, params);

  res.json({
    success: true,
    data: grades
  });
}));

// Créer un devoir
router.post('/', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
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

  let enseignant_id;
  if (req.user.role === 'ENSEIGNANT') {
    const teachers = await query('SELECT id FROM enseignants WHERE utilisateur_id = ?', [req.user.id]);
    if (teachers.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Enseignant non trouvé'
      });
    }
    enseignant_id = teachers[0].id;
  } else {
    // Pour un admin, on peut spécifier l'enseignant_id
    enseignant_id = req.body.enseignant_id;
  }

  const result = await query(`
    INSERT INTO devoirs (titre, description, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id, enseignant_id, trimestre_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `, [titre, description, type, date_devoir, note_maximale, coefficient, classe_id, matiere_id, enseignant_id]);

  res.status(201).json({
    success: true,
    data: { id: result.insertId }
  });
}));

// Mettre à jour un devoir
router.put('/:id', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
  param('id').isInt().withMessage('ID devoir invalide'),
  body('titre').optional().notEmpty().withMessage('Le titre ne peut pas être vide'),
  body('description').optional().isString(),
  body('type').optional().isIn(['DEVOIR_SURVEILLE', 'INTERROGATION', 'EXAMEN', 'TP', 'AUTRE']).withMessage('Type invalide'),
  body('date_devoir').optional().isISO8601().withMessage('Date invalide'),
  body('note_maximale').optional().isFloat({ min: 0 }).withMessage('Note maximale invalide'),
  body('coefficient').optional().isFloat({ min: 0 }).withMessage('Coefficient invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { titre, description, type, date_devoir, note_maximale, coefficient } = req.body;

  // Vérifier les permissions
  let whereClause = 'd.id = ?';
  let params = [id];

  if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const assignmentCheck = await query(`SELECT 1 FROM devoirs d WHERE ${whereClause}`, params);
  if (assignmentCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à ce devoir'
    });
  }

  await query(`
    UPDATE devoirs 
    SET titre = COALESCE(?, titre),
        description = COALESCE(?, description),
        type = COALESCE(?, type),
        date_devoir = COALESCE(?, date_devoir),
        note_maximale = COALESCE(?, note_maximale),
        coefficient = COALESCE(?, coefficient),
        updated_at = NOW()
    WHERE id = ?
  `, [titre, description, type, date_devoir, note_maximale, coefficient, id]);

  res.json({
    success: true,
    message: 'Devoir mis à jour avec succès'
  });
}));

// Supprimer un devoir
router.delete('/:id', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), assignmentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier les permissions
  let whereClause = 'd.id = ?';
  let params = [id];

  if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const assignmentCheck = await query(`SELECT 1 FROM devoirs d WHERE ${whereClause}`, params);
  if (assignmentCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à ce devoir'
    });
  }

  // Vérifier si des notes existent déjà
  const gradesCount = await query('SELECT COUNT(*) as count FROM notes WHERE devoir_id = ?', [id]);
  if (gradesCount[0].count > 0) {
    return res.status(400).json({
      success: false,
      message: 'Impossible de supprimer un devoir avec des notes déjà saisies'
    });
  }

  await query('DELETE FROM devoirs WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Devoir supprimé avec succès'
  });
}));

// Publier un devoir (changer le statut en EN_COURS)
router.post('/:id/publish', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), assignmentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier les permissions
  let whereClause = 'd.id = ?';
  let params = [id];

  if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const assignmentCheck = await query(`SELECT 1 FROM devoirs d WHERE ${whereClause}`, params);
  if (assignmentCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à ce devoir'
    });
  }

  // Note: La colonne 'statut' n'existe pas dans la table 'devoirs' selon le schéma
  // La route de publication ne peut pas être implémentée avec le schéma actuel
  res.status(400).json({
    success: false,
    message: 'La fonctionnalité de publication n\'est pas supportée - colonne statut manquante'
  });
}));

module.exports = router;
