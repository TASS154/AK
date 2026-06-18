/**
 * Configuração centralizada da aplicação.
 *
 * Como o projeto agora roda 100% client-side (Firebase direto),
 * não há mais backend próprio — por isso não existe `API_URL`.
 */

export const CONFIG = Object.freeze({
  STORE: {
    name: 'AK Reis Prime',
    tagline: 'Curadoria premium para quem entende de valor.',
    currency: 'BRL',
    locale: 'pt-BR',
  },

  /** Onde lemos o catálogo estático (servido pelo próprio host). */
  CATALOG_URL: 'data/products.json',

  PIX: {
    expirationSeconds: 15 * 60,
    pollIntervalMs: 3000,
    maxPollAttempts: 200,
  },

  REQUEST: {
    timeoutMs: 12000,
    retries: 1,
  },

  /**
   * Tabela de frete (espelho da do servidor — apenas para exibição).
   * O valor REAL é sempre recalculado em api/_lib/orders.js no servidor.
   */
  SHIPPING: {
    table: {
      SP: 25, RJ: 25, MG: 25, ES: 25,
      PR: 35, SC: 35, RS: 35, GO: 35, MT: 35, MS: 35, DF: 35,
      BA: 45, PE: 45, CE: 45, AL: 45, SE: 45, PB: 45, RN: 45, PI: 45, MA: 45,
      AM: 55, PA: 55, AC: 55, RO: 55, RR: 55, AP: 55, TO: 55,
    },
    fallback: 45,
    freeThreshold: 500,
  },
});

export function calcShippingClient(uf, subtotal) {
  if (subtotal >= CONFIG.SHIPPING.freeThreshold) return 0;
  const u = String(uf || '').toUpperCase();
  return CONFIG.SHIPPING.table[u] ?? CONFIG.SHIPPING.fallback;
}
