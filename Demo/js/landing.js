/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Landing page:
 * - Carrega categorias em chips
 * - Carrega 4 produtos destacados na home
 * - Atualiza hero com o item destacado principal
 */

import { api } from './api.js';
import { $, formatBRL } from './utils.js';
import { renderProductCard, renderSkeletonGrid } from './product-card.js';

async function init() {
  const grid = $('#featured-grid');
  const strip = $('#cat-strip');
  if (!grid) return;

  grid.innerHTML = renderSkeletonGrid(4);

  try {
    const { items, categories = [] } = await api.listProducts({ sort: 'rating' });

    // Chips de categoria
    if (strip && categories.length) {
      strip.innerHTML = `<a class="cat-chip" href="./catalogo.html">Todos</a>` +
        categories.map((c) =>
          `<a class="cat-chip" href="./catalogo.html?category=${encodeURIComponent(c)}">${labelize(c)}</a>`
        ).join('');
    }

    // 4 destaques
    const featured = items
      .filter((p) => p.tags?.includes('destaque'))
      .slice(0, 4);
    const list = featured.length ? featured : items.slice(0, 4);
    grid.innerHTML = list.map(renderProductCard).join('');

    // Hero featured
    const first = list[0];
    if (first) {
      const h = $('#hero-featured-name');
      const p = $('#hero-featured-price');
      if (h) h.textContent = first.name;
      if (p) p.textContent = formatBRL(first.price);
    }
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<div class="empty">Não foi possível carregar os produtos agora.</div>`;
  }
}

function labelize(slug) {
  return ({
    relogios: 'Relógios',
    couro: 'Couro',
    acessorios: 'Acessórios',
    fragrancias: 'Fragrâncias',
    premium: 'Premium',
  })[slug] || (slug.charAt(0).toUpperCase() + slug.slice(1));
}

init();
