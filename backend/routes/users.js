const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole, requireOwnership } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const bcrypt = require('bcryptjs');
const router = express.Router();

// Validation rules
const updateProfileValidation = [
  body('nom').optional().isLength({ min: 2 }).trim().withMessage('Le nom doit contenir au moins 2 caractères'),
  body('prenom').optional().isLength({ min: 2 }).trim().withMessage('Le prénom doit contenir au moins 2 caractères'),
  body('telephone').optional().isMobilePhone().withMessage('Numéro de téléphone invalide'),
  body('date_naissance').optional().isISO8601().withMessage('Date de naissance invalide')
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Le mot de passe actuel est requis'),
  body('newPassword').isLength({ min: 6 }).withMessage('Le nouveau mot de passe doit contenir au moins 6 caractères'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.newPassword) {
      throw new Error('Les mots de passe ne correspondent pas');
    }
    return true;
  })
];

// Obtenir le profil de l'utilisateur connecté
router.get('/profile', authenticateToken, asyncHandler(async (req, res) => {
  const userQuery = `
    SELECT 
      id, email, nom, prenom, telephone, date_naissance, photo_profil, role, statut, dernier_connexion, created_at
    FROM utilisateurs 
    WHERE id = ?
  `;
  
  const users = await query(userQuery, [req.user.id]);
  
  if (users.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Utilisateur non trouvé'
    });
  }

  const user = users[0];

  // Ajouter les informations spécifiques selon le rôle
  let specificInfo = {};
  if (user.role === 'ETUDIANT') {
    const students = await query(`
      SELECT e.id, e.matricule, e.date_inscription, e.classe_actuelle_id,
             c.nom as nom_classe, c.niveau,
             a.annee as annee_academique
      FROM etudiants e
      LEFT JOIN classes c ON e.classe_actuelle_id = c.id
      LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
      WHERE e.utilisateur_id = ?
    `, [req.user.id]);
    
    if (students.length > 0) {
      specificInfo = students[0];
    }
  } else if (user.role === 'ENSEIGNANT') {
    const teachers = await query(`
      SELECT e.id, e.matricule, e.specialite_principale, e.date_embauche
      FROM enseignants e
      WHERE e.utilisateur_id = ?
    `, [req.user.id]);
    
    if (teachers.length > 0) {
      specificInfo = teachers[0];
    }
  }

  res.json({
    success: true,
    data: {
      ...user,
      ...specificInfo
    }
  });
}));

// Mettre à jour le profil
router.put('/profile', authenticateToken, updateProfileValidation, validationHandler, asyncHandler(async (req, res) => {
  const { nom, prenom, telephone, date_naissance, photo_profil } = req.body;
  
  const updateQuery = `
    UPDATE utilisateurs 
    SET nom = ?, prenom = ?, telephone = ?, date_naissance = ?, photo_profil = ?, updated_at = NOW()
    WHERE id = ?
  `;
  
  await query(updateQuery, [nom, prenom, telephone, date_naissance, photo_profil, req.user.id]);

  // Journalisation
  await query(
    'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "MISE_A_JOUR_PROFIL", "Mise à jour du profil utilisateur", ?, ?)',
    [req.user.id, req.ip, req.get('User-Agent')]
  );

  res.json({
    success: true,
    message: 'Profil mis à jour avec succès'
  });
}));

// Changer le mot de passe
router.put('/password', authenticateToken, changePasswordValidation, validationHandler, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Vérification du mot de passe actuel
  const users = await query('SELECT mot_de_passe FROM utilisateurs WHERE id = ?', [req.user.id]);
  if (users.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Utilisateur non trouvé'
    });
  }

  const isCurrentPasswordValid = await bcrypt.compare(currentPassword, users[0].mot_de_passe);
  if (!isCurrentPasswordValid) {
    return res.status(400).json({
      success: false,
      message: 'Mot de passe actuel incorrect'
    });
  }

  // Hashage du nouveau mot de passe
  const hashedNewPassword = await bcrypt.hash(newPassword, parseInt(process.env.BCRYPT_ROUNDS) || 12);

  // Mise à jour du mot de passe
  await query(
    'UPDATE utilisateurs SET mot_de_passe = ?, updated_at = NOW() WHERE id = ?',
    [hashedNewPassword, req.user.id]
  );

  // Journalisation
  await query(
    'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "CHANGEMENT_MOT_DE_PASSE", "Changement de mot de passe", ?, ?)',
    [req.user.id, req.ip, req.get('User-Agent')]
  );

  res.json({
    success: true,
    message: 'Mot de passe changé avec succès'
  });
}));

