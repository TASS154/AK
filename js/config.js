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
});
