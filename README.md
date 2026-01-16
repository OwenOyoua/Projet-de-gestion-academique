# 🎓 Plateforme Numérique de Gestion Académique

Plateforme complète et moderne pour la gestion académique, comprenant une application web Angular, une application mobile Flutter et un backend Node.js sécurisé.

## 🌟 Vue d'Ensemble

Cette plateforme offre une solution intégrée pour la gestion complète du parcours scolaire des étudiants, avec :

- 📱 **Application Mobile Flutter** pour les étudiants
- 🌐 **Application Web Angular** pour tous les rôles
- ⚙️ **Backend Node.js** partagé et sécurisé
- 🗄️ **Base de données MySQL** optimisée

## 🏗️ Architecture du Projet

```
gestion-academique/
├── database.sql              # Schéma de base de données complet
├── backend/                 # API Node.js/Express
│   ├── src/
│   │   ├── config/         # Configuration base de données
│   │   ├── controllers/    # Contrôleurs API
│   │   ├── middleware/     # Middleware de sécurité
│   │   ├── models/         # Modèles de données
│   │   ├── routes/         # Routes API
│   │   ├── services/       # Services métier
│   │   └── utils/          # Utilitaires
│   ├── package.json
│   └── README.md
├── front_angular/           # Application web Angular
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/       # Services centraux
│   │   │   ├── features/   # Modules fonctionnels
│   │   │   ├── guards/     # Guards de sécurité
│   │   │   ├── interceptors/ # Interceptors HTTP
│   │   │   ├── models/     # Modèles TypeScript
│   │   │   └── shared/    # Composants partagés
│   │   ├── assets/         # Ressources statiques
│   │   └── environments/  # Configurations
│   ├── package.json
│   └── README.md
└── flutter_mobile/          # Application mobile Flutter
    ├── lib/
    │   ├── core/          # Services et utilitaires
    │   ├── features/      # Écrans par fonctionnalité
    │   ├── models/        # Modèles Dart
    │   ├── widgets/       # Widgets personnalisés
    │   └── main.dart      # Point d'entrée
    ├── pubspec.yaml
    └── README.md
```

## 🚀 Fonctionnalités Principales

### 🔐 Sécurité
- **Authentification JWT** robuste avec refresh tokens
- **Gestion des rôles** (Admin, Enseignant, Étudiant)
- **Protection des routes** avec guards et interceptors
- **Validation des entrées** et protection contre les attaques
- **Logs d'activité** complets et audit trail

### 👥 Gestion des Utilisateurs
- **Administration complète** des utilisateurs
- **Profils personnalisés** selon les rôles
- **Permissions granulaires** par fonctionnalité
- **Authentification multi-facteurs** (extensible)

### 📊 Gestion Académique
- **Classes et matières** avec coefficients
- **Devoirs et évaluations** variés
- **Système de notes** automatique
- **Calcul des moyennes** pondérées
- **Bulletins et rapports** générés

### 📈 Statistiques et Tableaux de Bord
- **Dashboard admin** avec statistiques globales
- **Vue enseignant** pour ses classes et matières
- **Espace étudiant** pour ses résultats
- **Graphiques et visualisations** interactives

## 🛠️ Technologies Utilisées

### Backend (Node.js)
- **Express.js** : Framework web
- **MySQL** : Base de données relationnelle
- **JWT** : Authentification
- **bcrypt** : Hashage des mots de passe
- **Helmet/CORS** : Sécurité HTTP
- **express-validator** : Validation des données

### Frontend Web (Angular)
- **Angular 17** : Framework frontend
- **Angular Material** : UI Components
- **RxJS** : Programmation réactive
- **TypeScript** : Typage statique
- **SCSS** : Styles avancés
- **PWA** : Application progressive

### Mobile (Flutter)
- **Flutter** : Framework cross-platform
- **Dart** : Langage de programmation
- **Provider/Bloc** : Gestion d'état
- **HTTP/Dio** : Client HTTP
- **Shared Preferences** : Stockage local

## 📋 Prérequis

### Général
- Node.js 18+
- MySQL 8.0+
- Git

### Backend
```bash
node --version  # >= 18.0.0
npm --version   # >= 8.0.0
```

### Frontend Angular
```bash
ng --version   # Angular CLI 17+
```

### Mobile Flutter
```bash
flutter --version  # >= 3.0.0
dart --version     # >= 3.0.0
```

## 🚀 Installation Rapide

### 1. Cloner le Projet
```bash
git clone <repository-url>
cd gestion-academique
```

