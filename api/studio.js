import { criar } from "../backend/server.js";

import { diagnosticar } from "../backend/diagnostico.js";
let inicio;
export default async function handler(req, res) {
  const destino = new URL(req.url, "http://localhost");
  const rota = destino.searchParams.get("caminho") || destino.pathname.slice(5);
  if (!/^[a-z]+$/.test(rota))
    return res.status(404).json({ erro: "Rota desconhecida." });
  destino.searchParams.delete("caminho");
  req.url = "/api/" + rota + destino.search;
  try {
    inicio ??= criar({ ...process.env, NODE_ENV: "production" }).catch((e) => {
      inicio = undefined;
      throw e;
    });
    const { app } = await inicio;
    return app(req, res);
  } catch (e) {
    const { codigo, causa } = diagnosticar(e);
    console.error("Studio", codigo, causa);
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(503)
      .json({
        codigo,
        erro:
          "Serviço temporariamente indisponível. Tente novamente. (" +
          codigo +
          ")",
      });
  }
}
