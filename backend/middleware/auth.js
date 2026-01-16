const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

// Middleware d'authentification JWT
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token d\'authentification requis'
      });
    }

    // Vérification du token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Vérification que l'utilisateur existe toujours
    const users = await query(
      'SELECT id, email, role, statut FROM utilisateurs WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Utilisateur non trouvé'
      });
    }

    const user = users[0];

    // Vérification du statut de l'utilisateur
    if (user.statut !== 'ACTIF') {
      return res.status(401).json({
        success: false,
        message: 'Compte utilisateur désactivé'
      });
    }

    // Ajout des informations utilisateur à la requête
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      statut: user.statut
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expiré'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token invalide'
      });
    }

    console.error('Erreur d\'authentification:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de l\'authentification'
    });
  }
};

// Middleware de vérification des rôles
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentification requise'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Permissions insuffisantes'
      });
    }

    next();
  };
};

// Middleware pour vérifier si l'utilisateur peut accéder à ses propres ressources
const requireOwnership = (resourceUserIdField = 'user_id') => {
  return async (req, res, next) => {
    try {
      // Les administrateurs peuvent accéder à tout
      if (req.user.role === 'ADMINISTRATEUR') {
        return next();
      }

      const resourceId = req.params.id || req.params.userId;
      
      if (!resourceId) {
        return res.status(400).json({
          success: false,
          message: 'ID de ressource requis'
        });
      }

      // Vérification que l'utilisateur accède à ses propres ressources
      if (parseInt(resourceId) !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Accès non autorisé à cette ressource'
        });
      }

      next();
    } catch (error) {
      console.error('Erreur de vérification d\'accès:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur serveur lors de la vérification d\'accès'
      });
    }
  };
};

// Middleware pour vérifier si l'enseignant peut accéder à une classe/matière
const requireTeacherAccess = async (req, res, next) => {
  try {
    // Les administrateurs peuvent accéder à tout
    if (req.user.role === 'ADMINISTRATEUR') {
      return next();
    }

    if (req.user.role !== 'ENSEIGNANT') {
      return res.status(403).json({
        success: false,
        message: 'Accès réservé aux enseignants'
      });
    }

    const { classeId, matiereId } = req.params;

    // Vérification que l'enseignant est bien affecté à cette classe/matière
    const affectations = await query(`
      SELECT a.id 
      FROM affectations a
      JOIN enseignants e ON a.enseignant_id = e.id
      WHERE e.utilisateur_id = ? 
      AND a.classe_id = ? 
      AND a.matiere_id = ?
    `, [req.user.id, classeId, matiereId]);

    if (affectations.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Vous n\'êtes pas autorisé à accéder à cette classe/matière'
      });
    }

    next();
  } catch (error) {
    console.error('Erreur de vérification d\'accès enseignant:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la vérification d\'accès'
    });
  }
};

// Middleware pour vérifier si l'étudiant peut accéder à ses propres données
const requireStudentAccess = async (req, res, next) => {
  try {
    // Les administrateurs et enseignants peuvent accéder
    if (req.user.role === 'ADMINISTRATEUR' || req.user.role === 'ENSEIGNANT') {
      return next();
    }

    if (req.user.role !== 'ETUDIANT') {
      return res.status(403).json({
        success: false,
        message: 'Accès réservé aux étudiants'
      });
    }

    const studentId = req.params.id || req.params.studentId;

    // Récupération de l'ID étudiant à partir de l'ID utilisateur
    const students = await query(
      'SELECT id FROM etudiants WHERE utilisateur_id = ?',
      [req.user.id]
    );

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Étudiant non trouvé'
      });
    }

    const currentStudentId = students[0].id;

    // Vérification que l'étudiant accède à ses propres données
    if (studentId && parseInt(studentId) !== currentStudentId) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé à ces données'
      });
    }

    // Ajout de l'ID étudiant à la requête
    req.studentId = currentStudentId;

    next();
  } catch (error) {
    console.error('Erreur de vérification d\'accès étudiant:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la vérification d\'accès'
    });
  }
};

module.exports = {
  authenticateToken,
  requireRole,
  requireOwnership,
  requireTeacherAccess,
  requireStudentAccess
};