### 2. Configurer la Base de Données
```bash
# Importer le schéma SQL
mysql -u root -p gestion_academique < database.sql
```

### 3. Installer et Démarrer le Backend
```bash
cd backend
npm install
cp .env.example .env
# Éditer .env avec vos configurations
npm run dev
```

### 4. Installer et Démarrer le Frontend Web
```bash
cd ../front_angular
npm install
ng serve
```

### 5. Installer et Démarrer le Mobile
```bash
cd ../flutter_mobile
flutter pub get
flutter run
```

## 🌐 Accès aux Applications

- **Backend API** : http://localhost:3000
- **Application Web** : http://localhost:4200
- **API Documentation** : http://localhost:3000/api
- **Health Check** : http://localhost:3000/health

## 📚 Documentation Détaillée

### [📖 Backend Documentation](backend/README.md)
- Architecture détaillée
- Endpoints API
- Configuration sécurité
- Tests et déploiement

### [🌐 Frontend Angular Documentation](front_angular/README.md)
- Architecture des composants
- Guards et interceptors
- Thème et styles
- Build et déploiement

### [📱 Mobile Flutter Documentation](flutter_mobile/README.md)
- Architecture des widgets
- Navigation et écrans
- État et persistance
- Build et publication

## 🔧 Configuration

### Variables d'Environnement

#### Backend (.env)
```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=gestion_academique
DB_USER=root
DB_PASSWORD=votre_mot_de_passe

JWT_SECRET=votre_secret_jwt
JWT_REFRESH_SECRET=votre_secret_refresh

PORT=3000
NODE_ENV=development
```

#### Frontend (environments/environment.ts)
```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  features: {
    enableDebug: true,
    enableNotifications: true
  }
};
```

## 🧪 Tests

### Backend
```bash
cd backend
npm test              # Tests unitaires
npm run test:watch    # Tests en continu
npm run test:ci       # Tests CI
```

### Frontend
```bash
cd front_angular
npm test              # Tests unitaires
npm run e2e           # Tests E2E
npm run test:ci       # Tests CI
```

### Mobile
```bash
cd flutter_mobile
flutter test          # Tests unitaires
flutter test integration/integration_test/  # Tests E2E
```

## 🚀 Déploiement

### Production Docker
```bash
# Build toutes les applications
docker-compose build

# Démarrer en production
docker-compose up -d
```

### Déploiement Séparé

#### Backend
```bash
cd backend
npm run build
pm2 start ecosystem.config.js
```

#### Frontend
```bash
cd front_angular
npm run build:prod
# Déployer le contenu de dist/
```

#### Mobile
```bash
cd flutter_mobile
flutter build apk --release
flutter build ios --release
```

## 📊 Monitoring et Maintenance

### Logs
- **Backend** : Logs dans `logs/` et console
- **Frontend** : Console navigateur et monitoring
- **Mobile** : Firebase Crashlytics (configurable)

### Performance
- **Health checks** automatiques
- **Métriques** d'utilisation
- **Alertes** sur erreurs critiques

## 🔒 Sécurité

### Mesures Implémentées
- ✅ Authentification JWT avec refresh
- ✅ Validation stricte des entrées
- ✅ Protection CSRF/XSS
- ✅ Rate limiting
- ✅ Logs d'activité
- ✅ Chiffrement des mots de passe
- ✅ HTTPS en production

### Bonnes Pratiques
- 🔑 Rotation régulière des secrets
- 🔐 Mots de passe forts
- 📝 Audit régulier des permissions
- 🛡️ Mises à jour de sécurité

## 🤝 Contribuer

1. Forker le projet
2. Créer une branche feature
3. Commiter avec des messages clairs
4. Pusher et créer une Pull Request

### Convention de Commits
```
feat: nouvelle fonctionnalité
fix: correction de bug
docs: mise à jour documentation
style: changement de style
refactor: refactoring
test: ajout de tests
chore: tâche de maintenance
```

## 📄 Licence

Ce projet est sous licence MIT - voir le fichier [LICENSE](LICENSE) pour les détails.

## 📞 Support

Pour toute question ou problème :

- 📧 Email : support@ecole.com
- 🐛 Issues : [GitHub Issues](https://github.com/your-repo/issues)
- 📖 Documentation : [Wiki du projet](https://github.com/your-repo/wiki)

## 🙏 Remerciements

Merci à toute l'équipe de développement et aux contributeurs pour leur travail et leur engagement dans ce projet.

---

**Développé avec ❤️ pour l'éducation moderne**
