/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * MOCK / DEMO — Checkout
 *
 * Esta página renderiza o carrinho, valida os dados do comprador
 * e dispara o fluxo de pagamento. Na versão de demonstração TODO
 * o pagamento é SIMULADO: o "QR Code" Pix gerado é puramente
 * visual (não é um EMV pagável), o cartão sempre é "aprovado"
 * sem comunicação com adquirente, e o pedido fica gravado apenas
 * em localStorage[demo.orders].
 *
 * Versão licenciada substitui as chamadas a api.createPix /
 * api.chargeCard / api.getStatus por integração real com um
 * gateway de pagamento + webhook server-side de confirmação.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

import { CONFIG } from './config.js';
import { api, ApiError } from './api.js';
import { toast } from './toast.js';
import { cart } from './cart.js';
import { auth } from './auth.js';
import {
  $, on,
  formatBRL, formatCountdown,
  isEmail, isNonEmpty,
  isCardNumber, isCardExpiry, isCardCVC,
  maskCardNumber, maskCardExpiry,
  copyText, storage,
} from './utils.js';

/* ---------- DOM refs ---------- */
const refs = {
  cartItems:   $('#cart-items'),
  subtotal:    $('#subtotal'),
  totalPrice:  $('#total-price'),

  form:        $('#buyer-form'),
  nome:        $('#nome'),
  email:       $('#email'),
  nomeErr:     $('#nome-err'),
  emailErr:    $('#email-err'),

  tabPix:      $('#tab-pix'),
  tabCard:     $('#tab-card'),

  pixArea:     $('#pix-area'),
  pixBtn:      $('#pix-btn'),
  pixQr:       $('#pix-qr'),
  pixCode:     $('#pix-code'),
  pixCopy:     $('#pix-copy'),
  pixCountdown:$('#pix-countdown'),

  cardArea:    $('#card-area'),
  cardForm:    $('#card-form'),
  cardNumber:  $('#card-number'),
  cardName:    $('#card-name'),
  cardExpiry:  $('#card-expiry'),
  cardCvc:     $('#card-cvc'),
  cardBtn:     $('#card-btn'),

  status:      $('#status-panel'),
  statusMsg:   $('#status-msg'),
  successAlert:$('#success-alert'),
};

/* ---------- Render carrinho ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function renderCart() {
  const items = cart.items();
  if (items.length === 0) {
    refs.cartItems.innerHTML = `
      <div class="empty">
        Seu carrinho está vazio.<br>
        <a href="./catalogo.html" class="text-gold">Ver catálogo →</a>
      </div>`;
    refs.subtotal.textContent = formatBRL(0);
    refs.totalPrice.textContent = formatBRL(0);
    setPayDisabled(true);
    return;
  }

  refs.cartItems.innerHTML = items.map((it) => `
    <div class="cart-line" data-id="${esc(it.id)}">
      <div class="thumb">
        <img src="${esc(it.image)}" alt="${esc(it.name)}" loading="lazy">
      </div>
      <div class="info">
        <span class="name" title="${esc(it.name)}">${esc(it.name)}</span>
        <div class="qty-line">
          <button type="button" data-step="-1" aria-label="Diminuir">−</button>
          <span>${it.qty}</span>
          <button type="button" data-step="1" aria-label="Aumentar">+</button>
          <span class="text-muted">×</span>
          <span>${formatBRL(it.price)}</span>
        </div>
        <button type="button" class="remove" data-remove>Remover</button>
      </div>
      <div class="price">${formatBRL(it.price * it.qty)}</div>
    </div>
  `).join('');

  const subtotal = cart.subtotal();
  refs.subtotal.textContent = formatBRL(subtotal);
  refs.totalPrice.textContent = formatBRL(subtotal);
  setPayDisabled(false);
}

function setPayDisabled(disabled) {
  refs.pixBtn.disabled = disabled;
  refs.cardBtn.disabled = disabled;
}

/* ---------- Validação ---------- */
function setError(input, errEl, msg) {
  input.setAttribute('aria-invalid', 'true');
  errEl.textContent = msg;
}
function clearError(input, errEl) {
  input.removeAttribute('aria-invalid');
  errEl.textContent = '';
}

