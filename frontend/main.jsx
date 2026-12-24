import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  CodeXml,
  Monitor,
  ChartColumn,
  ArrowUpRight,
  ArrowRight,
  UserRound,
  CircleHelp,
  X,
  Menu,
  Globe2,
  Check,
  LogOut,
  Plus,
  ChevronRight,
  Terminal,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { guias } from "./help";
const dinheiro = (n) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = new Date().toLocaleDateString("sv-SE", {
  timeZone: "America/Sao_Paulo",
});
const dia = (s) => s.split("-").reverse().join("/");
import { api, transferir } from "./rede.js";
function Campo({ n, l, t = "text", v = "", op, livre = false, ...props }) {
  const p = { name: n, required: !livre, defaultValue: v ?? "", ...props };
  return (
    <label>
      {l}
      {op ? (
        <select {...p}>
          <option value="">Selecione</option>
          {op.map((x) => (
            <option key={x.id || x} value={x.id || x}>
              {x.nome || x}
            </option>
          ))}
        </select>
      ) : t === "area" ? (
        <textarea maxLength={1000} {...p} />
      ) : (
        <input type={t} maxLength={120} {...p} />
      )}
    </label>
  );
}
function Valor({ v = 0, livre = false }) {
  return (
    <Campo
      n="valor"
      l="Valor (R$)"
      t="number"
      min={livre ? 0 : 0.01}
      step=".01"
      max="99999999.99"
      v={v ? v / 100 : ""}
      livre={livre}
    />
  );
}
function Midia({ url }) {
  return url?.includes("/video/upload/") ? (
    <video controls preload="metadata" src={url} />
  ) : url ? (
    <img src={url} alt="" />
  ) : null;
}
function Arquivo({ n, l, v, video }) {
  const [url, set] = useState(v || ""),
    [erro, aviso] = useState(""),
    [espera, carregar] = useState(false),
    [pendente, guardar] = useState(),
    [percentual, progresso] = useState(0);
  async function enviarArquivo(envio) {
    aviso("");
    carregar(true);
    guardar(envio);
    try {
      set(await transferir(envio, progresso));
      guardar(null);
    } catch (e) {
      aviso(e.message);
    } finally {
      carregar(false);
    }
  }
  return (
    <div>
      <label>
        {l}
        <input
          type="file"
          accept={
            "image/jpeg,image/png,image/webp" +
            (video ? ",video/mp4,video/webm" : "")
          }
          disabled={espera}
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            e.target.value = "";
            progresso(0);
            enviarArquivo({ f, arquivo: crypto.randomUUID(), inicio: 0 });
          }}
        />
      </label>
      <input type="hidden" name={n} value={url} />
      {espera && <p data-envio>Enviando… {percentual}%</p>}
      {erro && (
        <div data-envio>
          <p role="alert">{erro}</p>
          <button type="button" onClick={() => enviarArquivo(pendente)}>
            Retomar
          </button>{" "}
          <button
            type="button"
            onClick={() => {
              guardar(null);
              aviso("");
            }}
          >
            Descartar envio
          </button>
        </div>
      )}
      {url && (
        <div className="mini">
          <Midia url={url} />
          <button type="button" onClick={() => set("")}>
            Remover
          </button>
        </div>
      )}
    </div>
  );
}
function Ajuda({ admin }) {
  const [busca, set] = useState("");
  const normal = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const palavras = normal(busca)
    .split(/\W+/)
    .filter(
      (x) =>
        x.length > 2 &&
        ![
          "como",
          "para",
          "uma",
          "meu",
          "minha",
          "que",
          "fazer",
          "posso",
          "quero",
        ].includes(x),
    );
  const lista = guias
    .filter((x) => !x[0] || admin)
    .map((x) => [
      x,
      palavras.filter((w) => normal(x.join(" ")).includes(w.slice(0, 6)))
        .length,
    ])
    .filter((x) => !palavras.length || x[1])
    .sort((a, b) => b[1] - a[1]);
  return (
    <>
      <p>
        Busque uma tarefa. O assistente consulta o manual deste perfil no
        navegador.
      </p>
      <input
        aria-label="Pergunta"
        placeholder="Como solicitar orçamento?"
        value={busca}
        onChange={(e) => set(e.target.value)}
      />
      {!lista.length && <p>Tente uma palavra, como “projeto”.</p>}
      {lista.map(([[, titulo, ...passos]], i) => (
        <details key={titulo} open={!!busca && i === 0}>
          <summary>{titulo}</summary>
          <ol>
            {passos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </details>
      ))}
    </>
  );
}
function App() {
  const [offline, desconectado] = useState(!navigator.onLine);
  useEffect(() => {
    function conectar() {
      desconectado(false);
      avisar("Conexão restabelecida. Retome a operação pendente.");
    }
    function perder() {
      desconectado(true);
    }
    window.addEventListener("online", conectar);
    window.addEventListener("offline", perder);
    return () => {
      window.removeEventListener("online", conectar);
      window.removeEventListener("offline", perder);
    };
  }, []);
  const [base, set] = useState(),
    [aba, ir] = useState("Site"),
    [janela, abrir] = useState(),
    [erro, falha] = useState(""),
    [ocupado, travar] = useState(false),
    [aviso, avisar] = useState(""),
    [menu, toggle] = useState(false),
    [grupo, filtrar] = useState("Todos"),
    [intencao, pedir] = useState(null),
    [filtro, buscar] = useState("");
  async function atualizar() {
    const d = await api("dados");
    set(d);
    return d;
  }
  useEffect(() => {
    atualizar().catch((e) => falha(e.message));
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => avisar(""), 4500);
    return () => clearTimeout(t);
  }, [aviso]);
  useEffect(() => {
    if (janela) {
      const d = document.querySelector("dialog");
      d.showModal();
      return () => d.close();
    }
  }, [janela?.tipo]);
  if (!base)
    return (
      <main>
        {erro || "Carregando…"}
        {erro && <button onClick={() => location.reload()}>Recarregar</button>}
      </main>
    );
  const { eu, itens, clientes } = base,
    admin = eu?.admin;
  const lista = (t) => itens.filter((x) => x.tipo === t);
  const marca = lista("marca")[0],
    m = marca.dados;
  const servicos = lista("servico")
    .filter((x) => x.dados.ativo)
    .reverse()
    .map((i) => ({ ...i, nome: i.dados.nome }));
  const projetos = lista("projeto"),
    pedidos = lista("pedido"),
    contas = itens.filter((i) => ["conta", "parcela"].includes(i.tipo)),
    cliente = (i) => clientes.find((x) => x.id === i.cliente);
  const painel = admin ? "Visão geral" : "Solicitações";
  function modal(tipo, titulo, item = {}) {
    falha("");
    toggle(false);
    abrir({ tipo, titulo, item, chave: crypto.randomUUID() });
  }
  function fechar() {
    if (!ocupado) {
      abrir(null);
      falha("");
      pedir(null);
    }
  }
  function navegar(a) {
    toggle(false);
    ir(a);
    buscar("");
    window.scrollTo(0, 0);
  }
  function solicitar(s = "") {
    if (eu) modal("pedido", "Solicitar orçamento", { servico: s });
    else {
      pedir(s);
      modal("cadastro", "Crie sua conta");
    }
  }
  const { tipo, titulo, item: i = {} } = janela || {},
    d = i.dados || {};
  async function enviar(e) {
    e.preventDefault();
    if (ocupado) return;
    if (!navigator.onLine)
      return falha(
        "Sem conexão. Os campos estão preservados nesta janela. Reconecte para enviar.",
      );
    if (e.target.querySelector("[data-envio]"))
      return falha("Conclua ou descarte o envio de mídia.");
    const b = Object.fromEntries(new FormData(e.target));
    if (i.id) Object.assign(b, { id: i.id, versao: i.versao });
    if ("valor" in b) b.valor = Math.round(Number(b.valor) * 100);
    for (const n of ["entrada", "progresso"]) if (n in b) b[n] = Number(b[n]);
    if ("formas" in b)
      b.formas = [
        ...new Set(
          b.formas
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ];
    if (["portfolio", "servico"].includes(tipo)) b.ativo = !!b.ativo;
    if (tipo === "portfolio" && !b.midia)
      return falha("Envie uma foto ou um vídeo.");
    if (tipo === "baixa") b.tipo = i.tipo;
    if (b.telefone) b.telefone = b.telefone.replace(/\D/g, "");
    travar(true);
    falha("");
    try {
      if (!janela.confirmado) {
        await api(tipo, b, janela.chave);
        abrir({ ...janela, confirmado: true });
      }
      if (tipo === "cadastro" && !eu)
        await api("entrar", { email: b.email, senha: b.senha });
      const novo = await atualizar();
      if (!novo.eu) throw Error("Sessão encerrada. Acesse novamente.");
      abrir(null);
      if (!eu) {
        navegar(novo.eu.admin ? "Visão geral" : "Solicitações");
        if (intencao !== null)
          modal("pedido", "Solicitar orçamento", { servico: intencao });
        pedir(null);
      } else {
        if (tipo === "pedido") navegar("Solicitações");
        if (tipo === "projeto") navegar("Projetos");
        avisar(
          tipo === "pedido"
            ? "Solicitação enviada. Acompanhe aqui."
            : "Alterações salvas.",
        );
      }
    } catch (e) {
      falha(e.message);
    } finally {
      travar(false);
    }
  }
  const ajuda = () => modal("ajuda", "Ajuda e autoatendimento");
  const icones = [CodeXml, Monitor, ChartColumn];
  const secoes = ["Serviços", "Portfólio"];
  const tabs = [
    ...(admin ? ["Visão geral", "Clientes"] : []),
    "Solicitações",
    "Projetos",
    ...(admin
      ? ["Financeiro", ...secoes, "Identidade", "Auditoria"]
      : ["Parcelas"]),
  ];
  const publico = aba === "Site" || !eu;
  function secao(a) {
    toggle(false);
    document.getElementById(a)?.scrollIntoView({ behavior: "smooth" });
  }
  const link = (x, r = "") =>
    x.canal === "WhatsApp"
      ? "https://wa.me/" +
        (x.telefone.length <= 11 ? "55" : "") +
        x.telefone +
        "?text=" +
        encodeURIComponent(r)
      : "mailto:" + x.email + "?body=" + encodeURIComponent(r);
  function cards(t, arr) {
    return (
      <div className="grid">
        {arr.map((x, j) => {
          const a = x.dados,
            Icon = icones[j % 3];
          return (
            <article key={x.id}>
              <Midia url={a.imagem || a.midia} />
              {t === "servico" && (
                <div className="linha">
                  <span className="icone">
                    <Icon />
                  </span>
                  <small>0{j + 1}</small>
                </div>
              )}
              <h3>{a.nome}</h3>
              <p>{a.descricao}</p>
              {!!a.valor && <b>{dinheiro(a.valor)}</b>}
              {publico ? (
                <button
                  className="texto"
                  onClick={() => solicitar(t === "servico" ? x.id : "")}
                >
                  Solicitar orçamento <ArrowUpRight />
                </button>
              ) : (
                <button onClick={() => modal(t, "Editar publicação", x)}>
                  {a.ativo ? "Publicado" : "Oculto"} · Editar
                </button>
              )}
            </article>
          );
        })}
      </div>
    );
  }
  const vitrine = lista("portfolio").filter((i) => i.dados.ativo);
  const soma = (arr, fn) => arr.reduce((v, x) => v + fn(x.dados), 0);
  const caixa = contas.filter(
    (x) => grupo === "Todos" || x.dados.grupo === grupo,
  );
  const selecionadas = (dir) => caixa.filter((x) => x.dados.direcao === dir);
  const saldo = (d) => d.valor - d.pago;
  function resumo() {
    return (
      <>
        <Campo
          n="grupo"
          l="Filtrar finanças"
          op={["Todos", "Pessoal", "Negócio"]}
          v={grupo}
          onChange={(e) => filtrar(e.target.value || "Todos")}
        />
        <div className="grid">
          {["Receber", "Pagar"].map((dir, j) => {
            const a = selecionadas(dir),
              total = soma(a, (d) => d.valor),
              pago = soma(a, (d) => d.pago);
            return (
              <article key={dir}>
                <small>A {dir.toLowerCase()}</small>
                <h2>{dinheiro(total - pago)}</h2>
                <progress value={pago} max={total || 1} />
                <p>
                  {j ? "Pago" : "Recebido"} · {dinheiro(pago)}
                </p>
              </article>
            );
          })}
          <article>
            <small>Saldo realizado</small>
            <h2>
              {dinheiro(
                soma(caixa, (d) => d.pago * (d.direcao === "Pagar" ? -1 : 1)),
              )}
            </h2>
            <p>
              Em atraso ·{" "}
              {dinheiro(
                soma(
                  caixa.filter((x) => x.dados.vencimento < hoje),
                  saldo,
                ),
              )}
            </p>
          </article>
        </div>
      </>
    );
  }
  const filtra = (x) =>
    JSON.stringify(x).toLowerCase().includes(filtro.toLowerCase());
  const visualizar = (arr, fn) => {
    const v = arr.filter((x) => filtra([x, cliente(x)]));
    return v.length ? (
      v.map((x) => <article key={x.id}>{fn(x, x.dados, cliente(x))}</article>)
    ) : (
      <p>Nenhum registro encontrado.</p>
    );
  };
  return (
    <div style={{ "--cor": m.cor }}>
      {offline && (
        <div role="status">
          Sem conexão · Dados exibidos podem estar desatualizados
        </div>
      )}
      <header>
        <div className="wrap barra">
          <button className="marca" onClick={() => navegar("Site")}>
            {m.logo ? <img src={m.logo} /> : <CodeXml />}
            {m.nome}
          </button>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(!menu)}
          >
            <Menu />
          </button>
          <nav className={menu ? "aberto" : ""}>
            {publico ? (
              <>
                <button onClick={() => navegar("Site")}>Início</button>
                {secoes.map((a) => (
                  <button key={a} onClick={() => secao(a)}>
                    {a}
                  </button>
                ))}
              </>
            ) : (
              <button onClick={() => navegar("Site")}>Ver site</button>
            )}
            <button onClick={ajuda}>
              <CircleHelp /> Ajuda
            </button>
            {!publico && (
              <button
                onClick={async () => {
                  try {
                    await api("sair", {});
                    location.reload();
                  } catch (e) {
                    avisar(e.message);
                  }
                }}
              >
                <LogOut /> Sair
              </button>
            )}
          </nav>
          {publico && (
            <button
              className="acesso"
              onClick={() =>
                eu ? navegar(painel) : modal("entrar", "Acessar minha conta")
              }
            >
              <UserRound />
              {eu ? "Meu painel" : "Entrar"}
            </button>
          )}
        </div>
      </header>
      {publico ? (
        <>
          <div className="fundo">
            <div className="wrap hero">
              <div className="copy">
                <small>
                  <span className="ponto" /> Projetos 100% remotos
                </small>
                <h1>
                  {m.nome}
                  <em>.</em>
                </h1>
                <h2>
                  {m.titulo ===
                  "Desenvolvedor Full Stack & Especialista em Dados" ? (
                    <>
                      Desenvolvedor <em>Full Stack</em>
                      <br />& Especialista em <em>Dados</em>
                    </>
                  ) : (
                    m.titulo
                  )}
                </h2>
                <p>{m.descricao}</p>
                <div className="acoes">
                  <button className="primario" onClick={() => solicitar()}>
                    Solicitar orçamento <ArrowUpRight />
                  </button>
                  <button onClick={() => secao("Portfólio")}>
                    Ver portfólio <ArrowRight />
                  </button>
                </div>
              </div>
              <div className="retrato">
                <div
                  className={m.foto ? "foto nova" : "foto"}
                  style={
                    m.foto ? { backgroundImage: "url(" + m.foto + ")" } : {}
                  }
                />
                <span className="chip">
                  <Terminal /> Full Stack
                </span>
                <span className="chip bi">
                  <ChartColumn /> Data & BI
                </span>
              </div>
            </div>
          </div>
          <div className="tech">
            <div className="wrap">
              {["React", "Node.js", "Python", "SQL", "Power BI", "Java"].map(
                (x, j) => (
                  <span key={x}>
                    <b>{["⚛", "⬡", "Py", "◉", "▟", "♨"][j]}</b>
                    {x}
                  </span>
                ),
              )}
            </div>
          </div>
          <main className="wrap">
            <section id="Serviços">
              <small>01 / Serviços</small>
              <h2>
                Como posso ajudar<em>?</em>
              </h2>
              {cards("servico", servicos)}
            </section>
            <section id="Portfólio">
              <small>02 / Portfólio</small>
              <h2>
                Projetos realizados<em>.</em>
              </h2>
              {vitrine.length ? (
                cards("portfolio", vitrine)
              ) : (
                <article>
                  <p>
                    Os projetos autorizados para divulgação aparecerão aqui.
                  </p>
                  <button onClick={() => solicitar()}>
                    Conversar sobre meu projeto <ArrowRight />
                  </button>
                </article>
              )}
            </section>
            <footer>
              <Globe2 /> Atendimento remoto no Brasil e no exterior{" "}
              <button onClick={ajuda}>Ajuda</button>
            </footer>
          </main>
        </>
      ) : (
        <main className="wrap painel">
          <small>
            {admin ? "Administração" : "Área do cliente"} / {eu.nome}
          </small>
          <div className="tabs">
            {tabs.map((a) => (
              <button
                className={aba === a ? "ativo" : ""}
                key={a}
                onClick={() => navegar(a)}
              >
                {a}
              </button>
            ))}
          </div>
          <h1>{aba}</h1>
          {aba === "Visão geral" ? (
            <>
              <div className="grid">
                {[
                  ["Clientes", clientes.length],
                  [
                    "Solicitações",
                    pedidos.filter((x) => x.dados.estado === "Recebido")
                      .length + " novas",
                  ],
                  [
                    "Projetos",
                    projetos.filter((x) => x.dados.estado !== "Entregue")
                      .length + " em aberto",
                  ],
                ].map(([a, n]) => (
                  <button key={a} onClick={() => navegar(a)}>
                    {a} · {n}
                    <ChevronRight />
                  </button>
                ))}
              </div>
              {resumo()}
            </>
          ) : (
            aba !== "Identidade" && (
              <input
                placeholder="Pesquisar registros"
                value={filtro}
                onChange={(e) => buscar(e.target.value)}
              />
            )
          )}
          {aba === "Auditoria" && admin && (
            <>
              <p>
                Últimas 100 alterações confirmadas. Pesquise por ação, operador
                ou identificador.
              </p>
              {visualizar(base.auditoria, (x) => (
                <>
                  <small>{new Date(x.criado).toLocaleString("pt-BR")}</small>
                  <h3>
                    {x.acao} · {x.nome}
                  </h3>
                  <p>{x.registro}</p>
                </>
              ))}
            </>
          )}
          {aba === "Clientes" && (
            <>
              <button onClick={() => modal("cadastro", "Cadastrar cliente")}>
                <Plus /> Novo cliente
              </button>
              {visualizar(clientes, (x) => (
                <>
                  <h3>{x.nome}</h3>
                  <p>
                    {x.email} · {x.telefone}
                  </p>
                  <a href={link({ ...x, canal: "WhatsApp" })}>WhatsApp</a> ·{" "}
                  <a href={link(x)}>E-mail</a>
                </>
              ))}
            </>
          )}
          {aba === "Solicitações" && (
            <>
              <button className="primario" onClick={() => solicitar()}>
                <Plus /> Solicitar orçamento
              </button>
              {visualizar(pedidos, (x, a, c) => (
                <>
                  <small>
                    {a.estado} · {a.tipo} · {dia(x.criado.slice(0, 10))}
                  </small>
                  <h3>
                    {a.nome} · {a.servico}
                  </h3>
                  <p>{a.objetivo}</p>
                  <p>Recursos · {a.recursos}</p>
                  <p>{a.detalhes}</p>
                  <p>
                    Prazo · {a.prazo || "A definir"} / Investimento ·{" "}
                    {a.orcamento || "A definir"}
                  </p>
                  {a.resposta && <blockquote>{a.resposta}</blockquote>}
                  {admin && c && (
                    <>
                      <p>
                        {c.nome} · {c.telefone} · {c.email}
                      </p>
                      <div className="acoes">
                        <a
                          href={link({ ...c, canal: a.canal }, a.resposta)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Responder por {a.canal} ↗
                        </a>
                        {a.estado !== "Aprovado" && (
                          <>
                            <button
                              onClick={() =>
                                modal("resposta", "Atualizar solicitação", x)
                              }
                            >
                              Registrar resposta
                            </button>
                            <button
                              onClick={() =>
                                modal("projeto", "Criar projeto", x)
                              }
                            >
                              Criar projeto
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </>
              ))}
            </>
          )}
          {aba === "Projetos" &&
            visualizar(projetos, (x, a, c) => (
              <>
                <small>
                  {a.estado} · {a.progresso}%
                </small>
                <h3>{a.nome}</h3>
                <progress value={a.progresso} max="100" />
                <p>
                  {c?.nome} · {dinheiro(a.valor)} · {dia(a.inicio)} até{" "}
                  {dia(a.entrega)}
                </p>
                <p>{a.notas}</p>
                {contas
                  .filter((y) => y.origem === x.id)
                  .map((y) => (
                    <p key={y.id}>
                      {y.dados.nome} · {dinheiro(y.dados.valor)} ·{" "}
                      {saldo(y.dados) ? "Em aberto" : "Quitada"}
                    </p>
                  ))}
                {admin && (
                  <button
                    onClick={() => modal("andamento", "Atualizar projeto", x)}
                  >
                    Editar andamento
                  </button>
                )}
              </>
            ))}
          {["Financeiro", "Parcelas"].includes(aba) && (
            <>
              {admin && (
                <>
                  {resumo()}
                  <button onClick={() => modal("conta", "Nova conta")}>
                    <Plus /> Nova conta
                  </button>
                </>
              )}
              {visualizar(admin ? caixa : contas, (x, a, c) => (
                <>
                  <small>
                    {admin ? a.grupo + " · " + a.direcao : "Parcela"} ·{" "}
                    {saldo(a)
                      ? a.vencimento < hoje
                        ? "Vencida"
                        : "Aberta"
                      : "Quitada"}
                  </small>
                  <h3>
                    {a.nome} · {dinheiro(a.valor)}
                  </h3>
                  <p>
                    {c?.nome} {dia(a.vencimento)} · {a.forma} · Saldo{" "}
                    {dinheiro(saldo(a))}
                  </p>
                  {a.historico?.map((h, k) => (
                    <p key={k}>
                      {dia(h.data.slice(0, 10))} · {h.forma} ·{" "}
                      {dinheiro(h.valor)}
                    </p>
                  ))}
                  {admin && (
                    <button
                      onClick={() => modal("baixa", "Registrar movimento", x)}
                    >
                      Baixa ou estorno
                    </button>
                  )}
                </>
              ))}
            </>
          )}
          {secoes.includes(aba) &&
            (() => {
              const t = aba === "Serviços" ? "servico" : "portfolio";
              return (
                <>
                  <button onClick={() => modal(t, "Nova publicação")}>
                    <Plus /> Nova publicação
                  </button>
                  {cards(t, lista(t).filter(filtra))}
                </>
              );
            })()}
          {aba === "Identidade" && (
            <article>
              <h2>{m.nome}</h2>
              <p>{m.titulo}</p>
              <p>
                Entrada de {m.entrada}% ·{" "}
                {m.formas.join(", ") || "Configure os meios de recebimento"}
              </p>
              <button
                onClick={() =>
                  modal("marca", "Identidade e recebimentos", marca)
                }
              >
                Editar configurações
              </button>
            </article>
          )}
        </main>
      )}
      {aviso && <div role="status">{aviso}</div>}
      {janela && (
        <dialog
          aria-label={titulo}
          onCancel={(e) => {
            e.preventDefault();
            fechar();
          }}
        >
          <div className="linha">
            <h2>{titulo}</h2>
            <button aria-label="Fechar" onClick={fechar}>
              <X />
            </button>
          </div>
          {tipo === "ajuda" ? (
            <Ajuda admin={admin} />
          ) : (
            <form key={tipo} onSubmit={enviar}>
              {offline && <p>Sem conexão. Mantenha esta janela aberta.</p>}
              {janela.confirmado && !ocupado && (
                <p>
                  Gravação confirmada. Envie novamente para atualizar a tela sem
                  repetir a gravação.
                </p>
              )}
              {["entrar", "cadastro"].includes(tipo) && (
                <>
                  {tipo === "cadastro" && (
                    <>
                      <Campo n="nome" l="Nome completo" />
                      <Campo
                        n="telefone"
                        l="WhatsApp com DDD"
                        pattern="[0-9]{10,15}"
                        placeholder="Somente números"
                      />
                    </>
                  )}
                  <Campo n="email" l="E-mail" t="email" />
                  <Campo
                    n="senha"
                    l="Senha (mínimo 10 caracteres)"
                    t="password"
                    minLength={10}
                  />
                  {!eu && (
                    <button
                      type="button"
                      className="texto"
                      onClick={() =>
                        tipo === "entrar"
                          ? modal("cadastro", "Crie sua conta")
                          : modal("entrar", "Acessar minha conta")
                      }
                    >
                      {tipo === "entrar" ? "Criar conta" : "Já tenho conta"}
                    </button>
                  )}
                </>
              )}
              {tipo === "pedido" && (
                <>
                  {admin && (
                    <Campo
                      n="cliente"
                      l="Cliente"
                      op={clientes.map((c) => ({
                        ...c,
                        nome: c.nome + " · " + c.email,
                      }))}
                    />
                  )}
                  <Campo
                    n="tipo"
                    l="Solicitação"
                    op={["Orçamento", "Cotação"]}
                    v="Orçamento"
                  />
                  <Campo
                    n="servico"
                    l="Serviço"
                    op={servicos}
                    v={i.servico}
                    onChange={(e) =>
                      abrir({
                        ...janela,
                        item: { ...i, servico: e.target.value },
                      })
                    }
                  />
                  <Campo n="nome" l="Nome do projeto" />
                  <Campo
                    n="objetivo"
                    l="Qual problema quer resolver? Quem vai usar?"
                    t="area"
                  />
                  <Campo
                    n="recursos"
                    l={
                      /BI|dados/i.test(
                        servicos.find((x) => x.id === i.servico)?.nome,
                      )
                        ? "Quais indicadores, fontes de dados e frequência de atualização?"
                        : /site|landing/i.test(
                              servicos.find((x) => x.id === i.servico)?.nome,
                            )
                          ? "Quais páginas, formulários e ações de conversão?"
                          : "Funcionalidades, perfis de acesso e plataformas necessárias"
                    }
                    t="area"
                  />
                  <Campo
                    n="detalhes"
                    l="Plataformas, integrações, fontes de dados e referências"
                    livre
                    t="area"
                  />
                  <Campo n="prazo" l="Prazo desejado" livre />
                  <Campo n="orcamento" l="Faixa de investimento" livre />
                  <Campo
                    n="canal"
                    l="Contato preferido"
                    op={["WhatsApp", "E-mail"]}
                    v="WhatsApp"
                  />
                </>
              )}
              {tipo === "resposta" && (
                <>
                  <Campo
                    n="estado"
                    l="Situação"
                    op={[
                      "Recebido",
                      "Em análise",
                      "Proposta enviada",
                      "Recusado",
                    ]}
                    v={d.estado}
                  />
                  <Campo
                    n="resposta"
                    l="Resposta visível ao cliente"
                    t="area"
                    v={d.resposta}
                    livre
                  />
                </>
              )}
              {tipo === "projeto" && (
                <>
                  <Campo n="nome" l="Projeto" v={d.nome} />
                  <Valor
                    v={
                      lista("servico").find((s) => s.id === i.origem)?.dados
                        .valor
                    }
                  />
                  <Campo n="inicio" l="Início" t="date" v={hoje} />
                  <Campo n="entrega" l="Entrega e vencimento final" t="date" />
                  <Campo
                    n="entrada"
                    l="Entrada (%) · restante na entrega"
                    t="number"
                    min="0"
                    max="100"
                    v={m.entrada}
                  />
                  <Campo n="forma" l="Forma de recebimento" op={m.formas} />
                  {!m.formas.length && (
                    <p>
                      Cadastre uma forma em Identidade antes de criar o projeto.
                    </p>
                  )}
                </>
              )}
              {tipo === "andamento" && (
                <>
                  <Campo
                    n="estado"
                    l="Etapa"
                    v={d.estado}
                    op={[
                      "Aguardando entrada",
                      "Em desenvolvimento",
                      "Em revisão",
                      "Entregue",
                      "Pausado",
                    ]}
                  />
                  <Campo
                    n="progresso"
                    t="number"
                    min="0"
                    max="100"
                    l="Progresso (%)"
                    v={d.progresso}
                  />
                  <Campo
                    n="entrega"
                    l="Previsão de entrega (mantém o vencimento contratado)"
                    t="date"
                    v={d.entrega}
                  />
                  <Campo
                    n="notas"
                    l="Atualização para o cliente"
                    t="area"
                    v={d.notas}
                    livre
                  />
                </>
              )}
              {tipo === "conta" && (
                <>
                  <Campo n="nome" l="Descrição" />
                  <Campo n="grupo" l="Categoria" op={["Pessoal", "Negócio"]} />
                  <Campo n="direcao" l="Operação" op={["Pagar", "Receber"]} />
                  <Valor />
                  <Campo n="vencimento" l="Vencimento" t="date" />
                  <Campo n="forma" l="Forma prevista" livre />
                </>
              )}
              {tipo === "baixa" && (
                <>
                  <p>
                    Liquidado {dinheiro(d.pago)} · Em aberto{" "}
                    {dinheiro(saldo(d))}
                  </p>
                  <Valor v={saldo(d) || d.pago} />
                  <Campo n="forma" l="Forma utilizada" v={d.forma} />
                  <label>
                    <input
                      type="checkbox"
                      name="estorno"
                      defaultChecked={!saldo(d)}
                    />{" "}
                    Estornar valor já liquidado
                  </label>
                </>
              )}
              {["marca", "servico", "portfolio"].includes(tipo) && (
                <>
                  <Campo n="nome" l="Nome" v={d.nome} />
                  <Campo n="descricao" l="Descrição" t="area" v={d.descricao} />
                  {tipo === "marca" ? (
                    <>
                      <Campo n="titulo" l="Título" v={d.titulo} />
                      <Campo n="cor" l="Cor de destaque" t="color" v={d.cor} />
                      <Arquivo n="logo" l="Logo" v={d.logo} />
                      <Arquivo n="foto" l="Retrato da capa" v={d.foto} />
                      <Campo
                        n="formas"
                        l="Formas de recebimento separadas por vírgula"
                        v={d.formas.join(", ")}
                        livre
                      />
                      <Campo
                        n="entrada"
                        l="Entrada padrão (%)"
                        t="number"
                        min="0"
                        max="100"
                        v={d.entrada}
                      />
                    </>
                  ) : (
                    <>
                      {tipo === "servico" ? (
                        <>
                          <Valor v={d.valor} livre />
                          <Arquivo n="imagem" l="Imagem" v={d.imagem} />
                        </>
                      ) : (
                        <Arquivo
                          n="midia"
                          l="Foto ou vídeo (até 50 MB)"
                          video
                          v={d.midia}
                        />
                      )}
                      <label>
                        <input
                          type="checkbox"
                          name="ativo"
                          defaultChecked={d.ativo}
                        />{" "}
                        Publicar no site
                      </label>
                    </>
                  )}
                </>
              )}
              {erro && <p role="alert">{erro}</p>}
              <button className="primario" disabled={ocupado}>
                {ocupado
                  ? "Aguarde…"
                  : {
                      entrar: "Entrar",
                      cadastro: "Cadastrar",
                      pedido: "Enviar solicitação",
                      projeto: "Criar projeto e parcelas",
                    }[tipo] || "Salvar"}
              </button>
            </form>
          )}
        </dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
