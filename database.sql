-- =============================================
-- Plateforme Numérique de Gestion Académique
-- Base de données MySQL complète
-- =============================================

-- Création de la base de données
CREATE DATABASE IF NOT EXISTS gestion_academique 
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE gestion_academique;

-- =============================================
-- TABLES PRINCIPALES
-- =============================================

-- Table des années académiques
CREATE TABLE annees_academiques (
    id INT PRIMARY KEY AUTO_INCREMENT,
    annee VARCHAR(9) NOT NULL UNIQUE, -- Format: 2023-2024
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    est_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table des utilisateurs (rôle polymorphe)
CREATE TABLE utilisateurs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(191) NOT NULL UNIQUE,
    mot_de_passe VARCHAR(255) NOT NULL,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    telephone VARCHAR(20),
    date_naissance DATE,
    role ENUM('ETUDIANT', 'ENSEIGNANT', 'ADMINISTRATEUR') NOT NULL,
    statut ENUM('ACTIF', 'INACTIF', 'SUSPENDU') DEFAULT 'ACTIF',
    photo_profil VARCHAR(255),
    dernier_connexion TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table des étudiants (spécifique aux étudiants)
CREATE TABLE etudiants (
    id INT PRIMARY KEY AUTO_INCREMENT,
    utilisateur_id INT NOT NULL,
    matricule VARCHAR(50) NOT NULL UNIQUE,
    date_inscription DATE NOT NULL,
    classe_actuelle_id INT NULL,
    annee_academique_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
    FOREIGN KEY (classe_actuelle_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (annee_academique_id) REFERENCES annees_academiques(id) ON DELETE RESTRICT
);

-- Table des enseignants (spécifique aux enseignants)
CREATE TABLE enseignants (
    id INT PRIMARY KEY AUTO_INCREMENT,
    utilisateur_id INT NOT NULL,
    matricule VARCHAR(50) NOT NULL UNIQUE,
    specialite_principale VARCHAR(100) NOT NULL,
    date_embauche DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
);

-- Table des classes
CREATE TABLE classes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nom VARCHAR(100) NOT NULL UNIQUE, -- Ex: 6ème A, 5ème B, etc.
    niveau VARCHAR(50) NOT NULL, -- Ex: 6ème, 5ème, 4ème, etc.
    effectif_max INT DEFAULT 30,
    annee_academique_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (annee_academique_id) REFERENCES annees_academiques(id) ON DELETE RESTRICT
);

-- Table des matières
CREATE TABLE matieres (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nom VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL UNIQUE, -- Ex: MATH, FRAN, etc.
    description TEXT,
    couleur VARCHAR(7) DEFAULT '#3498db', -- Code hexadécimal pour l'UI
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table des coefficients (matière par classe)
CREATE TABLE coefficients (
    id INT PRIMARY KEY AUTO_INCREMENT,
    classe_id INT NOT NULL,
    matiere_id INT NOT NULL,
    coefficient DECIMAL(3,1) NOT NULL DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (classe_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (matiere_id) REFERENCES matieres(id) ON DELETE CASCADE,
    UNIQUE KEY unique_classe_matiere (classe_id, matiere_id)
);

-- Table des affectations (enseignants -> classes -> matières)
CREATE TABLE affectations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    enseignant_id INT NOT NULL,
    classe_id INT NOT NULL,
    matiere_id INT NOT NULL,
    annee_academique_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (enseignant_id) REFERENCES enseignants(id) ON DELETE CASCADE,
    FOREIGN KEY (classe_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (matiere_id) REFERENCES matieres(id) ON DELETE CASCADE,
    FOREIGN KEY (annee_academique_id) REFERENCES annees_academiques(id) ON DELETE CASCADE,
    UNIQUE KEY unique_affectation (enseignant_id, classe_id, matiere_id, annee_academique_id)
);

-- Table des inscriptions (étudiants -> classes)
CREATE TABLE inscriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etudiant_id INT NOT NULL,
    classe_id INT NOT NULL,
    annee_academique_id INT NOT NULL,
    date_inscription DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id) ON DELETE CASCADE,
    FOREIGN KEY (classe_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (annee_academique_id) REFERENCES annees_academiques(id) ON DELETE CASCADE,
    UNIQUE KEY unique_inscription (etudiant_id, classe_id, annee_academique_id)
);

-- Table des trimestres
CREATE TABLE trimestres (
    id INT PRIMARY KEY AUTO_INCREMENT,
    numero TINYINT NOT NULL, -- 1, 2, ou 3
    nom VARCHAR(20) NOT NULL, -- "1er trimestre", etc.
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    annee_academique_id INT NOT NULL,
    est_actif BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (annee_academique_id) REFERENCES annees_academiques(id) ON DELETE CASCADE,
    UNIQUE KEY unique_trimestre (numero, annee_academique_id)
);

-- Table des devoirs
CREATE TABLE devoirs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    titre VARCHAR(200) NOT NULL,
    description TEXT,
    type ENUM('DEVOIR_SURVEILLE', 'INTERROGATION', 'EXAMEN', 'TP', 'AUTRE') DEFAULT 'DEVOIR_SURVEILLE',
    date_devoir DATE NOT NULL,
    note_maximale DECIMAL(5,2) NOT NULL DEFAULT 20.0,
    coefficient DECIMAL(3,1) NOT NULL DEFAULT 1.0,
    matiere_id INT NOT NULL,
    classe_id INT NOT NULL,
    trimestre_id INT NOT NULL,
    enseignant_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (matiere_id) REFERENCES matieres(id) ON DELETE CASCADE,
    FOREIGN KEY (classe_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (trimestre_id) REFERENCES trimestres(id) ON DELETE CASCADE,
    FOREIGN KEY (enseignant_id) REFERENCES enseignants(id) ON DELETE CASCADE
);

-- Table des notes
CREATE TABLE notes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    devoir_id INT NOT NULL,
    etudiant_id INT NOT NULL,
    valeur DECIMAL(5,2) NOT NULL,
    appreciation VARCHAR(255),
    date_saisie TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    enseignant_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (devoir_id) REFERENCES devoirs(id) ON DELETE CASCADE,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id) ON DELETE CASCADE,
    FOREIGN KEY (enseignant_id) REFERENCES enseignants(id) ON DELETE CASCADE,
    UNIQUE KEY unique_note (devoir_id, etudiant_id),
    CONSTRAINT check_valeur_note CHECK (valeur >= 0 AND valeur <= 20)
);

