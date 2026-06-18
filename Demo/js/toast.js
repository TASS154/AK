/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/**
 * Minimal accessible toast notification system.
 * Usage:
 *   import { toast } from './toast.js';
 *   toast.success('Saved!');
 */

const REGION_ID = 'toast-region';

function ensureRegion() {
  let region = document.getElementById(REGION_ID);
  if (region) return region;
  region = document.createElement('div');
  region.id = REGION_ID;
  region.className = 'toast-region';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  document.body.appendChild(region);
  return region;
}

function show(message, variant = 'info', duration = 4000) {
  const region = ensureRegion();
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.variant = variant;
  el.innerHTML = `<span class="dot" aria-hidden="true"></span><span class="msg"></span>`;
  el.querySelector('.msg').textContent = message;
  region.appendChild(el);

  const remove = () => {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 220);
  };

  const timer = setTimeout(remove, duration);
  el.addEventListener('click', () => { clearTimeout(timer); remove(); });
  return remove;
}

export const toast = {
  info:    (m, d) => show(m, 'info', d),
  success: (m, d) => show(m, 'success', d),
  danger:  (m, d) => show(m, 'danger', d),
  error:   (m, d) => show(m, 'danger', d),
};
