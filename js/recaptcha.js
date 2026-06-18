/**
 * Wrapper de reCAPTCHA v3 no cliente.
 *
 * Uso:
 *   import { getRecaptchaToken } from './recaptcha.js';
 *   const token = await getRecaptchaToken('contact_form');
 *   await api.submitContact({ ..., recaptchaToken: token });
 *
 * Se RECAPTCHA_SITE_KEY não estiver configurado (/api/publicConfig
 * retorna vazio), a função resolve com null e o backend pula a
 * validação (modo desenvolvimento).
 */

import { api } from './api.js';

let _scriptPromise = null;

async function loadScript(siteKey) {
  if (window.grecaptcha?.execute) return;
  if (!_scriptPromise) {
    _scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  await _scriptPromise;
  // grecaptcha precisa estar "pronto"
  await new Promise((r) => window.grecaptcha.ready(r));
}

export async function getRecaptchaToken(action = 'submit') {
  try {
    const cfg = await api.publicConfig();
    const siteKey = cfg?.recaptcha_site_key;
    if (!siteKey) return null;
    await loadScript(siteKey);
    return await window.grecaptcha.execute(siteKey, { action });
  } catch (err) {
    console.warn('[recaptcha]', err);
    return null;
  }
}
