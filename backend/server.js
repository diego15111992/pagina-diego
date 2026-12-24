import { falhaInicial } from "./diagnostico.js";
import { imagens, referencia } from "./imagens.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";
import { readFileSync } from "node:fs";
import { operacoes } from "./operacoes.js";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";
const raiz = fileURLToPath(new URL("../", import.meta.url));
dotenv.config({ path: path.join(raiz, ".env"), quiet: true });
const texto = z.string().trim().min(1).max(3000),
  curto = texto.max(120),
  opc = z.string().trim().max(1000).default(""),
  id = z.uuid(),
  valor = z.number().int().min(1).max(9999999999),
  data = z.iso.date(),
  email = z.email().max(254).toLowerCase(),
  senha = z.string().min(10).max(128);
const conta = z.object({
  nome: curto,
  email,
  telefone: z.string().regex(/^\d{10,15}$/),
  senha,
});
const hash = (s) => createHash("sha256").update(s).digest("hex");
const chave = () => randomBytes(32).toString("hex");
async function proteger(s, sal = chave()) {
  return sal + ":" + (await promisify(scrypt)(s, sal, 64)).toString("hex");
}
function exigir(ok, msg = "Confira os campos.", status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { codigo: status });
}
const perfil = {
  nome: "Diego Dias",
  titulo: "Desenvolvedor Full Stack & Especialista em Dados",
  descricao:
    "Transformando ideias em soluções digitais e decisões mais inteligentes.",
  cor: "#34d5ff",
  foto: "",
  logo: "",
  formas: [],
  entrada: 50,
};
const catalogo = [
  ["Desenvolvimento de sistemas", "Aplicações web, desktop e APIs sob medida."],
  ["Landing pages e sites", "Páginas modernas, rápidas e responsivas."],
  [
    "Análise de dados e BI",
    "Dashboards, relatórios e automações com Power BI.",
  ],
];
export async function criar(env) {
  env = {
    ...env,
    STUDIO_DATABASE_URL: env.STUDIO_DATABASE_URL || env.URL_DO_BANCO_DE_DADOS,
    NEON_STORAGE_ENDPOINT: env.NEON_STORAGE_ENDPOINT || env.AWS_ENDPOINT_URL_S3,
    NEON_STORAGE_REGION: env.NEON_STORAGE_REGION || env.AWS_REGION,
    NEON_STORAGE_ACCESS_KEY_ID: env.NEON_STORAGE_ACCESS_KEY_ID || env.AWS_ACCESS_KEY_ID,
    NEON_STORAGE_SECRET_ACCESS_KEY: env.NEON_STORAGE_SECRET_ACCESS_KEY || env.AWS_SECRET_ACCESS_KEY,
  };
  const prod = env.NODE_ENV === "production";
  if (prod && !env.STUDIO_DATABASE_URL)
    falhaInicial("S01", "Configure STUDIO_DATABASE_URL do Studio.");
  if (prod && !/^postgres(ql)?:\/\//i.test(env.STUDIO_DATABASE_URL)) falhaInicial("S02");
  if (
    prod &&
    !["require", "verify-ca", "verify-full"].includes(
      new URL(env.STUDIO_DATABASE_URL).searchParams.get("sslmode"),
    )
  )
    falhaInicial("S03","Exija TLS na conexão do Studio.");
  const db = env.STUDIO_DATABASE_URL
    ? new pg.Pool({
        connectionString: env.STUDIO_DATABASE_URL,
        max: 4,
        connectionTimeoutMillis: 5000,
        statement_timeout: 15000,
        idleTimeoutMillis: 10000,
      })
    : new (await import("@electric-sql/pglite")).PGlite(
        env.MEMORIA ? undefined : path.join(raiz, ".dados"),
      );
  const { q, gravar } = operacoes(db, !!env.STUDIO_DATABASE_URL);
  if (env.STUDIO_DATABASE_URL)
    db.on("error", () => console.error("Conexão ociosa interrompida."));
  const inserir = async (tipo, dados, cliente = null, origem = null) =>
    (
      await q(
        "INSERT INTO studio_itens(tipo,dados,cliente,origem) VALUES($1,$2,$3,$4) RETURNING id",
        [tipo, JSON.stringify(dados), cliente, origem],
      )
    )[0];
  try {
    if (!prod)
      for (const sql of readFileSync(
        new URL("../database/neon.sql", import.meta.url),
        "utf8",
      ).split(";"))
        if (sql.trim()) await q(sql);
    await q(
      "WITH marca AS (INSERT INTO studio_itens(tipo,dados) VALUES('marca',$1) ON CONFLICT DO NOTHING RETURNING id) INSERT INTO studio_itens(tipo,dados) SELECT 'servico',item FROM marca CROSS JOIN jsonb_array_elements($2::jsonb) item",
      [
        JSON.stringify(perfil),
        JSON.stringify(
          catalogo.map(([nome, descricao]) => ({
            nome,
            descricao,
            ativo: true,
            imagem: "",
            valor: 0,
          })),
        ),
      ],
    );
    if (env.ADMIN_EMAIL && env.ADMIN_SENHA) {
      if (!email.safeParse(env.ADMIN_EMAIL).success) falhaInicial("S09");
      if (!senha.safeParse(env.ADMIN_SENHA).success) falhaInicial("S10");
      await q(
        "INSERT INTO studio_usuarios(nome,email,senha,admin) VALUES('Diego',$1,$2,true) ON CONFLICT(email) DO NOTHING",
        [
          email.parse(env.ADMIN_EMAIL),
          await proteger(senha.parse(env.ADMIN_SENHA)),
        ],
      );
    }
    if (
      prod &&
      !(await q("SELECT id FROM studio_usuarios WHERE admin LIMIT 1")).length
    )
      falhaInicial(env.ADMIN_EMAIL && env.ADMIN_SENHA ? "S11" : "S08");
  } catch (e) {
    await (env.STUDIO_DATABASE_URL ? db.end() : db.close()).catch(() => {});
    throw e;
  }
  const app = express();
  if (env.VERCEL) app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "img-src": [
            "'self'",
            "data:",
            "https://res.cloudinary.com",
            "https://*.neon.tech",
          ],
          "connect-src": [
            "'self'",
            "https://api.cloudinary.com",
            "https://*.neon.tech",
          ],
          "media-src": ["'self'", "https://res.cloudinary.com"],
          "upgrade-insecure-requests": prod ? [] : null,
        },
      },
      strictTransportSecurity: prod ? undefined : false,
    }),
  );
  app.use(express.static(path.join(raiz, "frontend/dist")));
  app.use("/api", express.json({ limit: "64kb" }), async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method === "POST")
      exigir(
        req.is("application/json") && req.headers["x-studio"] === "1",
        "Origem inválida.",
        403,
      );
    req.token = hash(
      req.headers.cookie?.match(/(?:^|; )studio=([a-f0-9]{64})/)?.[1] || "",
    );
    req.eu = (
      await q(
        "SELECT id,nome,email,telefone,admin FROM studio_usuarios JOIN studio_sessoes ON usuario=id WHERE token=$1 AND fim>now()",
        [req.token],
      )
    )[0];
    next();
  });
  const limite = rateLimit({
    windowMs: 600000,
    limit: 30,
    message: { erro: "Muitas tentativas. Aguarde dez minutos." },
  });
  function post(rota, acesso, fn) {
    app.post(
      "/api/" + rota,
      ...(acesso === "livre" ? [limite] : []),
      async (req, res) => {
        if (acesso !== "livre") exigir(req.eu, "Entre novamente.", 401);
        if (acesso === "admin") exigir(req.eu.admin, "Acesso restrito.", 403);
        exigir(
          req.body && typeof req.body === "object" && !Array.isArray(req.body),
        );
        const executar = () => fn(req.body, req.eu, res, req);
        const auditar =
          acesso !== "livre" && !["sair", "assinatura"].includes(rota);
        res.json(
          (await (auditar ? gravar(req, rota, executar) : executar())) || {},
        );
      },
    );
  }
  post("cadastro", "livre", async (b) => {
    const c = conta.parse(b);
    exigir(
      c.email !== env.ADMIN_EMAIL?.toLowerCase(),
      "E-mail já cadastrado.",
      409,
    );
    await q(
      "INSERT INTO studio_usuarios(nome,email,telefone,senha) VALUES($1,$2,$3,$4)",
      [c.nome, c.email, c.telefone, await proteger(c.senha)],
    );
  });
  post("entrar", "livre", async (b, u, res, req) => {
    const [c] = await q("SELECT * FROM studio_usuarios WHERE email=$1", [
      email.parse(b.email),
    ]);
    const digest = await proteger(senha.parse(b.senha), c?.senha.split(":")[0]);
    exigir(
      c && timingSafeEqual(Buffer.from(c.senha), Buffer.from(digest)),
      "E-mail ou senha incorretos.",
      401,
    );
    const token = chave();
    await q("DELETE FROM studio_sessoes WHERE token=$1 OR fim<=now()", [
      req.token,
    ]);
    await q(
      "INSERT INTO studio_sessoes VALUES($1,$2,now()+interval '12 hours')",
      [hash(token), c.id],
    );
    res.cookie("studio", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: prod,
      maxAge: 43200000,
    });
  });
  post("sair", "usuario", async (b, u, res, req) => {
    await q("DELETE FROM studio_sessoes WHERE token=$1", [req.token]);
    res.clearCookie("studio");
  });
  app.get("/api/dados", async (req, res) => {
    const eu = req.eu,
      admin = !!eu?.admin;
    const itens = await q(
      "SELECT * FROM studio_itens WHERE $1 OR tipo='marca' OR (tipo IN ('servico','portfolio') AND dados->>'ativo'='true') OR (cliente=$2 AND tipo IN ('pedido','projeto','parcela')) ORDER BY criado DESC",
      [admin, eu?.id || null],
    );
    const clientes = admin
      ? await q(
          "SELECT id,nome,email,telefone FROM studio_usuarios WHERE NOT admin ORDER BY nome",
        )
      : [];
    if (!admin)
      for (const i of itens)
        if (i.tipo === "marca") {
          delete i.dados.formas;
          delete i.dados.entrada;
        }
    const auditoria = admin
      ? await q(
          "SELECT a.id,a.criado,a.acao,a.registro,u.nome FROM studio_auditoria a JOIN studio_usuarios u ON u.id=a.usuario ORDER BY a.id DESC LIMIT 100",
        )
      : [];
    res.json({ eu, clientes, itens, auditoria });
  });
  const imagem = z.union([
    referencia,
    z.literal(""),
    z
      .string()
      .max(700)
      .regex(/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//),
  ]);
  const esquemas = {
    marca: z.object({
      nome: curto,
      titulo: curto,
      descricao: texto,
      cor: z.string().regex(/^#[\da-f]{6}$/i),
      foto: imagem,
      logo: imagem,
      formas: z.array(curto).max(30),
      entrada: z.number().int().min(0).max(100),
    }),
    servico: z.object({
      nome: curto,
      descricao: texto,
      imagem,
      ativo: z.boolean(),
      valor: valor.or(z.literal(0)),
    }),
    portfolio: z.object({
      nome: curto,
      descricao: texto,
      ativo: z.boolean(),
      midia: z
        .string()
        .max(700)
        .regex(
          /^https:\/\/res\.cloudinary\.com\/[\w-]+\/(image|video)\/upload\//,
        )
        .or(referencia),
    }),
  };
  async function atualizar(b, tipo, dados) {
    const rows = await q(
      "UPDATE studio_itens SET dados=dados||$1::jsonb,versao=versao+1 WHERE id=$2 AND tipo=$3 AND versao=$4 AND (tipo<>'pedido' OR dados->>'estado'<>'Aprovado') RETURNING id",
      [
        JSON.stringify(dados),
        id.parse(b.id),
        tipo,
        z.number().int().parse(b.versao),
      ],
    );
    exigir(
      rows.length,
      "Este registro mudou. Atualize a página antes de continuar.",
      409,
    );
  }
  for (const [tipo, schema] of Object.entries(esquemas))
    post(tipo, "admin", async (b) => {
      const dados = schema.parse(b);
      if (b.id) return atualizar(b, tipo, dados);
      exigir(tipo !== "marca");
      return inserir(tipo, dados);
    });
  async function buscar(chave, tipo) {
    const [i] = await q("SELECT * FROM studio_itens WHERE id=$1 AND tipo=$2", [
      id.parse(chave),
      tipo,
    ]);
    exigir(i, "Registro indisponível.", 404);
    return i;
  }
  post("pedido", "usuario", async (b, u) => {
    const s = await buscar(b.servico, "servico");
    exigir(s.dados.ativo, "Serviço indisponível.");
    const dados = z
      .object({
        tipo: z.enum(["Orçamento", "Cotação"]),
        nome: curto,
        objetivo: texto,
        recursos: texto,
        detalhes: opc,
        prazo: opc,
        orcamento: opc,
        canal: z.enum(["WhatsApp", "E-mail"]),
      })
      .parse(b);
    const cliente = u.admin ? id.parse(b.cliente) : u.id;
    exigir(
      (
        await q("SELECT id FROM studio_usuarios WHERE id=$1 AND NOT admin", [
          cliente,
        ])
      ).length,
    );
    return inserir(
      "pedido",
      { ...dados, servico: s.dados.nome, estado: "Recebido" },
      cliente,
      s.id,
    );
  });
  post("resposta", "admin", async (b) =>
    atualizar(
      b,
      "pedido",
      z
        .object({
          estado: z.enum([
            "Recebido",
            "Em análise",
            "Proposta enviada",
            "Recusado",
          ]),
          resposta: opc,
        })
        .parse(b),
    ),
  );
  post("projeto", "admin", async (b) => {
    const pedido = await buscar(b.id, "pedido");
    exigir(
      !["Recusado", "Aprovado"].includes(pedido.dados.estado),
      "Revise a situação do pedido antes de aprovar.",
      409,
    );
    const d = z
      .object({
        nome: curto,
        valor,
        entrada: z.number().int().min(0).max(100),
        inicio: data,
        entrega: data,
        forma: curto,
      })
      .parse(b);
    exigir(d.entrega >= d.inicio, "Confira a ordem das datas.");
    const [marca] = await q(
      "SELECT dados FROM studio_itens WHERE tipo='marca'",
    );
    exigir(
      marca.dados.formas.includes(d.forma),
      "Configure a forma de recebimento na identidade.",
    );
    const sinal = Math.round((d.valor * d.entrada) / 100);
    const parcelas = [
      ["Entrada", sinal, d.inicio],
      ["Entrega", d.valor - sinal, d.entrega],
    ]
      .filter((x) => x[1])
      .map(([etapa, valor, vencimento]) => ({
        nome: d.nome + " · " + etapa,
        valor,
        vencimento,
        forma: d.forma,
        grupo: "Negócio",
        direcao: "Receber",
        pago: 0,
      }));
    const rows = await q(
      `WITH pedido AS (UPDATE studio_itens SET dados=dados||'{"estado":"Aprovado"}'::jsonb,versao=versao+1 WHERE id=$1 AND versao=$2 AND tipo='pedido' RETURNING cliente,id),
projeto AS (INSERT INTO studio_itens(tipo,cliente,origem,dados) SELECT 'projeto',cliente,id,$3 FROM pedido RETURNING cliente,id)
INSERT INTO studio_itens(tipo,cliente,origem,dados) SELECT 'parcela',cliente,id,item FROM projeto CROSS JOIN jsonb_array_elements($4::jsonb) item RETURNING id`,
      [
        pedido.id,
        z.number().int().parse(b.versao),
        JSON.stringify({ ...d, estado: "Aguardando entrada", progresso: 0 }),
        JSON.stringify(parcelas),
      ],
    );
    exigir(rows.length, "Atualize o pedido.", 409);
  });
  post("andamento", "admin", async (b) => {
    const projeto = await buscar(b.id, "projeto");
    exigir(
      data.parse(b.entrega) >= projeto.dados.inicio,
      "Entrega anterior ao início.",
    );
    exigir(
      b.estado !== "Entregue" || b.progresso === 100,
      "Informe 100% para entregar.",
    );
    return atualizar(
      b,
      "projeto",
      z
        .object({
          estado: z.enum([
            "Aguardando entrada",
            "Em desenvolvimento",
            "Em revisão",
            "Entregue",
            "Pausado",
          ]),
          progresso: z.number().int().min(0).max(100),
          notas: opc,
          entrega: data,
        })
        .parse(b),
    );
  });
  post("conta", "admin", async (b) =>
    inserir("conta", {
      ...z
        .object({
          nome: curto,
          direcao: z.enum(["Pagar", "Receber"]),
          grupo: z.enum(["Pessoal", "Negócio"]),
          valor,
          vencimento: data,
          forma: opc,
        })
        .parse(b),
      pago: 0,
    }),
  );
  post("baixa", "admin", async (b) => {
    const tipo = z.enum(["conta", "parcela"]).parse(b.tipo);
    const { dados } = await buscar(b.id, tipo);
    const montante =
      valor.parse(b.valor) *
      (z
        .union([z.boolean(), z.literal("on")])
        .optional()
        .parse(b.estorno)
        ? -1
        : 1);
    const pago = dados.pago + montante;
    exigir(pago >= 0 && pago <= dados.valor, "Valor fora do saldo disponível.");
    await atualizar(b, tipo, {
      pago,
      historico: [
        ...(dados.historico || []),
        {
          valor: montante,
          data: new Date().toISOString(),
          forma: curto.parse(b.forma),
        },
      ],
    });
  });
  const {
    CLOUDINARY_CLOUD_NAME: nuvem,
    CLOUDINARY_API_KEY: api,
    CLOUDINARY_API_SECRET: segredo,
  } = env;
  const enviarImagem = imagens(env, app, q, exigir);
  post("assinatura", "admin", async (b) => {
    if (b.tipo === "image") {
      exigir(
        env.NEON_STORAGE_ENDPOINT,
        "Configure o Neon Object Storage do Studio.",
        503,
      );
      return enviarImagem(b);
    }
    exigir(nuvem && api && segredo, "Configure o Cloudinary do Studio.", 503);
    const arquivo = id.parse(b.arquivo);
    const tipo = z.enum(["image", "video"]).parse(b.tipo);
    const timestamp = Math.floor(Date.now() / 1000);
    const public_id = "studio/" + arquivo;
    const signature = createHash("sha256")
      .update(
        "overwrite=false&public_id=" +
          public_id +
          "&timestamp=" +
          timestamp +
          segredo,
      )
      .digest("hex");
    return {
      destino:
        "https://api.cloudinary.com/v1_1/" +
        encodeURIComponent(nuvem) +
        "/" +
        tipo +
        "/upload",
      prefixo: "https://res.cloudinary.com/" + nuvem + "/" + tipo + "/upload/",
      campos: {
        timestamp,
        public_id,
        signature,
        api_key: api,
        overwrite: "false",
      },
    };
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ erro: "Rota indisponível." }),
  );
  app.use((e, req, res, next) => {
    const status =
      e.codigo ||
      ([
        "ECONNRESET",
        "ECONNREFUSED",
        "ETIMEDOUT",
        "57P01",
        "53300",
        "57014",
      ].includes(e.code)
        ? 503
        : 0) ||
      (e instanceof z.ZodError
        ? 400
        : e.code === "23505"
          ? 409
          : e.status || 500);
    if (status >= 500)
      console.error("Falha de serviço", status, e.code || e.name);
    res.status(status).json({
      erro: e.codigo
        ? e.message
        : status === 409
          ? "E-mail ou projeto já cadastrado."
          : status === 413
            ? "Arquivo muito grande."
            : status === 400
              ? "Confira os campos, formatos e limites."
              : "Não foi possível concluir. Atualize e confira antes de repetir.",
    });
  });
  return {
    app,
    fechar: () => (env.STUDIO_DATABASE_URL ? db.end() : db.close()),
  };
}
if (!process.env.VERCEL && process.argv[1] === fileURLToPath(import.meta.url)) {
  const { app } = await criar(process.env);
  app.listen(
    process.env.PORT || 4180,
    process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
    () =>
      console.log("Studio em http://localhost:" + (process.env.PORT || 4180)),
  );
}
