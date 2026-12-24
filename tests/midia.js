import { transferir } from "../frontend/rede.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { criar } from "../backend/server.js";
test("Publicação de imagem e vídeo com Cloudinary simulado", async (t) => {
  const email = "admin@example.test",
    senha = randomUUID();
  const { app, fechar } = await criar({
    MEMORIA: true,
    ADMIN_EMAIL: email,
    ADMIN_SENHA: senha,
    CLOUDINARY_CLOUD_NAME: "teste",
    CLOUDINARY_API_KEY: "local",
    CLOUDINARY_API_SECRET: randomUUID(),
  });
  const s = app.listen(0, "127.0.0.1");
  await new Promise((r) => s.once("listening", r));
  t.after(async () => {
    s.close();
    await fechar();
  });
  const url = "http://127.0.0.1:" + s.address().port + "/api/";
  const enviar = globalThis.fetch;
  let cookie = "";
  const post = (rota, b, tipo = "application/json") =>
    enviar(url + rota, {
      method: "POST",
      headers: { "x-studio": "1", cookie, "content-type": tipo },
      body: JSON.stringify(b),
    });
  const login = await post("entrar", { email, senha });
  cookie = login.headers.get("set-cookie").split(";")[0];
  for (const tipo of ["image", "video"]) {
    const arquivo = randomUUID();
    const public_id = "studio/" + arquivo;
    const midia =
      "https://res.cloudinary.com/teste/" + tipo + "/upload/" + public_id;
    const espiao = t.mock.method(globalThis, "fetch", async (destino, op) => {
      if (destino === "/api/assinatura")
        return post("assinatura", JSON.parse(op.body));
      assert.equal(
        destino,
        "https://api.cloudinary.com/v1_1/teste/" + tipo + "/upload",
      );
      assert.equal(op.body.get("signature").length, 64);
      assert.equal(op.body.get("public_id"), public_id);
      assert.equal(op.body.get("overwrite"), "false");
      return Response.json({
        secure_url: midia,
        public_id,
        resource_type: tipo,
      });
    });
    const f = new File(["simulado"], "teste", {
      type: tipo === "image" ? "image/png" : "video/mp4",
    });
    assert.equal(await transferir({ arquivo, f, inicio: 0 }, () => {}), midia);
    espiao.mock.restore();
    assert.equal(
      (
        await post("portfolio", {
          midia,
          nome: "Teste",
          descricao: "Exemplo",
          ativo: true,
        })
      ).status,
      200,
    );
  }
  const publico = await (await enviar(url + "dados")).json();
  assert.equal(publico.itens.filter((i) => i.tipo === "portfolio").length, 2);
});
