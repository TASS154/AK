/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * VERSÃO DE DEMONSTRAÇÃO — FIREBASE SHIM
 *
 * Este arquivo, na versão licenciada, inicializa o Firebase
 * (App, Auth e Firestore) com credenciais reais do projeto.
 *
 * Na versão de demonstração, esse acesso foi REMOVIDO. As
 * camadas de autenticação e dados são simuladas localmente
 * (localStorage). Nenhuma comunicação com servidores Firebase
 * acontece neste build.
 *
 * Os exports são mantidos com nomes equivalentes apenas para
 * preservar a leitura do código pelos demais módulos.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

export const firebaseConfig = Object.freeze({
  apiKey:            "DEMO_REMOVED",
  authDomain:        "demo.invalid",
  projectId:         "demo",
  storageBucket:     "demo.invalid",
  messagingSenderId: "000000000000",
  appId:             "demo:web:0000000000000000000000",
  _author:           AUTHOR,
  _demo:             true,
});

export const app  = Object.freeze({ name: "demo-shim", _author: AUTHOR, _demo: true });
export const auth = null;
export const db   = null;
