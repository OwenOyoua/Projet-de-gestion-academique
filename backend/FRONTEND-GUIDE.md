# 🔧 Instructions pour le Frontend Angular

## ✅ Toutes les Erreurs du Backend Sont Corrigées

Le backend est maintenant pleinement fonctionnel. Toutes les cinq sections web devraient fonctionner sans erreurs:
1. ✅ Enseignants
2. ✅ Classes  
3. ✅ Matières
4. ✅ Années Académiques
5. ✅ Devoirs & Notes

---

## 🌐 Configuration du Frontend

### Endpoints API Disponibles

**Base URL:** `http://localhost:3000/api`

#### Authentication
```
POST /auth/login          - Connexion
POST /auth/register       - Inscription
POST /auth/refresh        - Rafraîchir token
```

#### Enseignants
```
GET    /teachers          - Lister
GET    /teachers/:id      - Détails
POST   /teachers          - Créer
PUT    /teachers/:id      - Modifier
DELETE /teachers/:id      - Supprimer
```

#### Classes
```
GET    /classes           - Lister
GET    /classes/all       - Liste simple
GET    /classes/:id       - Détails
GET    /classes/:id/students   - Étudiants
GET    /classes/:id/teachers   - Enseignants
GET    /classes/:id/subjects   - Matières
POST   /classes           - Créer
PUT    /classes/:id       - Modifier
DELETE /classes/:id       - Supprimer
```

#### Matières
```
GET    /subjects          - Lister
GET    /subjects/:id      - Détails
POST   /subjects          - Créer
PUT    /subjects/:id      - Modifier
DELETE /subjects/:id      - Supprimer
```

#### Années Académiques
```
GET    /years             - Lister
GET    /years/:id         - Détails
GET    /years/current/active    - Année active
GET    /years/:id/trimesters    - Trimestres
GET    /years/:id/classes       - Classes
POST   /years             - Créer
PUT    /years/:id         - Modifier
DELETE /years/:id         - Supprimer
```

#### Devoirs
```
GET    /assignments       - Lister
GET    /assignments/:id   - Détails
POST   /assignments       - Créer
PUT    /assignments/:id   - Modifier
DELETE /assignments/:id   - Supprimer
```

#### Notes
```
GET    /grades            - Lister
GET    /grades/:id        - Détails
POST   /grades            - Créer/Modifier
PUT    /grades/:id        - Modifier
DELETE /grades/:id        - Supprimer
```

---

## 🔐 Configuration de l'Authentification

### Headers Requis

```javascript
{
  'Content-Type': 'application/json',
  'Authorization': 'Bearer <JWT_TOKEN>',
  'X-Client-Platform': 'WEB'  // ou 'MOBILE'
}
```

### Format du Token JWT

Le token est retourné à la connexion:
```json
{
  "success": true,
  "data": {
    "user": { ... },
    "token": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

---

## 🛡️ Contrôle d'Accès par Rôle

### Rôles Disponibles
- `ADMINISTRATEUR` - Accès complet
- `ENSEIGNANT` - Gestion des classes, devoirs, notes
- `ETUDIANT` - Lecture seule (ses propres données)

### Exemples de Permissions

**ADMINISTRATEUR peut:**
- Créer/modifier/supprimer: Enseignants, Classes, Matières, Années, Devoirs, Notes
- Gérer tous les utilisateurs et données

**ENSEIGNANT peut:**
- Voir ses classes et matières
- Créer et gérer ses devoirs
- Saisir les notes
- Voir les statistiques

**ETUDIANT peut:**
- Voir son profil
- Voir ses classes et matières
- Voir ses devoirs et notes
- Voir ses moyennes

---

## 📦 Services Angular Recommandés

### Interceptor HTTP

```typescript
// http.interceptor.ts
@Injectable()
export class HttpConfigInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = localStorage.getItem('token');
    
    if (token) {
      req = req.clone({
        setHeaders: {
          'Authorization': `Bearer ${token}`,
          'X-Client-Platform': 'WEB'
        }
      });
    }
    
    return next.handle(req);
  }
}
```

### Service pour Enseignants

```typescript
@Injectable()
export class TeachersService {
  constructor(private http: HttpClient) {}
  
