// Worker del sitio Suite PMO Antamina.
// Delante va Cloudflare Access (login con correo @mbc-latam.com). Aqui se verifica la firma del
// JWT que Access agrega a cada peticion: si falta, no es valida o el correo no es del dominio, no se sirve nada.
// Si ACCESS_AUD esta vacio, el sitio falla cerrado (nadie entra).

import { createRemoteJWKSet, jwtVerify } from "jose";

const llaveros = new Map();

function llavero(equipo) {
  let jwks = llaveros.get(equipo);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${equipo}/cdn-cgi/access/certs`));
    llaveros.set(equipo, jwks);
  }
  return jwks;
}

function bloqueado(mensaje, status) {
  return new Response(mensaje, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    if (env.DEV_BYPASS === "1") return env.ASSETS.fetch(request);

    const equipo = env.ACCESS_TEAM_DOMAIN;
    const aud = env.ACCESS_AUD;
    const dominio = (env.DOMINIO_PERMITIDO || "@mbc-latam.com").toLowerCase();
    if (!equipo || !aud) return bloqueado("Acceso no configurado.", 503);

    const token = request.headers.get("cf-access-jwt-assertion");
    if (!token) return bloqueado("Inicia sesion con tu correo corporativo.", 401);

    let email = "";
    try {
      const { payload } = await jwtVerify(token, llavero(equipo), {
        issuer: `https://${equipo}`,
        audience: aud,
      });
      email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    } catch {
      return bloqueado("Tu sesion vencio o no es valida. Recarga la pagina.", 401);
    }
    if (!email.endsWith(dominio)) return bloqueado("Tu correo no tiene acceso a este sitio.", 403);

    const respuesta = await env.ASSETS.fetch(request);
    const h = new Headers(respuesta.headers);
    h.set("Cache-Control", "private, no-store");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "same-origin");
    return new Response(respuesta.body, { status: respuesta.status, headers: h });
  },
};