-- Table des moyennes calculées (pour optimisation)
CREATE TABLE moyennes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etudiant_id INT NOT NULL,
    matiere_id INT NOT NULL,
    trimestre_id INT NOT NULL,
    moyenne DECIMAL(5,2) NOT NULL,
    appreciation ENUM('EXCELLENT', 'TRES_BIEN', 'BIEN', 'ASSEZ_BIEN', 'PASSABLE', 'INSUFFISANT', 'A_AMELIORER'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id) ON DELETE CASCADE,
    FOREIGN KEY (matiere_id) REFERENCES matieres(id) ON DELETE CASCADE,
    FOREIGN KEY (trimestre_id) REFERENCES trimestres(id) ON DELETE CASCADE,
    UNIQUE KEY unique_moyenne (etudiant_id, matiere_id, trimestre_id)
);

-- Table des moyennes trimestrielles
CREATE TABLE moyennes_trimestrielles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etudiant_id INT NOT NULL,
    trimestre_id INT NOT NULL,
    moyenne_generale DECIMAL(5,2) NOT NULL,
    rang_classe INT,
    appreciation_generale ENUM('EXCELLENT', 'TRES_BIEN', 'BIEN', 'ASSEZ_BIEN', 'PASSABLE', 'INSUFFISANT', 'A_AMELIORER'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id) ON DELETE CASCADE,
    FOREIGN KEY (trimestre_id) REFERENCES trimestres(id) ON DELETE CASCADE,
    UNIQUE KEY unique_moyenne_trimestrielle (etudiant_id, trimestre_id)
);

-- Table des sessions (pour la gestion des connexions)
CREATE TABLE sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    utilisateur_id INT NOT NULL,
    token VARCHAR(191) NOT NULL UNIQUE,
    date_expiration TIMESTAMP NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    est_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
);

