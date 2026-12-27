import test from "node:test";
import assert from "node:assert/strict";
import { analisar, inicial } from "../frontend/financeiro.js";
import { csv } from "../frontend/exportar.js";
const contas = [
  ["2026-01-31", "Receber", "Negócio", 10000, 3000],
  ["2026-02-01", "Pagar", "Pessoal", 2500, 1000],
  ["2026-02-28", "Receber", "Negócio", 2000, 2000],
  ["2026-03-01", "Pagar", "Negócio", 1500, 0],
].map(([vencimento, direcao, grupo, valor, pago], id) => ({
  id,
  dados: { nome: '=1+"2";', vencimento, direcao, grupo, valor, pago },
}));
const calcular = (f) =>
  analisar(
    contas,
    () => ({ nome: "José" }),
    { ...inicial, ...f },
    "2026-02-01",
  );
test("Saldos parciais, vencimento hoje, agrupamentos e pesquisa", () => {
  const r = calcular({ busca: "jose" });
  assert.equal(r.total.atraso, 7000);
  assert.equal(r.total.liquido, 4000);
  assert.equal(r.total.previsto, 8000);
  assert.deepEqual(
    r.meses.map((m) => m.previsto),
    [10000, -500, -1500],
  );
  assert.equal(r.categorias.length, 2);
  assert.equal(
    calcular({ periodo: "Hoje", situacao: "Aberta" }).linhas[0].aberto,
    1500,
  );
  assert.equal(calcular({ situacao: "Em aberto" }).linhas.length, 3);
  assert.equal(
    calcular({ direcao: "Pagar", grupo: "Pessoal" }).total.pago,
    1000,
  );
});
test("Limites inclusivos, intervalo inválido e CSV filtrado", () => {
  const periodo = "Intervalo",
    inicio = "2026-02-01",
    fim = "2026-02-28";
  const r = calcular({ periodo, inicio, fim });
  assert.deepEqual(r.linhas, calcular({ periodo: "Este mês" }).linhas);
  assert.equal(r.linhas.length, 2);
  assert.ok(calcular({ periodo, inicio: fim, fim: inicio }).erro);
  assert.ok(calcular({ periodo, inicio }).erro);
  const texto = csv(r.linhas);
  assert.equal(texto.split("\r\n").length, 3);
  assert.ok(texto.includes("'=1+"));
  assert.ok(texto.includes("25,00;10,00;15,00"));
});
