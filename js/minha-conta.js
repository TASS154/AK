/**
 * Página Minha Conta:
 *   • Mostra perfil, status de verificação de e-mail.
 *   • Atualiza nome, troca senha (reautenticação obrigatória).
 *   • Lista os pedidos do usuário direto do Firestore (`orders` where uid==me).
 *   • Botão de excluir conta — chama /api/deleteAccount (LGPD).
 */

import { $, on, isNonEmpty, formatBRL } from './utils.js';
import { auth } from './auth.js';
import { api, ApiError } from './api.js';
import { toast } from './toast.js';

const refs = {
  notLogged:   $('#not-logged'),
  grid:        $('#account-grid'),
  meName:      $('#me-name'),
  meEmail:     $('#me-email'),
  meVerified:  $('#me-verified'),

  resendVer:   $('#resend-verification'),
  logoutBtn:   $('#logout-account'),

  nameForm:    $('#name-form'),
  newName:     $('#new-name'),
  saveName:    $('#save-name'),

  pwForm:      $('#pw-form'),
  curPw:       $('#cur-pw'),
  newPw:       $('#new-pw'),
  savePw:      $('#save-pw'),

  deleteBtn:   $('#delete-account'),
  ordersList:  $('#orders-list'),
};

function setBusy(btn, busy) {
  if (!btn) return;
  btn.setAttribute('aria-busy', String(busy));
  btn.disabled = busy;
}

function fmtDate(v) {
  if (!v) return '—';
  const d = v.toDate ? v.toDate() : (v.seconds ? new Date(v.seconds * 1000) : new Date(v));
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}

const STATUS_LABELS = {
  PENDING_PAYMENT: { label: 'Aguardando pagamento', cls: 'warning' },
  PAID:            { label: 'Pago',                 cls: 'success' },
  SHIPPED:         { label: 'Enviado',              cls: 'info' },
  DELIVERED:       { label: 'Entregue',             cls: 'success' },
  CANCELED:        { label: 'Cancelado',            cls: 'danger' },
  REJECTED:        { label: 'Recusado',             cls: 'danger' },
  REFUNDED:        { label: 'Estornado',            cls: 'warning' },
};

function renderOrders(orders) {
  if (!orders.length) {
    refs.ordersList.innerHTML = `
      <div class="empty">
        Você ainda não fez pedidos.<br>
        <a href="./catalogo.html" class="text-gold">Ver catálogo →</a>
      </div>`;
    return;
  }
  refs.ordersList.innerHTML = orders.map((o) => {
    const st = STATUS_LABELS[o.status] || { label: o.status, cls: '' };
    const items = (o.items || []).map((it) =>
      `<li>${it.qty}× ${it.name} <span class="text-muted">(${formatBRL(it.unitPrice)})</span></li>`
    ).join('');
    return `
      <article class="order-item">
        <header class="order-head">
          <div>
            <strong>Pedido</strong>
            <code class="inline">${o.id}</code>
            <span class="text-muted"> · ${fmtDate(o.createdAt)}</span>
          </div>
          <span class="badge ${st.cls}">${st.label}</span>
        </header>
        <ul class="order-lines">${items}</ul>
        <footer class="order-foot">
          <span class="text-muted">${o.method === 'pix' ? 'Pix' : 'Cartão'}</span>
          <strong>${formatBRL(o.total)}</strong>
        </footer>
      </article>
    `;
  }).join('');
}

async function loadOrders() {
  refs.ordersList.innerHTML = '<div class="text-muted">Carregando…</div>';
  try {
    const orders = await api.listMyOrders({ max: 50 });
    renderOrders(orders);
  } catch (err) {
    console.warn(err);
    refs.ordersList.innerHTML = `<div class="alert danger">${err.message || 'Falha ao carregar pedidos.'}</div>`;
  }
}

async function refreshProfile() {
  const u = auth.getUser();
  if (!u) return;
  refs.meName.textContent  = u.displayName || '—';
  refs.meEmail.textContent = u.email       || '—';
  const claims = await auth.getClaims().catch(() => null);
  const verified = !!(claims && claims.email_verified);
  refs.meVerified.textContent = verified ? 'verificado' : 'pendente';
  refs.meVerified.className   = 'badge ' + (verified ? 'success' : 'warning');
  refs.resendVer.hidden = verified;
  refs.newName.value = u.displayName || '';
}

async function init() {
  await auth.ready;
  const u = auth.getUser();
  if (!u) {
    refs.notLogged.hidden = false;
    refs.grid.hidden = true;
    return;
  }
  refs.notLogged.hidden = true;
  refs.grid.hidden = false;
  await refreshProfile();
  await loadOrders();
}

/* ---------- Handlers ---------- */

on(refs.logoutBtn, 'click', async () => {
  try {
    await auth.signOut();
    toast.info('Você saiu da conta.');
    setTimeout(() => location.href = './index.html', 400);
  } catch (err) { toast.error(err.message || 'Falha ao sair.'); }
});

on(refs.resendVer, 'click', async () => {
  setBusy(refs.resendVer, true);
  try {
    await auth.resendVerification();
    toast.success('E-mail de verificação enviado.');
  } catch (err) {
    toast.error(err.message || 'Não foi possível enviar.');
  } finally { setBusy(refs.resendVer, false); }
});

on(refs.nameForm, 'submit', async (e) => {
  e.preventDefault();
  if (!isNonEmpty(refs.newName.value)) { toast.error('Nome inválido.'); return; }
  setBusy(refs.saveName, true);
  try {
    await auth.updateName(refs.newName.value.trim());
    toast.success('Nome atualizado.');
    refreshProfile();
  } catch (err) { toast.error(err.message || 'Falha ao atualizar.'); }
  finally { setBusy(refs.saveName, false); }
});

on(refs.pwForm, 'submit', async (e) => {
  e.preventDefault();
  if ((refs.newPw.value || '').length < 6) { toast.error('Nova senha muito curta.'); return; }
  setBusy(refs.savePw, true);
  try {
    await auth.changePassword({
      currentPassword: refs.curPw.value,
      newPassword:     refs.newPw.value,
    });
    refs.curPw.value = ''; refs.newPw.value = '';
    toast.success('Senha alterada com sucesso.');
  } catch (err) { toast.error(err.message || 'Falha ao trocar senha.'); }
  finally { setBusy(refs.savePw, false); }
});

on(refs.deleteBtn, 'click', async () => {
  const confirmed = confirm(
    'Tem certeza que deseja excluir sua conta?\n\n' +
    'Esta ação é DEFINITIVA. Seus dados pessoais serão removidos e ' +
    'seus pedidos passados serão anonimizados.'
  );
  if (!confirmed) return;
  setBusy(refs.deleteBtn, true);
  try {
    const token = await auth.getIdToken();
    if (!token) throw new ApiError('Faça login.', { status: 401 });
    const resp = await fetch('/api/deleteAccount', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data?.ok === false) throw new Error(data?.error || 'Falha ao excluir.');
    toast.success('Conta excluída. Você será redirecionado.');
    await auth.signOut().catch(() => {});
    setTimeout(() => location.href = './index.html', 800);
  } catch (err) { toast.error(err.message || 'Falha ao excluir.'); }
  finally { setBusy(refs.deleteBtn, false); }
});

window.addEventListener('auth:change', init);
init();
