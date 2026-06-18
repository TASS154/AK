/**
 * Formulário de contato.
 */

import { $, on, isEmail, isNonEmpty } from './utils.js';
import { api } from './api.js';
import { toast } from './toast.js';
import { getRecaptchaToken } from './recaptcha.js';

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
    const recaptchaToken = await getRecaptchaToken('contact_form');
    await api.submitContact({
      nome: refs.nome.value.trim(),
      email: refs.email.value.trim(),
      assunto: refs.assunto.value,
      mensagem: refs.msg.value.trim(),
      recaptchaToken,
    });
    toast.success('Mensagem enviada! Responderemos em até 24h.');
    refs.form.reset();
  } catch (err) {
    toast.error(err.message || 'Não foi possível enviar agora.');
  } finally {
    refs.btn.setAttribute('aria-busy', 'false');
    refs.btn.disabled = false;
  }
});
