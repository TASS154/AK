/**
 * Banner de consentimento de cookies (LGPD).
 *
 * Funcionamento:
 *   • Se já houver consentimento salvo em localStorage, não mostra.
 *   • Caso contrário, injeta o banner e aguarda decisão.
 *   • Quando o usuário aceita, dispara `window.__cookieConsent = 'granted'`
 *     e emite o evento `cookies:granted` (módulos como GA4 escutam isso).
 *
 * Não bloqueia cookies essenciais (sessão, carrinho) — apenas analytics.
 */

const KEY = 'cookieConsent.v1';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
function save(value) {
  try { localStorage.setItem(KEY, JSON.stringify({ value, at: Date.now() })); } catch { /* noop */ }
}

function setConsent(value) {
  save(value);
  window.__cookieConsent = value;
  window.dispatchEvent(new CustomEvent('cookies:change', { detail: { value } }));
  if (value === 'granted') window.dispatchEvent(new CustomEvent('cookies:granted'));
}

function build() {
  const el = document.createElement('div');
  el.className = 'cookie-banner';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-label', 'Aviso de cookies');
  el.innerHTML = `
    <p>
      Usamos cookies para melhorar sua experiência e medir audiência.
      <a href="./privacidade.html">Saiba mais</a>.
    </p>
    <div class="cookie-banner-actions">
      <button type="button" class="btn btn-ghost btn-compact" data-cookie="denied">Rejeitar</button>
      <button type="button" class="btn btn-compact" data-cookie="granted">Aceitar</button>
    </div>
  `;
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cookie]');
    if (!btn) return;
    setConsent(btn.dataset.cookie);
    el.classList.remove('is-shown');
    setTimeout(() => el.remove(), 300);
  });
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-shown'));
}

(function boot() {
  const saved = load();
  if (saved && (saved.value === 'granted' || saved.value === 'denied')) {
    window.__cookieConsent = saved.value;
    if (saved.value === 'granted') {
      // dispara já no boot pra GA4 ligar
      queueMicrotask(() => window.dispatchEvent(new CustomEvent('cookies:granted')));
    }
    return;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build, { once: true });
  } else {
    build();
  }
})();
