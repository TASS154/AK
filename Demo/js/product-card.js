/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Componente: card de produto.
 * Sem framework — apenas string templating com escape básico.
 * O comportamento de "adicionar ao carrinho" é delegado via event delegation
 * (ver js/catalog.js / js/landing.js — qualquer clique em [data-add] adiciona).
 */

import { formatBRL } from './utils.js';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function ratingStars(value) {
  const v = Math.round(Number(value) || 0);
  return '★'.repeat(v) + '☆'.repeat(5 - v);
}

export function renderProductCard(p) {
  const tags = (p.tags || []).map((t) => {
    const cls = t === 'novo' ? 'success' : t === 'premium' ? 'warning' : 'gold';
    return `<span class="badge ${cls}">${esc(t.toUpperCase())}</span>`;
  }).join('');

  const compare = p.compareAt
    ? `<span class="compare">${formatBRL(p.compareAt)}</span>`
    : '';

  return `
    <article class="product-card" data-id="${esc(p.id)}">
      <a class="thumb" href="./produto.html?id=${encodeURIComponent(p.id)}" aria-label="${esc(p.name)}">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />
        <div class="tags">${tags}</div>
      </a>
      <div class="body">
        <span class="category">${esc(p.categoryLabel || p.category)}</span>
        <a class="name" href="./produto.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a>
        <div class="rating">
          <span class="stars" aria-label="${p.rating} de 5">${ratingStars(p.rating)}</span>
          <span>${(p.rating ?? 0).toFixed(1)} · ${p.reviews ?? 0} avaliações</span>
        </div>
        <div class="price-row">
          <span class="price">${formatBRL(p.price)}</span>
          ${compare}
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-block" type="button" data-add='${esc(JSON.stringify({
          id: p.id, name: p.name, price: p.price, image: p.image
        }))}'>Adicionar</button>
      </div>
    </article>
  `;
}

export function renderSkeletonGrid(n = 4) {
  let cards = '';
  for (let i = 0; i < n; i++) {
    cards += `
      <div class="skel-card">
        <div class="skeleton"></div>
        <div class="skeleton line" style="width:70%"></div>
        <div class="skeleton line" style="width:40%"></div>
        <div class="skeleton line" style="width:50%"></div>
      </div>`;
  }
  return `<div class="skel-grid">${cards}</div>`;
}
