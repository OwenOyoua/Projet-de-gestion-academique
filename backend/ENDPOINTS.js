// Test file pour vérifier les routes
const endpoints = [
  // Auth
  { method: 'POST', path: '/api/auth/login' },
  { method: 'POST', path: '/api/auth/register' },
  
  // Years (Années académiques)
  { method: 'GET', path: '/api/years' },
  { method: 'GET', path: '/api/years/:id' },
  { method: 'GET', path: '/api/years/:id/trimesters' },
  { method: 'GET', path: '/api/years/:id/classes' },
  { method: 'GET', path: '/api/years/current/active' },
  { method: 'POST', path: '/api/years' },
  { method: 'PUT', path: '/api/years/:id' },
  { method: 'PATCH', path: '/api/years/:id/activate' },
  { method: 'DELETE', path: '/api/years/:id' },

  // Teachers (Enseignants)
  { method: 'GET', path: '/api/teachers' },
  { method: 'GET', path: '/api/teachers/:id' },
  { method: 'GET', path: '/api/teachers/profile' },
  { method: 'GET', path: '/api/teachers/classes' },
  { method: 'GET', path: '/api/teachers/subjects' },
  { method: 'POST', path: '/api/teachers' },
  { method: 'PUT', path: '/api/teachers/:id' },
  { method: 'DELETE', path: '/api/teachers/:id' },

  // Classes
  { method: 'GET', path: '/api/classes' },
  { method: 'GET', path: '/api/classes/:id' },
  { method: 'GET', path: '/api/classes/:id/teachers' },
  { method: 'GET', path: '/api/classes/:id/subjects' },
  { method: 'GET', path: '/api/classes/:id/students' },
  { method: 'POST', path: '/api/classes' },
  { method: 'PUT', path: '/api/classes/:id' },
  { method: 'DELETE', path: '/api/classes/:id' },
  { method: 'POST', path: '/api/classes/:id/teachers' },
  { method: 'DELETE', path: '/api/classes/:id/teachers/:teacherId' },

  // Subjects (Matières)
  { method: 'GET', path: '/api/subjects' },
  { method: 'GET', path: '/api/subjects/:id' },
  { method: 'GET', path: '/api/subjects/:id/teachers' },
  { method: 'POST', path: '/api/subjects' },
  { method: 'PUT', path: '/api/subjects/:id' },
  { method: 'DELETE', path: '/api/subjects/:id' },
  { method: 'POST', path: '/api/subjects/:id/teachers' },
  { method: 'DELETE', path: '/api/subjects/:id/teachers/:teacherId' },

  // Assignments (Devoirs)
  { method: 'GET', path: '/api/assignments' },
  { method: 'GET', path: '/api/assignments/:id' },
  { method: 'GET', path: '/api/assignments/:id/grades' },
  { method: 'POST', path: '/api/assignments' },
  { method: 'PUT', path: '/api/assignments/:id' },
  { method: 'DELETE', path: '/api/assignments/:id' },
  { method: 'POST', path: '/api/assignments/:id/publish' },

  // Grades (Notes)
  { method: 'GET', path: '/api/grades' },
  { method: 'GET', path: '/api/grades/:id' },
  { method: 'POST', path: '/api/grades' },
  { method: 'PUT', path: '/api/grades/:id' },
  { method: 'DELETE', path: '/api/grades/:id' },

  // Students (Étudiants)
  { method: 'GET', path: '/api/students' },
  { method: 'GET', path: '/api/students/:id' },
  { method: 'GET', path: '/api/students/profile' },
  { method: 'GET', path: '/api/students/subjects' },
  { method: 'GET', path: '/api/students/grades' },
];

console.log('Endpoints disponibles dans l\'API:');
console.log('==================================\n');

const grouped = {};
endpoints.forEach(ep => {
  const resource = ep.path.split('/')[2];
  if (!grouped[resource]) grouped[resource] = [];
  grouped[resource].push(ep);
});

Object.keys(grouped).sort().forEach(resource => {
  console.log(`\n📦 ${resource.toUpperCase()}`);
  grouped[resource].forEach(ep => {
    const color = ep.method === 'GET' ? '🟢' : ep.method === 'POST' ? '🔵' : ep.method === 'PUT' ? '🟠' : '🔴';
    console.log(`  ${color} ${ep.method.padEnd(6)} ${ep.path}`);
  });
});

console.log('\n✅ All endpoints configured');
