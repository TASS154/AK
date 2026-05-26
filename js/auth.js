/**
 * Autenticação via Firebase (client-side direto, sem backend).
 *
 * API pública (mantida idêntica à versão anterior para não quebrar o resto):
 *   auth.ready              -> Promise resolvida após primeiro onAuthStateChanged
 *   auth.getUser()          -> user | null
 *   auth.signIn(email, pw)
 *   auth.signUp({ email, password, name })
 *   auth.signOut()
 *   auth.usingMock          -> sempre false agora (Firebase direto)
 *
 * Eventos: window 'auth:change' com detail.user.
 */

import { auth as firebaseAuth } from './firebase.js';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';

let _user = null;

function emit() {
  window.dispatchEvent(new CustomEvent('auth:change', { detail: { user: _user } }));
}

function setUser(u) {
  _user = u
    ? {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName || (u.email ? u.email.split('@')[0] : 'usuário'),
        photoURL: u.photoURL || null,
      }
    : null;
  emit();
}

/** Promise que resolve na primeira notificação do Firebase Auth. */
const ready = new Promise((resolve) => {
  let done = false;
  onAuthStateChanged(
    firebaseAuth,
    (u) => {
      setUser(u);
      if (!done) { done = true; resolve(); }
    },
    (err) => {
      console.warn('Firebase Auth error:', err);
      if (!done) { done = true; resolve(); }
    }
  );
});

/* Mensagens de erro mais amigáveis */
function translateError(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-email':            'E-mail inválido.',
    'auth/missing-password':         'Informe a senha.',
    'auth/weak-password':            'Senha muito fraca (mínimo 6 caracteres).',
    'auth/email-already-in-use':     'Este e-mail já está cadastrado.',
    'auth/user-not-found':           'Usuário não encontrado.',
    'auth/wrong-password':           'Senha incorreta.',
    'auth/invalid-credential':       'Credenciais inválidas.',
    'auth/too-many-requests':        'Muitas tentativas. Tente novamente em alguns minutos.',
    'auth/network-request-failed':   'Falha de rede. Verifique sua conexão.',
    'auth/configuration-not-found':  'Provedor Email/Senha não habilitado no Firebase.',
    'auth/operation-not-allowed':    'Provedor Email/Senha não habilitado no Firebase.',
  };
  return new Error(map[code] || err?.message || 'Falha na autenticação.');
}

export const auth = {
  ready,
  usingMock: false,
  getUser: () => _user,

  async signIn(email, password) {
    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
      };
    } catch (err) {
      throw translateError(err);
    }
  },

  async signUp({ email, password, name }) {
    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      if (name) await updateProfile(cred.user, { displayName: name });
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: name || cred.user.email,
      };
    } catch (err) {
      throw translateError(err);
    }
  },

  async signOut() {
    await firebaseSignOut(firebaseAuth);
  },
};