function validateBuyer() {
  let ok = true;
  if (!isNonEmpty(refs.nome.value)) { setError(refs.nome, refs.nomeErr, 'Informe seu nome completo.'); ok = false; }
  else clearError(refs.nome, refs.nomeErr);
  if (!isEmail(refs.email.value))   { setError(refs.email, refs.emailErr, 'E-mail inválido.'); ok = false; }
  else clearError(refs.email, refs.emailErr);
  return ok;
}

function checkField(input, validator, msg) {
  const errEl = $(`#${input.id}-err`);
  if (!validator(input.value)) { setError(input, errEl, msg); return false; }
  clearError(input, errEl);
  return true;
}

/* ---------- Tabs ---------- */
function selectTab(which) {
  const isPix = which === 'pix';
  refs.tabPix.setAttribute('aria-selected', String(isPix));
  refs.tabCard.setAttribute('aria-selected', String(!isPix));
  refs.pixArea.classList.toggle('is-active', isPix);
  refs.cardArea.classList.toggle('is-active', !isPix);
  hideStatus();
}

/* ---------- Pix ---------- */
let countdownTimer = null;
let pollTimer = null;
let pollAttempts = 0;

async function startPix() {
  if (cart.count() === 0) { toast.error('Seu carrinho está vazio.'); return; }
  if (!validateBuyer()) return;

  persistBuyer();
  setBusy(refs.pixBtn, true);
  try {
    const data = await api.createPix({
      nome:  refs.nome.value.trim(),
      email: refs.email.value.trim(),
      valor: cart.subtotal(),
    });

    showPix(data);
    startCountdown(data.expires_in ?? CONFIG.PIX.expirationSeconds);
    startPolling(data.id);

    toast[data._mock ? 'info' : 'success'](
      data._mock
        ? 'Modo demonstração — sem gateway real.'
        : 'QR Code gerado. Escaneie no app do seu banco.'
    );
  } catch (err) {
    handleApiError(err, 'Não foi possível gerar o Pix.');
  } finally {
    setBusy(refs.pixBtn, false);
  }
}

function showPix(data) {
  refs.pixQr.innerHTML = `<img alt="QR Code Pix" src="${data.qr_code}">`;
  refs.pixCode.value = data.qr_code_text || '';
  refs.pixCode.parentElement.hidden = !data.qr_code_text;
  showStatus('Aguardando pagamento…');
}

function startCountdown(seconds) {
  stopCountdown();
  let remaining = Number(seconds) || CONFIG.PIX.expirationSeconds;
  const tick = () => {
    refs.pixCountdown.innerHTML = `Expira em <strong>${formatCountdown(remaining)}</strong>`;
    if (remaining <= 0) {
      stopCountdown();
      stopPolling();
      toast.error('O QR Code expirou. Gere um novo para continuar.');
      return;
    }
    remaining -= 1;
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}
function stopCountdown() { if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; } }

function startPolling(id) {
  stopPolling();
  pollAttempts = 0;
  pollTimer = setInterval(async () => {
    pollAttempts += 1;
    if (pollAttempts > CONFIG.PIX.maxPollAttempts) { stopPolling(); return; }
    try {
      const data = await api.getStatus(id);
      if (data?.status === 'PAID') {
        stopPolling(); stopCountdown(); onPaid();
      } else if (data?.status === 'CANCELED' || data?.status === 'EXPIRED') {
        stopPolling();
        toast.error('Pagamento cancelado ou expirado.');
      }
    } catch { /* keep polling */ }
  }, CONFIG.PIX.pollIntervalMs);
}
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

