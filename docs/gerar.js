import { chromium } from "playwright";
import { guias } from "../frontend/help.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const adm of [0, 1]) {
    const p = await browser.newPage();
    const grupos = guias.filter((g) => g[0] === adm);
    const nome = adm ? "Administrador" : "Cliente";
    const telas = adm
      ? ["Identidade e catálogo", "Pedidos, projetos e caixa"]
      : ["Conta e solicitação", "Acompanhamento e pagamentos"];
    await p.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Studio | ${nome}</title><style>
@page{size:A4;margin:0}body{margin:0;font:16px/1.55 Arial;color:#152b43}section{height:295mm;box-sizing:border-box;padding:56px 62px;position:relative;break-after:page}section:last-child{break-after:auto}header{background:#07172c;color:#42daff;padding:32px;letter-spacing:2px}h1{color:white;letter-spacing:-1px;font-size:31px;margin:18px 0 0}h2{color:#006580;font-size:21px;margin:30px 0 12px}li{margin-bottom:10px}footer{position:absolute;bottom:45px;color:#006580;border-top:1px solid #b7ccd7;padding-top:14px;width:84%}</style>
${telas
  .map(
    (titulo, j) =>
      "<section><header>DIEGO DIAS / STUDIO<h1>" +
      titulo +
      "</h1></header><article>" +
      grupos
        .slice(j ? 2 : 0, j ? 5 : 2)
        .map(
          ([, q, ...passos]) =>
            "<h2>" +
            q +
            "</h2><ol>" +
            passos.map((t) => "<li>" + t + "</li>").join("") +
            "</ol>",
        )
        .join("") +
      "</article><footer>Manual do " +
      nome +
      " &nbsp; / &nbsp; 0" +
      (j + 1) +
      " de 02 &nbsp; · &nbsp; Edição 002</footer></section>",
  )
  .join("")}`);
    if (
      await p.evaluate(() =>
        [...document.querySelectorAll("article")].some(
          (a) =>
            a.getBoundingClientRect().bottom >=
            a.nextSibling.getBoundingClientRect().top,
        ),
      )
    )
      throw Error(nome);
    await p.pdf({
      path: "docs/Manual-" + nome + ".pdf",
      preferCSSPageSize: true,
      printBackground: true,
    });
    await p.close();
  }
} finally {
  await browser.close();
}
