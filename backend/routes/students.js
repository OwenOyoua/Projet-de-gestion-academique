const express = require('express');
const { body, param, query: queryValidator, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken, requireRole, requireStudentAccess } = require('../middleware/auth');
const { asyncHandler, validationHandler } = require('../middleware/errorHandler');
const router = express.Router();

// Validation rules
const studentIdValidation = [
  param('id').isInt().withMessage('ID étudiant invalide')
];

const createStudentValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
  body('password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
  body('nom').isLength({ min: 2 }).trim().withMessage('Le nom doit contenir au moins 2 caractères'),
  body('prenom').isLength({ min: 2 }).trim().withMessage('Le prénom doit contenir au moins 2 caractères'),
  body('telephone').optional().isMobilePhone().withMessage('Numéro de téléphone invalide'),
  body('date_naissance').optional().isISO8601().withMessage('Date de naissance invalide'),
  body('classe_id').optional().isInt().withMessage('ID classe invalide')
];

// Routes publiques (avec authentification)

// Obtenir les informations de l'étudiant connecté
router.get('/profile', authenticateToken, requireStudentAccess, asyncHandler(async (req, res) => {
  const studentInfo = await query(`
    SELECT 
      u.id, u.email, u.nom, u.prenom, u.telephone, u.date_naissance, u.photo_profil,
      e.matricule, e.date_inscription,
      c.nom as nom_classe, c.niveau,
      a.annee as annee_academique
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON e.classe_actuelle_id = c.id
    LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
    WHERE e.id = ?
  `, [req.studentId]);

  if (studentInfo.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Étudiant non trouvé'
    });
  }

  res.json({
    success: true,
    data: studentInfo[0]
  });
}));

// Obtenir les matières de l'étudiant
router.get('/subjects', authenticateToken, requireStudentAccess, asyncHandler(async (req, res) => {
  const subjects = await query(`
    SELECT DISTINCT
      m.id, m.nom, m.code, m.couleur,
      c.coefficient,
      e.nom as enseignant_nom, e.prenom as enseignant_prenom
    FROM coefficients c
    JOIN matieres m ON c.matiere_id = m.id
    JOIN classes cl ON c.classe_id = cl.id
    LEFT JOIN affectations a ON a.classe_id = cl.id AND a.matiere_id = m.id
    LEFT JOIN enseignants en ON a.enseignant_id = en.id
    LEFT JOIN utilisateurs e ON en.utilisateur_id = e.id
    WHERE cl.id = (SELECT classe_actuelle_id FROM etudiants WHERE id = ?)
    ORDER BY m.nom
  `, [req.studentId]);

  res.json({
    success: true,
    data: subjects
  });
}));

// Obtenir les notes de l'étudiant
router.get('/grades', authenticateToken, requireStudentAccess, asyncHandler(async (req, res) => {
  const { trimestre_id, matiere_id } = req.query;

  let whereClause = 'n.etudiant_id = ?';
  let params = [req.studentId];

  if (trimestre_id) {
    whereClause += ' AND d.trimestre_id = ?';
    params.push(trimestre_id);
  }

  if (matiere_id) {
    whereClause += ' AND d.matiere_id = ?';
    params.push(matiere_id);
  }

  const grades = await query(`
    SELECT 
      n.id, n.valeur, n.appreciation, n.date_saisie,
      d.titre, d.type, d.date_devoir, d.note_maximale, d.coefficient,
      m.nom as matiere_nom, m.code as matiere_code, m.couleur,
      t.nom as trimestre_nom, t.numero as trimestre_numero,
      e.nom as enseignant_nom, e.prenom as enseignant_prenom
    FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    JOIN matieres m ON d.matiere_id = m.id
    JOIN trimestres t ON d.trimestre_id = t.id
    JOIN enseignants en ON n.enseignant_id = en.id
    JOIN utilisateurs e ON en.utilisateur_id = e.id
    WHERE ${whereClause}
    ORDER BY d.date_devoir DESC
  `, params);

  res.json({
    success: true,
    data: grades
  });
}));

