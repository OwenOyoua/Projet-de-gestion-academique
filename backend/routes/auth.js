const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Validation des entrées
const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
  body('password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères')
];

const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
  body('password').isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
  body('nom').isLength({ min: 2 }).trim().withMessage('Le nom doit contenir au moins 2 caractères'),
  body('prenom').isLength({ min: 2 }).trim().withMessage('Le prénom doit contenir au moins 2 caractères'),
  body('role').isIn(['ETUDIANT', 'ENSEIGNANT', 'ADMINISTRATEUR']).withMessage('Rôle invalide')
];

// Route de connexion
router.post('/login', loginValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Données invalides',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Recherche de l'utilisateur
    const users = await query(
      'SELECT id, email, mot_de_passe, nom, prenom, role, statut, photo_profil FROM utilisateurs WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Email ou mot de passe incorrect'
      });
    }

    const user = users[0];

    // Vérification du statut
    if (user.statut !== 'ACTIF') {
      return res.status(401).json({
        success: false,
        message: 'Compte désactivé. Veuillez contacter l\'administrateur'
      });
    }

    // Vérification du mot de passe
    const isPasswordValid = await bcrypt.compare(password, user.mot_de_passe);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Email ou mot de passe incorrect'
      });
    }

    // Restriction Mobile : Uniquement les Étudiants
    const clientPlatform = req.get('X-Client-Platform');
    if (clientPlatform === 'MOBILE' && user.role !== 'ETUDIANT') {
      return res.status(403).json({
        success: false,
        message: 'L\'accès mobile est réservé exclusivement aux étudiants'
      });
    }

    // Génération des tokens
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRE }
    );

    // Sauvegarde du refresh token
    await query(
      'INSERT INTO sessions (utilisateur_id, token, date_expiration, ip_address, user_agent) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY), ?, ?)',
      [user.id, refreshToken, req.ip, req.get('User-Agent')]
    );

    // Mise à jour de la dernière connexion
    await query(
      'UPDATE utilisateurs SET dernier_connexion = NOW() WHERE id = ?',
      [user.id]
    );

    // Récupération des informations spécifiques selon le rôle
    let specificInfo = {};
    if (user.role === 'ETUDIANT') {
      const students = await query(`
        SELECT e.id, e.matricule, e.classe_actuelle_id, c.nom as nom_classe, a.annee
        FROM etudiants e
        LEFT JOIN classes c ON e.classe_actuelle_id = c.id
        LEFT JOIN annees_academiques a ON e.annee_academique_id = a.id
        WHERE e.utilisateur_id = ?
      `, [user.id]);

      if (students.length > 0) {
        specificInfo = students[0];
      }
    } else if (user.role === 'ENSEIGNANT') {
      const teachers = await query(`
        SELECT e.id, e.matricule, e.specialite_principale, e.date_embauche
        FROM enseignants e
        WHERE e.utilisateur_id = ?
      `, [user.id]);

      if (teachers.length > 0) {
        specificInfo = teachers[0];
      }
    }

    res.json({
      success: true,
      message: 'Connexion réussie',
      data: {
        user: {
          id: user.id,
          email: user.email,
          nom: user.nom,
          prenom: user.prenom,
          role: user.role,
          photo_profil: user.photo_profil,
          ...specificInfo
        },
        token,
        refreshToken
      }
    });
  } catch (error) {
    console.error('Erreur lors de la connexion:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la connexion'
    });
  }
});

// Route d'inscription (uniquement pour les administrateurs)
router.post('/register', registerValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Données invalides',
        errors: errors.array()
      });
    }

    const { email, password, nom, prenom, telephone, date_naissance, role } = req.body;

    // Vérification si l'email existe déjà
    const existingUsers = await query('SELECT id FROM utilisateurs WHERE email = ?', [email]);
    if (existingUsers.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cet email est déjà utilisé'
      });
    }

    // Hashage du mot de passe
    const hashedPassword = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS) || 12);

    // Création de l'utilisateur
    const result = await query(
      'INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, telephone, date_naissance, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [email, hashedPassword, nom, prenom, telephone, date_naissance, role]
    );

    const userId = result.insertId;

    // Création des informations spécifiques selon le rôle
    if (role === 'ETUDIANT') {
      const matricule = `ETU${String(userId).padStart(6, '0')}`;
      await query(
        'INSERT INTO etudiants (utilisateur_id, matricule, date_inscription, annee_academique_id) VALUES (?, ?, CURDATE(), 1)',
        [userId, matricule]
      );
    } else if (role === 'ENSEIGNANT') {
      const matricule = `ENS${String(userId).padStart(6, '0')}`;
      await query(
        'INSERT INTO enseignants (utilisateur_id, matricule, specialite_principale, date_embauche) VALUES (?, ?, ?, CURDATE())',
        [userId, matricule, 'Non spécifiée']
      );
    }

    res.status(201).json({
      success: true,
      message: 'Utilisateur créé avec succès',
      data: {
        id: userId,
        email,
        nom,
        prenom,
        role
      }
    });
  } catch (error) {
    console.error('Erreur lors de l\'inscription:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de l\'inscription'
    });
  }
});

// Route de rafraîchissement du token
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token requis'
      });
    }

    // Vérification du refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    // Vérification que le token existe en base et est actif
    const sessions = await query(
      'SELECT s.*, u.role, u.statut FROM sessions s JOIN utilisateurs u ON s.utilisateur_id = u.id WHERE s.token = ? AND s.est_active = TRUE AND s.date_expiration > NOW()',
      [refreshToken]
    );

    if (sessions.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token invalide ou expiré'
      });
    }

    const session = sessions[0];

    if (session.statut !== 'ACTIF') {
      return res.status(401).json({
        success: false,
        message: 'Compte désactivé'
      });
    }

    // Génération d'un nouveau token
    const newToken = jwt.sign(
      {
        userId: session.utilisateur_id,
        email: decoded.email,
        role: session.role
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    res.json({
      success: true,
      message: 'Token rafraîchi avec succès',
      data: {
        token: newToken
      }
    });
  } catch (error) {
    console.error('Erreur lors du rafraîchissement du token:', error);
    res.status(401).json({
      success: false,
      message: 'Refresh token invalide'
    });
  }
});

// Route de déconnexion
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Désactivation du refresh token
      await query(
        'UPDATE sessions SET est_active = FALSE WHERE token = ?',
        [refreshToken]
      );
    }

    // Journalisation de la déconnexion
    await query(
      'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "DÉCONNEXION", "Déconnexion de l\'utilisateur", ?, ?)',
      [req.user.id, req.ip, req.get('User-Agent')]
    );

    res.json({
      success: true,
      message: 'Déconnexion réussie'
    });
  } catch (error) {
    console.error('Erreur lors de la déconnexion:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la déconnexion'
    });
  }
});

// Route de vérification du token
router.get('/verify', authenticateToken, async (req, res) => {
  try {
    // Récupération des informations à jour de l'utilisateur
    const users = await query(
      'SELECT id, email, nom, prenom, role, statut, photo_profil FROM utilisateurs WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }

    const user = users[0];

    res.json({
      success: true,
      message: 'Token valide',
      data: {
        user: {
          id: user.id,
          email: user.email,
          nom: user.nom,
          prenom: user.prenom,
          role: user.role,
          statut: user.statut,
          photo_profil: user.photo_profil
        }
      }
    });
  } catch (error) {
    console.error('Erreur lors de la vérification du token:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la vérification'
    });
  }
});

module.exports = router;
