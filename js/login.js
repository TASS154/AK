/**
 * Página de login/cadastro:
 * - Alterna entre login e signup
 * - Valida campos
 * - Usa auth.js (Firebase real ou mock conforme backend/.env)
 * - Banner explicando o modo ativo (real vs teste)
 * - Redireciona após sucesso (?next=/produto.html?id=...)
 */

import { $, on, isEmail, isNonEmpty } from './utils.js';
import { auth } from './auth.js';
import { toast } from './toast.js';

const refs = {
  banner: $('#auth-banner'),
  tabLogin: $('#tab-login'),
  tabSignup: $('#tab-signup'),
  panelLogin: $('#panel-login'),
  panelSignup: $('#panel-signup'),

  loginForm: $('#login-form'),
  loginEmail: $('#login-email'),
  loginPassword: $('#login-password'),
  loginEmailErr: $('#login-email-err'),
  loginPasswordErr: $('#login-password-err'),
  loginBtn: $('#login-btn'),

  signupForm: $('#signup-form'),
  signupName: $('#signup-name'),
  signupEmail: $('#signup-email'),
  signupPassword: $('#signup-password'),
  signupNameErr: $('#signup-name-err'),
  signupEmailErr: $('#signup-email-err'),
  signupPasswordErr: $('#signup-password-err'),
  signupBtn: $('#signup-btn'),
  forgotBtn: $('#forgot-pw-btn'),
};

function showBanner() {
  refs.banner.hidden = false;
  refs.banner.classList.add('real');
  refs.banner.textContent = 'Conectado ao Firebase Authentication.';
}

function selectTab(which) {
  const isLogin = which === 'login';
  refs.tabLogin.setAttribute('aria-selected', String(isLogin));
  refs.tabSignup.setAttribute('aria-selected', String(!isLogin));
  refs.panelLogin.classList.toggle('is-active', isLogin);
  refs.panelSignup.classList.toggle('is-active', !isLogin);
}

function setBusy(btn, busy) {
  btn.setAttribute('aria-busy', String(busy));
  btn.disabled = busy;
}

function setErr(input, errEl, msg) {
  input.setAttribute('aria-invalid', 'true');
  errEl.textContent = msg;
}
function clearErr(input, errEl) {
  input.removeAttribute('aria-invalid');
  errEl.textContent = '';
}

function nextUrl() {
  const next = new URL(location.href).searchParams.get('next');
  return next && next.startsWith('/') ? next.slice(1) : (next || 'index.html');
}

async function handleLogin(e) {
  e.preventDefault();
  let ok = true;
  if (!isEmail(refs.loginEmail.value))    { setErr(refs.loginEmail, refs.loginEmailErr, 'E-mail inválido.'); ok = false; } else clearErr(refs.loginEmail, refs.loginEmailErr);
  if ((refs.loginPassword.value || '').length < 6) { setErr(refs.loginPassword, refs.loginPasswordErr, 'Senha muito curta.'); ok = false; } else clearErr(refs.loginPassword, refs.loginPasswordErr);
  if (!ok) return;

  setBusy(refs.loginBtn, true);
  try {
    await auth.signIn(refs.loginEmail.value.trim(), refs.loginPassword.value);
    toast.success('Bem-vindo de volta!');
    setTimeout(() => location.href = nextUrl(), 600);
  } catch (err) {
    toast.error(err.message || 'Falha ao entrar.');
  } finally {
    setBusy(refs.loginBtn, false);
  }
}

async function handleSignup(e) {
  e.preventDefault();
  let ok = true;
  if (!isNonEmpty(refs.signupName.value)) { setErr(refs.signupName, refs.signupNameErr, 'Informe seu nome.'); ok = false; } else clearErr(refs.signupName, refs.signupNameErr);
  if (!isEmail(refs.signupEmail.value))   { setErr(refs.signupEmail, refs.signupEmailErr, 'E-mail inválido.'); ok = false; } else clearErr(refs.signupEmail, refs.signupEmailErr);
  if ((refs.signupPassword.value || '').length < 6) { setErr(refs.signupPassword, refs.signupPasswordErr, 'Mínimo 6 caracteres.'); ok = false; } else clearErr(refs.signupPassword, refs.signupPasswordErr);
  if (!ok) return;

  setBusy(refs.signupBtn, true);
  try {
    await auth.signUp({
      name: refs.signupName.value.trim(),
      email: refs.signupEmail.value.trim(),
      password: refs.signupPassword.value,
    });
    toast.success('Conta criada com sucesso!');
    setTimeout(() => location.href = nextUrl(), 600);
  } catch (err) {
    toast.error(err.message || 'Falha ao criar conta.');
  } finally {
    setBusy(refs.signupBtn, false);
  }
}

(async function init() {
  await auth.ready;
  showBanner();

  // Se já estiver logado, redireciona
  if (auth.getUser()) {
    toast.info('Você já está autenticado.');
    setTimeout(() => location.href = nextUrl(), 800);
    return;
  }

  on(refs.tabLogin,  'click', () => selectTab('login'));
  on(refs.tabSignup, 'click', () => selectTab('signup'));
  on(refs.loginForm,  'submit', handleLogin);
  on(refs.signupForm, 'submit', handleSignup);

  if (refs.forgotBtn) on(refs.forgotBtn, 'click', handleForgotPassword);
})();

async function handleForgotPassword() {
  const email = (refs.loginEmail.value || '').trim();
  if (!isEmail(email)) {
    setErr(refs.loginEmail, refs.loginEmailErr, 'Informe seu e-mail para receber o link.');
    refs.loginEmail.focus();
    return;
  }
  try {
    setBusy(refs.forgotBtn, true);
    await auth.resetPassword(email);
    toast.success('Enviamos um link de redefinição para ' + email + '.');
  } catch (err) {
    toast.error(err.message || 'Não foi possível enviar o link.');
  } finally {
    setBusy(refs.forgotBtn, false);
  }
}
