import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { criar } from "../backend/server.js";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
test("Cliente no celular e gestão no desktop com banco descartável", async (t) => {
  const senha = randomUUID(),
    email = "painel@example.test";
  const { app, fechar } = await criar({
    MEMORIA: true,
    ADMIN_EMAIL: email,
    ADMIN_SENHA: senha,
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  let browser;
  t.after(async () => {
    await browser?.close();
    server.close();
    await fechar();
  });
  browser = await chromium.launch({ channel: "chrome" });
  fs.mkdirSync("test-results", { recursive: true });
  const erros = [];
  const pagina = async (width, height) => {
    const p = await browser.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => erros.push(e.message));
    await p.goto(url);
    await p.locator("h1").waitFor();
    await p.evaluate(() => document.fonts.ready);
    return p;
  };
  const c = await pagina(390, 844),
    a = await pagina(1440, 930);
  await c.screenshot({ path: "test-results/celular.png" });
  await a.screenshot({ path: "test-results/site.png" });
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const preencher = async (p, campos) => {
    for (const [n, v] of Object.entries(campos)) {
      const el = p.locator("dialog [name=" + n + "]");
      if (await el.evaluate((e) => e.tagName === "SELECT"))
        await el.selectOption(v);
      else await el.fill(v);
    }
  };
  const salvar = async (p) => {
    await p.locator("form button.primario").click();
    await p.waitForFunction(
      () => !document.querySelector("form button:disabled"),
    );
    if (await p.locator("[role=alert]").count())
      throw Error(await p.locator("[role=alert]").innerText());
  };
  const dados = async (p) => (await p.request.get(url + "/api/dados")).json();
  const post = async (p, rota, data) =>
    p.request.post(url + "/api/" + rota, {
      headers: { "x-studio": "1" },
      data,
    });
  const cabe = async (p) =>
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await cabe(c);
  await click(c, "Solicitar orçamento");
  await preencher(c, {
    nome: "Teste mobile",
    telefone: "11999999999",
    email: "cliente@example.test",
    senha,
  });
  await salvar(c);
  await preencher(c, {
    servico: (await dados(c)).itens.find((i) => i.tipo === "servico").id,
    nome: "Portal teste",
    objetivo: "Ver indicadores",
    recursos: "Gráficos e filtros",
  });
  await c.context().setOffline(true);
  await c.locator("form button.primario").click();
  await c.getByText(/campos estão preservados/).waitFor();
  await c.context().setOffline(false);
  await c.route(
    "**/api/pedido",
    async (route) => {
      const r = await route.fetch();
      assert.equal(r.status(), 200);
      await route.abort("failed");
    },
    { times: 1 },
  );
  await c.locator("form button.primario").click();
  await c.getByText(/Sem confirmação/).waitFor();
  assert.equal(
    await c.locator("[name=objetivo]").inputValue(),
    "Ver indicadores",
  );
  await salvar(c);
  assert.equal(
    (await dados(c)).itens.filter((x) => x.tipo === "pedido").length,
    1,
  );
  assert.deepEqual((await dados(c)).auditoria, []);
  await c.getByText(/Portal teste ·/).waitFor();
  await cabe(c);
  assert.equal((await post(c, "conta", {})).status(), 403);
  await click(a, "Entrar");
  await preencher(a, { email, senha });
  await salvar(a);
  await click(a, "Auditoria");
  await a.locator("article").filter({ hasText: "pedido" }).waitFor();
  assert.equal(
    (await dados(a)).auditoria.filter((x) => x.acao === "pedido").length,
    1,
  );
  await click(a, "Identidade");
  await click(a, "Editar configurações");
  await preencher(a, { formas: "Transferência" });
  await salvar(a);
  await click(a, "Solicitações");
  await click(a, "Registrar resposta");
  await preencher(a, {
    estado: "Proposta enviada",
    resposta: "Proposta de teste",
  });
  await salvar(a);
  assert.match(
    await a.locator("article a").getAttribute("href"),
    /wa.me.*Proposta/,
  );
  await click(a, "Criar projeto");
  await preencher(a, {
    valor: "100.01",
    entrega: "2099-01-02",
    forma: "Transferência",
  });
  await salvar(a);
  await click(a, "Editar andamento");
  await preencher(a, { estado: "Em desenvolvimento", progresso: "45" });
  await salvar(a);
  await click(a, "Financeiro");
  await click(a, "Nova conta");
  await preencher(a, {
    nome: "Despesa privada",
    grupo: "Pessoal",
    direcao: "Pagar",
    valor: "12",
    vencimento: "2099-01-01",
  });
  await a.route("**/api/dados", (route) => route.abort("failed"), { times: 1 });
  await a.locator("form button.primario").click();
  await a.getByText(/Gravação confirmada/).waitFor();
  await salvar(a);
  assert.equal(
    (await dados(a)).itens.filter((i) => i.tipo === "conta").length,
    1,
  );
  const painel = a.locator(".fin");
  await painel.getByLabel("Período").selectOption("Data específica");
  await painel.locator('input[type="date"]').fill("2099-01-01");
  await painel.getByText("Despesa privada").waitFor();
  await painel.getByLabel("Categoria", { exact: true }).selectOption("Pessoal");
  assert.equal(await painel.locator("details").count(), 1);
  await click(a, "Limpar filtros");
  assert.equal(await painel.locator("details").count(), 3);
  for (const [tipo, ext] of [
    ["PDF", "pdf"],
    ["Excel", "xlsx"],
    ["CSV", "csv"],
  ]) {
    const [arquivo] = await Promise.all([
      a.waitForEvent("download", { timeout: 15000 }),
      click(a, tipo),
    ]);
    assert.ok(arquivo.suggestedFilename().endsWith("." + ext));
    await arquivo.saveAs("test-results/financeiro." + ext);
  }
  await a.getByRole("status").waitFor({ state: "hidden", timeout: 10000 });
  await painel.scrollIntoViewIfNeeded();
  await painel.screenshot({ path: "test-results/painel.png" });
  await a.setViewportSize({ width: 390, height: 844 });
  await painel.screenshot({ path: "test-results/financeiro-mobile.png" });
  assert.ok(await painel.evaluate((el) => el.scrollWidth <= el.clientWidth));
  const despesa = painel
    .locator("details")
    .filter({ hasText: "Despesa privada" });
  await despesa.locator("summary").click();
  await click(a, "Baixa ou estorno");
  await preencher(a, { valor: "5.25", forma: "Pix" });
  await salvar(a);
  await despesa.getByText(/Baixa · Pix/).waitFor();
  assert.match(await despesa.locator("summary").innerText(), /6,75/);
  await click(a, "Baixa ou estorno");
  await preencher(a, { valor: "5.25", forma: "Pix" });
  await a.locator("dialog [name=estorno]").check();
  await salvar(a);
  await despesa.getByText(/Estorno · Pix/).waitFor();
  assert.match(await despesa.locator("summary > strong").innerText(), /12,00/);
  await a.setViewportSize({ width: 1440, height: 930 });
  const itens = (await dados(c)).itens,
    parcelas = itens.filter((x) => x.tipo === "parcela");
  assert.equal(parcelas.length, 2);
  assert.deepEqual(parcelas.map((x) => x.dados.valor).sort(), [5000, 5001]);
  assert.ok(!JSON.stringify(itens).includes("Despesa privada"));
  const b = {
    id: parcelas[0].id,
    tipo: "parcela",
    versao: 1,
    valor: 1000,
    forma: "Transferência",
  };
  assert.equal((await post(a, "baixa", { ...b, valor: 99999 })).status(), 400);
  assert.deepEqual(
    (await Promise.all([post(a, "baixa", b), post(a, "baixa", b)]))
      .map((x) => x.status())
      .sort(),
    [200, 409],
  );
  assert.equal(
    (await post(a, "baixa", { ...b, versao: 2, estorno: true })).status(),
    200,
  );
  await c.reload();
  await click(c, "Meu painel");
  await click(c, "Parcelas");
  assert.equal(await c.locator(".fin").count(), 0);
  assert.equal(await c.getByRole("button", { name: "Financeiro" }).count(), 0);
  assert.equal(await c.getByText("Despesa privada").count(), 0);
  await cabe(c);
  await click(c, "Projetos");
  await c.getByText(/Em desenvolvimento/).waitFor();
  await cabe(c);
  await click(c, "Menu");
  await click(c, "Ajuda");
  await c.getByLabel("Pergunta").fill("como pagar");
  await c.locator("details[open]").first().waitFor();
  assert.equal(await c.getByText(/Como lançar contas/).count(), 0);
  await c.keyboard.press("Escape");
  await click(a, "Clientes");
  await click(a, "Novo cliente");
  await preencher(a, {
    nome: "Segundo cliente",
    telefone: "11999999998",
    email: "outro@example.test",
    senha,
  });
  await salvar(a);
  const outro = await pagina(360, 740);
  assert.equal(
    (
      await post(outro, "entrar", { email: "outro@example.test", senha })
    ).status(),
    200,
  );
  assert.ok(!(await dados(outro)).itens.some((x) => x.cliente));
  assert.equal((await post(outro, "marca", {})).status(), 403);
  assert.equal(
    (
      await post(a, "cadastro", {
        email: "outro@example.test",
        senha,
        telefone: "11999999998",
        nome: "Outro",
      })
    ).status(),
    409,
  );
  assert.equal(
    (
      await post(a, "assinatura", {
        arquivo: randomUUID(),
        tipo: "image",
        formato: "image/png",
        tamanho: 100,
      })
    ).status(),
    503,
  );
  await click(a, "Portfólio");
  await click(a, "Nova publicação");
  await preencher(a, {
    nome: "Teste sem mídia",
    descricao: "Verificar preenchimento",
  });
  await click(a, "Salvar");
  await a.getByText("Envie uma foto ou um vídeo.").waitFor();
  await a.keyboard.press("Escape");
  await click(a, "Serviços");
  await click(a, "Nova publicação");
  await preencher(a, {
    nome: "Serviço de teste",
    descricao: "Rascunho",
    valor: "125",
  });
  await salvar(a);
  assert.ok(
    !(await dados(c)).itens.some((x) => x.dados.nome === "Serviço de teste"),
  );
  await click(a, "Oculto · Editar");
  await a.locator("input[name=ativo]").check();
  await salvar(a);
  assert.ok((await dados(c)).itens.some((x) => x.dados.valor === 12500));
  await click(a, "Ajuda");
  await a.getByLabel("Pergunta").fill("estornar");
  await a.locator("details[open]").first().waitFor();
  await a.keyboard.press("Escape");
  await click(a, "Sair");
  await a.locator(".hero").waitFor();
  assert.ok(!(await dados(a)).eu);
  for (const width of [320, 768, 1024]) {
    await a.setViewportSize({ width, height: 800 });
    await cabe(a);
  }
  assert.deepEqual(erros, []);
});
