/**
 * Página de checkout — versão integrada com Mercado Pago.
 *
 * Fluxo:
 *   1. Carrega ID token (exige login). Se não logado, mostra alerta + redireciona.
 *   2. Renderiza carrinho (cart.js), valida dados de comprador + endereço.
 *   3. Atualiza frete dinamicamente conforme UF + subtotal.
 *   4. Pix:    POST /api/createPix  → salva orderId → watchOrder (real-time).
 *   5. Cartão: tokeniza com MP.js → POST /api/chargeCard → success/erro imediato.
 *   6. Quando status vira PAID, mostra confirmação e limpa o carrinho.
 */

import { CONFIG, calcShippingClient } from './config.js';
import { api, ApiError } from './api.js';
import { toast } from './toast.js';
import { cart } from './cart.js';
import { auth } from './auth.js';
import { trackEvent } from './analytics.js';
import {
  $, on,
  formatBRL, formatCountdown,
  isEmail, isNonEmpty, isCPF, isCEP, isPhoneBR,
  isCardNumber, isCardExpiry, isCardCVC,
  maskCardNumber, maskCardExpiry, maskCPF, maskCEP, maskPhoneBR,
  copyText, storage, sleep, debounce,
} from './utils.js';

/* ---------- DOM refs ---------- */
const refs = {
  cartItems:    $('#cart-items'),
  subtotal:     $('#subtotal'),
  shippingVal:  $('#shipping-value'),
  totalPrice:   $('#total-price'),

  authAlert:    $('#auth-required'),

  buyerForm:    $('#buyer-form'),
  nome:         $('#nome'), email: $('#email'),
  cpf:          $('#cpf'),  phone: $('#phone'),
  nomeErr:      $('#nome-err'),  emailErr: $('#email-err'),
  cpfErr:       $('#cpf-err'),   phoneErr: $('#phone-err'),

  shippingForm: $('#shipping-form'),
  cep:          $('#cep'),    cepErr:    $('#cep-err'),
  street:       $('#street'), streetErr: $('#street-err'),
  number:       $('#number'), numberErr: $('#number-err'),
  complement:   $('#complement'),
  neighborhood: $('#neighborhood'), neighborhoodErr: $('#neighborhood-err'),
  city:         $('#city'),   cityErr: $('#city-err'),
  uf:           $('#uf'),     ufErr:   $('#uf-err'),

  tabPix:       $('#tab-pix'), tabCard: $('#tab-card'),
  pixArea:      $('#pix-area'),
  pixBtn:       $('#pix-btn'),
  pixQr:        $('#pix-qr'),
  pixCode:      $('#pix-code'),
  pixCopy:      $('#pix-copy'),
  pixCountdown: $('#pix-countdown'),

  cardArea:     $('#card-area'),
  cardForm:     $('#card-form'),
  cardNumber:   $('#card-number'),
  cardName:     $('#card-name'),
  cardExpiry:   $('#card-expiry'),
  cardCvc:      $('#card-cvc'),
  cardInstall:  $('#card-installments'),
  cardBtn:      $('#card-btn'),

  status:       $('#status-panel'),
  statusMsg:    $('#status-msg'),
  successAlert: $('#success-alert'),
};

/* ---------- Estado ---------- */
let mpClient = null;          // instância MP.js
let currentOrderId = null;
let unwatchOrder = null;      // unsubscribe do onSnapshot
let countdownTimer = null;

