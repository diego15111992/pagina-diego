import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
const tipos = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const prefixo = "/api/imagem?arquivo=";
const nome = z
  .string()
  .regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/,
  );
export const referencia = z
  .string()
  .refine(
    (x) =>
      x.startsWith(prefixo) && nome.safeParse(x.slice(prefixo.length)).success,
  );
function parametro(valor) {
  return valor?.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}
export function imagens(env, app, q, exigir) {
  const faltantes = [];
  function ler(principal, alternativa) {
    const valor = parametro(env[principal]) || (alternativa && parametro(env[alternativa]));
    if (!valor) faltantes.push([principal, alternativa].filter(Boolean).join(" ou "));
    return valor;
  }
  const campoEndpoint = parametro(env.NEON_STORAGE_ENDPOINT)
    ? "NEON_STORAGE_ENDPOINT"
    : "AWS_ENDPOINT_URL_S3";
  const endpoint = ler("NEON_STORAGE_ENDPOINT", "AWS_ENDPOINT_URL_S3");
  const region = ler("NEON_STORAGE_REGION", "AWS_REGION");
  const Bucket = ler("NEON_STORAGE_BUCKET");
  const accessKeyId = ler("NEON_STORAGE_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID");
  const secretAccessKey = ler("NEON_STORAGE_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY");
  let s3;
  async function assinar(comando, expiresIn) {
    exigir(
      !faltantes.length,
      comando instanceof PutObjectCommand
        ? `Preencha as variáveis do Neon Storage que estão ausentes ou vazias: ${faltantes.join(", ")}.`
        : "Imagem temporariamente indisponível.",
      503,
    );
    exigir(
      /^https:\/\/[a-z0-9-]+\.storage\.[a-z0-9.-]+\.neon\.tech\/?$/.test(
        endpoint,
      ),
      `Confira ${campoEndpoint}. Use a URL HTTPS do Neon Storage sem o nome do bucket.`,
      503,
    );
    exigir(
      /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(Bucket),
      "Confira NEON_STORAGE_BUCKET. Informe apenas o nome do bucket, sem URL ou barras.",
      503,
    );
    s3 ??= new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
    });
    return getSignedUrl(s3, comando, {
      expiresIn,
      signableHeaders: new Set(["content-type"]),
    });
  }
  app.get("/api/imagem", async (req, res) => {
    const arquivo = nome.parse(req.query.arquivo);
    if (!req.eu?.admin) {
      const ativos = await q(
        `SELECT 1 FROM studio_itens WHERE
(tipo='marca' AND (dados->>'logo'=$1 OR dados->>'foto'=$1))
OR (tipo IN ('servico','portfolio') AND dados->>'ativo'='true' AND (dados->>'imagem'=$1 OR dados->>'midia'=$1)) LIMIT 1`,
        [prefixo + arquivo],
      );
      exigir(ativos.length, "Imagem indisponível.", 404);
    }
    const url = await assinar(
      new GetObjectCommand({ Bucket, Key: "studio/" + arquivo }),
      300,
    );
    res.set("Referrer-Policy", "no-referrer").redirect(302, url);
  });
  return async (b) => {
    const ContentType = z.enum(Object.keys(tipos)).parse(b.formato);
    const arquivo = z.uuid().parse(b.arquivo) + "." + tipos[ContentType];
    const ContentLength = z
      .number()
      .int()
      .min(1)
      .max(50 * 1024 ** 2)
      .parse(b.tamanho);
    const destino = await assinar(
      new PutObjectCommand({
        Bucket,
        Key: "studio/" + arquivo,
        ContentType,
        ContentLength,
      }),
      600,
    );
    return { destino, referencia: prefixo + arquivo };
  };
}
