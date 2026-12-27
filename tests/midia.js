import { transferir } from "../frontend/rede.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { criar } from "../backend/server.js";
import { imagens } from "../backend/imagens.js";

test("Upload identifica somente os parâmetros ausentes sem expor valores", async () => {
  const enviar = imagens({
    AWS_ENDPOINT_URL_S3: "https://br-teste.storage.c-1.us-east-2.aws.neon.tech",
    NEON_STORAGE_REGION: "  ",
    AWS_REGION: "us-east-2",
    AWS_ACCESS_KEY_ID: "privada",
    AWS_SECRET_ACCESS_KEY: '""',
  }, { get() {} }, null, (ok, mensagem) => {
    if (!ok) throw new Error(mensagem);
  });
  await assert.rejects(
    enviar({ arquivo: randomUUID(), formato: "image/png", tamanho: 10 }),
    /^Error: Preencha as variáveis do Neon Storage que estão ausentes ou vazias: NEON_STORAGE_BUCKET, NEON_STORAGE_SECRET_ACCESS_KEY ou AWS_SECRET_ACCESS_KEY\.$/,
  );
});
test("Publicação de imagem e vídeo com Neon e Cloudinary simulados", async (t) => {
  const email = "admin@example.test",
    senha = randomUUID();
  const { app, fechar } = await criar({
    MEMORIA: true,
    AWS_ENDPOINT_URL_S3:
      ' "https://br-teste.storage.c-1.us-east-2.aws.neon.tech"\r\n',
    AWS_REGION: "us-east-2",
    NEON_STORAGE_BUCKET: " studio-teste\n",
    AWS_ACCESS_KEY_ID: "teste",
    AWS_SECRET_ACCESS_KEY: senha,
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
      tipo === "image"
        ? "/api/imagem?arquivo=" + arquivo + ".png"
        : "https://res.cloudinary.com/teste/" + tipo + "/upload/" + public_id;
    const espiao = t.mock.method(globalThis, "fetch", async (destino, op) => {
      if (destino === "/api/assinatura")
        return post("assinatura", JSON.parse(op.body));
      if (tipo === "image") {
        const url = new URL(destino);
        assert.equal(url.pathname, "/studio-teste/studio/" + arquivo + ".png");
        assert.equal(op.method, "PUT");
        assert.equal(url.searchParams.get("X-Amz-Expires"), "600");
        assert.ok(!destino.includes(senha));
        assert.match(
          url.searchParams.get("X-Amz-SignedHeaders"),
          /content-type/,
        );
        return new Response(null, { status: 200 });
      }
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
    if (tipo === "image") {
      const img = url + "imagem?arquivo=" + arquivo + ".png";
      assert.equal((await enviar(img, { redirect: "manual" })).status, 404);
      assert.equal(
        (await enviar(img, { redirect: "manual", headers: { cookie } })).status,
        302,
      );
    }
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
  const foto = publico.itens.find((i) => i.dados.midia?.startsWith("/api/"));
  const src = url + foto.dados.midia.slice(5);
  const r = await enviar(src, { redirect: "manual" });
  assert.equal(r.status, 302);
  assert.equal(
    new URL(r.headers.get("location")).searchParams.get("X-Amz-Expires"),
    "300",
  );
  assert.equal(
    (
      await post("portfolio", {
        id: foto.id,
        versao: foto.versao,
        ...foto.dados,
        ativo: false,
      })
    ).status,
    200,
  );
  assert.equal((await enviar(src, { redirect: "manual" })).status, 404);
  assert.equal(
    (
      await post("assinatura", {
        tipo: "image",
        arquivo: randomUUID(),
        formato: "image/svg+xml",
        tamanho: 10,
      })
    ).status,
    400,
  );
  assert.equal(publico.itens.filter((i) => i.tipo === "portfolio").length, 2);
});
