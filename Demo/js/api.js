/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Camada de "API"
 *
 * Esta camada SIMULA o comportamento de um backend real,
 * persistindo dados APENAS em localStorage. Nenhuma chamada
 * sai para servidores externos.
 *
 *   • Catálogo  → JSON estático (data/products.json)
 *   • Contato   → localStorage[demo.contacts]
 *   • SAC       → localStorage[demo.tickets]
 *   • Pix       → pedido em localStorage[demo.orders],
 *                 status muda PENDING → PAID após alguns
 *                 segundos (simulação de confirmação).
 *   • Cartão    → validação Luhn local, sempre "aprovado"
 *
 * Na versão licenciada, esta camada é substituída por:
 *   - chamadas REST para um backend autenticado
 *   - integração com gateway de pagamento (PSP/adquirente)
 *   - banco de dados real (Firestore / Postgres / etc.)
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { CONFIG } from './config.js';
import {
  DEMO_KEYS, demoToast, readJSON, writeJSON, randomId, randomProtocol,
} from './demo-mock.js';

export class ApiError extends Error {
  constructor(message, { code = 'ERR', cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

/* ------------------------------------------------------------------
   Catálogo (lê data/products.json, formato envelopado com _author)
   ------------------------------------------------------------------ */

let _catalogPromise = null;
function loadCatalog() {
  if (!_catalogPromise) {
    _catalogPromise = fetch(CONFIG.CATALOG_URL, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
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
   Contato (mock localStorage)
   ------------------------------------------------------------------ */

/* --------------------------------------------------------
 * submitContact(payload)
 *
 * MOCK / DEMO — Salva a mensagem em localStorage. Nenhum
 * e-mail é enviado, nenhum CRM é notificado. Versão licenciada
 * persiste em Firestore/banco e dispara webhook/e-mail.
 * -------------------------------------------------------- */
async function submitContact(payload) {
  demoToast();
  const list = readJSON(DEMO_KEYS.contacts, []);
  const id = randomId('ct');
  list.push({
    id,
    nome:     String(payload?.nome || '').trim(),
    email:    String(payload?.email || '').trim(),
    assunto:  String(payload?.assunto || '').trim(),
    mensagem: String(payload?.mensagem || '').trim(),
    createdAt: new Date().toISOString(),
  });
  writeJSON(DEMO_KEYS.contacts, list);
  return { ok: true, id };
}

/* ------------------------------------------------------------------
   SAC (mock localStorage)
   ------------------------------------------------------------------ */

/* --------------------------------------------------------
 * createTicket(payload)
 *
 * MOCK / DEMO — Gera um protocolo AK-DEMO-XXXXXX e grava
 * em localStorage. Nenhuma fila/CRM real é alimentada.
 * Versão licenciada cria registro em Firestore com regras
 * de acesso por usuário autenticado.
 * -------------------------------------------------------- */
async function createTicket(payload) {
  demoToast();
  if (!payload?.email || !payload?.descricao) {
    throw new ApiError('E-mail e descrição obrigatórios');
  }
  const id = randomProtocol();
  const ticket = {
    id,
    status:    'ABERTO',
    email:     String(payload.email).trim(),
    categoria: payload.categoria || 'outros',
    pedido:    payload.pedido || '',
    descricao: String(payload.descricao).trim(),
    respostas: [],
    createdAt: new Date().toISOString(),
  };
  const list = readJSON(DEMO_KEYS.tickets, []);
  list.push(ticket);
  writeJSON(DEMO_KEYS.tickets, list);
  return { ok: true, ticket };
}

/* --------------------------------------------------------
 * getTicket(id)
 *
 * MOCK / DEMO — Consulta APENAS o localStorage local. Em
 * um outro navegador o mesmo protocolo não existirá.
 * Versão licenciada consulta o backend com validação de
 * permissão (e-mail do dono ou atendente).
 * -------------------------------------------------------- */
async function getTicket(id) {
  const list = readJSON(DEMO_KEYS.tickets, []);
  const t = list.find((x) => x.id === String(id).toUpperCase());
  if (!t) throw new ApiError('Chamado não encontrado', { code: 'NOT_FOUND' });
  return t;
}

/* ------------------------------------------------------------------
   Pagamento (mock localStorage)
   ------------------------------------------------------------------ */

/* --------------------------------------------------------
 * createPix({ nome, email, valor })
 *
 * MOCK / DEMO — Gera um "código Pix" e um QR code SVG
 * gerados localmente (NÃO são códigos EMV reais, NÃO podem
 * ser pagos em nenhum app de banco). O pedido fica em
 * localStorage[demo.orders] com status PENDING e muda
 * sozinho para PAID após ~12s.
 * Versão licenciada chama o gateway (PSP/adquirente) e
 * recebe confirmação por webhook server-side.
 * -------------------------------------------------------- */
async function createPix({ nome = '', email = '', valor = 0 } = {}) {
  demoToast();
  const id = randomId('ord');
  const safe = String(nome || 'CLIENTE').toUpperCase().slice(0, 13);
  const payload =
    `00020126${id.slice(0, 16)}5204000053039865802BR59${String(safe.length).padStart(2, '0')}` +
    `${safe}6009SAO PAULO62070503***6304DEMO`;

  const order = {
    id, status: 'PENDING', valor, nome, email,
    createdAt: new Date().toISOString(), method: 'pix',
  };
  const orders = readJSON(DEMO_KEYS.orders, []);
  orders.push(order);
  writeJSON(DEMO_KEYS.orders, orders);

  setTimeout(() => {
    const list = readJSON(DEMO_KEYS.orders, []);
    const i = list.findIndex((o) => o.id === id);
    if (i >= 0 && list[i].status === 'PENDING') {
      list[i].status = 'PAID';
      list[i].paidAt = new Date().toISOString();
      writeJSON(DEMO_KEYS.orders, list);
    }
  }, 8000);

  return {
    id, status: 'PENDING', valor,
    qr_code:      pixSvgDataUrl(payload),
    qr_code_text: payload,
    expires_in:   CONFIG.PIX.expirationSeconds,
    _mock: true, _email: email,
  };
}

/* --------------------------------------------------------
 * getStatus(id)
 *
 * MOCK / DEMO — Lê o pedido em localStorage. O status
 * muda sozinho dentro do setTimeout disparado em createPix.
 * -------------------------------------------------------- */
async function getStatus(id) {
  const orders = readJSON(DEMO_KEYS.orders, []);
  const o = orders.find((x) => x.id === id);
  return { id, status: o?.status || 'PENDING', _mock: true };
}

/* --------------------------------------------------------
 * chargeCard({ nome, email, valor, card_token })
 *
 * MOCK / DEMO — Sempre "aprova" depois de um pequeno
 * delay. Grava o pedido em localStorage. Não há tokenização
 * real, não há antifraude, não há liquidação.
 * Versão licenciada chama o gateway com token gerado pelo
 * SDK no browser (PCI-DSS scope reduzido).
 * -------------------------------------------------------- */
function chargeCard(payload = {}) {
  demoToast();
  return new Promise((resolve) => {
    setTimeout(() => {
      const id = randomId('crd');
      const order = {
        id, status: 'PAID',
        valor: Number(payload.valor || 0),
        nome:  payload.nome  || '',
        email: payload.email || '',
        method: 'card',
        createdAt: new Date().toISOString(),
        paidAt:    new Date().toISOString(),
      };
      const orders = readJSON(DEMO_KEYS.orders, []);
      orders.push(order);
      writeJSON(DEMO_KEYS.orders, orders);
      resolve({ id, status: 'PAID', _mock: true });
    }, 1500);
  });
}

/** SVG pseudo-QR (só visual, NÃO é um QR Code Pix real). */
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
   Export pública (mesma interface da versão real, para que o
   restante do front-end funcione sem alterações)
   ------------------------------------------------------------------ */

export const api = {
  listProducts, getProduct,
  submitContact, createTicket, getTicket,
  createPix, getStatus, chargeCard,
};
