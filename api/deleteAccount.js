/**
 * POST /api/deleteAccount
 *
 * LGPD — exclusão de conta. Para cumprir o "direito ao esquecimento":
 *   1. Anonimiza todos os pedidos do usuário (não pode apagar por
 *      obrigações fiscais — guarde os documentos por 5 anos).
 *   2. Apaga o documento `users/{uid}`.
 *   3. Apaga o usuário do Firebase Authentication.
 *
 * Headers: Authorization: Bearer <idToken>
 */

import { requireUser } from './_lib/auth.js';
import { sendOk, methodGuard, withErrors } from './_lib/http.js';
import { adminAuth, adminDb, FieldValue } from './_lib/admin.js';

export default withErrors(async (req, res) => {
  if (!methodGuard(req, res, 'POST')) return;
  const user = await requireUser(req);

  // 1) Anonimiza pedidos antigos (mantém histórico fiscal)
  const ordersSnap = await adminDb
    .collection('orders')
    .where('uid', '==', user.uid)
    .get();

  const batch = adminDb.batch();
  ordersSnap.forEach((doc) => {
    batch.update(doc.ref, {
      uid: 'deleted',
      buyer: {
        name: 'Cliente removido',
        email: 'removido@deleted.invalid',
        cpf: '',
        phone: '',
      },
      shipping: FieldValue.delete(),
      anonymizedAt: FieldValue.serverTimestamp(),
    });
  });
  // 2) Apaga doc do usuário (perfil)
  batch.delete(adminDb.collection('users').doc(user.uid));
  await batch.commit();

  // 3) Apaga da Authentication
  await adminAuth.deleteUser(user.uid);

  return sendOk(res, { uid: user.uid, anonymizedOrders: ordersSnap.size });
});