/* ---------- Render carrinho ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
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
  } else {
    refs.cartItems.innerHTML = items.map((it) => `
      <div class="cart-line" data-id="${esc(it.id)}">
        <div class="thumb"><img src="${esc(it.image)}" alt="${esc(it.name)}" loading="lazy"></div>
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
  }
  updateTotals();
}

function updateTotals() {
  const subtotal = cart.subtotal();
  refs.subtotal.textContent = formatBRL(subtotal);
  const ufVal = refs.uf.value.trim().toUpperCase();
  if (cart.count() === 0) {
    refs.shippingVal.textContent = 'A calcular';
    refs.totalPrice.textContent = formatBRL(0);
    setPayDisabled(true);
    return;
  }
  if (!ufVal) {
    refs.shippingVal.textContent = 'Informe o CEP';
    refs.totalPrice.textContent = formatBRL(subtotal);
  } else {
    const shipping = calcShippingClient(ufVal, subtotal);
    refs.shippingVal.textContent = shipping === 0 ? 'Grátis' : formatBRL(shipping);
    refs.totalPrice.textContent = formatBRL(subtotal + shipping);
  }
  setPayDisabled(!auth.getUser());
}

function setPayDisabled(disabled) {
  refs.pixBtn.disabled = disabled;
  refs.cardBtn.disabled = disabled;
}

/* ---------- Validação ---------- */
function setError(input, errEl, msg) { input.setAttribute('aria-invalid','true'); errEl.textContent = msg; }
function clearError(input, errEl)    { input.removeAttribute('aria-invalid'); errEl.textContent = ''; }

function validateBuyer() {
  let ok = true;
  ok = check(refs.nome,  refs.nomeErr,  isNonEmpty,  'Informe seu nome completo.') && ok;
  ok = check(refs.email, refs.emailErr, isEmail,     'E-mail inválido.') && ok;
  ok = check(refs.cpf,   refs.cpfErr,   isCPF,       'CPF inválido.') && ok;
  if (refs.phone.value) ok = check(refs.phone, refs.phoneErr, isPhoneBR, 'Telefone inválido.') && ok;
  return ok;
}

function validateShipping() {
  let ok = true;
  ok = check(refs.cep,          refs.cepErr,          isCEP,      'CEP inválido (8 dígitos).') && ok;
  ok = check(refs.street,       refs.streetErr,       isNonEmpty, 'Informe a rua.') && ok;
  ok = check(refs.number,       refs.numberErr,       (v)=>String(v||'').trim().length>0, 'Informe o número.') && ok;
  ok = check(refs.neighborhood, refs.neighborhoodErr, isNonEmpty, 'Informe o bairro.') && ok;
  ok = check(refs.city,         refs.cityErr,         isNonEmpty, 'Informe a cidade.') && ok;
  ok = check(refs.uf,           refs.ufErr,           (v)=>/^[A-Z]{2}$/.test(String(v||'').trim().toUpperCase()), 'UF inválida.') && ok;
  return ok;
}

function check(input, errEl, validator, msg) {
  if (!validator(input.value)) { setError(input, errEl, msg); return false; }
  clearError(input, errEl);
  return true;
}

/* ---------- ViaCEP ---------- */
async function lookupCEP() {
  const cep = String(refs.cep.value || '').replace(/\D/g, '');
  if (cep.length !== 8) return;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const d = await r.json();
    if (d.erro) { toast.error('CEP não encontrado.'); return; }
    refs.street.value       = refs.street.value       || d.logradouro || '';
    refs.neighborhood.value = refs.neighborhood.value || d.bairro     || '';
    refs.city.value         = refs.city.value         || d.localidade || '';
    refs.uf.value           = refs.uf.value           || (d.uf || '').toUpperCase();
    updateTotals();
    if (refs.number) refs.number.focus();
  } catch {
    /* falha silenciosa — usuário pode preencher manualmente */
  }
}

/* ---------- Tabs ---------- */
function selectTab(which) {
  const isPix = which === 'pix';
  refs.tabPix.setAttribute('aria-selected',  String(isPix));
  refs.tabCard.setAttribute('aria-selected', String(!isPix));
  refs.pixArea.classList.toggle('is-active', isPix);
  refs.cardArea.classList.toggle('is-active', !isPix);
  hideStatus();
}

