/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Página de catálogo:
 * - Busca + filtros + ordenação sincronizados com a URL (querystring)
 * - Renderiza grid de cards (skeleton durante o load)
 * - Event delegation para "Adicionar ao carrinho"
 */

import { api } from './api.js';
import { $, on, debounce } from './utils.js';
import { cart } from './cart.js';
import { toast } from './toast.js';
import { renderProductCard, renderSkeletonGrid } from './product-card.js';

const CATEGORY_LABELS = {
  todos: 'Todos',
  relogios: 'Relógios',
  couro: 'Couro',
  acessorios: 'Acessórios',
  fragrancias: 'Fragrâncias',
  premium: 'Premium',
};

const state = {
  q: '',
  category: 'todos',
  sort: 'relevance',
};

function readFromUrl() {
  const url = new URL(location.href);
  state.q = url.searchParams.get('q') || '';
  state.category = url.searchParams.get('category') || 'todos';
  state.sort = url.searchParams.get('sort') || 'relevance';
}

function writeToUrl() {
  const url = new URL(location.href);
  const set = (k, v, def) => {
    if (v && v !== def) url.searchParams.set(k, v);
    else url.searchParams.delete(k);
  };
  set('q', state.q, '');
  set('category', state.category, 'todos');
  set('sort', state.sort, 'relevance');
  history.replaceState(null, '', url);
}

function renderFilters(categories) {
  const filters = $('#filters');
  const all = ['todos', ...categories];
  filters.innerHTML = all
    .map((c) => `<button class="filter-chip" type="button" data-cat="${c}" aria-pressed="${state.category === c}">${CATEGORY_LABELS[c] || c}</button>`)
    .join('');
}

async function load() {
  const grid = $('#product-grid');
  grid.innerHTML = renderSkeletonGrid(8);
  $('#meta-count').textContent = 'Carregando...';

  try {
    const data = await api.listProducts({
      q: state.q,
      category: state.category === 'todos' ? '' : state.category,
      sort: state.sort,
    });

    renderFilters(data.categories || []);

    if (!data.items.length) {
      grid.innerHTML = `<div class="empty">Nenhum produto encontrado. Tente outra busca.</div>`;
    } else {
      grid.innerHTML = data.items.map(renderProductCard).join('');
    }

    $('#meta-count').textContent = `${data.count} produto${data.count === 1 ? '' : 's'}`;
    $('#meta-source').textContent = data._mock ? 'fonte: catálogo local (modo demo)' : '';
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<div class="empty">Erro ao carregar o catálogo. Tente novamente.</div>`;
  }
}

function bind() {
  const search = $('#search');
  const sort = $('#sort');
  const filters = $('#filters');
  const clear = $('#clear-filters');

  search.value = state.q;
  sort.value = state.sort;

  const onSearch = debounce(() => {
    state.q = search.value.trim();
    writeToUrl();
    load();
  }, 250);
  on(search, 'input', onSearch);

  on(sort, 'change', () => {
    state.sort = sort.value;
    writeToUrl();
    load();
  });

  on(filters, 'click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.category = btn.dataset.cat;
    writeToUrl();
    load();
  });

  on(clear, 'click', () => {
    state.q = '';
    state.category = 'todos';
    state.sort = 'relevance';
    search.value = '';
    sort.value = 'relevance';
    writeToUrl();
    load();
  });

  // Event delegation: adicionar ao carrinho
  on($('#product-grid'), 'click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    try {
      const product = JSON.parse(btn.dataset.add);
      cart.add(product, 1);
      toast.success(`${product.name} adicionado ao carrinho.`);
    } catch (err) {
      console.error(err);
    }
  });
}

readFromUrl();
bind();
load();
