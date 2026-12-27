import React, { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Clock3,
  Plus,
  RotateCcw,
  FileText,
  FileSpreadsheet,
  FileDown,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import { analisar, inicial, dinheiro, dia } from "./financeiro.js";
import { exportar } from "./exportar.js";
import "./financeiro.css";

function Indicadores({ total: t }) {
  return (
    <div className="fin-numeros">
      {[
        [
          "A receber",
          t.receber - t.recebido,
          ArrowDownLeft,
          "entrada",
          "Recebido",
          t.recebido,
        ],
        ["A pagar", t.pagar - t.pago, ArrowUpRight, "saida", "Pago", t.pago],
        [
          "Saldo realizado",
          t.liquido,
          Wallet,
          "saldo",
          "Saldo previsto",
          t.previsto,
        ],
        [
          "Em atraso",
          t.atraso,
          Clock3,
          "atraso",
          t.vencidas === 1
            ? "1 conta vencida"
            : t.vencidas + " contas vencidas",
        ],
      ].map(([nome, valor, Icon, classe, info, n]) => (
        <div className={"fin-bloco " + classe} key={nome}>
          <div className="fin-flex">
            <strong>{nome}</strong>
            <Icon />
          </div>
          <b
            data-longo={
              Math.abs(valor) >= 1000000 || Math.abs(n) >= 1000000
                ? ""
                : undefined
            }
          >
            {dinheiro(valor)}
          </b>
          <span>
            {info} {n !== undefined && dinheiro(n)}
          </span>
        </div>
      ))}
    </div>
  );
}

function Evolucao({ meses }) {
  const [modo, mudar] = useState("Previsto");
  const realizado = modo === "Liquidado";
  const dados = meses.map((m) => ({
    nome: m.nome,
    entrada: realizado ? m.recebido : m.receber,
    saida: realizado ? m.pago : m.pagar,
  }));
  const max = dados.reduce((p, m) => Math.max(p, m.entrada, m.saida), 1);
  return (
    <div className="fin-bloco">
      <div className="fin-flex">
        <h2>Evolução mensal</h2>
        <select
          aria-label="Valores do gráfico"
          value={modo}
          onChange={(e) => mudar(e.target.value)}
        >
          <option>Previsto</option>
          <option>Liquidado</option>
        </select>
      </div>
      <p>Por mês de vencimento · meses com lançamentos</p>
      <div className="fin-legenda">
        <span className="entrada">{realizado ? "Recebido" : "A receber"}</span>
        <span className="saida">{realizado ? "Pago" : "A pagar"}</span>
      </div>
      <div className="fin-grafico" tabIndex={0} aria-label="Comparativo mensal">
        {dados.map((m) => (
          <div key={m.nome}>
            <strong>
              {m.nome.slice(5)}/{m.nome.slice(0, 4)}
            </strong>
            {["entrada", "saida"].map((k) => (
              <div key={k} className={k}>
                <div>
                  <div style={{ width: (m[k] / max) * 100 + "%" }} />
                </div>
                <span>{dinheiro(m[k])}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
function Categorias({ categorias, escolher }) {
  return (
    <div className="fin-bloco">
      <h2>Por categoria</h2>
      <p>Valores em aberto · selecione para filtrar</p>
      {categorias.map((c) => {
        const receber = c.receber - c.recebido,
          pagar = c.pagar - c.pago;
        return (
          <button
            key={c.nome}
            className="fin-categoria"
            onClick={() => escolher(c.nome)}
          >
            <span className="fin-flex">
              <strong>{c.nome}</strong>
              <span>
                {c.quantidade} {c.quantidade === 1 ? "conta" : "contas"}
              </span>
            </span>
            <span className="fin-faixa">
              <span
                style={{
                  width: (100 * receber) / (receber + pagar || 1) + "%",
                }}
              />
              <span
                style={{ width: (100 * pagar) / (receber + pagar || 1) + "%" }}
              />
            </span>
            <span className="fin-flex">
              <span className="entrada">Receber {dinheiro(receber)}</span>
              <span className="saida">Pagar {dinheiro(pagar)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Registro({ a, modal }) {
  return (
    <details className="fin-registro">
      <summary>
        <span>
          <strong>{a.nome}</strong>
          <span>
            {[a.pessoa, a.grupo, a.direcao].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span>{dia(a.vencimento)}</span>
        <span className={"fin-estado " + a.estado}>{a.estado}</span>
        <span>{dinheiro(a.valor)}</span>
        <strong className={a.direcao === "Receber" ? "entrada" : "saida"}>
          {dinheiro(a.aberto)}
        </strong>
        <ChevronDown />
      </summary>
      <div className="fin-detalhe">
        <div>
          <strong>Liquidado {dinheiro(a.pago)}</strong>
          {a.forma && " · Previsão por " + a.forma}
          {a.historico?.map((h, i) => (
            <p key={i}>
              {new Date(h.data).toLocaleDateString("pt-BR", {
                timeZone: "America/Sao_Paulo",
              })}{" "}
              · {h.valor < 0 ? "Estorno" : "Baixa"} · {h.forma} ·{" "}
              {dinheiro(h.valor)}
            </p>
          ))}
        </div>
        <button onClick={() => modal("baixa", "Registrar movimento", a.item)}>
          Baixa ou estorno
        </button>
      </div>
    </details>
  );
}
export function Financeiro({ contas, cliente, hoje, modal, compacto = false }) {
  const [f, definirFiltros] = useState(inicial),
    [indice, definirIndice] = useState(0),
    [gerando, gerar] = useState(""),
    [falha, avisar] = useState("");
  const r = analisar(contas, cliente, f, hoje);
  const tamanho = 25;
  const paginas = Math.ceil(r.linhas.length / tamanho);
  const pagina = Math.min(indice, Math.max(0, paginas - 1));
  const inicio = pagina * tamanho;
  const tituloLista = React.useRef(null);
  function filtrar(filtros) {
    definirFiltros(filtros);
    definirIndice(0);
  }
  function paginacao() {
    if (paginas < 2) return null;
    function navegar(destino) {
      definirIndice(destino);
      tituloLista.current.focus({ preventScroll: true });
      tituloLista.current.scrollIntoView({ block: "start" });
    }
    return (
      <div className="fin-paginas">
        <button disabled={!pagina} onClick={() => navegar(pagina - 1)}>
          Anterior
        </button>
        <span aria-live="polite">
          {pagina + 1} de {paginas}
        </span>
        <button
          disabled={pagina + 1 === paginas}
          onClick={() => navegar(pagina + 1)}
        >
          Próxima
        </button>
      </div>
    );
  }
  function campo(k, nome, op) {
    return (
      <label>
        {nome}
        <select
          aria-label={nome}
          value={f[k]}
          onChange={(e) => filtrar({ ...f, [k]: e.target.value })}
        >
          {op.map((x) => (
            <option key={x} value={x}>
              {x || "Todas"}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function data(k, nome) {
    return (
      <label>
        {nome}
        <input
          type="date"
          value={f[k]}
          onChange={(e) => filtrar({ ...f, [k]: e.target.value })}
        />
      </label>
    );
  }
  async function baixar(tipo) {
    gerar(tipo);
    avisar("");
    try {
      await exportar(tipo, r, hoje);
    } catch {
      avisar("Não foi possível gerar o arquivo. Tente novamente.");
    } finally {
      gerar("");
    }
  }
  const categoria = campo("grupo", "Categoria", ["", "Negócio", "Pessoal"]);
  if (compacto)
    return (
      <div className="fin">
        <div className="fin-flex">
          <h2>Resumo financeiro</h2>
          {categoria}
        </div>
        <Indicadores total={r.total} />
      </div>
    );
  return (
    <div className="fin">
      <div className="fin-flex">
        <div className="fin-acoes">
          <strong>Exportar</strong>
          {[
            ["PDF", FileText],
            ["Excel", FileSpreadsheet],
            ["CSV", FileDown],
          ].map(([tipo, Icon]) => (
            <button
              key={tipo}
              disabled={!!gerando || !r.linhas.length}
              onClick={() => baixar(tipo)}
            >
              <Icon />
              {gerando === tipo ? "Gerando…" : tipo}
            </button>
          ))}
        </div>
        <button
          className="primario"
          onClick={() => modal("conta", "Nova conta")}
        >
          <Plus />
          Nova conta
        </button>
      </div>
      {falha && <p role="alert">{falha}</p>}
      <div className="fin-bloco">
        <div className="fin-flex">
          <strong className="fin-acoes">
            <SlidersHorizontal />
            Filtros por vencimento
          </strong>
          <button
            className="fin-limpar"
            onClick={() => {
              filtrar(inicial);
              avisar("");
            }}
          >
            <RotateCcw />
            Limpar filtros
          </button>
        </div>
        <div className="fin-filtros">
          {campo("periodo", "Período", [
            "Todos",
            "Hoje",
            "Este mês",
            "Data específica",
            "Intervalo",
          ])}
          {f.periodo === "Data específica" && data("inicio", "Data")}
          {f.periodo === "Intervalo" && (
            <>
              {data("inicio", "Data inicial")}
              {data("fim", "Data final")}
            </>
          )}
          {categoria}
          {campo("direcao", "Operação", ["", "Receber", "Pagar"])}
          {campo("situacao", "Situação", [
            "",
            "Em aberto",
            "Aberta",
            "Vencida",
            "Quitada",
          ])}
          <label>
            Pesquisar
            <input
              type="search"
              placeholder="Descrição, cliente ou forma"
              maxLength={120}
              value={f.busca}
              onChange={(e) => filtrar({ ...f, busca: e.target.value })}
            />
          </label>
        </div>
      </div>
      {r.erro ? (
        <p role="alert">{r.erro}</p>
      ) : (
        <>
          <Indicadores total={r.total} />
          {r.linhas.length ? (
            <>
              <div className="fin-analise">
                <Evolucao meses={r.meses} />
                <Categorias
                  categorias={r.categorias}
                  escolher={(grupo) => filtrar({ ...f, grupo })}
                />
              </div>
              <div className="fin-bloco">
                <div className="fin-flex">
                  <h2 tabIndex={-1} ref={tituloLista}>
                    Contas ({r.linhas.length})
                  </h2>
                  <p>
                    Abra uma conta para ver o histórico ou registrar uma baixa.
                  </p>
                </div>
                {paginacao()}
                <div className="fin-cabecalho">
                  <span>Descrição</span>
                  <span>Vencimento</span>
                  <span>Situação</span>
                  <span>Valor</span>
                  <span>Em aberto</span>
                </div>
                {r.linhas.slice(inicio, inicio + tamanho).map((a) => (
                  <Registro key={a.item.id} a={a} modal={modal} />
                ))}
                {paginacao()}
              </div>
            </>
          ) : (
            <p>
              Nenhuma conta encontrada. Ajuste os filtros ou cadastre uma nova
              conta.
            </p>
          )}
        </>
      )}
    </div>
  );
}
