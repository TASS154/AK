/*!
 * Copyright (c) 2026 Thiago Alexandre Santos Silva
 * Todos os direitos reservados. Ver COPYRIGHT.txt na raiz do projeto.
 * É proibida a cópia, modificação, redistribuição ou continuidade
 * deste código sem autorização prévia e expressa do autor.
 */
const AUTHOR = "Thiago Alexandre Santos Silva";

/* ============================================================
 * Banner de console — versão de demonstração.
 *
 * Carregado por TODAS as páginas (script clássico, não-module,
 * para garantir execução antes do restante do JS).
 * Imprime aviso de copyright e marca de autoria no console
 * do navegador.
 *
 * © Thiago Alexandre Santos Silva — ver COPYRIGHT.txt
 * ============================================================ */

(function demoConsoleBanner() {
  try {
    console.info(
      '%c AK Reis Prime — VERSÃO DE DEMONSTRAÇÃO ',
      'background:#000;color:#d4af37;padding:6px 10px;font-weight:700;letter-spacing:.5px;border-radius:3px;'
    );
    console.info(
      '%c© 2026 ' + AUTHOR + ' — Todos os direitos reservados.\n' +
      'Esta é uma versão de demonstração. Cadastro, login, contato, SAC e\n' +
      'pagamento são SIMULADOS no localStorage do seu navegador.\n' +
      'Cópia, modificação ou redistribuição sem autorização do autor\n' +
      'é PROIBIDA. Ver COPYRIGHT.txt na raiz do projeto.',
      'color:#888;font-size:12px;line-height:1.6;'
    );
  } catch (_) { /* sem console */ }

  try {
    Object.defineProperty(window, '__AUTHOR__', {
      value: AUTHOR, writable: false, configurable: false, enumerable: false,
    });
    Object.defineProperty(window, '__DEMO__', {
      value: true, writable: false, configurable: false, enumerable: false,
    });
  } catch (_) { /* já definido */ }
})();