/* ---------- Cartão ---------- */
async function payCard(e) {
  e.preventDefault();
  if (cart.count() === 0) { toast.error('Seu carrinho está vazio.'); return; }
  if (!validateBuyer()) return;

  let ok = true;
  ok = checkField(refs.cardNumber, isCardNumber, 'Número de cartão inválido.') && ok;
  ok = checkField(refs.cardName,   isNonEmpty,   'Informe o nome impresso no cartão.') && ok;
  ok = checkField(refs.cardExpiry, isCardExpiry, 'Validade inválida (MM/AA).') && ok;
  ok = checkField(refs.cardCvc,    isCardCVC,    'CVC inválido.') && ok;
  if (!ok) return;

  persistBuyer();
  setBusy(refs.cardBtn, true);
  try {
    // PRODUÇÃO: tokenizar pelo SDK do gateway no browser e enviar só o token.
    const result = await api.chargeCard({
      nome:  refs.nome.value.trim(),
      email: refs.email.value.trim(),
      valor: cart.subtotal(),
      card_token: 'tok_demo',
    });

    if (result?.status === 'PAID') onPaid();
    else toast.error('Pagamento não aprovado. Tente outro cartão.');
  } catch (err) {
    handleApiError(err, 'Não foi possível processar o cartão.');
  } finally {
    setBusy(refs.cardBtn, false);
  }
}

/* ---------- UI helpers ---------- */
function setBusy(btn, busy) {
  btn.setAttribute('aria-busy', String(busy));
  btn.disabled = busy;
}
function showStatus(msg) { refs.status.classList.add('is-active'); refs.statusMsg.textContent = msg; }
function hideStatus()   { refs.status.classList.remove('is-active'); }

function onPaid() {
  refs.successAlert.hidden = false;
  refs.successAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast.success('Pagamento confirmado!');
  cart.clear();
}

function handleApiError(err, fallback) {
  console.error(err);
  toast.error(err instanceof ApiError ? (err.message || fallback) : fallback);
}

function persistBuyer() {
  storage.set('buyer', {
    nome: refs.nome.value.trim(),
    email: refs.email.value.trim(),
  });
}

/* ---------- Pré-preencher (auth + storage) ---------- */
async function hydrateBuyer() {
  await auth.ready;
  const u = auth.getUser();
  const saved = storage.get('buyer', {});
  refs.nome.value  = saved.nome  || u?.displayName || '';
  refs.email.value = saved.email || u?.email       || '';
}

/* ---------- Wire up ---------- */
function bind() {
  on(refs.tabPix,  'click', () => selectTab('pix'));
  on(refs.tabCard, 'click', () => selectTab('card'));

  on(refs.form, 'submit', (e) => e.preventDefault());
  on(refs.nome,  'blur', () => isNonEmpty(refs.nome.value) && clearError(refs.nome, refs.nomeErr));
  on(refs.email, 'blur', () => isEmail(refs.email.value)   && clearError(refs.email, refs.emailErr));

  on(refs.pixBtn, 'click', startPix);

  on(refs.pixCopy, 'click', async () => {
    const ok = await copyText(refs.pixCode.value);
    if (ok) {
      refs.pixCopy.classList.add('copied');
      refs.pixCopy.textContent = 'Copiado';
      toast.success('Código Pix copiado.');
      setTimeout(() => {
        refs.pixCopy.classList.remove('copied');
        refs.pixCopy.textContent = 'Copiar';
      }, 1800);
    } else {
      toast.error('Não foi possível copiar.');
    }
  });

  on(refs.cardNumber, 'input', () => { refs.cardNumber.value = maskCardNumber(refs.cardNumber.value); });
  on(refs.cardExpiry, 'input', () => { refs.cardExpiry.value = maskCardExpiry(refs.cardExpiry.value); });
  on(refs.cardForm,  'submit', payCard);

  // Event delegation no carrinho
  on(refs.cartItems, 'click', (e) => {
    const line = e.target.closest('.cart-line');
    if (!line) return;
    const id = line.dataset.id;
    if (e.target.matches('[data-remove]')) {
      cart.remove(id);
      return;
    }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step) {
      const it = cart.items().find((x) => x.id === id);
      if (it) cart.setQty(id, it.qty + Number(step));
    }
  });

  // Re-renderiza ao mudar
  window.addEventListener('cart:change', renderCart);
  window.addEventListener('beforeunload', () => { stopPolling(); stopCountdown(); });
}

/* ---------- Boot ---------- */
renderCart();
bind();
selectTab('pix');
hydrateBuyer();
