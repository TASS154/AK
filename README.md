# AK Reis Prime

Esboço de e-commerce premium — **100% client-side** (HTML/CSS/JS vanilla + Firebase). Sem backend próprio. Pronto pra deploy direto na Vercel ou Firebase Hosting.

## Stack

- **Front:** HTML5 + CSS (com design tokens) + JS ES Modules — sem build step
- **Auth:** Firebase Authentication (Email/senha)
- **Dados dinâmicos:** Firestore (contatos, tickets do SAC)
- **Catálogo:** JSON estático (`data/products.json`)
- **Pagamento:** mock no browser (Pix e cartão simulados — pra de verdade, precisa de backend, ver guia)

## Estrutura

```
teste/
├── index.html              Landing
├── catalogo.html           Catálogo (busca, filtros, ordenação)
├── produto.html            Detalhe (?id=...)
├── checkout.html           Carrinho + pagamento (mock)
├── login.html              Login / cadastro (Firebase Auth)
├── sobre.html              Sobre nós
├── contato.html            Formulário de contato → Firestore
├── sac.html                Abrir/consultar tickets → Firestore
├── guia.html               Guia técnico de integração bancária
├── vercel.json             Config do deploy
├── .gitignore
│
├── data/
│   └── products.json       Catálogo mock (12 itens, 5 categorias)
│
├── partials/
│   ├── header.html         Carregado dinamicamente em todas as páginas
│   └── footer.html
│
├── css/
│   ├── base.css            Tokens, reset, header/footer responsivos
│   ├── components.css      Botões, inputs, cards, toasts
│   ├── checkout.css        Checkout + carrinho
│   ├── catalogo.css        Catálogo + detalhe
│   ├── landing.css         Landing
│   ├── auth.css            Login
│   ├── pages.css           Sobre / contato / SAC
│   └── guia.css            Guia
│
└── js/
    ├── firebase.js         Init do Firebase (config hardcoded)
    ├── config.js           Configuração da app
    ├── utils.js            Helpers (validação, máscaras, BRL)
    ├── api.js              Catálogo (JSON) + Firestore + mock de pagamento
    ├── auth.js             Firebase Auth (login/cadastro)
    ├── toast.js            Notificações
    ├── partials.js         Loader de header/footer
    ├── cart.js             Carrinho persistente (localStorage)
    ├── product-card.js     Card reutilizável
    ├── landing.js, catalog.js, product.js, checkout.js,
    └── login.js, contato.js, sac.js, guia.js
```

## Como rodar localmente

Por usar ES Modules, precisa servir via HTTP (não abrir `file://`):

```powershell
cd C:\Users\Informatica\Downloads\teste
python -m http.server 5500
```

Abra `http://localhost:5500/`.

> Não precisa de Node, npm, Flask, nada — só um servidor estático.
> Os dados dinâmicos (auth, contato, SAC) vão direto pra Firebase.

## Configurar o Firebase

O projeto já vem com a config Firebase apontando para `ak-reis-prime`. Pra usar **outro projeto**:

1. Edite `js/firebase.js` e cole sua config (Console → Configurações do projeto → Apps web).
2. No Firebase Console, habilite **Authentication → Email/senha**.
3. Em **Firestore Database** → criar banco → modo **produção** (ou teste pra começar).
4. Em **Authentication → Settings → Authorized domains**, adicione seu domínio de produção (`seu-projeto.vercel.app`).
5. Configure **Security Rules** do Firestore (próxima seção).

### Security Rules sugeridas (Firestore)

No Console → Firestore Database → Regras, cole algo assim pra começar:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Qualquer um pode criar contato/ticket; só admins leem em massa.
    match /contacts/{id} {
      allow create: if request.resource.data.email is string
                    && request.resource.data.mensagem is string;
      allow read, update, delete: if false; // ler só pelo console
    }

    match /tickets/{ticketId} {
      allow create: if request.resource.data.email is string
                    && request.resource.data.descricao is string;
      // Consulta pública por ID (necessário pro "consultar chamado" da página SAC)
      allow get: if true;
      allow list, update, delete: if false;
    }
  }
}
```

> Isso é um ponto de partida. Pra produção real você vai querer exigir Auth, validar campos com mais rigor e separar leitura admin.

## Deploy na Vercel

### Caminho 1 — Via Git (recomendado)

1. `git init && git add . && git commit -m "init"` no repo
2. Suba no GitHub (público ou privado)
3. Em [vercel.com](https://vercel.com) → **New Project** → importe o repo
4. **Framework Preset:** Other (deteta automaticamente como estático)
5. **Root Directory:** `.` (raiz)
6. **Build Command:** deixe vazio
7. **Output Directory:** deixe vazio
8. Deploy

A Vercel detecta o `vercel.json` e aplica os headers de cache e segurança.

### Caminho 2 — Via CLI

```powershell
npm i -g vercel
vercel              # primeira vez: confirma diretório e cria projeto
vercel --prod       # deploys posteriores
```

### Depois do deploy

1. Anote a URL final (ex.: `https://akreis.vercel.app`)
2. Adicione esse domínio em **Firebase Console → Authentication → Settings → Authorized domains**

Pronto — site no ar, sem servidor próprio rodando em lugar nenhum.

## O que NÃO faz sem backend

| Funcionalidade | Status |
|---|---|
| Catálogo | ✅ JSON estático |
| Buscar/filtrar/ordenar | ✅ Tudo no client |
| Login/cadastro | ✅ Firebase Auth |
| Carrinho | ✅ localStorage |
| Contato (formulário) | ✅ Firestore |
| SAC (abrir/consultar ticket) | ✅ Firestore |
| Pagamento Pix/cartão | ⚠️ Mock — gateway real exige backend (ver `guia.html`) |
| Webhook de confirmação | ⚠️ Idem |

Pra ligar pagamento de verdade, três opções:
1. **Cloud Functions for Firebase** (mesma conta, deploy via CLI)
2. Backend Node em **Render/Railway/Fly.io** (free tier)
3. **Vercel Serverless Functions** (mesma conta da Vercel)

## Boas práticas aplicadas

- HTML semântico + acessibilidade (`aria-*`, foco visível, `aria-live`)
- CSS com tokens, mobile-first, `prefers-reduced-motion`
- JS em ES Modules sem dependências locais — Firebase via CDN
- Sem `onclick=""` inline, sem `eval`, sem `innerHTML` em dados de usuário
- Erros do Firebase traduzidos (`auth/configuration-not-found` etc.)
- Carrinho persistente reagindo a eventos custom
- `vercel.json` aplicando cache otimizado e headers de segurança
