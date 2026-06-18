/**
 * GET /api/publicConfig
 *
 * Retorna chaves PÚBLICAS que o browser precisa (não são segredos).
 * O frontend chama uma vez no boot e usa as chaves em SDKs do lado
 * cliente (MP.js, grecaptcha, gtag).
 *
 * Resposta:
 *   { mp_public_key, recaptcha_site_key, ga4_id, site_url, environment }
 *
 * Cache: 5 min (config muda muito raramente).
 */

import { sendOk, methodGuard, withErrors } from './_lib/http.js';

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'GET')) return;
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=600');
  return sendOk(res, {
    mp_public_key:       process.env.MP_PUBLIC_KEY        || '',
    recaptcha_site_key:  process.env.RECAPTCHA_SITE_KEY   || '',
    ga4_id:              process.env.GA4_MEASUREMENT_ID   || '',
    site_url:            process.env.SITE_URL             || '',
    environment:         process.env.VERCEL_ENV || 'development',
  });
});
