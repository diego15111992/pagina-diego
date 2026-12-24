import { criar } from "../backend/server.js";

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
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(503)
      .json({ erro: "Serviço temporariamente indisponível. Tente novamente." });
  }
}
