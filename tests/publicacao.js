import { diagnosticar } from "../backend/diagnostico.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { operacoes } from "../backend/operacoes.js";
import { criar } from "../backend/server.js";
import { readFileSync } from "node:fs";
import handler from "../api/studio.js";
test("Produção recusa ambiente incompleto e conexão sem TLS", async () => {
  await assert.rejects(
    criar({ NODE_ENV: "production" }),
    /STUDIO_DATABASE_URL/,
  );
  await assert.rejects(
    criar({
      NODE_ENV: "production",
      STUDIO_DATABASE_URL: "postgresql://localhost/studio?sslmode=disable",
    }),
    /TLS/,
  );
  await assert.rejects(
    criar({
      NODE_ENV: "production",
      STUDIO_DATABASE_URL: "",
      URL_DO_BANCO_DE_DADOS: "postgresql://localhost/studio?sslmode=disable",
    }),
    /TLS/,
  );
  const cfg = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url)),
  );
  assert.ok(cfg.rewrites.some((x) => x.destination.includes("caminho")));
  const alternativa = process.env.URL_DO_BANCO_DE_DADOS;
  const original = process.env.STUDIO_DATABASE_URL;
  try {
    delete process.env.STUDIO_DATABASE_URL;
    delete process.env.URL_DO_BANCO_DE_DADOS;
    for (let j = 0; j < 2; j++) {
      const res = {
        setHeader() {},
        status(n) {
          this.codigo = n;
          return this;
        },
        json(b) {
          this.dados = b;
        },
      };
      const req = { url: "/api/studio?caminho=dados" };
      await handler(req, res);
      assert.equal(req.url, "/api/dados");
      assert.equal(res.codigo, 503);
      assert.equal(res.dados.codigo, "S01");
      assert.doesNotMatch(
        JSON.stringify(res.dados),
        /DATABASE_URL|postgres|senha/i,
      );
    }
  } finally {
    if (alternativa !== undefined)
      process.env.URL_DO_BANCO_DE_DADOS = alternativa;
    if (original !== undefined) process.env.STUDIO_DATABASE_URL = original;
  }
});
test("Conexão PostgreSQL liberada em falha de confirmação e retomada", async () => {
  const chamadas = [];
  let falhar = true;
  const db = {
    async connect() {
      return {
        async query(sql) {
          chamadas.push(sql.split(" ")[0]);
          if (sql === "COMMIT" && falhar)
            throw Object.assign(Error("indisponível"), { code: "ECONNRESET" });
          return { rows: [] };
        },
        release() {
          chamadas.push("release");
        },
      };
    },
  };
  const { gravar } = operacoes(db, true);
  const executar = () =>
    gravar(
      { eu: { id: "teste" }, get: () => null, body: {} },
      "conta",
      async () => ({}),
    );
  await assert.rejects(executar(), /indisponível/);
  falhar = false;
  await executar();
  assert.deepEqual(chamadas, [
    "BEGIN",
    "INSERT",
    "COMMIT",
    "ROLLBACK",
    "release",
    "BEGIN",
    "INSERT",
    "COMMIT",
    "release",
  ]);
});

test("Diagnóstico preserva sigilo das mensagens do provedor", async () => {
  for (const [code, esperado] of [
    ["28P01", "S04"],
    ["ETIMEDOUT", "S05"],
    ["42P01", "S06"],
    ["42501", "S07"],
    ["desconhecido", "S99"],
  ]) {
    const r = diagnosticar({ code, message: "conteudo-confidencial" });
    assert.equal(r.codigo, esperado);
    assert.ok(!JSON.stringify(r).includes("conteudo-confidencial"));
  }
  for (const [ADMIN_EMAIL, ADMIN_SENHA, diagnostico] of [
    ["invalido", "1234567890", "S09"],
    ["admin@example.test", "curta", "S10"],
  ]) {
    await assert.rejects(criar({ MEMORIA: true, ADMIN_EMAIL, ADMIN_SENHA }), {
      diagnostico,
    });
  }
});
