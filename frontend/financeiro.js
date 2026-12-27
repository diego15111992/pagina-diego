const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export const dinheiro = (n) => moeda.format(n / 100);
export const dia = (s) => s.split("-").reverse().join("/");
export const inicial = {
  periodo: "Todos",
  inicio: "",
  fim: "",
  grupo: "",
  direcao: "",
  situacao: "",
  busca: "",
};
const normalizar = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function limites(f, hoje) {
  if (f.periodo === "Data específica") return [f.inicio, f.inicio];
  if (f.periodo === "Intervalo") return [f.inicio, f.fim];
  if (f.periodo === "Hoje") return [hoje, hoje];
  if (f.periodo === "Este mês") {
    const [ano, mes] = hoje.split("-");
    return [
      hoje.slice(0, 7) + "-01",
      new Date(Date.UTC(+ano, +mes, 0)).toISOString().slice(0, 10),
    ];
  }
  return [null, null];
}
function totais(linhas) {
  const t = {
    receber: 0,
    pagar: 0,
    recebido: 0,
    pago: 0,
    atraso: 0,
    vencidas: 0,
  };
  for (const a of linhas) {
    const entrada = a.direcao === "Receber";
    t[entrada ? "receber" : "pagar"] += a.valor;
    t[entrada ? "recebido" : "pago"] += a.pago;
    if (a.estado === "Vencida") {
      t.atraso += a.aberto;
      t.vencidas++;
    }
  }
  return { ...t, liquido: t.recebido - t.pago, previsto: t.receber - t.pagar };
}
export function analisar(contas, cliente, f, hoje) {
  const [de, ate] = limites(f, hoje);
  const erro =
    de === "" || ate === ""
      ? "Preencha as datas do filtro."
      : de > ate
        ? "A data final deve ser igual ou posterior à inicial."
        : "";
  const busca = normalizar(f.busca.trim());
  const linhas = [];
  for (const item of contas) {
    const a = item.dados;
    if (
      erro ||
      (de && (a.vencimento < de || a.vencimento > ate)) ||
      (f.grupo && a.grupo !== f.grupo) ||
      (f.direcao && a.direcao !== f.direcao)
    )
      continue;
    const aberto = a.valor - a.pago;
    const estado = !aberto
      ? "Quitada"
      : a.vencimento < hoje
        ? "Vencida"
        : "Aberta";
    if (
      f.situacao &&
      (f.situacao === "Em aberto" ? !aberto : f.situacao !== estado)
    )
      continue;
    const pessoa = cliente(item)?.nome || "";
    if (
      busca &&
      !normalizar([a.nome, pessoa, a.forma].join(" ")).includes(busca)
    )
      continue;
    linhas.push({ ...a, item, pessoa, aberto, estado });
  }
  linhas.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  function agrupar(chave) {
    const mapa = new Map();
    for (const a of linhas) {
      const nome = chave(a);
      if (!mapa.has(nome)) mapa.set(nome, []);
      mapa.get(nome).push(a);
    }
    return Array.from(mapa, ([nome, itens]) => ({
      nome,
      quantidade: itens.length,
      ...totais(itens),
    }));
  }
  const periodo = !de
    ? "Todos os vencimentos"
    : de === ate
      ? dia(de)
      : dia(de) + " a " + dia(ate);
  const descricao = [periodo, f.grupo, f.direcao, f.situacao, f.busca.trim()]
    .filter(Boolean)
    .join(" · ");
  return {
    erro,
    descricao,
    linhas,
    total: totais(linhas),
    meses: agrupar((a) => a.vencimento.slice(0, 7)),
    categorias: agrupar((a) => a.grupo),
  };
}
