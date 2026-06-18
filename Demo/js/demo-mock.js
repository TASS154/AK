/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Helpers compartilhados
 *
 * Este módulo expõe:
 *   • DEMO_KEYS   → nomes das chaves usadas em localStorage
 *   • DEMO_TOAST  → mensagem padrão exibida em cada ação simulada
 *   • demoToast() → dispara o toast (com debounce p/ não spammar)
 *   • readJSON / writeJSON → helpers de persistência local
 *   • randomId() / randomProtocol() → geradores p/ pedidos e tickets
 *
 * Nenhuma chamada externa, banco, backend ou hash real é feito
 * nesta camada — toda a "memória" da demonstração vive apenas
 * no navegador do usuário.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { toast } from './toast.js';

export const DEMO_KEYS = Object.freeze({
  users:    'demo.users',
  session:  'demo.session',
  contacts: 'demo.contacts',
  tickets:  'demo.tickets',
  orders:   'demo.orders',
});

export const DEMO_TOAST =
  'Funcionalidade simulada — versão completa apenas mediante licença.';

let _lastToastAt = 0;
export function demoToast(msg = DEMO_TOAST) {
  const now = Date.now();
  if (now - _lastToastAt < 1500) return;
  _lastToastAt = now;
  toast.info(msg, 5000);
}

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : (fallback ?? null);
  } catch {
    return fallback ?? null;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function randomId(prefix = 'demo') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function randomProtocol() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'AK-DEMO-';
  for (let i = 0; i < 6; i++) out += alpha[Math.floor(Math.random() * alpha.length)];
  return out;
}

export function isDemo() { return true; }
