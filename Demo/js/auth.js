/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Autenticação
 *
 * Esta camada SIMULA cadastro/login/sessão de usuário usando
 * apenas localStorage. NÃO há backend, banco de dados nem
 * hash de senha real. Os dados ficam APENAS neste navegador
 * e são perdidos ao limpar o cache.
 *
 * A versão licenciada substitui esta camada por integração
 * real (Firebase Authentication ou API REST com hash bcrypt
 * server-side, e-mail de verificação, recuperação de senha,
 * proteção contra brute-force, MFA opcional, etc.).
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { DEMO_KEYS, demoToast, readJSON, writeJSON, randomId } from './demo-mock.js';

/* ------------------------------------------------------------------
   Estado interno + emissor de eventos
   ------------------------------------------------------------------ */

let _user = null;

function emit() {
  window.dispatchEvent(new CustomEvent('auth:change', { detail: { user: _user } }));
}

function setUser(u) {
  _user = u ? { uid: u.uid, email: u.email, displayName: u.displayName || u.email.split('@')[0], photoURL: null } : null;
  emit();
}

/* ------------------------------------------------------------------
   "Hash" placeholder. NÃO É HASH SEGURO.
   Aqui usamos apenas base64 (btoa) para que a senha não fique
   em texto puro no DevTools — mas continua trivialmente reversível.
   Em produção, o hash é feito no servidor com bcrypt/argon2.
   ------------------------------------------------------------------ */
function fakeHash(pw) { try { return 'b64:' + btoa(unescape(encodeURIComponent(String(pw)))); } catch { return 'b64:' + String(pw); } }
function checkFakeHash(pw, hash) { return fakeHash(pw) === hash; }

/* ------------------------------------------------------------------
   Restauração de sessão (executada no boot)
   ------------------------------------------------------------------ */

const ready = new Promise((resolve) => {
  queueMicrotask(() => {
    const session = readJSON(DEMO_KEYS.session, null);
    if (session?.uid) {
      const users = readJSON(DEMO_KEYS.users, []);
      const u = users.find((x) => x.uid === session.uid);
      if (u) setUser(u);
    }
    resolve();
  });
});

window.addEventListener('storage', (ev) => {
  if (ev.key === DEMO_KEYS.session) {
    const session = readJSON(DEMO_KEYS.session, null);
    if (!session) setUser(null);
    else {
      const users = readJSON(DEMO_KEYS.users, []);
      const u = users.find((x) => x.uid === session.uid);
      setUser(u || null);
    }
  }
});

/* ------------------------------------------------------------------
   API pública (mesma assinatura usada pelo restante do site)
   ------------------------------------------------------------------ */

export const auth = {
  ready,

  /**
   * Identifica esta camada como "mock". Outros módulos podem
   * usar isso para mostrar um aviso ("você está em modo demo").
   */
  usingMock: true,

  getUser: () => _user,

  /* --------------------------------------------------------
   * signIn(email, password)
   *
   * MOCK / DEMO — Busca o usuário em localStorage, compara
   * o "hash" placeholder e grava a sessão. NÃO valida via
   * servidor. Sem rate-limit, sem captcha, sem MFA. Versão
   * licenciada utiliza Firebase Authentication / API REST.
   * -------------------------------------------------------- */
  async signIn(email, password) {
    demoToast();
    const e = String(email || '').trim().toLowerCase();
    const users = readJSON(DEMO_KEYS.users, []);
    const u = users.find((x) => x.email === e);
    if (!u) throw new Error('Usuário não encontrado.');
    if (!checkFakeHash(password, u.passwordHash)) throw new Error('Senha incorreta.');

    writeJSON(DEMO_KEYS.session, { uid: u.uid, since: Date.now() });
    setUser(u);
    return { uid: u.uid, email: u.email, displayName: u.displayName };
  },

  /* --------------------------------------------------------
   * signUp({ email, password, name })
   *
   * MOCK / DEMO — Persiste o usuário em localStorage com
   * um "hash" placeholder (base64). NÃO há validação de
   * domínio do e-mail, verificação por link, política de
   * senha forte ou hash server-side. Versão licenciada usa
   * Firebase Authentication / API REST com hash bcrypt.
   * -------------------------------------------------------- */
  async signUp({ email, password, name } = {}) {
    demoToast();
    const e = String(email || '').trim().toLowerCase();
    if (!e || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('E-mail inválido.');
    if (!password || String(password).length < 6) throw new Error('Senha muito fraca (mínimo 6 caracteres).');

    const users = readJSON(DEMO_KEYS.users, []);
    if (users.some((x) => x.email === e)) throw new Error('Este e-mail já está cadastrado.');

    const user = {
      uid: randomId('usr'),
      email: e,
      displayName: (name && String(name).trim()) || e.split('@')[0],
      passwordHash: fakeHash(password),
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    writeJSON(DEMO_KEYS.users, users);
    writeJSON(DEMO_KEYS.session, { uid: user.uid, since: Date.now() });
    setUser(user);
    return { uid: user.uid, email: user.email, displayName: user.displayName };
  },

  /* --------------------------------------------------------
   * signOut()
   *
   * MOCK / DEMO — Apenas remove a chave de sessão. Sem
   * invalidação de token no servidor (porque não há servidor).
   * -------------------------------------------------------- */
  async signOut() {
    localStorage.removeItem(DEMO_KEYS.session);
    setUser(null);
  },
};
