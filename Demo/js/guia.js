/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Integration guide page interactions:
 * - Sticky TOC with active-section highlighting (IntersectionObserver)
 * - Reading progress bar
 * - Persistent checklist (localStorage)
 * - Copy-to-clipboard on code blocks
 */

import { $, $$, on, copyText, storage } from './utils.js';
import { toast } from './toast.js';

/* ---------- Reading progress ---------- */
function setupProgress() {
  const bar = $('#progress');
  if (!bar) return;
  const compute = () => {
    const h = document.documentElement;
    const total = h.scrollHeight - h.clientHeight;
    const pct = total > 0 ? (h.scrollTop / total) * 100 : 0;
    bar.style.setProperty('--progress', `${Math.min(100, Math.max(0, pct)).toFixed(1)}%`);
  };
  compute();
  on(window, 'scroll', compute, { passive: true });
  on(window, 'resize', compute);
}

/* ---------- Active TOC ---------- */
function setupActiveToc() {
  const links = $$('.toc a[href^="#"]');
  if (links.length === 0) return;
  const map = new Map();
  links.forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (target) map.set(target, a);
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const a = map.get(e.target);
      if (!a) return;
      if (e.isIntersecting) {
        links.forEach((l) => l.classList.remove('is-active'));
        a.classList.add('is-active');
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });

  map.forEach((_, target) => io.observe(target));
}

/* ---------- Checklist with persistence ---------- */
const CHECKLIST_KEY = 'integration-checklist';

function setupChecklists() {
  const items = $$('.checklist input[type="checkbox"]');
  if (items.length === 0) return;
  const state = storage.get(CHECKLIST_KEY, {});

  items.forEach((cb) => {
    if (state[cb.id]) {
      cb.checked = true;
      cb.closest('li')?.classList.add('done');
    }
    on(cb, 'change', () => {
      cb.closest('li')?.classList.toggle('done', cb.checked);
      const next = { ...storage.get(CHECKLIST_KEY, {}), [cb.id]: cb.checked };
      storage.set(CHECKLIST_KEY, next);
    });
  });

  const reset = $('#checklist-reset');
  if (reset) {
    on(reset, 'click', () => {
      items.forEach((cb) => {
        cb.checked = false;
        cb.closest('li')?.classList.remove('done');
      });
      storage.remove(CHECKLIST_KEY);
      toast.info('Checklist limpa.');
    });
  }
}

/* ---------- Copy buttons on code blocks ---------- */
function setupCopyButtons() {
  $$('pre.code').forEach((pre) => {
    if (pre.querySelector('.copy-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copiar';
    btn.setAttribute('aria-label', 'Copiar bloco de código');
    pre.appendChild(btn);
    on(btn, 'click', async () => {
      const code = pre.querySelector('code')?.innerText ?? pre.innerText;
      const ok = await copyText(code.replace(/Copiar$/, '').trim());
      if (ok) {
        btn.classList.add('copied');
        btn.textContent = 'Copiado';
        setTimeout(() => { btn.classList.remove('copied'); btn.textContent = 'Copiar'; }, 1500);
      } else {
        toast.error('Falha ao copiar.');
      }
    });
  });
}

/* ---------- Boot ---------- */
setupProgress();
setupActiveToc();
setupChecklists();
setupCopyButtons();
