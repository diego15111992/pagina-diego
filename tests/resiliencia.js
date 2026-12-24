import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { criar } from "../backend/server.js";
import { transferir } from "../frontend/rede.js";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { operacoes } from "../backend/operacoes.js";
test("SQL repetível, falha entre escrita e auditoria e retomada", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = readFileSync(
    new URL("../database/neon.sql", import.meta.url),
    "utf8",
  );
  await db.exec(sql);
  await db.exec(sql);
  const { q, gravar } = operacoes(db, false);
  const [eu] = await q(
    "INSERT INTO studio_usuarios(email,senha) VALUES ('teste@example.test','inativo') RETURNING id",
  );
  const chave = randomUUID(),
    req = { eu, body: { nome: "Teste" }, get: () => chave };
  const inserir = () =>
    q("INSERT INTO studio_itens(tipo,dados) VALUES('conta','{}')");
  await assert.rejects(
    gravar(req, "conta", async () => {
      await inserir();
      throw Error("interrupção");
    }),
    /interrupção/,
  );
  for (const tabela of ["studio_itens", "studio_operacoes", "studio_auditoria"])
    assert.equal((await q("SELECT * FROM " + tabela)).length, 0);
  await gravar(req, "conta", async () => {
    await inserir();
  });
  await db.exec(sql);
  for (const tabela of ["studio_itens", "studio_operacoes", "studio_auditoria"])
    assert.equal((await q("SELECT * FROM " + tabela)).length, 1);
});
test("Validações, concorrência, auditoria e isolamento", async (t) => {
  const email = "gestor@example.test",
    senha = randomUUID(),
    segredo = randomUUID();
  const { app, fechar } = await criar({
    MEMORIA: true,
    ADMIN_EMAIL: email,
    ADMIN_SENHA: senha,
    CLOUDINARY_CLOUD_NAME: "demo",
    CLOUDINARY_API_KEY: "123",
    CLOUDINARY_API_SECRET: segredo,
  });
  const s = app.listen(0, "127.0.0.1");
  await new Promise((r) => s.once("listening", r));
  t.after(async () => {
    s.close();
    await fechar();
  });
  const url = "http://127.0.0.1:" + s.address().port + "/api/";
  let cookie = "";
  const post = (rota, b, chave = randomUUID()) =>
    fetch(url + rota, {
      method: "POST",
      headers: {
        cookie,
        "content-type": "application/json",
        "x-studio": "1",
        "x-operacao": chave,
      },
      body: JSON.stringify(b),
    });
  const dados = async () =>
    (await fetch(url + "dados", { headers: { cookie } })).json();
  await t.test("Credenciais, duplicidade e campos inválidos", async () => {
    assert.equal(
      (await post("entrar", { email, senha: randomUUID() })).status,
      401,
    );
    assert.equal((await post("assinatura", {})).status, 401);
    const c = {
      nome: "Visitante",
      email: "pessoa@example.test",
      telefone: "11123456789",
      senha,
    };
    for (const erro of [
      { telefone: "abc" },
      { senha: "curta" },
      { nome: "  " },
      { email: "inválido" },
    ])
      assert.equal((await post("cadastro", { ...c, ...erro })).status, 400);
    assert.deepEqual(
      (
        await Promise.all([
          post("cadastro", c),
          post("cadastro", { ...c, email: c.email.toUpperCase() }),
        ])
      )
        .map((r) => r.status)
        .sort(),
      [200, 409],
    );
    const r = await post("entrar", { email, senha });
    cookie = r.headers.get("set-cookie").split(";")[0];
    assert.match(r.headers.get("set-cookie"), /HttpOnly/);
    assert.equal(
      (await post("conta", { nome: "x".repeat(70000) })).status,
      413,
    );
    assert.equal((await post("conta", [])).status, 400);
  });
  const b = {
    grupo: "Pessoal",
    valor: 101,
    vencimento: "2028-02-29",
    nome: "Despesa",
    direcao: "Pagar",
  };
  await t.test("Limites, data impossível e repetição concorrente", async () => {
    for (const erro of [
      { valor: -1 },
      { valor: 0 },
      { valor: 1.1 },
      { valor: 1e10 },
      { grupo: "outra" },
      { vencimento: "2027-02-29" },
    ])
      assert.equal((await post("conta", { ...b, ...erro })).status, 400);
    const chave = randomUUID();
    const rs = await Promise.all(
      Array.from({ length: 4 }, () => post("conta", b, chave)),
    );
    assert.ok(rs.every((r) => r.status === 200));
    const ids = await Promise.all(rs.map((r) => r.json()));
    assert.equal(new Set(ids.map((x) => x.id)).size, 1);
    assert.equal(
      (await post("conta", { ...b, valor: 500 }, chave)).status,
      409,
    );
    const base = await dados();
    assert.equal(base.itens.filter((x) => x.tipo === "conta").length, 1);
    assert.equal(base.auditoria.length, 1);
    const baixa = {
      id: ids[0].id,
      tipo: "conta",
      versao: 1,
      valor: 101,
      forma: "Teste",
    };
    assert.equal(
      (await post("baixa", { ...baixa, estorno: true })).status,
      400,
    );
    assert.equal(
      (await post("baixa", { ...baixa, estorno: "false" })).status,
      400,
    );
    const op = randomUUID();
    for (let i = 0; i < 2; i++)
      assert.equal((await post("baixa", baixa, op)).status, 200);
    const atualizado = await dados();
    assert.equal(
      atualizado.itens.find((x) => x.id === baixa.id).dados.historico.length,
      1,
    );
    assert.equal(atualizado.auditoria.length, 2);
  });
  await t.test(
    "Assinatura sem segredo, logout e sigilo da auditoria",
    async () => {
      const r = await post("assinatura", {
        arquivo: randomUUID(),
        tipo: "video",
      });
      assert.equal(r.status, 200);
      const j = await r.json();
      assert.ok(!JSON.stringify(j).includes(segredo));
      assert.equal(j.campos.signature.length, 64);
      assert.equal((await post("sair", {})).status, 200);
      assert.equal((await post("conta", b)).status, 401);
      const publico = await dados();
      assert.equal(publico.auditoria.length, 0);
      assert.ok(!JSON.stringify(publico).includes("Despesa"));
    },
  );
});
test("Vídeo interrompido retoma só a parte pendente e valida a resposta externa", async (t) => {
  const arquivo = randomUUID(),
    prefixo = "https://res.cloudinary.com/demo/video/upload/",
    public_id = "studio/" + arquivo;
  const envio = {
    arquivo,
    inicio: 0,
    f: new File([new Uint8Array(7 * 1024 ** 2)], "teste.mp4", {
      type: "video/mp4",
    }),
  };
  const partes = [];
  let erro = "queda";
  t.mock.method(globalThis, "fetch", async (url, op) => {
    if (url === "/api/assinatura")
      return Response.json({ destino: "mock", prefixo, campos: { public_id } });
    assert.equal(op.headers["X-Unique-Upload-Id"], arquivo);
    partes.push(op.headers["Content-Range"]);
    if (partes.length === 1) return Response.json({ done: false });
    if (erro === "queda") throw Error("falha");
    if (typeof erro === "number") return new Response("", { status: erro });
    return Response.json({
      secure_url: erro ? "https://externo.invalid/x" : prefixo + "teste",
      resource_type: "video",
      public_id,
    });
  });
  const retomar = () => transferir(envio, () => {});
  await assert.rejects(retomar(), /interrompido/);
  for (const [e, msg] of [
    [429, /Limite/],
    [503, /indisponível/],
    [400, /recusado/],
    ["url", /inválida/],
  ]) {
    erro = e;
    await assert.rejects(retomar(), msg);
  }
  erro = null;
  assert.equal(await retomar(), prefixo + "teste");
  assert.equal(partes[0], "bytes 0-6291455/7340032");
  assert.ok(
    partes.slice(1).every((p) => p === "bytes 6291456-7340031/7340032"),
  );
  await assert.rejects(
    transferir({ ...envio, f: { size: 0 } }, () => {}),
    /não vazio/,
  );
  await assert.rejects(
    transferir({ ...envio, f: { size: 52428801 } }, () => {}),
    /50 MB/,
  );
});
