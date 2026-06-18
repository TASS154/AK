/**
 * Carrega partials HTML (header/footer) e cuida da navegação compartilhada:
 * - Marca link ativo via data-page no <body>
 * - Toggle do menu mobile
 * - Atualiza badge do carrinho ao receber evento "cart:change"
 * - Mostra estado de login (entrar / sair) e reage a "auth:change"
 * - Sincroniza ano do footer e formulário de newsletter
 */

import { $, $$, on, isEmail } from './utils.js';
import { toast } from './toast.js';
import { cart } from './cart.js';
import { auth } from './auth.js';
import './cookies.js';   // banner de consentimento (LGPD)
import './analytics.js'; // GA4 com Consent Mode v2

async function include(el) {
  const name = el.dataset.include;
  try {
    const res = await fetch(`partials/${name}.html`, { cache: 'no-cache' });
    if (!res.ok) throw new Error('partial ' + name + ' não encontrado');
    el.innerHTML = await res.text();
  } catch (err) {
    console.warn('Falha ao carregar partial:', err);
  }
}

function highlightActiveNav() {
  const page = document.body.dataset.page;
  if (!page) return;
  $$(`.nav a[data-nav="${page}"]`).forEach((a) => a.setAttribute('aria-current', 'page'));
}

function wireMobileMenu() {
  const toggle = $('#nav-toggle');
  const nav = $('#primary-nav');
  if (!toggle || !nav) return;
  on(toggle, 'click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  // Fecha ao clicar num link
  $$('#primary-nav a').forEach((a) =>
    on(a, 'click', () => {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    })
  );
}

function wireCartBadge() {
  const el = $('#cart-count');
  if (!el) return;
  const update = () => {
    const n = cart.count();
    el.textContent = String(n);
    el.hidden = n === 0;
  };
  update();
  window.addEventListener('cart:change', update);
}

function wireAuthHeader() {
  const link    = $('#auth-link');
  const account = $('#account-link');
  const admin   = $('#admin-link');
  const logout  = $('#logout-btn');
  if (!link || !logout) return;

  const render = async (user) => {
    if (user) {
      link.hidden = true;
      if (account) account.hidden = false;
      logout.hidden = false;
      logout.textContent = `Sair (${(user.displayName || user.email || 'conta').split(' ')[0]})`;
      if (admin) {
        const claims = await auth.getClaims().catch(() => null);
        admin.hidden = !(claims && claims.admin === true);
      }
    } else {
      link.hidden = false;
      if (account) account.hidden = true;
      if (admin)   admin.hidden   = true;
      logout.hidden = true;
    }
  };
  render(auth.getUser());
  window.addEventListener('auth:change', (e) => render(e.detail.user));

  on(logout, 'click', async () => {
    await auth.signOut();
    toast.info('Você saiu da conta.');
  });
}

function wireFooter() {
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const form = $('#newsletter-form');
  if (!form) return;
  on(form, 'submit', (e) => {
    e.preventDefault();
    const input = $('#newsletter-email');
    if (!isEmail(input.value)) {
      toast.error('Informe um e-mail válido.');
      input.focus();
      return;
    }
    input.value = '';
    toast.success('Obrigado! Você receberá nossas novidades.');
  });
}

async function boot() {
  const slots = $$('[data-include]');
  await Promise.all(slots.map(include));
  highlightActiveNav();
  wireMobileMenu();
  wireCartBadge();
  wireAuthHeader();
  wireFooter();
  document.body.classList.add('partials-ready');
}

boot();
