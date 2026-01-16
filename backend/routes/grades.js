const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole, requireTeacherAccess } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const gradeIdValidation = [
  param('id').isInt().withMessage('ID note invalide')
];

// Obtenir toutes les notes (avec filtres selon le rôle)
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
  const { etudiant_id, devoir_id, matiere_id, classe_id, trimestre_id, limit = 20, offset = 0 } = req.query;
  let whereClause = '1=1';
  let params = [];

  // Filtrer selon le rôle
  if (req.user.role === 'ETUDIANT') {
    whereClause += ' AND n.etudiant_id = (SELECT id FROM etudiants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  } else if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  if (etudiant_id) {
    whereClause += ' AND n.etudiant_id = ?';
    params.push(etudiant_id);
  }

  if (devoir_id) {
    whereClause += ' AND n.devoir_id = ?';
    params.push(devoir_id);
  }

  if (matiere_id) {
    whereClause += ' AND d.matiere_id = ?';
    params.push(matiere_id);
  }

  if (classe_id) {
    whereClause += ' AND d.classe_id = ?';
    params.push(classe_id);
  }

  if (trimestre_id) {
    whereClause += ' AND d.trimestre_id = ?';
    params.push(trimestre_id);
  }

  const grades = await query(`
    SELECT 
      n.id, n.valeur, n.appreciation, n.date_saisie,
      e.id as etudiant_id, e.matricule,
      u_etudiant.nom as etudiant_nom, u_etudiant.prenom as etudiant_prenom,
      d.id as devoir_id, d.titre as devoir_titre, d.type as devoir_type, d.date_devoir,
      d.note_maximale, d.coefficient,
      m.id as matiere_id, m.nom as matiere_nom, m.code as matiere_code,
      c.id as classe_id, c.nom as classe_nom,
      t.id as trimestre_id, t.nom as trimestre_nom,
      u_enseignant.nom as enseignant_nom, u_enseignant.prenom as enseignant_prenom
    FROM notes n
    JOIN etudiants e ON n.etudiant_id = e.id
    JOIN utilisateurs u_etudiant ON e.utilisateur_id = u_etudiant.id
    JOIN devoirs d ON n.devoir_id = d.id
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    JOIN trimestres t ON d.trimestre_id = t.id
    JOIN enseignants en ON d.enseignant_id = en.id
    JOIN utilisateurs u_enseignant ON en.utilisateur_id = u_enseignant.id
    WHERE ${whereClause}
    ORDER BY d.date_devoir DESC, u_etudiant.nom, u_etudiant.prenom
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), parseInt(offset)]);

  res.json({
    success: true,
    data: grades
  });
}));

// Obtenir une note spécifique
router.get('/:id', authenticateToken, gradeIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  let whereClause = 'n.id = ?';
  let params = [id];

  // Filtrer selon le rôle
  if (req.user.role === 'ETUDIANT') {
    whereClause += ' AND n.etudiant_id = (SELECT id FROM etudiants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  } else if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const grade = await query(`
    SELECT 
      n.id, n.valeur, n.appreciation, n.date_saisie,
      e.id as etudiant_id, e.matricule,
      u_etudiant.nom as etudiant_nom, u_etudiant.prenom as etudiant_prenom,
      d.id as devoir_id, d.titre as devoir_titre, d.type as devoir_type, d.date_devoir,
      d.note_maximale, d.coefficient,
      m.id as matiere_id, m.nom as matiere_nom, m.code as matiere_code,
      c.id as classe_id, c.nom as classe_nom,
      t.id as trimestre_id, t.nom as trimestre_nom,
      u_enseignant.nom as enseignant_nom, u_enseignant.prenom as enseignant_prenom
    FROM notes n
    JOIN etudiants e ON n.etudiant_id = e.id
    JOIN utilisateurs u_etudiant ON e.utilisateur_id = u_etudiant.id
    JOIN devoirs d ON n.devoir_id = d.id
    JOIN matieres m ON d.matiere_id = m.id
    JOIN classes c ON d.classe_id = c.id
    JOIN trimestres t ON d.trimestre_id = t.id
    JOIN enseignants en ON d.enseignant_id = en.id
    JOIN utilisateurs u_enseignant ON en.utilisateur_id = u_enseignant.id
    WHERE ${whereClause}
  `, params);

  if (grade.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Note non trouvée'
    });
  }

  res.json({
    success: true,
    data: grade[0]
  });
}));

// Créer ou mettre à jour une note
router.post('/', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
  body('etudiant_id').isInt().withMessage('ID étudiant invalide'),
  body('devoir_id').isInt().withMessage('ID devoir invalide'),
  body('valeur').isFloat({ min: 0, max: 20 }).withMessage('Note invalide (0-20)'),
  body('appreciation').optional().isString()
], validationHandler, asyncHandler(async (req, res) => {
  const { etudiant_id, devoir_id, valeur, appreciation } = req.body;

  // Vérifier que l'enseignant a accès à ce devoir
  let whereClause = 'd.id = ?';
  let params = [devoir_id];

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

  // Vérifier que l'étudiant est bien dans la classe du devoir
  const studentCheck = await query(`
    SELECT 1 FROM etudiants e
    JOIN devoirs d ON e.classe_actuelle_id = d.classe_id
    WHERE e.id = ? AND d.id = ?
  `, [etudiant_id, devoir_id]);

  if (studentCheck.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'L\'étudiant n\'appartient pas à la classe de ce devoir'
    });
  }

  // Récupérer l'ID de l'enseignant
  const teacherInfo = await query('SELECT id FROM enseignants WHERE utilisateur_id = ?', [req.user.id]);
  if (teacherInfo.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Enseignant non trouvé'
    });
  }
  const enseignant_id = teacherInfo[0].id;

  // Insérer ou mettre à jour la note
  const result = await query(`
    INSERT INTO notes (etudiant_id, devoir_id, valeur, appreciation, enseignant_id, date_saisie)
    VALUES (?, ?, ?, ?, ?, NOW())
    ON DUPLICATE KEY UPDATE
    valeur = VALUES(valeur),
    appreciation = VALUES(appreciation),
    date_saisie = VALUES(date_saisie),
    enseignant_id = VALUES(enseignant_id)
  `, [etudiant_id, devoir_id, valeur, appreciation, enseignant_id]);

  res.status(201).json({
    success: true,
    data: { id: result.insertId || await query('SELECT id FROM notes WHERE etudiant_id = ? AND devoir_id = ?', [etudiant_id, devoir_id]) },
    message: 'Note enregistrée avec succès'
  });
}));

// Mettre à jour une note
router.put('/:id', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
  param('id').isInt().withMessage('ID note invalide'),
  body('valeur').isFloat({ min: 0, max: 20 }).withMessage('Note invalide (0-20)'),
  body('appreciation').optional().isString()
], validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { valeur, appreciation } = req.body;

  // Vérifier les permissions
  let whereClause = 'n.id = ?';
  let params = [id];

  if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const gradeCheck = await query(`
    SELECT 1 FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    WHERE ${whereClause}
  `, params);

  if (gradeCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à cette note'
    });
  }

  await query(`
    UPDATE notes 
    SET valeur = COALESCE(?, valeur),
        appreciation = COALESCE(?, appreciation),
        date_saisie = NOW()
    WHERE id = ?
  `, [valeur, appreciation, id]);

  res.json({
    success: true,
    message: 'Note mise à jour avec succès'
  });
}));

// Supprimer une note
router.delete('/:id', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), gradeIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérifier les permissions
  let whereClause = 'n.id = ?';
  let params = [id];

  if (req.user.role === 'ENSEIGNANT') {
    whereClause += ' AND d.enseignant_id = (SELECT id FROM enseignants WHERE utilisateur_id = ?)';
    params.push(req.user.id);
  }

  const gradeCheck = await query(`
    SELECT 1 FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    WHERE ${whereClause}
  `, params);

  if (gradeCheck.length === 0) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé à cette note'
    });
  }

  await query('DELETE FROM notes WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Note supprimée avec succès'
  });
}));

// Obtenir les moyennes d'un étudiant
router.get('/student/:studentId/averages', authenticateToken, [
  param('studentId').isInt().withMessage('ID étudiant invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  // Vérifier les permissions
  if (req.user.role === 'ETUDIANT' && studentId != req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Accès non autorisé'
    });
  }

  const averages = await query(`
    SELECT 
      m.id as matiere_id, m.nom as matiere_nom, m.code as matiere_code,
      mt.moyenne, mt.appreciation,
      t.id as trimestre_id, t.nom as trimestre_nom, t.numero as trimestre_numero,
      a.annee as annee_academique
    FROM moyennes_trimestrielles mt
    JOIN matieres m ON mt.matiere_id = m.id
    JOIN trimestres t ON mt.trimestre_id = t.id
    JOIN annees_academiques a ON t.annee_academique_id = a.id
    WHERE mt.etudiant_id = ?
    ORDER BY a.annee DESC, t.numero DESC, m.nom
  `, [studentId]);

  res.json({
    success: true,
    data: averages
  });
}));

// Obtenir les moyennes d'une classe
router.get('/class/:classId/averages', authenticateToken, requireRole(['ENSEIGNANT', 'ADMINISTRATEUR']), [
  param('classId').isInt().withMessage('ID classe invalide')
], validationHandler, asyncHandler(async (req, res) => {
  const { classId } = req.params;
  const { trimestre_id } = req.query;

  // Vérifier les permissions pour les enseignants
  if (req.user.role === 'ENSEIGNANT') {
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
  }

  let whereClause = 'mt.classe_id = ?';
  let params = [classId];

  if (trimestre_id) {
    whereClause += ' AND mt.trimestre_id = ?';
    params.push(trimestre_id);
  }

  const averages = await query(`
    SELECT 
      e.id as etudiant_id, e.matricule,
      u.nom as etudiant_nom, u.prenom as etudiant_prenom,
      mt.moyenne_generale, mt.appreciation_generale, mt.rang_classe,
      t.id as trimestre_id, t.nom as trimestre_nom
    FROM moyennes_trimestrielles mt
    JOIN etudiants e ON mt.etudiant_id = e.id
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    JOIN trimestres t ON mt.trimestre_id = t.id
    WHERE ${whereClause}
    ORDER BY mt.rang_classe, u.nom, u.prenom
  `, params);

  res.json({
    success: true,
    data: averages
  });
}));

module.exports = router;
