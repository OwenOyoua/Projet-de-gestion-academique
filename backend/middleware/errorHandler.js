const { query } = require('../config/database');

// Gestionnaire d'erreurs centralisé
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Journalisation de l'erreur
  console.error(err);

  // Erreur de validation de Mongoose (si utilisée)
  if (err.name === 'ValidationError') {
    const message = 'Données invalides';
    const errors = Object.values(err.errors).map(val => ({
      field: val.path,
      message: val.message
    }));
    
    return res.status(400).json({
      success: false,
      message,
      errors
    });
  }

  // Erreur de duplicate key
  if (err.code === 'ER_DUP_ENTRY') {
    const message = 'Cette donnée existe déjà dans la base de données';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur de clé étrangère
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    const message = 'Référence invalide: la ressource associée n\'existe pas';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur de champ obligatoire
  if (err.code === 'ER_BAD_NULL_ERROR') {
    const message = 'Un champ obligatoire est manquant';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur JWT
  if (err.name === 'JsonWebTokenError') {
    const message = 'Token invalide';
    return res.status(401).json({
      success: false,
      message
    });
  }

  // Token expiré
  if (err.name === 'TokenExpiredError') {
    const message = 'Token expiré';
    return res.status(401).json({
      success: false,
      message
    });
  }

  // Erreur de permission
  if (err.code === 'FORBIDDEN') {
    const message = 'Permissions insuffisantes';
    return res.status(403).json({
      success: false,
      message
    });
  }

  // Erreur de ressource non trouvée
  if (err.code === 'NOT_FOUND') {
    const message = 'Ressource non trouvée';
    return res.status(404).json({
      success: false,
      message
    });
  }

  // Erreur de validation des entrées
  if (err.type === 'entity.parse.failed') {
    const message = 'Format JSON invalide';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur de taille de fichier
  if (err.code === 'LIMIT_FILE_SIZE') {
    const message = 'Fichier trop volumineux';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur de type de fichier
  if (err.code === 'LIMIT_FILE_TYPE') {
    const message = 'Type de fichier non autorisé';
    return res.status(400).json({
      success: false,
      message
    });
  }

  // Erreur de connexion à la base de données
  if (err.code === 'ECONNREFUSED') {
    const message = 'Erreur de connexion à la base de données';
    return res.status(503).json({
      success: false,
      message
    });
  }

  // Erreur de timeout
  if (err.code === 'ETIMEDOUT') {
    const message = 'Délai d\'attente dépassé';
    return res.status(504).json({
      success: false,
      message
    });
  }

  // Erreur par défaut
  const statusCode = error.statusCode || err.statusCode || 500;
  const message = error.message || 'Erreur serveur interne';

  // Journalisation de l'erreur dans la base de données (si possible)
  if (req.user) {
    try {
      query(
        'INSERT INTO logs_activite (utilisateur_id, action, description, ip_address, user_agent) VALUES (?, "ERREUR", ?, ?, ?)',
        [req.user.id, message, req.ip, req.get('User-Agent')]
      ).catch(() => {}); // Ignorer les erreurs de journalisation
    } catch (logError) {
      // Ignorer les erreurs de journalisation
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

// Gestionnaire 404
const notFound = (req, res, next) => {
  const error = new Error(`Route non trouvée - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

// Middleware de capture des erreurs asynchrones
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Middleware de validation des résultats
const validationHandler = (req, res, next) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value
    }));
    
    return res.status(400).json({
      success: false,
      message: 'Données invalides',
      errors: formattedErrors
    });
  }
  
  next();
};

module.exports = {
  errorHandler,
  notFound,
  asyncHandler,
  validationHandler
};