/* ---------- Pagamento: dados comuns ---------- */
function buyerPayload() {
  return {
    name:  refs.nome.value.trim(),
    email: refs.email.value.trim(),
    cpf:   refs.cpf.value.replace(/\D/g, ''),
    phone: refs.phone.value.replace(/\D/g, ''),
  };
}
function shippingPayload() {
  return {
    cep:          refs.cep.value.replace(/\D/g, ''),
    street:       refs.street.value.trim(),
    number:       refs.number.value.trim(),
    complement:   refs.complement.value.trim(),
    neighborhood: refs.neighborhood.value.trim(),
    city:         refs.city.value.trim(),
    uf:           refs.uf.value.trim().toUpperCase(),
  };
}
function itemsPayload() {
  return cart.items().map((it) => ({ id: it.id, qty: it.qty }));
}

/* ---------- Pix ---------- */
async function startPix() {
  if (cart.count() === 0) { toast.error('Seu carrinho está vazio.'); return; }
  if (!auth.getUser())     { redirectToLogin(); return; }
  if (!validateBuyer() | !validateShipping()) return;

  persistBuyer();
  setBusy(refs.pixBtn, true);
  try {
    const data = await api.createPix({
      items: itemsPayload(),
      buyer: buyerPayload(),
      shipping: shippingPayload(),
    });
    currentOrderId = data.orderId;
    showPix(data);
    startCountdown(900);     // Pix MP expira em 15 min por padrão
    watchOrder(data.orderId);
    toast.success('QR Code gerado. Escaneie no app do seu banco.');
  } catch (err) {
    handleApiError(err, 'Não foi possível gerar o Pix.');
  } finally {
    setBusy(refs.pixBtn, false);
  }
}

function showPix(data) {
  if (data.qr_code_base64) {
    refs.pixQr.innerHTML = `<img alt="QR Code Pix" src="data:image/png;base64,${data.qr_code_base64}">`;
  } else if (data.qr_code_text) {
    refs.pixQr.innerHTML = `<small class="text-muted">QR indisponível — use o código copia-e-cola abaixo.</small>`;
  }
  refs.pixCode.value = data.qr_code_text || '';
  refs.pixCode.parentElement.hidden = !data.qr_code_text;
  showStatus('Aguardando pagamento…');
}

function startCountdown(seconds) {
  stopCountdown();
  let remaining = Number(seconds) || 900;
  const tick = () => {
    refs.pixCountdown.innerHTML = `Expira em <strong>${formatCountdown(remaining)}</strong>`;
    if (remaining <= 0) {
      stopCountdown();
      stopWatch();
      toast.error('O QR Code expirou. Gere um novo para continuar.');
      return;
    }
    remaining -= 1;
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}
function stopCountdown() { if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; } }

/* ---------- Watch order (real-time via Firestore) ---------- */
function watchOrder(orderId) {
  stopWatch();
  unwatchOrder = api.watchOrder(orderId, (order) => {
    if (!order) return;
    if (order.status === 'PAID') {
      stopCountdown();
      stopWatch();
      onPaid();
    } else if (['REJECTED','CANCELED','EXPIRED'].includes(order.status)) {
      stopWatch();
      toast.error('Pagamento ' + order.status.toLowerCase() + '.');
    }
  });
}
function stopWatch() { if (unwatchOrder) { unwatchOrder(); unwatchOrder = null; } }

/* ---------- Cartão (MP.js tokenization) ---------- */
async function ensureMpClient() {
  if (mpClient) return mpClient;
  const cfg = await api.publicConfig();
  if (!cfg?.mp_public_key) {
    throw new ApiError('Pagamento por cartão indisponível neste ambiente.', { code: 'NO_MP_KEY' });
  }
  if (!window.MercadoPago) throw new ApiError('SDK do Mercado Pago não carregou.', { code: 'NO_MP_SDK' });
  mpClient = new window.MercadoPago(cfg.mp_public_key, { locale: 'pt-BR' });
  return mpClient;
}

