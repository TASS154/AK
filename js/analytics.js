/**
 * Google Analytics 4 — com Consent Mode v2.
 *
 *   • Antes do consentimento: nenhum cookie, apenas pings sem dados pessoais.
 *   • Após "cookies:granted": habilita analytics_storage.
 *
 * Carrega tudo só se publicConfig.ga4_id estiver configurado.
 */

import { api } from './api.js';

let _loaded = false;

function dl() { window.dataLayer = window.dataLayer || []; return window.dataLayer; }
function gtag() { dl().push(arguments); }

async function loadGtag(id) {
  if (_loaded) return;
  _loaded = true;
  // Consent Mode v2 — default DENIED
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
  });
  gtag('js', new Date());
  gtag('config', id, { send_page_view: true, anonymize_ip: true });

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

function grantAnalytics() {
  if (!_loaded) return;
  gtag('consent', 'update', { analytics_storage: 'granted' });
}

(async function init() {
  const cfg = await api.publicConfig().catch(() => null);
  const id = cfg?.ga4_id;
  if (!id) return;
  await loadGtag(id);
  if (window.__cookieConsent === 'granted') grantAnalytics();
  window.addEventListener('cookies:granted', grantAnalytics);
})();

/** Dispara um evento custom (purchase, add_to_cart, etc.). */
export function trackEvent(name, params = {}) {
  if (!_loaded) return;
  gtag('event', name, params);
}
