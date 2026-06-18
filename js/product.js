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

/**
 * Injeta SEO no <head>:
 *   - JSON-LD `Product` (schema.org)
 *   - Open Graph + Twitter Card
 *   - <link rel="canonical">
 *   - <meta name="description">
 */
function injectSeo(p) {
  const head = document.head;
  const desc = (p.shortDescription || p.description || '').replace(/\s+/g, ' ').slice(0, 200);
  const url  = location.origin + '/produto.html?id=' + encodeURIComponent(p.id);

  const upsert = (sel, create) => {
    let el = head.querySelector(sel);
    if (!el) { el = create(); head.appendChild(el); }
    return el;
  };

  const meta = (name, attr = 'name') => upsert(
    `meta[${attr}="${name}"]`,
    () => { const m = document.createElement('meta'); m.setAttribute(attr, name); return m; },
  );

  meta('description').content = desc;
  meta('og:title',       'property').content = p.name;
  meta('og:description', 'property').content = desc;
  meta('og:image',       'property').content = p.image || '';
  meta('og:url',         'property').content = url;
  meta('og:type',        'property').content = 'product';
  meta('twitter:card',   'name').content = 'summary_large_image';
  meta('twitter:title',  'name').content = p.name;
  meta('twitter:description','name').content = desc;
  meta('twitter:image',  'name').content = p.image || '';

  const canon = upsert('link[rel="canonical"]', () => {
    const l = document.createElement('link'); l.setAttribute('rel','canonical'); return l;
  });
  canon.setAttribute('href', url);

  // JSON-LD
  const oldJsonLd = head.querySelector('script[type="application/ld+json"][data-product]');
  if (oldJsonLd) oldJsonLd.remove();
  const jsonLd = document.createElement('script');
  jsonLd.type = 'application/ld+json';
  jsonLd.dataset.product = '1';
  jsonLd.textContent = JSON.stringify({
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: p.name,
    image: [p.image].filter(Boolean),
    description: desc,
    brand: { '@type': 'Brand', name: 'AK Reis Prime' },
    sku: p.id,
    category: p.categoryLabel || p.category,
    aggregateRating: p.rating && p.reviews ? {
      '@type': 'AggregateRating',
      ratingValue: Number(p.rating).toFixed(1),
      reviewCount: Number(p.reviews) || 0,
    } : undefined,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'BRL',
      price: Number(p.price).toFixed(2),
      availability: p.stock > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'AK Reis Prime' },
    },
  });
  head.appendChild(jsonLd);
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

    injectSeo(p);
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
