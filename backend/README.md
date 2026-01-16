# 🎓 Backend API - Plateforme de Gestion Académique

Backend sécurisé et robuste pour la plateforme de gestion académique, développé avec Node.js, Express et MySQL.

## 🚀 Fonctionnalités

### 🔐 Sécurité
- **Authentification JWT** avec tokens d'accès et de rafraîchissement
- **Hashage des mots de passe** avec bcrypt
- **Protection contre les attaques** (XSS, SQL Injection, Rate Limiting)
- **Gestion des rôles** (Admin, Enseignant, Étudiant)
- **Validation des entrées** avec express-validator
- **Logs d'activité** complets

### 📊 API RESTful
- **Gestion des utilisateurs** (CRUD complet)
- **Gestion des étudiants** (profil, notes, moyennes)
- **Gestion des enseignants** (affectations, devoirs)
- **Gestion des classes et matières**
- **Système de notes** avec calculs automatiques
- **Statistiques et tableaux de bord**

### 🛡️ Middleware de sécurité
- **Helmet** pour les en-têtes de sécurité
- **CORS** configuré pour les domaines autorisés
- **Rate Limiting** pour prévenir les abus
- **Sanitization** des données entrantes
- **Gestion des erreurs** centralisée

## 📋 Prérequis

- Node.js 18+ 
- MySQL 8.0+
- npm 8+

## 🛠️ Installation

1. **Cloner le projet**
```bash
git clone <repository-url>
cd backend
```

2. **Installer les dépendances**
```bash
npm install
```

3. **Configurer la base de données**
```bash
# Importer le schéma SQL
mysql -u root -p gestion_academique < ../database.sql
```

4. **Configurer les variables d'environnement**
```bash
cp .env.example .env
# Éditer .env avec vos configurations
```

5. **Démarrer le serveur**
```bash
# Développement
npm run dev

# Production
npm start
```

## 🌐 Endpoints API

### Authentification
- `POST /api/auth/login` - Connexion
- `POST /api/auth/register` - Inscription (admin)
- `POST /api/auth/refresh` - Rafraîchir le token
- `POST /api/auth/logout` - Déconnexion
- `GET /api/auth/verify` - Vérifier le token

### Utilisateurs
- `GET /api/users/profile` - Profil utilisateur
- `PUT /api/users/profile` - Mettre à jour le profil
- `PUT /api/users/password` - Changer le mot de passe
- `GET /api/users` - Lister les utilisateurs (admin)
- `GET /api/users/:id` - Détails utilisateur (admin)
- `PUT /api/users/:id` - Mettre à jour utilisateur (admin)
- `DELETE /api/users/:id` - Supprimer utilisateur (admin)

### Étudiants
- `GET /api/students/profile` - Profil étudiant
- `GET /api/students/subjects` - Matières de l'étudiant
- `GET /api/students/grades` - Notes de l'étudiant
- `GET /api/students/averages` - Moyennes de l'étudiant
- `GET /api/students/history` - Historique académique
- `GET /api/students` - Lister les étudiants (admin)
- `POST /api/students` - Créer un étudiant (admin)

### Statistiques
- `GET /api/stats/dashboard` - Tableau de bord admin
- `GET /api/stats/teacher` - Statistiques enseignant
- `GET /api/stats/student` - Statistiques étudiant
- `GET /api/stats/connections` - Statistiques de connexion

## 🔒 Sécurité

### Tokens JWT
- **Token d'accès** : 7 jours
- **Token de rafraîchissement** : 30 jours
- **Secrets** configurés dans les variables d'environnement

### Rôles et Permissions
- **ADMINISTRATEUR** : Accès complet à toutes les ressources
- **ENSEIGNANT** : Accès aux classes et matières assignées
- **ETUDIANT** : Accès uniquement à ses propres données

### Validation des entrées
- Validation stricte de toutes les données entrantes
- Messages d'erreur clairs et structurés
- Protection contre les injections SQL et XSS

## 📊 Base de données

### Structure principale
- **utilisateurs** : Informations générales et authentification
- **etudiants** : Informations spécifiques aux étudiants
- **enseignants** : Informations spécifiques aux enseignants
- **classes** : Classes et niveaux
- **matières** : Matières et coefficients
- **devoirs** : Devoirs et évaluations
- **notes** : Notes des étudiants
- **moyennes** : Moyennes calculées automatiquement

### Vues et procédures
- Vues optimisées pour les requêtes complexes
- Procédures stockées pour les calculs de moyennes
- Triggers pour la maintenance automatique

## 🧪 Tests

```bash
# Lancer les tests
npm test

# Tests en mode watch
npm run test:watch
```

## 📝 Logs

- **Logs d'activité** : Toutes les actions importantes sont journalisées
- **Logs d'erreurs** : Erreurs détaillées avec stack traces
- **Logs de performance** : Temps de réponse des requêtes

## 🚀 Déploiement

### Variables d'environnement requises
```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=gestion_academique
DB_USER=root
DB_PASSWORD=votre_mot_de_passe

JWT_SECRET=votre_secret_jwt
JWT_REFRESH_SECRET=votre_secret_refresh

PORT=3000
NODE_ENV=production
```

### Production
- Utiliser PM2 pour la gestion des processus
- Configurer Nginx comme reverse proxy
- Activer HTTPS avec SSL/TLS
- Configurer les backups de la base de données

## 📈 Performance

- **Connection pooling** pour MySQL
- **Compression** des réponses
- **Caching** des requêtes fréquentes
- **Indexation** optimisée de la base de données

## 🔄 Monitoring

- Health check endpoint : `/health`
- Metrics d'utilisation
- Surveillance des erreurs
- Alertes automatiques

## 📞 Support

Pour toute question ou problème, contacter l'équipe de développement.

---

**Développé avec ❤️ pour l'éducation**
