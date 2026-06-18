/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Formulário de contato
 *
 * O envio chama api.submitContact que, nesta versão, apenas
 * grava em localStorage[demo.contacts]. Nenhum e-mail é
 * enviado, nenhum CRM é notificado. Versão licenciada persiste
 * em banco e dispara webhook/e-mail.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { $, on, isEmail, isNonEmpty } from './utils.js';
import { api } from './api.js';
import { toast } from './toast.js';

const refs = {
  form:    $('#contact-form'),
  nome:    $('#ct-nome'),
  email:   $('#ct-email'),
  assunto: $('#ct-assunto'),
  msg:     $('#ct-mensagem'),
  btn:     $('#ct-btn'),
  nomeErr: $('#ct-nome-err'),
  emailErr:$('#ct-email-err'),
  msgErr:  $('#ct-mensagem-err'),
};

function setErr(input, errEl, msg) { input.setAttribute('aria-invalid','true'); errEl.textContent = msg; }
function clearErr(input, errEl)    { input.removeAttribute('aria-invalid'); errEl.textContent = ''; }

on(refs.form, 'submit', async (e) => {
  e.preventDefault();
  let ok = true;
  if (!isNonEmpty(refs.nome.value))   { setErr(refs.nome, refs.nomeErr, 'Informe seu nome.'); ok = false; } else clearErr(refs.nome, refs.nomeErr);
  if (!isEmail(refs.email.value))     { setErr(refs.email, refs.emailErr, 'E-mail inválido.'); ok = false; } else clearErr(refs.email, refs.emailErr);
  if ((refs.msg.value || '').trim().length < 10) { setErr(refs.msg, refs.msgErr, 'Conte um pouco mais (mín. 10 caracteres).'); ok = false; } else clearErr(refs.msg, refs.msgErr);
  if (!ok) return;

  refs.btn.setAttribute('aria-busy', 'true');
  refs.btn.disabled = true;
  try {
    const res = await api.submitContact({
      nome: refs.nome.value.trim(),
      email: refs.email.value.trim(),
      assunto: refs.assunto.value,
      mensagem: refs.msg.value.trim(),
    });
    toast.success(res._mock
      ? 'Mensagem registrada localmente (modo demo).'
      : 'Mensagem enviada! Responderemos em até 24h.');
    refs.form.reset();
  } catch (err) {
    toast.error(err.message || 'Não foi possível enviar agora.');
  } finally {
    refs.btn.setAttribute('aria-busy', 'false');
    refs.btn.disabled = false;
  }
});
