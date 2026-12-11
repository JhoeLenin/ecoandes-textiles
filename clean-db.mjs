import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';

// Limpia Firestore dejando SOLO el usuario admin. Ejecutar con:
//   node --env-file=.env clean-db.mjs
// Requiere ADMIN_PASSWORD en .env (las reglas exigen auth para borrar).
// IRREVERSIBLE. No hay backup automático.

const ADMIN_EMAIL = 'admin@ecoandes.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(firebaseConfig).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Faltan variables de entorno: ${missing.join(', ')}`);
  console.error('Ejecuta con: node --env-file=.env clean-db.mjs');
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Colecciones a vaciar por completo.
const WIPE = [
  'products', 'categories', 'offers', 'orders',
  'clientes', 'campanas', 'reclamos', 'sugerencias',
  'favorites', 'newsletter', 'messages',
];

async function wipeCollection(name) {
  const snap = await getDocs(collection(db, name));
  if (snap.empty) {
    console.log(`  ${name}: ya vacía`);
    return;
  }
  let n = 0;
  for (const d of snap.docs) {
    await deleteDoc(doc(db, name, d.id));
    n++;
  }
  console.log(`  ${name}: ${n} docs borrados`);
}

// users: borra todos menos el admin.
async function wipeUsersKeepAdmin() {
  const snap = await getDocs(collection(db, 'users'));
  let del = 0, kept = 0;
  for (const d of snap.docs) {
    const data = d.data();
    if (data.email === ADMIN_EMAIL) { kept++; continue; }
    await deleteDoc(doc(db, 'users', d.id));
    del++;
  }
  console.log(`  users: ${del} borrados, ${kept} conservado (admin)`);
}

async function main() {
  if (!ADMIN_PASSWORD) {
    console.error('Falta ADMIN_PASSWORD en .env. Agrégalo temporalmente y reintenta.');
    process.exit(1);
  }
  console.log(`Autenticando como ${ADMIN_EMAIL}...`);
  await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
  console.log(`Limpiando Firestore (proyecto: ${firebaseConfig.projectId})...`);
  for (const c of WIPE) {
    await wipeCollection(c);
  }
  await wipeUsersKeepAdmin();
  console.log('Listo. Base limpia (solo admin en users).');
  console.log('Nota: las cuentas de Firebase Auth NO se tocan (requieren Admin SDK).');
  process.exit(0);
}

main().catch((e) => { console.error('Error:', e.message); process.exit(1); });
