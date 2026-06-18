/**
 * Helpers para criação e cálculo de pedidos no servidor.
 *
 * IMPORTANTE: o preço dos itens é re-validado contra `data/products.json`
 * para impedir que o cliente envie valores arbitrários. NUNCA confie no
 * `price` que vem do browser.
 */

import { adminDb, FieldValue } from './admin.js';
import { HttpError } from './auth.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

let _catalogCache = null;
let _catalogCacheAt = 0;
const CATALOG_TTL_MS = 60_000; // 1 min

async function loadCatalogServer() {
  const now = Date.now();
  if (_catalogCache && (now - _catalogCacheAt) < CATALOG_TTL_MS) return _catalogCache;

  // Em Vercel Functions, o cwd é a raiz do projeto.
  const p = path.join(process.cwd(), 'data', 'products.json');
  const raw = await readFile(p, 'utf-8');
  const json = JSON.parse(raw);
  const items = Array.isArray(json) ? json : (json.items || []);
  _catalogCache = items;
  _catalogCacheAt = now;
  return items;
}

/**
 * Recalcula totais a partir do catálogo do servidor.
 * @param {Array<{id:string, qty:number}>} clientItems
 * @returns {Promise<{items:Array, subtotal:number}>}
 */
export async function rebuildItems(clientItems) {
  if (!Array.isArray(clientItems) || clientItems.length === 0) {
    throw new HttpError(400, 'Carrinho vazio.', 'EMPTY_CART');
  }
  const catalog = await loadCatalogServer();
  const items = [];
  let subtotal = 0;
  for (const it of clientItems) {
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    const found = catalog.find((p) => p.id === it.id);
    if (!found) throw new HttpError(400, `Produto inexistente: ${it.id}`, 'BAD_ITEM');
    const lineTotal = found.price * qty;
    subtotal += lineTotal;
    items.push({
      id: found.id,
      slug: found.slug,
      name: found.name,
      qty,
      unitPrice: found.price,
      lineTotal,
      image: found.image || null,
      category: found.category || null,
    });
  }
  return { items, subtotal: round2(subtotal) };
}

/**
 * Tabela fixa de frete (versão MVP — substituir por Melhor Envio depois).
 */
const SHIPPING_TABLE = {
  SP: 25, RJ: 25, MG: 25, ES: 25,
  PR: 35, SC: 35, RS: 35,
  GO: 35, MT: 35, MS: 35, DF: 35,
  BA: 45, PE: 45, CE: 45, AL: 45, SE: 45, PB: 45, RN: 45, PI: 45, MA: 45,
  AM: 55, PA: 55, AC: 55, RO: 55, RR: 55, AP: 55, TO: 55,
};
const FREE_SHIPPING_THRESHOLD = 500;

export function calcShipping(uf, subtotal) {
  const u = String(uf || '').toUpperCase();
  if (subtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  return SHIPPING_TABLE[u] ?? 45;
}

export function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

/**
 * Cria o documento `orders/{orderId}` em Firestore.
 * @returns {Promise<{orderId:string, total:number}>}
 */
export async function createOrderDoc({ uid, buyer, shipping, items, subtotal, method }) {
  const shippingFee = calcShipping(shipping?.uf, subtotal);
  const total = round2(subtotal + shippingFee);

  const docRef = adminDb.collection('orders').doc();
  const orderId = docRef.id;

  await docRef.set({
    uid,
    status: 'PENDING_PAYMENT',
    method,                          // 'pix' | 'card'
    items,
    subtotal,
    shippingFee,
    total,
    buyer: {
      name:  String(buyer?.name  || '').trim().slice(0, 120),
      email: String(buyer?.email || '').trim().toLowerCase().slice(0, 200),
      cpf:   String(buyer?.cpf   || '').replace(/\D/g, '').slice(0, 11),
      phone: String(buyer?.phone || '').replace(/\D/g, '').slice(0, 11),
    },
    shipping: {
      cep:         String(shipping?.cep    || '').replace(/\D/g, '').slice(0, 8),
      street:      String(shipping?.street || '').trim().slice(0, 200),
      number:      String(shipping?.number || '').trim().slice(0, 20),
      complement:  String(shipping?.complement || '').trim().slice(0, 100),
      neighborhood:String(shipping?.neighborhood || '').trim().slice(0, 100),
      city:        String(shipping?.city || '').trim().slice(0, 100),
      uf:          String(shipping?.uf   || '').toUpperCase().slice(0, 2),
    },
    payment: null,                   // será preenchido após chamar gateway
    history: [{
      at: FieldValue.serverTimestamp(),
      event: 'CREATED',
      by: uid,
    }],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { orderId, total };
}
