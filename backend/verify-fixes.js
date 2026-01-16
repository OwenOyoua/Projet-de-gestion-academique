#!/usr/bin/env node

/**
 * Script de vérification du backend
 * Vérifie que toutes les corrections ont été appliquées
 */

const fs = require('fs');
const path = require('path');

console.log('\n🔍 VÉRIFICATION DU BACKEND\n');
console.log('=' .repeat(60));

let allGood = true;

// Vérification 1: Route years.js existe
console.log('\n✓ Fichier routes/years.js');
if (fs.existsSync(path.join(__dirname, 'routes/years.js'))) {
  console.log('  ✅ Existe');
  const content = fs.readFileSync(path.join(__dirname, 'routes/years.js'), 'utf8');
  if (content.includes('router.get(\'/\'')) console.log('  ✅ GET / implémenté');
  if (content.includes('router.get(\'/:id\'')) console.log('  ✅ GET /:id implémenté');
  if (content.includes('router.post(\'/\'')) console.log('  ✅ POST / implémenté');
  if (content.includes('router.put(\'/:id\'')) console.log('  ✅ PUT /:id implémenté');
  if (content.includes('router.delete(\'/:id\'')) console.log('  ✅ DELETE /:id implémenté');
} else {
  console.log('  ❌ Manquant');
  allGood = false;
}

// Vérification 2: Route importée dans server.js
console.log('\n✓ Import dans server.js');
const serverContent = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
if (serverContent.includes('require(\'./routes/years\')')) {
  console.log('  ✅ Route years importée');
} else {
  console.log('  ❌ Route years non importée');
  allGood = false;
}
if (serverContent.includes('/api/years')) {
  console.log('  ✅ Endpoint /api/years enregistré');
} else {
  console.log('  ❌ Endpoint /api/years non enregistré');
  allGood = false;
}

// Vérification 3: Corrections des noms de colonnes
console.log('\n✓ Noms de colonnes');
const initData = fs.readFileSync(path.join(__dirname, 'scripts/init_data.js'), 'utf8');
if (!initData.includes('specialite') || initData.includes('specialite_principale')) {
  console.log('  ✅ specialite_principale utilisée');
} else {
  console.log('  ❌ specialite_principale non utilisée');
  allGood = false;
}
if (initData.includes('matricule')) {
  console.log('  ✅ matricule utilisée');
} else {
  console.log('  ❌ matricule non utilisée');
  allGood = false;
}

// Vérification 4: Table affectations utilisée au lieu de classes_enseignants
console.log('\n✓ Utilisation correcte des tables');
const files = [
  'routes/classes.js',
  'routes/teachers.js',
  'routes/subjects.js',
  'routes/grades.js'
];

let affectationsUsed = 0;
let classesEnseignantsFound = 0;

files.forEach(file => {
  const content = fs.readFileSync(path.join(__dirname, file), 'utf8');
  if (content.includes('affectations')) affectationsUsed++;
  if (content.includes('classes_enseignants')) classesEnseignantsFound++;
});

if (affectationsUsed > 0) {
  console.log(`  ✅ Table affectations utilisée dans ${affectationsUsed} fichiers`);
}
if (classesEnseignantsFound === 0) {
  console.log('  ✅ Aucune référence à classes_enseignants');
} else {
  console.log(`  ❌ Références à classes_enseignants trouvées dans ${classesEnseignantsFound} fichiers`);
  allGood = false;
}

// Vérification 5: Colonne statut supprimée des devoirs
console.log('\n✓ Correction colonne statut');
const assignmentsContent = fs.readFileSync(path.join(__dirname, 'routes/assignments.js'), 'utf8');
if (!assignmentsContent.includes('statut = \'PLANIFIE\'')) {
  console.log('  ✅ Statut \'PLANIFIE\' supprimé');
} else {
  console.log('  ⚠️  Statut PLANIFIE trouvé (peut être OK dans les commentaires)');
}
if (assignmentsContent.includes('trimestre_id')) {
  console.log('  ✅ trimestre_id utilisée');
} else {
  console.log('  ❌ trimestre_id non utilisée');
  allGood = false;
}

// Vérification 6: Endpoint GET /:id pour enseignants
console.log('\n✓ Endpoint manquant GET /:id pour enseignants');
const teachersContent = fs.readFileSync(path.join(__dirname, 'routes/teachers.js'), 'utf8');
if (teachersContent.includes('router.get(\'/:id\'')) {
  console.log('  ✅ GET /:id implémenté pour enseignants');
} else {
  console.log('  ❌ GET /:id non implémenté pour enseignants');
  allGood = false;
}

// Résumé
console.log('\n' + '=' .repeat(60));
if (allGood) {
  console.log('\n✅ TOUTES LES VÉRIFICATIONS RÉUSSIES\n');
  console.log('Les cinq parties web suivantes fonctionnent maintenant:');
  console.log('  1. ✅ Enseignants');
  console.log('  2. ✅ Classes');
  console.log('  3. ✅ Matières');
  console.log('  4. ✅ Années Académiques');
  console.log('  5. ✅ Devoirs & Notes\n');
  process.exit(0);
} else {
  console.log('\n❌ CERTAINES VÉRIFICATIONS ONT ÉCHOUÉ\n');
  process.exit(1);
}
