# AK Reis Prime — Versão de Demonstração

> Esboço funcional de e-commerce premium (relógios, couro, fragrâncias e
> acessórios). **Versão de demonstração** — cadastro, login, contato, SAC
> e pagamento são SIMULADOS localmente no navegador.

---

## Visão geral

| Página | Demonstra |
| --- | --- |
| `index.html` | Landing com hero, propostas de valor, destaques, depoimentos e CTA. |
| `catalogo.html` | Grid de produtos com busca, filtros por categoria e ordenação. |
| `produto.html` | Detalhe do produto, galeria, controle de quantidade e relacionados. |
| `login.html` | Cadastro e login (mock localStorage). |
| `checkout.html` | Carrinho, dados do comprador, fluxos Pix e cartão (simulados). |
| `contato.html` | Formulário de contato (mock localStorage). |
| `sac.html` | Abertura e consulta de tickets (mock localStorage). |
| `sobre.html` | Página institucional. |
| `guia.html` | Documentação técnica do projeto (visão de produto/arquitetura). |

---

## Stack

- HTML5 semântico + ES Modules
- CSS com design tokens (custom properties), componentes e utilidades
- Vanilla JavaScript modular (sem framework de UI)
- Toasts acessíveis (aria-live), validação em tempo real, máscaras
- Carrinho persistente em `localStorage`
- Catálogo lido de `data/products.json`

---

## Como executar

Como o projeto usa ES Modules, ele precisa ser servido por um servidor HTTP
(abrir arquivo `index.html` direto no navegador via `file://` não funciona).

Modo mais simples, se você tiver Python:

```bash
python -m http.server 8000
```

Depois acesse: <http://localhost:8000>

---

## O que é simulado

Esta versão **não** se comunica com nenhum servidor. Toda a "memória" da
demonstração vive no `localStorage` do seu navegador:

| Recurso | Onde fica armazenado |
| --- | --- |
| Conta de usuário e sessão | `localStorage.demo.users`, `demo.session` |
| Mensagens de contato | `localStorage.demo.contacts` |
| Tickets do SAC | `localStorage.demo.tickets` |
| Pedidos (Pix e cartão) | `localStorage.demo.orders` |

A cada ação simulada um aviso aparece na tela:

> Funcionalidade simulada — versão completa apenas mediante licença.

Limpar o cache/dados do site apaga toda a memória da demonstração.

---

## Aviso de direitos autorais

Todo o conteúdo desta pasta — códigos-fonte, design, arquitetura,
componentes e demais elementos — é protegido por direitos autorais.

**É proibida** a cópia, modificação, redistribuição, engenharia reversa,
incorporação em outros projetos ou continuidade de qualquer parte deste
sistema sem autorização prévia e expressa do autor.

Leia o arquivo [`COPYRIGHT.txt`](./COPYRIGHT.txt) para o aviso completo.

---

**Autor:** Thiago Alexandre Santos Silva
**© 2026** — Todos os direitos reservados.

Para obter a versão licenciada/funcional (com backend, integrações reais,
banco de dados e suporte), entre em contato com o autor.
