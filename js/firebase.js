/**
 * Inicialização do Firebase (client-side).
 * Importado por auth.js e api.js.
 *
 * As chaves abaixo são as PÚBLICAS do Web SDK — elas vão ao browser
 * por design. A proteção real é feita por:
 *   • Authorized domains  (Firebase Console -> Authentication -> Settings)
 *   • Security Rules      (Firestore / Storage)
 *   • API Key restrictions (Google Cloud Console -> Credentials)
 *
 * Para usar este projeto em outro Firebase, troque o objeto abaixo
 * pelos valores do seu Console -> Configurações do projeto -> Apps web.
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getAuth }        from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import { getFirestore }   from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

export const firebaseConfig = {
  apiKey: "AIzaSyDLWFQbzx9cR8-avRx9mjZP--qMWELN30w",
  authDomain: "ak-reis-prime.firebaseapp.com",
  projectId: "ak-reis-prime",
  storageBucket: "ak-reis-prime.firebasestorage.app",
  messagingSenderId: "655390710379",
  appId: "1:655390710379:web:07d2ac9a9151aa45bf6f2e",
  measurementId: "G-X1BE7BQX8K",
};

export const app  = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db   = getFirestore(app);