async function payCard(e) {
  e.preventDefault();
  if (cart.count() === 0) { toast.error('Seu carrinho está vazio.'); return; }
  if (!auth.getUser())     { redirectToLogin(); return; }
  if (!validateBuyer() | !validateShipping()) return;

  let ok = true;
  ok = check(refs.cardNumber, $('#card-number-err'), isCardNumber, 'Número de cartão inválido.') && ok;
  ok = check(refs.cardName,   $('#card-name-err'),   isNonEmpty,   'Informe o nome impresso no cartão.') && ok;
  ok = check(refs.cardExpiry, $('#card-expiry-err'), isCardExpiry, 'Validade inválida (MM/AA).') && ok;
  ok = check(refs.cardCvc,    $('#card-cvc-err'),    isCardCVC,    'CVC inválido.') && ok;
  if (!ok) return;

  persistBuyer();
  setBusy(refs.cardBtn, true);
  try {
    const mp = await ensureMpClient();
    const [mm, yy] = refs.cardExpiry.value.split('/');
    const tokenResp = await mp.createCardToken({
      cardNumber:      refs.cardNumber.value.replace(/\D/g, ''),
      cardholderName:  refs.cardName.value.trim(),
      cardExpirationMonth: mm,
      cardExpirationYear:  '20' + yy,
      securityCode:    refs.cardCvc.value.trim(),
      identificationType:   'CPF',
      identificationNumber: refs.cpf.value.replace(/\D/g, ''),
    });
    if (!tokenResp?.id) throw new ApiError('Falha ao tokenizar cartão.', { code: 'TOKEN_FAIL' });

    const paymentMethod = await mp.getPaymentMethods({ bin: refs.cardNumber.value.replace(/\D/g,'').slice(0, 8) });
    const pmId    = paymentMethod?.results?.[0]?.id   || 'visa';
    const issuer  = paymentMethod?.results?.[0]?.issuer?.id;

    const result = await api.chargeCard({
      items:    itemsPayload(),
      buyer:    buyerPayload(),
      shipping: shippingPayload(),
      card: {
        token:           tokenResp.id,
        paymentMethodId: pmId,
        issuerId:        issuer,
        installments:    Number(refs.cardInstall.value) || 1,
        holderName:      refs.cardName.value.trim(),
        holderDocument:  refs.cpf.value.replace(/\D/g, ''),
      },
    });

    currentOrderId = result.orderId;
    if (result.status === 'PAID')         onPaid();
    else if (result.status === 'REJECTED') toast.error('Pagamento recusado: ' + (result.statusDetail || 'tente outro cartão.'));
    else { showStatus('Processando pagamento…'); watchOrder(result.orderId); }
  } catch (err) {
    handleApiError(err, 'Não foi possível processar o cartão.');
  } finally {
    setBusy(refs.cardBtn, false);
  }
}

/* ---------- UI helpers ---------- */
function setBusy(btn, busy) { btn.setAttribute('aria-busy', String(busy)); btn.disabled = busy; }
function showStatus(msg) { refs.status.classList.add('is-active');    refs.statusMsg.textContent = msg; }
function hideStatus()    { refs.status.classList.remove('is-active'); }

function onPaid() {
  refs.successAlert.hidden = false;
  refs.successAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast.success('Pagamento confirmado!');
  try {
    trackEvent('purchase', {
      transaction_id: currentOrderId,
      value: cart.subtotal(),
      currency: 'BRL',
      items: cart.items().map((it) => ({
        item_id: it.id, item_name: it.name, price: it.price, quantity: it.qty,
      })),
    });
  } catch (_) { /* não bloqueia */ }
  cart.clear();
}

function handleApiError(err, fallback) {
  console.error(err);
  if (err?.status === 401) { redirectToLogin(); return; }
  toast.error(err instanceof ApiError ? (err.message || fallback) : fallback);
}

