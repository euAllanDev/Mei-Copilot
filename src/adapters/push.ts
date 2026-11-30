import webpush from "web-push";
import { apagarInscricaoPush, listarInscricoesPush } from "./repositorio";

let configurado = false;
function configurar(): boolean {
  if (configurado) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.PUBLIC_BASE_URL ?? "mailto:contato@copiloto-mei.app", pub, priv);
  configurado = true;
  return true;
}

/** Envia um aviso para todos os aparelhos do comerciante. Falhas não derrubam quem chamou. */
export async function avisarComerciante(comercianteId: string, aviso: { titulo: string; corpo: string; url: string }) {
  if (!configurar()) return;
  const subs = await listarInscricoesPush(comercianteId);
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(aviso),
        { TTL: 60 * 60 * 24 },
      );
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await apagarInscricaoPush(s.endpoint);
    }
  }));
}
