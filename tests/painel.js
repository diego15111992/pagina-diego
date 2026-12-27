import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { chromium } from "playwright";
import fs from "node:fs";

test("Financeiro com 2.000 contas, filtros, teclado e telas estreitas", async (t) => {
  const clientes = Array.from({ length: 500 }, (_, id) => ({
    id,
    nome: "Cliente " + id,
  }));
  const itens = Array.from({ length: 2000 }, (_, i) => ({
    tipo: "conta",
    id: i,
    cliente: i % 500,
    dados: {
      nome: i === 0 ? "Descrição".repeat(12) : "Conta " + i,
      valor: 9999999999,
      pago: i % 3 === 0 ? 9999999999 : 0,
      vencimento: "2026-" + String((i % 12) + 1).padStart(2, "0") + "-15",
      grupo: i % 5 ? "Negócio" : "Pessoal",
      direcao: i % 7 ? "Receber" : "Pagar",
      forma: "Transferência",
    },
  }));
  itens.push({
    tipo: "marca",
    dados: { nome: "Studio", titulo: "Teste", cor: "#45cfff", formas: [] },
  });
  const app = express()
    .get("/api/dados", (_, res) =>
      res.json({
        eu: { admin: true, nome: "Teste" },
        itens,
        clientes,
        auditoria: [],
      }),
    )
    .use(express.static("frontend/dist"));
  const s = app.listen(0, "127.0.0.1");
  await new Promise((r) => s.once("listening", r));
  t.after(() => s.close());
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(10000);
  const erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  const botao = (name) => p.getByRole("button", { name, exact: true });
  await p.goto("http://127.0.0.1:" + s.address().port);
  await botao("Meu painel").click();
  const inicio = performance.now();
  await botao("Financeiro").click();
  await p.getByText("Contas (2000)", { exact: true }).waitFor();
  const painel = p.locator(".fin");
  t.diagnostic(
    "Abertura em " +
      Math.round(performance.now() - inicio) +
      " ms, " +
      (await painel.locator("details").count()) +
      " contas renderizadas",
  );
  const larguras = [];
  fs.mkdirSync("test-results", { recursive: true });
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    const vazou = await painel.evaluate((el) =>
      [el, ...el.querySelectorAll(".fin-bloco,summary,.fin-grafico")]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.className || x.tagName),
    );
    if (
      vazou.length ||
      (await p.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ))
    )
      larguras.push([width, ...new Set(vazou)]);
    assert.ok(
      await painel
        .locator(".fin-numeros b")
        .evaluateAll((valores) =>
          valores.every(
            (el) =>
              el.offsetHeight <=
              parseFloat(getComputedStyle(el).lineHeight) + 1,
          ),
        ),
      "Valor quebrado em " + width,
    );
    if (width === 320 || width === 1440)
      await p.screenshot({ path: "test-results/volume-" + width + ".png" });
  }
  t.diagnostic(JSON.stringify(larguras));
  const periodo = p.getByLabel("Período");
  await periodo.selectOption("Intervalo");
  await p.getByLabel("Data inicial").fill("2026-02-15");
  await p.getByLabel("Data final").fill("2026-01-15");
  assert.ok(await botao("PDF").isDisabled());
  await p.getByText(/A data final deve/).waitFor();
  await p.getByLabel("Data final").fill("2026-02-15");
  await p.getByText("Contas (167)", { exact: true }).waitFor();
  await p.getByLabel("Valores do gráfico").selectOption("Liquidado");
  await painel.getByRole("searchbox").fill("inexistente");
  await p.getByText(/Nenhuma conta/).waitFor();
  assert.ok(await botao("Excel").isDisabled());
  await botao("Limpar filtros").click();
  await p.getByText("Contas (2000)", { exact: true }).waitFor();
  await painel.locator("summary").first().press("Enter");
  await botao("Baixa ou estorno").first().click();
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("dialog").count(), 0);
  assert.deepEqual(erros, []);
  assert.deepEqual(larguras, []);
  assert.equal(await painel.locator("details").count(), 25);
  await botao("Próxima").first().click();
  await painel.getByText("2 de 80", { exact: true }).first().waitFor();
  await painel.getByRole("searchbox").fill("Conta 1999");
  await p.getByText("Contas (1)", { exact: true }).waitFor();
  await botao("Limpar filtros").click();
  const [arquivo] = await Promise.all([
    p.waitForEvent("download"),
    botao("CSV").click(),
  ]);
  assert.equal(
    fs.readFileSync(await arquivo.path(), "utf8").split("\r\n").length,
    2001,
  );
});
