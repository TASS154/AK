/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Carrinho persistente em localStorage.
 * API:
 *   cart.add(product, qty=1)
 *   cart.remove(productId)
 *   cart.setQty(productId, qty)
 *   cart.clear()
 *   cart.items()  -> [{ id, name, price, image, qty }]
 *   cart.count()  -> total de unidades
 *   cart.subtotal() -> R$ em number
 *
 * Dispara CustomEvent 'cart:change' no window a cada mutação.
 */

import { storage } from './utils.js';

const KEY = 'cart:v1';

function read() {
  const items = storage.get(KEY, []);
  return Array.isArray(items) ? items : [];
}
function write(items) {
  storage.set(KEY, items);
  window.dispatchEvent(new CustomEvent('cart:change', { detail: { items } }));
}

export const cart = {
  items: () => read(),

  count() {
    return read().reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  },

  subtotal() {
    return read().reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.qty) || 0), 0);
  },

  add(product, qty = 1) {
    if (!product || !product.id) return;
    const items = read();
    const existing = items.find((i) => i.id === product.id);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + qty);
    } else {
      items.push({
        id: product.id,
        name: product.name,
        price: Number(product.price) || 0,
        image: product.image,
        qty: Math.max(1, qty),
      });
    }
    write(items);
  },

  setQty(id, qty) {
    const items = read();
    const it = items.find((i) => i.id === id);
    if (!it) return;
    const q = Math.max(0, Math.min(99, Number(qty) || 0));
    if (q === 0) {
      write(items.filter((i) => i.id !== id));
    } else {
      it.qty = q;
      write(items);
    }
  },

  remove(id) {
    write(read().filter((i) => i.id !== id));
  },

  clear() {
    write([]);
  },
};