// Lister tous les utilisateurs (admin uniquement)
router.get('/', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search, role, statut } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = '1=1';
  let params = [];

  if (search) {
    whereClause += ' AND (nom LIKE ? OR prenom LIKE ? OR email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (role) {
    whereClause += ' AND role = ?';
    params.push(role);
  }

  if (statut) {
    whereClause += ' AND statut = ?';
    params.push(statut);
  }

  const users = await query(`
    SELECT 
      id, email, nom, prenom, telephone, role, statut, photo_profil, dernier_connexion, created_at
    FROM utilisateurs
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), offset]);

  const totalResult = await query(`
    SELECT COUNT(*) as total FROM utilisateurs WHERE ${whereClause}
  `, params);

  res.json({
    success: true,
    data: {
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalResult[0].total,
        pages: Math.ceil(totalResult[0].total / limit)
      }
    }
  });
}));

// Obtenir un utilisateur spécifique
router.get('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await query(`
    SELECT 
      id, email, nom, prenom, telephone, date_naissance, role, statut, photo_profil, dernier_connexion, created_at
    FROM utilisateurs 
    WHERE id = ?
  `, [id]);

  if (user.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Utilisateur non trouvé'
    });
  }

  res.json({
    success: true,
    data: user[0]
  });
}));

// Mettre à jour un utilisateur (admin uniquement)
router.put('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nom, prenom, telephone, date_naissance, photo_profil, statut } = req.body;

  const updateQuery = `
    UPDATE utilisateurs 
    SET nom = ?, prenom = ?, telephone = ?, date_naissance = ?, photo_profil = ?, statut = ?, updated_at = NOW()
    WHERE id = ?
  `;

  await query(updateQuery, [nom, prenom, telephone, date_naissance, photo_profil, statut, id]);

  // Journalisation
  await query(
    'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "MISE_A_JOUR_UTILISATEUR", ?, ?, ?)',
    [req.user.id, `Mise à jour de l'utilisateur ${id}`, req.ip, req.get('User-Agent')]
  );

  res.json({
    success: true,
    message: 'Utilisateur mis à jour avec succès'
  });
}));

// Désactiver/Activer un utilisateur (admin uniquement)
router.patch('/:id/status', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { statut } = req.body;

  if (!['ACTIF', 'INACTIF', 'SUSPENDU'].includes(statut)) {
    return res.status(400).json({
      success: false,
      message: 'Statut invalide'
    });
  }

  await query(
    'UPDATE utilisateurs SET statut = ?, updated_at = NOW() WHERE id = ?',
    [statut, id]
  );

  // Journalisation
  await query(
    'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "CHANGEMENT_STATUT", ?, ?, ?)',
    [req.user.id, `Changement de statut de l'utilisateur ${id} vers ${statut}`, req.ip, req.get('User-Agent')]
  );

  res.json({
    success: true,
    message: `Statut de l'utilisateur mis à jour vers ${statut}`
  });
}));

// Supprimer un utilisateur (admin uniquement)
router.delete('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérification si l'utilisateur existe
  const user = await query('SELECT id, role FROM utilisateurs WHERE id = ?', [id]);
  if (user.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Utilisateur non trouvé'
    });
  }

  // Empêcher la suppression du dernier administrateur
  if (user[0].role === 'ADMINISTRATEUR') {
    const adminCount = await query("SELECT COUNT(*) as count FROM utilisateurs WHERE role = 'ADMINISTRATEUR' AND statut = 'ACTIF'");
    if (adminCount[0].count <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Impossible de supprimer le dernier administrateur actif'
      });
    }
  }

  // Suppression de l'utilisateur (cascade supprimera les enregistrements associés)
  await query('DELETE FROM utilisateurs WHERE id = ?', [id]);

  // Journalisation
  await query(
    'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "SUPPRESSION_UTILISATEUR", ?, ?, ?)',
    [req.user.id, `Suppression de l'utilisateur ${id}`, req.ip, req.get('User-Agent')]
  );

  res.json({
    success: true,
    message: 'Utilisateur supprimé avec succès'
  });
}));

// Obtenir l'historique d'activité d'un utilisateur (admin uniquement)
router.get('/:id/activity', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  const activities = await query(`
    SELECT 
      id, action, description, ip_address, user_agent, created_at
    FROM logs_activite
    WHERE utilisateur_id = ?
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `, [id, parseInt(limit), offset]);

  const totalResult = await query(
    'SELECT COUNT(*) as total FROM logs_activite WHERE utilisateur_id = ?',
    [id]
  );

  res.json({
    success: true,
    data: {
      activities,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalResult[0].total,
        pages: Math.ceil(totalResult[0].total / limit)
      }
    }
  });
}));

module.exports = router;
