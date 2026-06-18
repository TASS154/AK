/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Página de detalhe de produto (produto.html?id=xxx).
 */

import { api } from './api.js';
import { $, on, formatBRL } from './utils.js';
import { cart } from './cart.js';
import { toast } from './toast.js';
import { renderProductCard } from './product-card.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function stars(v) {
  const r = Math.round(Number(v) || 0);
  return '★'.repeat(r) + '☆'.repeat(5 - r);
}

function renderProduct(p) {
  const compare = p.compareAt
    ? `<span class="compare">${formatBRL(p.compareAt)}</span>` : '';
  const tags = (p.tags || []).map((t) => {
    const cls = t === 'novo' ? 'success' : t === 'premium' ? 'warning' : 'gold';
    return `<span class="badge ${cls}">${esc(t.toUpperCase())}</span>`;
  }).join(' ');

  return `
    <section class="product-detail">
      <div class="gallery">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" />
      </div>
      <div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px">
          <span class="badge">${esc(p.categoryLabel || p.category)}</span>
          ${tags}
        </div>
        <h1>${esc(p.name)}</h1>
        <div class="rating" style="color:var(--text-3); font-size:.9rem">
          <span class="stars" style="color:var(--brand-gold)">${stars(p.rating)}</span>
          ${(p.rating ?? 0).toFixed(1)} · ${p.reviews ?? 0} avaliações
        </div>

        <div class="price-block">
          <span class="price">${formatBRL(p.price)}</span>
          ${compare}
        </div>
        <p class="text-muted" style="font-size:.9rem">em até 10x sem juros</p>

        <p class="desc">${esc(p.description || p.shortDescription || '')}</p>

        <div class="buy-row">
          <div class="qty" role="group" aria-label="Quantidade">
            <button type="button" data-qty-step="-1" aria-label="Diminuir">−</button>
            <input id="qty" type="number" min="1" max="${Math.max(1, p.stock || 99)}" value="1" inputmode="numeric" aria-label="Quantidade" />
            <button type="button" data-qty-step="1" aria-label="Aumentar">+</button>
          </div>
          <button class="btn" type="button" id="add-cart">Adicionar ao carrinho</button>
          <button class="btn btn-secondary" type="button" id="buy-now">Comprar agora</button>
        </div>

        <ul class="spec-list">
          <li><span>Categoria</span><strong>${esc(p.categoryLabel || p.category)}</strong></li>
          <li><span>Disponibilidade</span><strong>${p.stock > 0 ? `${p.stock} em estoque` : 'Esgotado'}</strong></li>
          <li><span>Garantia</span><strong>5 anos</strong></li>
          <li><span>Envio</span><strong>2 a 5 dias úteis</strong></li>
        </ul>
      </div>
    </section>
  `;
}

async function init() {
  const root = $('#product-root');
  const related = $('#related-grid');
  const crumb = $('#crumb');

  const id = new URL(location.href).searchParams.get('id');
  if (!id) {
    root.innerHTML = `<div class="empty">Produto não informado.</div>`;
    return;
  }

  root.innerHTML = `<div class="card" style="margin-top:var(--sp-4)">Carregando...</div>`;

  try {
    const p = await api.getProduct(id);
    document.title = `${p.name} · AK Reis Prime`;
    if (crumb) crumb.textContent = p.name;

    root.innerHTML = renderProduct(p);

    const qty = $('#qty');
    document.querySelectorAll('[data-qty-step]').forEach((b) =>
      on(b, 'click', () => {
        const step = Number(b.dataset.qtyStep);
        const n = Math.max(1, Math.min(Number(qty.max) || 99, Number(qty.value) + step));
        qty.value = String(n);
      })
    );

    const productLite = { id: p.id, name: p.name, price: p.price, image: p.image };

    on($('#add-cart'), 'click', () => {
      cart.add(productLite, Number(qty.value) || 1);
      toast.success(`${p.name} adicionado ao carrinho.`);
    });
    on($('#buy-now'), 'click', () => {
      cart.add(productLite, Number(qty.value) || 1);
      location.href = './checkout.html';
    });

    if (related && p.related?.length) {
      related.innerHTML = p.related.map(renderProductCard).join('');
      on(related, 'click', (e) => {
        const btn = e.target.closest('[data-add]');
        if (!btn) return;
        try {
          const prod = JSON.parse(btn.dataset.add);
          cart.add(prod, 1);
          toast.success(`${prod.name} adicionado ao carrinho.`);
        } catch {}
      });
    }
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="empty">Produto não encontrado.</div>`;
  }
}

init();
