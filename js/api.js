/**
 * Camada de "API" da aplicação (versão 100% client-side, sem backend próprio).
 *
 *   • Catálogo  → JSON estático (data/products.json) servido pelo próprio host
 *   • Contato   → Firestore (collection "contacts")
 *   • SAC       → Firestore (collection "tickets")
 *   • Pagamento → mock no browser (Pix simulado, cartão sempre aprovado)
 *
 * Para Pix/cartão de verdade, será necessário um backend (ou Firebase
 * Cloud Functions) — veja o guia em guia.html.
 */

import { CONFIG } from './config.js';
import { db } from './firebase.js';
import {
  collection, addDoc, doc, getDoc, setDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

export class ApiError extends Error {
  constructor(message, { code = 'ERR', cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

/* ------------------------------------------------------------------
   Catálogo (JSON estático)
   ------------------------------------------------------------------ */

let _catalogPromise = null;
function loadCatalog() {
  if (!_catalogPromise) {
    _catalogPromise = fetch(CONFIG.CATALOG_URL, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : []))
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
   Contato e SAC (Firestore)
   ------------------------------------------------------------------ */

function ticketId() {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += alpha[Math.floor(Math.random() * alpha.length)];
  return 'TKT-' + s;
}

/** Traduz erros do Firestore para mensagens úteis. */
function fsError(err) {
  const code = err?.code || '';
  if (code === 'permission-denied') {
    return new ApiError(
      'Firestore: permissão negada. Verifique as Security Rules.',
      { code, cause: err }
    );
  }
  if (code === 'unavailable' || code === 'failed-precondition') {
    return new ApiError(
      'Firestore não inicializado. Habilite-o no Firebase Console.',
      { code, cause: err }
    );
  }
  return new ApiError(err?.message || 'Falha ao acessar Firestore.', { code, cause: err });
}

async function submitContact(payload) {
  try {
    const ref = await addDoc(collection(db, 'contacts'), {
      nome:     String(payload.nome || '').trim(),
      email:    String(payload.email || '').trim(),
      assunto:  String(payload.assunto || '').trim(),
      mensagem: String(payload.mensagem || '').trim(),
      createdAt: serverTimestamp(),
    });
    return { ok: true, id: ref.id };
  } catch (err) {
    throw fsError(err);
  }
}

async function createTicket(payload) {
  if (!payload?.email || !payload?.descricao) {
    throw new ApiError('E-mail e descrição obrigatórios');
  }
  const id = ticketId();
  const ticket = {
    id,
    status: 'ABERTO',
    email: String(payload.email).trim(),
    categoria: payload.categoria || 'outros',
    pedido: payload.pedido || '',
    descricao: String(payload.descricao).trim(),
    respostas: [],
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'tickets', id), ticket);
    return { ok: true, ticket };
  } catch (err) {
    throw fsError(err);
  }
}

async function getTicket(id) {
  try {
    const snap = await getDoc(doc(db, 'tickets', String(id).toUpperCase()));
    if (!snap.exists()) throw new ApiError('Chamado não encontrado', { code: 'NOT_FOUND' });
    return snap.data();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw fsError(err);
  }
}

/* ------------------------------------------------------------------
   Pagamento (mock no browser)
   ------------------------------------------------------------------ */

const _orders = new Map();

function createPix({ nome = '', email = '', valor = 0 } = {}) {
  const id = 'mock_' + Math.random().toString(36).slice(2, 10);
  const safe = String(nome || 'CLIENTE').toUpperCase().slice(0, 13);
  const payload =
    `00020126${id}5204000053039865802BR59${String(safe.length).padStart(2, '0')}` +
    `${safe}6009SAO PAULO62070503***6304ABCD`;

  _orders.set(id, { id, status: 'PENDING', valor, createdAt: Date.now() });
  setTimeout(() => {
    const o = _orders.get(id);
    if (o) o.status = 'PAID';
  }, 12_000);

  return Promise.resolve({
    id,
    status: 'PENDING',
    valor,
    qr_code: pixSvgDataUrl(payload),
    qr_code_text: payload,
    expires_in: CONFIG.PIX.expirationSeconds,
    _mock: true,
    _email: email,
  });
}

function getStatus(id) {
  const o = _orders.get(id);
  return Promise.resolve({ id, status: o?.status || 'PENDING', _mock: true });
}

function chargeCard() {
  return new Promise((r) =>
    setTimeout(() => r({ id: 'mock_card_' + Date.now(), status: 'PAID', _mock: true }), 1500)
  );
}

/** SVG pseudo-QR (só visual, não é um QR Code real). */
function pixSvgDataUrl(text) {
  const size = 200, cells = 25, cell = size / cells;
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0xffffffff; };
  let rects = '';
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      if (rnd() > 0.55) rects += `<rect x="${x*cell}" y="${y*cell}" width="${cell}" height="${cell}" fill="#000"/>`;
    }
  }
  const corner = (cx, cy) =>
    `<rect x="${cx}" y="${cy}" width="${cell*7}" height="${cell*7}" fill="#000"/>` +
    `<rect x="${cx+cell}" y="${cy+cell}" width="${cell*5}" height="${cell*5}" fill="#fff"/>` +
    `<rect x="${cx+cell*2}" y="${cy+cell*2}" width="${cell*3}" height="${cell*3}" fill="#000"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" fill="#fff"/>${rects}
    ${corner(0,0)}${corner(size-cell*7,0)}${corner(0,size-cell*7)}
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/* ------------------------------------------------------------------
   Export pública (mesma interface da versão Express, pra não quebrar
   o resto do front-end)
   ------------------------------------------------------------------ */

export const api = {
  listProducts,
  getProduct,
  submitContact,
  createTicket,
  getTicket,
  createPix,
  getStatus,
  chargeCard,
};
