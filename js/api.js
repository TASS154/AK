/**
 * Camada de "API" do frontend.
 *
 *   • Catálogo  → JSON estático (data/products.json) servido pelo próprio host
 *   • Contato   → POST /api/submitContact   (Vercel Function + reCAPTCHA)
 *   • SAC       → POST /api/createTicket    (idem)
 *               → GET  /api/getTicket?id=…
 *   • Pix       → POST /api/createPix       (Mercado Pago)
 *   • Cartão    → POST /api/chargeCard      (token MP.js)
 *   • Status do pedido → leitura direta do Firestore (rules cuidam da segurança)
 *
 * O ID token do Firebase Auth é incluído automaticamente como
 * Authorization: Bearer <token> em chamadas autenticadas.
 */

import { CONFIG } from './config.js';
import { db } from './firebase.js';
import { auth } from './auth.js';
import {
  doc, getDoc, onSnapshot,
  collection, query, where, orderBy, getDocs, limit,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

export class ApiError extends Error {
  constructor(message, { code = 'ERR', cause, status } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    if (cause) this.cause = cause;
  }
}

/* ------------------------------------------------------------------
   fetch wrapper com timeout, Authorization e tratamento de erros
   ------------------------------------------------------------------ */

async function apiFetch(path, { method = 'GET', body, auth: useAuth = false, timeout = CONFIG.REQUEST.timeoutMs } = {}) {
  const headers = { 'Accept': 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (useAuth) {
    const token = await auth.getIdToken().catch(() => null);
    if (!token) throw new ApiError('Faça login para continuar.', { code: 'NOT_AUTHED', status: 401 });
    headers['Authorization'] = `Bearer ${token}`;
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  let resp;
  try {
    resp = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(t);
    if (err?.name === 'AbortError') throw new ApiError('Tempo esgotado.', { code: 'TIMEOUT' });
    throw new ApiError('Falha de rede.', { code: 'NETWORK', cause: err });
  }
  clearTimeout(t);
  let data = null;
  try { data = await resp.json(); } catch { /* sem body */ }
  if (!resp.ok || data?.ok === false) {
    throw new ApiError(data?.error || `Erro HTTP ${resp.status}`, {
      code: data?.code || 'HTTP_ERR',
      status: resp.status,
    });
  }
  return data;
}

/* ------------------------------------------------------------------
   Catálogo (JSON estático)
   ------------------------------------------------------------------ */

let _catalogPromise = null;
function loadCatalog() {
  if (!_catalogPromise) {
    _catalogPromise = fetch(CONFIG.CATALOG_URL, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => Array.isArray(data) ? data : (data?.items || []))
      .catch(() => []);
  }
  return _catalogPromise;
}

async function listProducts({ q, category, sort } = {}) {
  const all = await loadCatalog();
  let items = all;
  if (q) {
    const t = String(q).toLowerCase();
    items = items.filter(
      (p) => p.name.toLowerCase().includes(t) || p.shortDescription.toLowerCase().includes(t)
    );
  }
  if (category && category !== 'todos') items = items.filter((p) => p.category === category);
  if (sort === 'price-asc')  items = [...items].sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') items = [...items].sort((a, b) => b.price - a.price);
  if (sort === 'rating')     items = [...items].sort((a, b) => b.rating - a.rating);
  if (sort === 'new')        items = [...items].sort((a, b) =>
    Number((b.tags || []).includes('novo')) - Number((a.tags || []).includes('novo'))
  );
  return {
    count: items.length,
    items,
    categories: [...new Set(all.map((p) => p.category))].sort(),
  };
}

async function getProduct(idOrSlug) {
  const all = await loadCatalog();
  const p = all.find((x) => x.id === idOrSlug || x.slug === idOrSlug);
  if (!p) throw new ApiError('Produto não encontrado', { code: 'NOT_FOUND' });
  const related = all.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  return { ...p, related };
}

/* ------------------------------------------------------------------
   Contato e SAC (Vercel Functions + reCAPTCHA)
   ------------------------------------------------------------------ */

async function submitContact(payload) {
  return apiFetch('/api/submitContact', { method: 'POST', body: payload });
}

async function createTicket(payload) {
  return apiFetch('/api/createTicket', { method: 'POST', body: payload });
}

async function getTicket(id) {
  const safe = encodeURIComponent(String(id || '').toUpperCase());
  return apiFetch(`/api/getTicket?id=${safe}`, { method: 'GET' });
}

/* ------------------------------------------------------------------
   Pagamento (Mercado Pago via Vercel Functions)
   ------------------------------------------------------------------ */

async function createPix(payload) {
  return apiFetch('/api/createPix', { method: 'POST', body: payload, auth: true, timeout: 30_000 });
}

async function chargeCard(payload) {
  return apiFetch('/api/chargeCard', { method: 'POST', body: payload, auth: true, timeout: 30_000 });
}

/**
 * Lê o pedido direto do Firestore. As Rules garantem que apenas o
 * dono (uid === auth.uid) ou um admin podem ler.
 */
async function getStatus(orderId) {
  if (!orderId) throw new ApiError('orderId obrigatório', { code: 'BAD_ID' });
  await auth.ready;
  const snap = await getDoc(doc(db, 'orders', String(orderId)));
  if (!snap.exists()) throw new ApiError('Pedido não encontrado', { code: 'NOT_FOUND' });
  return { id: snap.id, ...snap.data() };
}

/**
 * Listener em tempo real (preferido no checkout — sem polling).
 *   const off = api.watchOrder(orderId, (order) => { ... });
 *   // depois: off();
 */
function watchOrder(orderId, callback) {
  if (!orderId) throw new ApiError('orderId obrigatório', { code: 'BAD_ID' });
  return onSnapshot(doc(db, 'orders', String(orderId)), (snap) => {
    if (snap.exists()) callback({ id: snap.id, ...snap.data() });
  });
}

/** Lista pedidos do usuário logado (para a página Minha conta). */
async function listMyOrders({ max = 50 } = {}) {
  await auth.ready;
  const u = auth.getUser();
  if (!u) throw new ApiError('Faça login.', { code: 'NOT_AUTHED', status: 401 });
  const q = query(
    collection(db, 'orders'),
    where('uid', '==', u.uid),
    orderBy('createdAt', 'desc'),
    limit(Number(max) || 50),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/* ------------------------------------------------------------------
   Config pública (carregada uma vez no boot)
   ------------------------------------------------------------------ */

let _publicConfig = null;
let _publicConfigPromise = null;
async function publicConfig() {
  if (_publicConfig) return _publicConfig;
  if (!_publicConfigPromise) {
    _publicConfigPromise = apiFetch('/api/publicConfig', { method: 'GET' })
      .then((d) => { _publicConfig = d; return d; })
      .catch(() => ({}));   // fallback silencioso (modo offline / sem backend)
  }
  return _publicConfigPromise;
}

/* ------------------------------------------------------------------
   Export pública
   ------------------------------------------------------------------ */

export const api = {
  listProducts, getProduct,
  submitContact, createTicket, getTicket,
  createPix, chargeCard,
  getStatus, watchOrder,
  listMyOrders,
  publicConfig,
};
