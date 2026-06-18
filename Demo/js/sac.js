/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Página SAC
 *
 * Abertura e consulta de chamados delegam a api.createTicket /
 * api.getTicket, que nesta versão gravam apenas em
 * localStorage[demo.tickets]. Protocolos têm o formato
 * AK-DEMO-XXXXXX e são consultáveis APENAS no mesmo navegador.
 * Versão licenciada persiste em banco e habilita atendimento.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { $, on, isEmail } from './utils.js';
import { api } from './api.js';
import { toast } from './toast.js';

const f = {
  form: $('#ticket-form'),
  email: $('#t-email'),
  emailErr: $('#t-email-err'),
  categoria: $('#t-categoria'),
  pedido: $('#t-pedido'),
  descricao: $('#t-descricao'),
  descricaoErr: $('#t-descricao-err'),
  btn: $('#t-btn'),
  result: $('#ticket-result'),
  resultId: $('#ticket-id'),
};

const l = {
  form: $('#lookup-form'),
  id: $('#lookup-id'),
  btn: $('#lookup-btn'),
  result: $('#lookup-result'),
};

function setErr(input, errEl, msg) { input.setAttribute('aria-invalid','true'); errEl.textContent = msg; }
function clearErr(input, errEl)    { input.removeAttribute('aria-invalid'); errEl.textContent = ''; }

on(f.form, 'submit', async (e) => {
  e.preventDefault();
  let ok = true;
  if (!isEmail(f.email.value))        { setErr(f.email, f.emailErr, 'E-mail inválido.'); ok = false; } else clearErr(f.email, f.emailErr);
  if ((f.descricao.value || '').trim().length < 10) { setErr(f.descricao, f.descricaoErr, 'Mínimo 10 caracteres.'); ok = false; } else clearErr(f.descricao, f.descricaoErr);
  if (!ok) return;

  f.btn.setAttribute('aria-busy', 'true');
  f.btn.disabled = true;
  try {
    const res = await api.createTicket({
      email: f.email.value.trim(),
      categoria: f.categoria.value,
      pedido: f.pedido.value.trim(),
      descricao: f.descricao.value.trim(),
    });
    const ticket = res.ticket || res;
    f.resultId.textContent = ticket.id;
    f.result.hidden = false;
    toast.success('Chamado aberto com sucesso!');
    f.form.reset();
  } catch (err) {
    toast.error(err.message || 'Não foi possível abrir o chamado.');
  } finally {
    f.btn.setAttribute('aria-busy', 'false');
    f.btn.disabled = false;
  }
});

function renderTicket(t) {
  const respostas = (t.respostas || []).length
    ? `<ul style="margin-top:var(--sp-3)">${t.respostas.map((r) => `<li>${r}</li>`).join('')}</ul>`
    : '<p class="text-muted" style="font-size:.9rem; margin-top:var(--sp-3)">Sem respostas ainda.</p>';

  return `
    <div class="alert info">
      <div>
        <strong>${t.id}</strong> · status <span class="badge ${t.status === 'ABERTO' ? 'warning' : 'success'}">${t.status}</span>
        <p style="margin-top:6px">${(t.descricao || '').replace(/</g, '&lt;')}</p>
        ${respostas}
      </div>
    </div>
  `;
}

on(l.form, 'submit', async (e) => {
  e.preventDefault();
  const id = (l.id.value || '').trim().toUpperCase();
  if (!id) return;
  l.btn.disabled = true;
  l.result.innerHTML = '<p class="text-muted">Consultando...</p>';
  try {
    const t = await api.getTicket(id);
    l.result.innerHTML = renderTicket(t);
  } catch (err) {
    l.result.innerHTML = `<div class="alert danger">${err.message || 'Chamado não encontrado.'}</div>`;
  } finally {
    l.btn.disabled = false;
  }
});