  getTeachers(): Observable<any> {
    return this.http.get('/api/teachers');
  }
  
  getTeacher(id: number): Observable<any> {
    return this.http.get(`/api/teachers/${id}`);
  }
  
  createTeacher(data: any): Observable<any> {
    return this.http.post('/api/teachers', data);
  }
}
```

### Service pour Classes

```typescript
@Injectable()
export class ClassesService {
  constructor(private http: HttpClient) {}
  
  getClasses(): Observable<any> {
    return this.http.get('/api/classes');
  }
  
  getClassStudents(classId: number): Observable<any> {
    return this.http.get(`/api/classes/${classId}/students`);
  }
}
```

### Service pour Matières

```typescript
@Injectable()
export class SubjectsService {
  constructor(private http: HttpClient) {}
  
  getSubjects(): Observable<any> {
    return this.http.get('/api/subjects');
  }
  
  createSubject(data: any): Observable<any> {
    return this.http.post('/api/subjects', data);
  }
}
```

### Service pour Années Académiques

```typescript
@Injectable()
export class AcademicYearsService {
  constructor(private http: HttpClient) {}
  
  getYears(): Observable<any> {
    return this.http.get('/api/years');
  }
  
  getActiveYear(): Observable<any> {
    return this.http.get('/api/years/current/active');
  }
  
  getYearClasses(yearId: number): Observable<any> {
    return this.http.get(`/api/years/${yearId}/classes`);
  }
}
```

### Service pour Devoirs et Notes

```typescript
@Injectable()
export class AssignmentsService {
  constructor(private http: HttpClient) {}
  
  getAssignments(): Observable<any> {
    return this.http.get('/api/assignments');
  }
  
  createAssignment(data: any): Observable<any> {
    return this.http.post('/api/assignments', data);
  }
}

@Injectable()
export class GradesService {
  constructor(private http: HttpClient) {}
  
  getGrades(): Observable<any> {
    return this.http.get('/api/grades');
  }
  
  createGrade(data: any): Observable<any> {
    return this.http.post('/api/grades', data);
  }
}
```

---

## 🧪 Test des Endpoints

### Avec cURL

```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@ecole.com","password":"admin123"}'

# Lister enseignants
curl -X GET http://localhost:3000/api/teachers \
  -H "Authorization: Bearer <TOKEN>"

# Lister classes
curl -X GET http://localhost:3000/api/classes \
  -H "Authorization: Bearer <TOKEN>"
```

### Avec Postman

1. **Collection créée:** Importer les endpoints dans Postman
2. **Environment:** Configurer la variable `baseUrl` = `http://localhost:3000/api`
3. **Auth:** Configurer le Bearer token automatiquement

---

## ⚠️ Points Importants

### Données de Test
- **Email admin:** `admin@ecole.com`
- **Mot de passe:** `admin123`
- **Email enseignant:** `enseignant@ecole.com`
- **Mot de passe:** `password123`
- **Email étudiant:** `etudiant@ecole.com`
- **Mot de passe:** `password123`

### Gestion des Erreurs
Tous les endpoints retournent une structure cohérente:

```json
{
  "success": true/false,
  "data": {},
  "message": "...",
  "errors": []
}
```

### CORS
Le backend accepte les requêtes de:
- `http://localhost:4200` (Angular par défaut)
- `http://127.0.0.1:4200`
- `http://localhost:3000`
- Tous les ports locaux (localhost)

---

## 🚀 Lancement du Frontend

```bash
# Installer les dépendances
npm install

# Démarrer le serveur de développement
ng serve

# Accéder à l'application
http://localhost:4200
```

---

## 📞 Support

Si vous rencontrez des problèmes:

1. **Vérifiez que le backend fonctionne:**
   ```bash
   curl http://localhost:3000/health
   ```

2. **Vérifiez la base de données:**
   ```bash
   mysql -h 127.0.0.1 -P 3308 -u root gestion_academique
   ```

3. **Consultez les logs du backend:**
   ```bash
   npm run dev
   ```

---

✅ **Tout est prêt! Le frontend devrait fonctionner sans erreurs. 🎉**
