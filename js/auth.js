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
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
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

  /** Token JWT do Firebase (Authorization: Bearer <token> nas chamadas /api/*). */
  async getIdToken(forceRefresh = false) {
    const cu = firebaseAuth.currentUser;
    return cu ? cu.getIdToken(!!forceRefresh) : null;
  },

  /** Retorna claims do token (ex.: token.admin === true). */
  async getClaims(forceRefresh = false) {
    const cu = firebaseAuth.currentUser;
    if (!cu) return null;
    const res = await cu.getIdTokenResult(!!forceRefresh);
    return res.claims;
  },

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
      try { await sendEmailVerification(cred.user); } catch { /* não bloqueia signup */ }
      // Avisa o backend (cria perfil + dispara e-mail de boas-vindas).
      // Fire-and-forget; falha não invalida o cadastro.
      cred.user.getIdToken()
        .then((token) => fetch('/api/onSignup', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        }))
        .catch(() => { /* offline / sem backend — ignora */ });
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

  /** Envia e-mail com link de redefinição de senha. */
  async resetPassword(email) {
    try {
      await sendPasswordResetEmail(firebaseAuth, String(email || '').trim());
    } catch (err) {
      throw translateError(err);
    }
  },

  /** Reenvio do e-mail de verificação para o usuário logado. */
  async resendVerification() {
    const cu = firebaseAuth.currentUser;
    if (!cu) throw new Error('Faça login primeiro.');
    if (cu.emailVerified) throw new Error('Sua conta já está verificada.');
    try { await sendEmailVerification(cu); }
    catch (err) { throw translateError(err); }
  },

  /** Atualiza nome de exibição do usuário logado. */
  async updateName(name) {
    const cu = firebaseAuth.currentUser;
    if (!cu) throw new Error('Faça login primeiro.');
    await updateProfile(cu, { displayName: String(name || '').trim() });
    setUser(cu);
  },

  /** Troca de senha exige reautenticação com a senha atual. */
  async changePassword({ currentPassword, newPassword }) {
    const cu = firebaseAuth.currentUser;
    if (!cu || !cu.email) throw new Error('Faça login primeiro.');
    try {
      const cred = EmailAuthProvider.credential(cu.email, String(currentPassword || ''));
      await reauthenticateWithCredential(cu, cred);
      await updatePassword(cu, String(newPassword || ''));
    } catch (err) {
      throw translateError(err);
    }
  },
};
