/**
 * Painel administrativo (client-side).
 *
 * Verifica `claims.admin === true` no token. Caso não seja admin, mostra
 * aviso e não renderiza nada — a SEGURANÇA REAL é nas Firestore Rules
 * + nos endpoints `/api/admin/*`, esta tela é apenas UX.
 *
 * Lista os pedidos diretamente do Firestore (admin lê tudo pelas rules).
 * Mutações vão SEMPRE via /api/admin/updateOrder.
 */

import { $, on, formatBRL } from './utils.js';
import { auth } from './auth.js';
import { db } from './firebase.js';
import { toast } from './toast.js';
import {
  collection, query, where, orderBy, getDocs, limit,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

const refs = {
  notAdmin:    $('#not-admin'),
  shell:       $('#admin-shell'),
  filterStatus:$('#filter-status'),
  refresh:     $('#refresh'),
  tbody:       $('#orders-tbody'),
  count:       $('#order-count'),
};

const STATUS_OPTIONS = [
  { value: 'PAID',      label: 'Marcar como pago',      to: 'PAID'      },
  { value: 'SHIPPED',   label: 'Marcar como enviado',   to: 'SHIPPED'   },
  { value: 'DELIVERED', label: 'Marcar como entregue', to: 'DELIVERED'  },
  { value: 'CANCELED',  label: 'Cancelar',             to: 'CANCELED'   },
];

const STATUS_LABELS = {
  PENDING_PAYMENT: { label: 'Aguardando',      cls: 'warning' },
  PAID:            { label: 'Pago',            cls: 'success' },
  SHIPPED:         { label: 'Enviado',         cls: 'info' },
  DELIVERED:       { label: 'Entregue',        cls: 'success' },
  CANCELED:        { label: 'Cancelado',       cls: 'danger' },
  REJECTED:        { label: 'Recusado',        cls: 'danger' },
  REFUNDED:        { label: 'Estornado',       cls: 'warning' },
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
  }[c]));
}

function fmtDate(v) {
  if (!v) return '—';
  const d = v.toDate ? v.toDate() : (v.seconds ? new Date(v.seconds * 1000) : new Date(v));
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}

async function loadOrders() {
  const status = refs.filterStatus.value;
  refs.tbody.innerHTML = '<tr><td colspan="7" class="text-muted">Carregando…</td></tr>';
  try {
    const q = status
      ? query(collection(db, 'orders'), where('status', '==', status), orderBy('createdAt', 'desc'), limit(200))
      : query(collection(db, 'orders'),                                  orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    const orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    refs.count.textContent = `${orders.length} pedido(s)`;
    renderTable(orders);
  } catch (err) {
    console.error(err);
    refs.tbody.innerHTML = `<tr><td colspan="7"><div class="alert danger">${esc(err.message || 'Falha ao carregar.')}</div></td></tr>`;
  }
}

function renderTable(orders) {
  if (!orders.length) {
    refs.tbody.innerHTML = '<tr><td colspan="7" class="text-muted">Sem pedidos.</td></tr>';
    return;
  }
  refs.tbody.innerHTML = orders.map((o) => {
    const st = STATUS_LABELS[o.status] || { label: o.status, cls: '' };
    const itemsLabel = (o.items || []).slice(0, 3).map((it) => `${it.qty}× ${it.name}`).join(', ')
      + ((o.items || []).length > 3 ? `, +${o.items.length - 3}` : '');
    const actions = STATUS_OPTIONS
      .filter((s) => s.to !== o.status)
      .map((s) => `<button class="btn btn-ghost btn-compact" data-action="${s.to}" data-id="${esc(o.id)}">${esc(s.label)}</button>`)
      .join('');
    return `
      <tr>
        <td>
          <code class="inline">${esc(o.id)}</code><br>
          <small class="text-muted">${fmtDate(o.createdAt)}</small>
        </td>
        <td>
          ${esc(o.buyer?.name || '—')}<br>
          <small class="text-muted">${esc(o.buyer?.email || '')}</small>
        </td>
        <td>${esc(itemsLabel)}</td>
        <td><strong>${formatBRL(o.total)}</strong></td>
        <td>${o.method === 'pix' ? 'Pix' : 'Cartão'}</td>
        <td><span class="badge ${st.cls}">${esc(st.label)}</span></td>
        <td><div class="admin-actions">${actions}</div></td>
      </tr>
    `;
  }).join('');
}

async function updateStatus(orderId, status) {
  const token = await auth.getIdToken();
  if (!token) { toast.error('Faça login.'); return; }
  const resp = await fetch('/api/admin/updateOrder', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, status }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data?.ok === false) throw new Error(data?.error || `HTTP ${resp.status}`);
  return data;
}

on(refs.tbody, 'click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.dataset.id;
  const status = btn.dataset.action;
  if (!confirm(`Confirma alterar o pedido ${id} para "${status}"?`)) return;
  btn.disabled = true;
  try {
    await updateStatus(id, status);
    toast.success(`Pedido ${id} atualizado.`);
    await loadOrders();
  } catch (err) {
    toast.error(err.message || 'Falha ao atualizar.');
    btn.disabled = false;
  }
});

on(refs.refresh, 'click', loadOrders);
on(refs.filterStatus, 'change', loadOrders);

async function init() {
  await auth.ready;
  const u = auth.getUser();
  if (!u) {
    refs.notAdmin.hidden = false;
    refs.notAdmin.querySelector('strong').textContent = 'Faça login como administrador.';
    return;
  }
  const claims = await auth.getClaims().catch(() => null);
  if (!claims || claims.admin !== true) {
    refs.notAdmin.hidden = false;
    return;
  }
  refs.shell.hidden = false;
  await loadOrders();
}

window.addEventListener('auth:change', init);
init();
