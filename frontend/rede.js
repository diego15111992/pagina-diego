export async function api(url, dados, chave) {
  let r;
  try {
    r = await fetch("/api/" + url, {
      signal: AbortSignal.timeout(22000),
      ...(dados
        ? {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Studio": "1",
              ...(chave ? { "X-Operacao": chave } : {}),
            },
            body: JSON.stringify(dados),
          }
        : {}),
    });
  } catch {
    throw Error(
      dados
        ? "Sem confirmação do servidor. Reconecte e repita nesta janela com os mesmos dados."
        : "Falha de conexão. Tente novamente.",
    );
  }
  const json = await r.json().catch(() => null);
  if (!r.ok || !json || json.erro)
    throw Error(
      json?.erro || "Servidor indisponível. Tente novamente nesta janela.",
    );
  if (
    url === "dados" &&
    (!Array.isArray(json.itens) || !json.itens.some((i) => i.tipo === "marca"))
  )
    throw Error("Resposta incompleta. Recarregue a página.");
  return json;
}
export async function transferir(envio, progresso) {
  const { arquivo, f } = envio;
  if (!f.size || f.size > 50 * 1024 ** 2)
    throw Error("Selecione um arquivo não vazio de até 50 MB.");
  if (!/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(f.type))
    throw Error("Formato incompatível.");
  const tipo = f.type.startsWith("video/") ? "video" : "image";
  if (tipo === "image") {
    const { destino, referencia } = await api("assinatura", {
      tipo,
      arquivo,
      formato: f.type,
      tamanho: f.size,
    });
    let resposta;
    try {
      resposta = await fetch(destino, {
        method: "PUT",
        body: f,
        headers: { "Content-Type": f.type },
        signal: AbortSignal.timeout(90000),
      });
    } catch {
      throw Error(
        "Envio ao Neon interrompido. Confira a rede e o CORS do bucket e use Retomar.",
      );
    }
    if (!resposta.ok)
      throw Error(
        resposta.status === 403
          ? "O Neon recusou a imagem. Confira as permissões e retome."
          : "Falha no armazenamento do Neon. Tente novamente.",
      );
    progresso(100);
    return referencia;
  }
  const { destino, prefixo, campos } = await api("assinatura", {
    arquivo,
    tipo,
  });
  const tamanho = 6 * 1024 ** 2;
  while (envio.inicio < f.size) {
    const inicio = envio.inicio,
      fim = Math.min(f.size, inicio + tamanho);
    const form = new FormData();
    for (const [k, v] of Object.entries(campos)) form.set(k, v);
    form.set("file", f.slice(inicio, fim, f.type), f.name);
    const headers =
      f.size > tamanho
        ? {
            "X-Unique-Upload-Id": arquivo,
            "Content-Range": "bytes " + inicio + "-" + (fim - 1) + "/" + f.size,
          }
        : {};
    let r;
    try {
      r = await fetch(destino, {
        method: "POST",
        body: form,
        headers,
        signal: AbortSignal.timeout(90000),
      });
    } catch {
      throw Error("Envio interrompido. Reconecte e use Retomar.");
    }
    if (!r.ok)
      throw Error(
        r.status === 429
          ? "Limite do provedor. Aguarde e retome."
          : r.status >= 500
            ? "Cloudinary indisponível. Retome mais tarde."
            : "Arquivo recusado. Confira o formato e a configuração.",
      );
    const dados = await r.json().catch(() => null);
    if (fim === f.size) {
      if (
        !dados?.secure_url?.startsWith(prefixo) ||
        dados.public_id !== campos.public_id ||
        dados.resource_type !== tipo
      )
        throw Error("Resposta de mídia inválida. Confira o arquivo.");
      progresso(100);
      return dados.secure_url;
    }
    if (dados?.done !== false)
      throw Error("Parte sem confirmação. Retome o envio.");
    envio.inicio = fim;
    progresso(Math.floor((100 * fim) / f.size));
  }
}