// Obtenir les moyennes de l'étudiant
router.get('/averages', authenticateToken, requireStudentAccess, asyncHandler(async (req, res) => {
  const { trimestre_id } = req.query;

  let whereClause = 'm.etudiant_id = ?';
  let params = [req.studentId];

  if (trimestre_id) {
    whereClause += ' AND m.trimestre_id = ?';
    params.push(trimestre_id);
  }

  const averages = await query(`
    SELECT 
      m.id, m.moyenne, m.appreciation,
      mat.nom as matiere_nom, mat.code as matiere_code, mat.couleur,
      c.coefficient,
      t.nom as trimestre_nom, t.numero as trimestre_numero
    FROM moyennes m
    JOIN matieres mat ON m.matiere_id = mat.id
    JOIN coefficients c ON mat.id = c.matiere_id
    JOIN trimestres t ON m.trimestre_id = t.id
    JOIN classes cl ON c.classe_id = cl.id
    JOIN etudiants e ON m.etudiant_id = e.id
    WHERE ${whereClause} AND cl.id = e.classe_actuelle_id
    ORDER BY mat.nom
  `, params);

  // Calcul de la moyenne générale
  const generalAverages = await query(`
    SELECT 
      mt.moyenne_generale, mt.appreciation_generale, mt.rang_classe,
      t.nom as trimestre_nom, t.numero as trimestre_numero
    FROM moyennes_trimestrielles mt
    JOIN trimestres t ON mt.trimestre_id = t.id
    WHERE mt.etudiant_id = ?
    ${trimestre_id ? 'AND mt.trimestre_id = ?' : ''}
    ORDER BY t.numero
  `, trimestre_id ? [req.studentId, trimestre_id] : [req.studentId]);

  res.json({
    success: true,
    data: {
      subjectAverages: averages,
      generalAverages
    }
  });
}));

// Obtenir l'historique académique
router.get('/history', authenticateToken, requireStudentAccess, asyncHandler(async (req, res) => {
  const history = await query(`
    SELECT 
      i.date_inscription,
      c.nom as nom_classe, c.niveau,
      a.annee as annee_academique,
      COUNT(DISTINCT d.id) as nombre_devoirs,
      AVG(n.valeur) as moyenne_generale,
      mt.moyenne_generale as moyenne_officielle,
      mt.rang_classe
    FROM inscriptions i
    JOIN classes c ON i.classe_id = c.id
    JOIN annees_academiques a ON i.annee_academique_id = a.id
    LEFT JOIN devoirs d ON c.id = d.classe_id
    LEFT JOIN notes n ON d.id = n.devoir_id AND n.etudiant_id = i.etudiant_id
    LEFT JOIN moyennes_trimestrielles mt ON i.etudiant_id = mt.etudiant_id 
      AND mt.trimestre_id IN (SELECT id FROM trimestres WHERE annee_academique_id = a.id)
    WHERE i.etudiant_id = ?
    GROUP BY i.id, c.id, a.id
    ORDER BY a.annee DESC
  `, [req.studentId]);

  res.json({
    success: true,
    data: history
  });
}));

// Routes administratives

// Lister tous les étudiants (admin uniquement)
router.get('/', authenticateToken, requireRole(['ADMINISTRATEUR']), asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search, classe_id } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = '1=1';
  let params = [];

  if (search) {
    whereClause += ' AND (u.nom LIKE ? OR u.prenom LIKE ? OR e.matricule LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (classe_id) {
    whereClause += ' AND e.classe_actuelle_id = ?';
    params.push(classe_id);
  }

  const students = await query(`
    SELECT 
      e.id, e.matricule, e.date_inscription,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.statut,
      c.nom as nom_classe, c.niveau,
      a.annee as annee_academique
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON e.classe_actuelle_id = c.id
    LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
    WHERE ${whereClause}
    ORDER BY u.nom, u.prenom
    LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}
  `, params);

  const totalResult = await query(`
    SELECT COUNT(*) as total
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON e.classe_actuelle_id = c.id
    WHERE ${whereClause}
  `, params);

  res.json({
    success: true,
    data: {
      students,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalResult[0].total,
        pages: Math.ceil(totalResult[0].total / limit)
      }
    }
  });
}));

