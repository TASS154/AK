/**
 * GET /api/getTicket?id=AK-XXXXXX
 *
 * Consulta pública de chamado pelo protocolo. Versão MVP — qualquer um
 * com o ID pode ver (sem dados sensíveis). Se quiser restringir mais,
 * pode-se exigir o e-mail do solicitante (?email=) e comparar.
 */

import { sendOk, sendError, methodGuard, withErrors } from './_lib/http.js';
import { adminDb } from './_lib/admin.js';
import { HttpError } from './_lib/auth.js';

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'GET')) return;
  const id = String(req.query?.id || '').toUpperCase().trim();
  if (!/^AK-[A-Z0-9]{4,12}$/.test(id)) throw new HttpError(400, 'ID inválido.', 'BAD_ID');
  const snap = await adminDb.collection('tickets').doc(id).get();
  if (!snap.exists) throw new HttpError(404, 'Chamado não encontrado.', 'NOT_FOUND');
  const t = snap.data();
  // Não devolve IP/metadata sensível
  return sendOk(res, {
    id: t.id,
    status: t.status,
    email: t.email,
    categoria: t.categoria,
    pedido: t.pedido,
    descricao: t.descricao,
    respostas: t.respostas || [],
  });
});
