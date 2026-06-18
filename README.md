# AK Reis Prime — MVP Comercial

E-commerce premium em arquitetura híbrida: **frontend estático (Vercel) + Vercel Serverless Functions + Firebase (Auth/Firestore) + Mercado Pago + Resend**.

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | HTML5 + CSS (design tokens) + ES Modules — zero build step |
| Auth | Firebase Authentication (Email/senha + verificação + reset) |
| Banco | Firestore (orders, users, contacts, tickets) |
| Backend | Vercel Functions (Node 20 ESM, em `api/`) |
| Pagamento | Mercado Pago (Pix + cartão via MP.js) |
| E-mail | Resend (transacional) |
| Anti-spam | reCAPTCHA v3 server-side |
| Analytics | GA4 com Consent Mode v2 |

## Estrutura

```
.
├── index.html, catalogo.html, produto.html, checkout.html,
│   login.html, minha-conta.html, admin.html,
│   sobre.html, contato.html, sac.html, guia.html,
│   privacidade.html, termos.html, 404.html
├── sitemap.xml, robots.txt
├── vercel.json                  Headers, cache, cleanUrls
├── firestore.rules              Regras de segurança do Firestore
├── package.json                 Dependências das Functions
├── .env.example                 Modelo de variáveis de ambiente
│
├── data/products.json           Catálogo (12 itens)
├── partials/                    header, footer (carregados dinamicamente)
├── css/                         base, components, checkout, landing, etc.
│
├── js/                          Frontend (ES Modules)
│   ├── firebase.js, config.js, utils.js
│   ├── auth.js, api.js          Camada de auth/API client-side
│   ├── recaptcha.js, analytics.js, cookies.js
│   ├── partials.js, toast.js, cart.js, product-card.js
│   └── landing.js, catalog.js, product.js, checkout.js,
│       login.js, contato.js, sac.js, minha-conta.js, admin.js
│
├── api/                         Vercel Functions
│   ├── _lib/                    admin, auth, http, mp, mailer, orders, recaptcha
│   │   └── _templates/          welcome, order-created, order-paid
│   ├── createPix.js, chargeCard.js, webhook.js
│   ├── submitContact.js, createTicket.js, getTicket.js
│   ├── onSignup.js, deleteAccount.js, publicConfig.js
│   └── admin/updateOrder.js
│
└── scripts/grant-admin.js       Setar claim admin em um usuário
```

## Setup do zero (passo a passo)

### 1) Firebase

1. Crie um projeto em <https://console.firebase.google.com>.
2. **Authentication** → habilite "E-mail/senha".
3. **Firestore Database** → criar banco em modo de produção.
4. Em **Authentication → Settings → Authorized domains**, adicione seu domínio Vercel.
5. Em **⚙️ Configurações do projeto**:
   - Aba **Apps web**: pegue a config (apiKey, authDomain, etc.) e cole em `js/firebase.js`.
   - Aba **Contas de serviço**: clique em "Gerar nova chave privada" — vai baixar um JSON.
6. Cole as regras do arquivo `firestore.rules` em **Firestore → Regras**.

### 2) Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha. **Nunca commite o `.env.local`.**

| Variável | Onde pegar |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | JSON da conta de serviço (em base64 ou texto) |
| `MP_ACCESS_TOKEN` | <https://www.mercadopago.com.br/developers/panel> → "Credentials" |
| `MP_PUBLIC_KEY` | Mesma página, "Public Key" |
| `MP_WEBHOOK_SECRET` | Você define + cadastra no painel do MP em "Webhooks" |
| `RESEND_API_KEY` | <https://resend.com/api-keys> |
| `MAIL_FROM` | Ex.: `"AK Reis Prime <contato@seu-dominio.com>"` (verifique o domínio no Resend) |
| `RECAPTCHA_SITE_KEY` / `RECAPTCHA_SECRET` | <https://www.google.com/recaptcha/admin> (v3) |
| `SITE_URL` | URL pública (ex.: `https://akreis-prime.vercel.app`) |
| `GA4_MEASUREMENT_ID` | (opcional) GA4 Measurement ID |

No Vercel, configure as MESMAS variáveis em **Project Settings → Environment Variables** para Production e Preview.

### 3) Instalar dependências (para rodar as Functions)

```powershell
npm install
```

### 4) Rodar localmente (com as Functions)

```powershell
npm i -g vercel
vercel link    # da primeira vez
vercel dev
```

Abre em <http://localhost:3000>. Tanto o site estático quanto `/api/*` ficam funcionando juntos.

> Quer rodar SEM as Functions (só o frontend)? `python -m http.server 5500` no diretório raiz funciona para tudo que não depende do backend (catálogo, navegação, carrinho).

### 5) Configurar webhook do Mercado Pago

1. No painel do MP → **Suas integrações → Webhooks**.
2. URL: `https://SEU-DOMINIO/api/webhook`
3. Eventos: marque "Pagamentos" → "Atualização".
4. Em **Configurar assinatura secreta**, cole o mesmo valor da env `MP_WEBHOOK_SECRET`.

### 6) Promover um admin

```powershell
node --env-file=.env.local scripts/grant-admin.js seu@email.com
```

O usuário precisa fazer logout/login depois (o script revoga os tokens automaticamente).

Depois disso, acesse `https://SEU-DOMINIO/admin` para gerenciar pedidos.

## Deploy

```powershell
vercel --prod
```

Pós-deploy, confirme:
- Domínio em **Firebase Console → Auth → Authorized domains**.
- Webhook do MP apontando para `https://DOMINIO/api/webhook`.
- Domínio do remetente verificado no Resend (SPF/DKIM).

## Fluxo de pedido (visão geral)

```
[Cliente] preenche checkout (login obrigatório)
   │
   ├── Pix:    POST /api/createPix    → MP cria QR + order PENDING_PAYMENT
   │            └── Webhook MP → /api/webhook → order PAID + e-mail
   │
   └── Cartão: tokeniza com MP.js no browser
                POST /api/chargeCard   → MP cobra → order PAID/REJECTED
                └── (se PAID) e-mail enviado imediatamente

[Admin] /admin → lista pedidos → muda status (SHIPPED/DELIVERED/CANCELED)
                POST /api/admin/updateOrder
```

## O que NÃO está no MVP (por enquanto)

- NFe (emissor externo só quando volume justificar)
- Frete dinâmico via API dos Correios / Melhor Envio (tabela fixa por região)
- Reviews / wishlist / cupons
- App mobile / PWA
- Multi-gateway de pagamento

## Boas práticas aplicadas

- ESM, sem dependências locais no frontend (Firebase via CDN)
- HTML semântico + acessibilidade (`aria-*`, focus rings, `aria-live`)
- CSS com design tokens, mobile-first, `prefers-reduced-motion`
- Validação server-side com Zod + Firebase Admin SDK
- Webhook idempotente (responde 200 mesmo em duplicatas)
- Consent Mode v2 (GA4 só ativa após "Aceitar cookies")
- reCAPTCHA v3 em forms públicos
- LGPD: política, termos, exclusão de conta (anonimização de pedidos)
- Headers de segurança no `vercel.json` (CSP-ready)

## Licenciamento

Todo o conteúdo deste repositório é protegido por direitos autorais.
**Autor:** Thiago Alexandre Santos Silva — © 2026.