// Créer un nouvel étudiant (admin uniquement)
router.post('/', authenticateToken, requireRole(['ADMINISTRATEUR']), createStudentValidation, validationHandler, asyncHandler(async (req, res) => {
  const { email, password, nom, prenom, telephone, date_naissance, classe_id } = req.body;

  // Vérification si l'email existe déjà
  const existingUser = await query('SELECT id FROM utilisateurs WHERE email = ?', [email]);
  if (existingUser.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Cet email est déjà utilisé'
    });
  }

  // Hashage du mot de passe
  const bcrypt = require('bcryptjs');
  const hashedPassword = await bcrypt.hash(password, 12);

  // Création de l'utilisateur
  const userResult = await query(
    'INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, telephone, date_naissance, role) VALUES (?, ?, ?, ?, ?, ?, "ETUDIANT")',
    [email, hashedPassword, nom, prenom, telephone, date_naissance]
  );

  const userId = userResult.insertId;

  // Génération du matricule
  const matricule = `ETU${String(userId).padStart(6, '0')}`;

  // Création de l'étudiant
  const studentResult = await query(
    'INSERT INTO etudiants (utilisateur_id, matricule, date_inscription, classe_actuelle_id, annee_academique_id) VALUES (?, ?, CURDATE(), ?, 1)',
    [userId, matricule, classe_id]
  );

  res.status(201).json({
    success: true,
    message: 'Étudiant créé avec succès',
    data: {
      id: studentResult.insertId,
      matricule,
      utilisateur_id: userId,
      email,
      nom,
      prenom
    }
  });
}));

// Obtenir un étudiant spécifique
router.get('/:id', authenticateToken, studentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérification des permissions
  if (req.user.role === 'ETUDIANT') {
    const studentCheck = await query('SELECT id FROM etudiants WHERE id = ? AND utilisateur_id = ?', [id, req.user.id]);
    if (studentCheck.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }
  }

  const student = await query(`
    SELECT 
      e.id, e.matricule, e.date_inscription,
      u.id as utilisateur_id, u.email, u.nom, u.prenom, u.telephone, u.date_naissance, u.photo_profil, u.statut,
      c.nom as nom_classe, c.niveau,
      a.annee as annee_academique
    FROM etudiants e
    JOIN utilisateurs u ON e.utilisateur_id = u.id
    LEFT JOIN classes c ON e.classe_actuelle_id = c.id
    LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
    WHERE e.id = ?
  `, [id]);

  if (student.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Étudiant non trouvé'
    });
  }

  res.json({
    success: true,
    data: student[0]
  });
}));

// Mettre à jour un étudiant (admin ou l'étudiant lui-même)
router.put('/:id', authenticateToken, studentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nom, prenom, telephone, date_naissance, photo_profil, classe_id } = req.body;

  // Vérification des permissions
  if (req.user.role === 'ETUDIANT') {
    const studentCheck = await query('SELECT id FROM etudiants WHERE id = ? AND utilisateur_id = ?', [id, req.user.id]);
    if (studentCheck.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }
    // Les étudiants ne peuvent pas changer leur classe
    if (classe_id) {
      return res.status(403).json({
        success: false,
        message: 'Vous ne pouvez pas modifier votre classe'
      });
    }
  }

  // Mise à jour des informations utilisateur
  await query(
    'UPDATE utilisateurs SET nom = ?, prenom = ?, telephone = ?, date_naissance = ?, photo_profil = ? WHERE id = (SELECT utilisateur_id FROM etudiants WHERE id = ?)',
    [nom, prenom, telephone, date_naissance, photo_profil, id]
  );

  // Mise à jour de la classe (admin uniquement)
  if (req.user.role === 'ADMINISTRATEUR' && classe_id) {
    await query('UPDATE etudiants SET classe_actuelle_id = ? WHERE id = ?', [classe_id, id]);
  }

  res.json({
    success: true,
    message: 'Étudiant mis à jour avec succès'
  });
}));

// Supprimer un étudiant (admin uniquement)
router.delete('/:id', authenticateToken, requireRole(['ADMINISTRATEUR']), studentIdValidation, validationHandler, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Vérification si l'étudiant existe
  const student = await query('SELECT utilisateur_id FROM etudiants WHERE id = ?', [id]);
  if (student.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Étudiant non trouvé'
    });
  }

  // Suppression de l'étudiant (cascade supprimera aussi l'utilisateur)
  await query('DELETE FROM etudiants WHERE id = ?', [id]);

  res.json({
    success: true,
    message: 'Étudiant supprimé avec succès'
  });
}));

module.exports = router;
