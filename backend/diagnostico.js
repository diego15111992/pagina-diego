const causas = new Map([
  ["S01", "Conexão do Studio ausente"],
  ["S02", "Formato da URL PostgreSQL inválido"],
  ["S03", "Confira sslmode e o certificado TLS"],
  ["S04", "Autenticação do banco recusada"],
  ["S05", "Banco ou servidor indisponível"],
  ["S06", "Confira as tabelas e a branch do Neon"],
  ["S07", "Permissões insuficientes no banco"],
  ["S08", "Administrador ausente e configuração inicial incompleta"],
  ["S09", "Formato do e-mail do administrador inválido"],
  ["S10", "Senha inicial fora do limite de 10 a 128 caracteres"],
  ["S11", "E-mail inicial já pertence a conta sem permissão administrativa"],
  ["S99", "Falha de inicialização não classificada"],
]);
export function falhaInicial(codigo, mensagem) {
  throw Object.assign(new Error(mensagem || causas.get(codigo)), {
    diagnostico: codigo,
  });
}
export function diagnosticar(e) {
  let codigo = causas.has(e?.diagnostico) ? e.diagnostico : "S99";
  if (["28P01", "28000"].includes(e?.code)) codigo = "S04";
  if (
    [
      "ETIMEDOUT",
      "ECONNRESET",
      "ECONNREFUSED",
      "EAI_AGAIN",
      "ENOTFOUND",
      "57P01",
      "53300",
      "3D000",
      "57014",
    ].includes(e?.code) ||
    /timeout|connection terminated/i.test(e?.message || "")
  )
    codigo = "S05";
  if (["42P01", "42703", "3F000"].includes(e?.code)) codigo = "S06";
  if (e?.code === "42501") codigo = "S07";
  if (e?.code === "ERR_INVALID_URL" || e instanceof URIError) codigo = "S02";
  if (/CERT_|SELF_SIGNED|UNABLE_TO_VERIFY/.test(e?.code || "")) codigo = "S03";
  return { codigo, causa: causas.get(codigo) };
}
