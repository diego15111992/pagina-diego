import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { z } from "zod";

const local = new URL("../.env", import.meta.url);
const modelo = readFileSync(
  new URL("../.env.example", import.meta.url),
  "utf8",
);
if (
  existsSync(local) &&
  readFileSync(local, "utf8").replaceAll("\r", "") !==
    modelo.replaceAll("\r", "")
)
  throw Error(
    "O arquivo .env já existe. Edite-o diretamente antes da primeira execução.",
  );
const linha = createInterface({ input: process.stdin, output: process.stdout });
const email = (await linha.question("E-mail do administrador do Studio: "))
  .trim()
  .toLowerCase();
linha.close();
if (!z.email().safeParse(email).success) throw Error("E-mail inválido.");
const senha = randomBytes(21).toString("base64url");
writeFileSync(
  local,
  readFileSync(new URL("../.env.example", import.meta.url), "utf8")
    .replace("ADMIN_EMAIL=", () => "ADMIN_EMAIL=" + email)
    .replace("ADMIN_SENHA=", "ADMIN_SENHA=" + senha),
  { flag: existsSync(local) ? "w" : "wx", mode: 0o600 },
);
console.log(
  "Configuração gravada. Guarde a senha de ADMIN_SENHA no seu gerenciador antes de iniciar. Para usar Neon, preencha STUDIO_DATABASE_URL antes do primeiro acesso.",
);