function persistBuyer() {
  storage.set('buyer', {
    ...buyerPayload(),
    shipping: shippingPayload(),
  });
}

function redirectToLogin() {
  toast.info('Faça login para finalizar a compra.');
  setTimeout(() => { location.href = './login.html?next=/checkout.html'; }, 800);
}

/* ---------- Pré-preencher ---------- */
async function hydrate() {
  await auth.ready;
  const u = auth.getUser();
  if (!u) {
    refs.authAlert.hidden = false;
    setPayDisabled(true);
  } else {
    refs.authAlert.hidden = true;
  }
  const saved = storage.get('buyer', {});
  refs.nome.value  = saved.name  || u?.displayName || '';
  refs.email.value = saved.email || u?.email       || '';
  refs.cpf.value   = saved.cpf   ? maskCPF(saved.cpf) : '';
  refs.phone.value = saved.phone ? maskPhoneBR(saved.phone) : '';
  const s = saved.shipping || {};
  refs.cep.value          = s.cep ? maskCEP(s.cep) : '';
  refs.street.value       = s.street       || '';
  refs.number.value       = s.number       || '';
  refs.complement.value   = s.complement   || '';
  refs.neighborhood.value = s.neighborhood || '';
  refs.city.value         = s.city         || '';
  refs.uf.value           = s.uf           || '';
  updateTotals();
}

/* ---------- Wire up ---------- */
function bind() {
  on(refs.tabPix,  'click', () => selectTab('pix'));
  on(refs.tabCard, 'click', () => selectTab('card'));

  on(refs.buyerForm,    'submit', (e) => e.preventDefault());
  on(refs.shippingForm, 'submit', (e) => e.preventDefault());

  // Máscaras
  on(refs.cpf,    'input', () => { refs.cpf.value = maskCPF(refs.cpf.value); });
  on(refs.phone,  'input', () => { refs.phone.value = maskPhoneBR(refs.phone.value); });
  on(refs.cep,    'input', () => { refs.cep.value = maskCEP(refs.cep.value); });
  on(refs.cep,    'blur',  debounce(lookupCEP, 50));
  on(refs.uf,     'input', () => { refs.uf.value = refs.uf.value.toUpperCase().replace(/[^A-Z]/g, ''); updateTotals(); });
  on(refs.cardNumber, 'input', () => { refs.cardNumber.value = maskCardNumber(refs.cardNumber.value); });
  on(refs.cardExpiry, 'input', () => { refs.cardExpiry.value = maskCardExpiry(refs.cardExpiry.value); });

  on(refs.pixBtn, 'click', startPix);
  on(refs.pixCopy, 'click', async () => {
    const ok = await copyText(refs.pixCode.value);
    if (ok) {
      refs.pixCopy.classList.add('copied');
      refs.pixCopy.textContent = 'Copiado';
      toast.success('Código Pix copiado.');
      setTimeout(() => { refs.pixCopy.classList.remove('copied'); refs.pixCopy.textContent = 'Copiar'; }, 1800);
    } else toast.error('Não foi possível copiar.');
  });
  on(refs.cardForm, 'submit', payCard);

  // Carrinho: quantidade / remoção
  on(refs.cartItems, 'click', (e) => {
    const line = e.target.closest('.cart-line');
    if (!line) return;
    const id = line.dataset.id;
    if (e.target.matches('[data-remove]')) { cart.remove(id); return; }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step) {
      const it = cart.items().find((x) => x.id === id);
      if (it) cart.setQty(id, it.qty + Number(step));
    }
  });

  window.addEventListener('cart:change', renderCart);
  window.addEventListener('auth:change', () => { setPayDisabled(!auth.getUser() || cart.count()===0); refs.authAlert.hidden = !!auth.getUser(); });
  window.addEventListener('beforeunload', () => { stopWatch(); stopCountdown(); });
}

/* ---------- Boot ---------- */
renderCart();
bind();
selectTab('pix');
hydrate();