-- Table des logs d'activité
CREATE TABLE logs_activite (
    id INT PRIMARY KEY AUTO_INCREMENT,
    utilisateur_id INT,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

-- =============================================
-- INDEX POUR OPTIMISATION
-- =============================================

-- Index pour les recherches fréquentes
CREATE INDEX idx_utilisateurs_email ON utilisateurs(email);
CREATE INDEX idx_utilisateurs_role ON utilisateurs(role);
CREATE INDEX idx_etudiants_matricule ON etudiants(matricule);
CREATE INDEX idx_enseignants_matricule ON enseignants(matricule);
CREATE INDEX idx_classes_niveau ON classes(niveau);
CREATE INDEX idx_devoirs_date ON devoirs(date_devoir);
CREATE INDEX idx_notes_etudiant ON notes(etudiant_id);
CREATE INDEX idx_notes_devoir ON notes(devoir_id);
CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_expiration ON sessions(date_expiration);

-- =============================================
-- TRIGGERS POUR LA MAINTENANCE DES DONNÉES
-- =============================================

-- Trigger pour calculer automatiquement les moyennes après insertion/modification de notes
DELIMITER //
CREATE TRIGGER after_note_insert
AFTER INSERT ON notes
FOR EACH ROW
BEGIN
    -- Calculer la moyenne de l'étudiant pour la matière et le trimestre
    INSERT INTO moyennes (etudiant_id, matiere_id, trimestre_id, moyenne, appreciation)
    SELECT 
        NEW.etudiant_id,
        d.matiere_id,
        d.trimestre_id,
        AVG(n.valeur),
        CASE 
            WHEN AVG(n.valeur) >= 16 THEN 'EXCELLENT'
            WHEN AVG(n.valeur) >= 14 THEN 'TRES_BIEN'
            WHEN AVG(n.valeur) >= 12 THEN 'BIEN'
            WHEN AVG(n.valeur) >= 10 THEN 'ASSEZ_BIEN'
            WHEN AVG(n.valeur) >= 8 THEN 'PASSABLE'
            WHEN AVG(n.valeur) >= 6 THEN 'INSUFFISANT'
            ELSE 'A_AMELIORER'
        END
    FROM notes n
    JOIN devoirs d ON n.devoir_id = d.id
    WHERE n.etudiant_id = NEW.etudiant_id 
    AND d.matiere_id = (SELECT matiere_id FROM devoirs WHERE id = NEW.devoir_id)
    AND d.trimestre_id = (SELECT trimestre_id FROM devoirs WHERE id = NEW.devoir_id)
    ON DUPLICATE KEY UPDATE 
    moyenne = VALUES(moyenne),
    appreciation = VALUES(appreciation),
    updated_at = CURRENT_TIMESTAMP;
END//
DELIMITER ;

-- =============================================
-- VUES POUR SIMPLIFIER LES REQUÊTES
-- =============================================

-- Vue pour les informations complètes des étudiants
CREATE VIEW vue_etudiants_complets AS
SELECT 
    e.id,
    e.matricule,
    u.nom,
    u.prenom,
    u.email,
    u.telephone,
    u.date_naissance,
    u.photo_profil,
    c.nom AS nom_classe,
    c.niveau,
    a.annee AS annee_academique,
    e.date_inscription
FROM etudiants e
JOIN utilisateurs u ON e.utilisateur_id = u.id
LEFT JOIN classes c ON e.classe_actuelle_id = c.id
JOIN annees_academiques a ON e.annee_academique_id = a.id;

-- Vue pour les informations complètes des enseignants
CREATE VIEW vue_enseignants_complets AS
SELECT 
    ens.id,
    ens.matricule,
    u.nom,
    u.prenom,
    u.email,
    u.telephone,
    u.photo_profil,
    ens.specialite_principale,
    ens.date_embauche
FROM enseignants ens
JOIN utilisateurs u ON ens.utilisateur_id = u.id;

-- Vue pour les notes avec détails
CREATE VIEW vue_notes_detaillees AS
SELECT 
    n.id,
    n.valeur,
    n.appreciation,
    n.date_saisie,
    e.nom AS nom_etudiant,
    e.prenom AS prenom_etudiant,
    etu.matricule AS matricule_etudiant,
    d.titre AS titre_devoir,
    d.type AS type_devoir,
    d.date_devoir,
    m.nom AS nom_matiere,
    m.code AS code_matiere,
    c.nom AS nom_classe,
    t.nom AS nom_trimestre,
    a.annee AS annee_academique,
    ens.nom AS nom_enseignant,
    ens.prenom AS prenom_enseignant
FROM notes n
JOIN etudiants etu ON n.etudiant_id = etu.id
JOIN utilisateurs e ON etu.utilisateur_id = e.id
JOIN devoirs d ON n.devoir_id = d.id
JOIN matieres m ON d.matiere_id = m.id
JOIN classes c ON d.classe_id = c.id
JOIN trimestres t ON d.trimestre_id = t.id
JOIN annees_academiques a ON t.annee_academique_id = a.id
JOIN enseignants en ON n.enseignant_id = en.id
JOIN utilisateurs ens ON en.utilisateur_id = ens.id;

-- =============================================
-- DONNÉES INITIALES
-- =============================================

-- Insertion de l'année académique actuelle
INSERT INTO annees_academiques (annee, date_debut, date_fin, est_active) VALUES
('2024-2025', '2024-09-01', '2025-07-31', TRUE);

-- Insertion des trimestres pour l'année académique 2024-2025
INSERT INTO trimestres (numero, nom, date_debut, date_fin, annee_academique_id, est_actif) VALUES
(1, '1er trimestre', '2024-09-01', '2024-12-20', 1, FALSE),
(2, '2ème trimestre', '2025-01-04', '2025-03-28', 1, TRUE),
(3, '3ème trimestre', '2025-04-07', '2025-07-31', 1, FALSE);

-- Insertion des matières principales
INSERT INTO matieres (nom, code, description, couleur) VALUES
('Mathématiques', 'MATH', 'Apprentissage des mathématiques', '#e74c3c'),
('Français', 'FRAN', 'Langue et littérature française', '#3498db'),
('Anglais', 'ANGL', 'Langue anglaise', '#2ecc71'),
('Histoire-Géographie', 'HIST', 'Histoire et géographie', '#f39c12'),
('Physique-Chimie', 'PHYC', 'Sciences physiques et chimie', '#9b59b6'),
('Sciences de la Vie et de la Terre', 'SVT', 'Biologie et géologie', '#1abc9c'),
('Éducation Physique et Sportive', 'EPS', 'Activités sportives', '#e67e22'),
('Technologie', 'TECH', 'Technologies modernes', '#34495e'),
('Arts Plastiques', 'ARTS', 'Éducation artistique', '#e91e63'),
('Musique', 'MUSI', 'Éducation musicale', '#00bcd4');

-- Insertion des classes types
INSERT INTO classes (nom, niveau, effectif_max, annee_academique_id) VALUES
('6ème A', '6ème', 30, 1),
('6ème B', '6ème', 30, 1),
('5ème A', '5ème', 30, 1),
('5ème B', '5ème', 30, 1),
('4ème A', '4ème', 30, 1),
('4ème B', '4ème', 30, 1),
('3ème A', '3ème', 30, 1),
('3ème B', '3ème', 30, 1);

-- Insertion des coefficients par défaut pour toutes les classes et matières
INSERT INTO coefficients (classe_id, matiere_id, coefficient)
SELECT c.id, m.id, 
    CASE 
        WHEN m.code IN ('MATH', 'FRAN', 'ANGL') THEN 3.0
        WHEN m.code IN ('HIST', 'PHYC', 'SVT') THEN 2.0
        ELSE 1.0
    END
FROM classes c, matieres m;

-- Création d'un administrateur par défaut (mot de passe: admin123)
INSERT INTO utilisateurs (email, mot_de_passe, nom, prenom, role, statut) VALUES
('admin@ecole.com', '$2b$10$rOzJqQjQjQjQjQjQjQjQjOzJqQjQjQjQjQjQjQjQjQjQjQjQjQjQjQ', 'Admin', 'Système', 'ADMINISTRATEUR', 'ACTIF');

-- =============================================
-- PROCÉDURES STOCKÉES
-- =============================================

DELIMITER //
-- Procédure pour calculer la moyenne générale trimestrielle d'un étudiant
CREATE PROCEDURE calculer_moyenne_generale_trimestrielle(
    IN p_etudiant_id INT,
    IN p_trimestre_id INT
)
BEGIN
    DECLARE v_moyenne_generale DECIMAL(5,2);
    DECLARE v_appreciation VARCHAR(20);
    
    -- Calcul de la moyenne générale pondérée
    SELECT 
        SUM(m.moyenne * c.coefficient) / SUM(c.coefficient)
    INTO v_moyenne_generale
    FROM moyennes m
    JOIN coefficients c ON m.matiere_id = c.matiere_id
    JOIN inscriptions i ON m.etudiant_id = i.etudiant_id
    WHERE m.etudiant_id = p_etudiant_id 
    AND m.trimestre_id = p_trimestre_id
    AND i.classe_id = c.classe_id;
    
    -- Détermination de l'appréciation
    SET v_appreciation = CASE 
        WHEN v_moyenne_generale >= 16 THEN 'EXCELLENT'
        WHEN v_moyenne_generale >= 14 THEN 'TRES_BIEN'
        WHEN v_moyenne_generale >= 12 THEN 'BIEN'
        WHEN v_moyenne_generale >= 10 THEN 'ASSEZ_BIEN'
        WHEN v_moyenne_generale >= 8 THEN 'PASSABLE'
        WHEN v_moyenne_generale >= 6 THEN 'INSUFFISANT'
        ELSE 'A_AMELIORER'
    END;
    
    -- Insertion ou mise à jour de la moyenne trimestrielle
    INSERT INTO moyennes_trimestrielles (etudiant_id, trimestre_id, moyenne_generale, appreciation_generale)
    VALUES (p_etudiant_id, p_trimestre_id, v_moyenne_generale, v_appreciation)
    ON DUPLICATE KEY UPDATE 
    moyenne_generale = v_moyenne_generale,
    appreciation_generale = v_appreciation,
    updated_at = CURRENT_TIMESTAMP;
END//
DELIMITER ;

-- =============================================
-- FIN DU SCRIPT SQL
-- =============================================
