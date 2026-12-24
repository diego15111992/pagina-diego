import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { z } from "zod";

export function operacoes(db, remoto) {
  const contexto = new AsyncLocalStorage();
  const q = async (sql, args = []) =>
    (await (contexto.getStore() || db).query(sql, args)).rows;

  async function transacao(fn) {
    if (!remoto) return db.transaction((tx) => contexto.run(tx, fn));
    const conexao = await db.connect();
    try {
      await conexao.query("BEGIN");
      const r = await contexto.run(conexao, fn);
      await conexao.query("COMMIT");
      return r;
    } catch (e) {
      await conexao.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      conexao.release();
    }
  }

  async function gravar(req, rota, fn) {
    const usuario = req.eu.id;
    const chave = req.get("x-operacao");
    const resumo = createHash("sha256")
      .update(JSON.stringify([rota, req.body]))
      .digest("hex");
    return transacao(async () => {
      if (chave) {
        z.uuid().parse(chave);
        const nova = await q(
          "INSERT INTO studio_operacoes(usuario,chave,resumo) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING chave",
          [usuario, chave, resumo],
        );
        if (!nova.length) {
          const [anterior] = await q(
            "SELECT resumo,resposta FROM studio_operacoes WHERE usuario=$1 AND chave=$2",
            [usuario, chave],
          );
          if (anterior?.resumo !== resumo)
            throw Object.assign(
              Error(
                "Esta operação já foi registrada com outros dados. Confira o painel.",
              ),
              { codigo: 409 },
            );
          return anterior.resposta;
        }
      }
      const resultado = (await fn()) || {};
      await q(
        "INSERT INTO studio_auditoria(usuario,acao,registro) VALUES($1,$2,$3)",
        [usuario, rota, resultado.id || req.body.id || null],
      );
      if (chave)
        await q(
          "UPDATE studio_operacoes SET resposta=$1 WHERE usuario=$2 AND chave=$3",
          [JSON.stringify(resultado), usuario, chave],
        );
      return resultado;
    });
  }
  return { q, gravar };
}
