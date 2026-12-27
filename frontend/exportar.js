import { dia, dinheiro } from "./financeiro.js";
const colunas = [
  "Vencimento",
  "Descrição",
  "Cliente",
  "Categoria",
  "Operação",
  "Situação",
  "Forma prevista",
  "Valor (R$)",
  "Liquidado (R$)",
  "Aberto (R$)",
];
function registros(linhas) {
  return linhas.map((a) => [
    dia(a.vencimento),
    a.nome,
    a.pessoa,
    a.grupo,
    a.direcao,
    a.estado,
    a.forma || "",
    a.valor / 100,
    a.pago / 100,
    a.aberto / 100,
  ]);
}
export function csv(linhas) {
  const campo = (v) => {
    if (typeof v === "number") return v.toFixed(2).replace(".", ",");
    const seguro = /^[\s\u0000-\u001f]*[=+@-]/.test(v) ? "'" + v : v;
    return '"' + seguro.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    [colunas, ...registros(linhas)]
      .map((r) => r.map(campo).join(";"))
      .join("\r\n")
  );
}
function tabelas(r) {
  const resumo = (t) =>
    [
      t.receber,
      t.pagar,
      t.previsto,
      t.recebido,
      t.pago,
      t.liquido,
      t.atraso,
    ].map((n) => n / 100);
  const grupo = (titulo, chave, itens) => [
    titulo,
    [
      chave,
      "Receber",
      "Pagar",
      "Saldo previsto",
      "Recebido",
      "Pago",
      "Saldo realizado",
      "Vencido",
    ],
    itens.map((t) => [t.nome, ...resumo(t)]),
  ];
  return [
    grupo("Resumo", "Período", [{ nome: "Total", ...r.total }]),
    grupo("Categorias", "Categoria", r.categorias),
    grupo("Evolução mensal", "Vencimento", r.meses),
    ["Contas", colunas, registros(r.linhas)],
  ];
}
export async function exportar(tipo, r, hoje) {
  const nome = "financeiro-" + hoje;
  if (tipo === "CSV") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv(r.linhas)], { type: "text/csv;charset=utf-8" }),
    );
    a.download = nome + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return;
  }
  if (tipo === "Excel") {
    const { default: escrever } = await import("write-excel-file/browser");
    const titulo = (value) => ({
      value,
      fontWeight: "bold",
      backgroundColor: "#132D4C",
      color: "#FFFFFF",
    });
    const abas = tabelas(r).map(([sheet, campos, itens]) => ({
      sheet,
      columns: campos.map((c) => ({
        width: ["Descrição", "Cliente"].includes(c) ? 36 : 21,
      })),
      data: [
        campos.map(titulo),
        ...itens.map((l) =>
          l.map((value) =>
            typeof value === "number"
              ? { value, type: Number, format: '"R$" #,##0.00' }
              : { value, type: String },
          ),
        ),
      ],
    }));
    abas[0].data.push(
      [],
      [titulo("Vencimentos"), r.descricao],
      [titulo("Emissão"), dia(hoje)],
    );
    await escrever(abas).toFile(nome + ".xlsx");
    return;
  }
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF({ orientation: "landscape" });
  pdf.setFillColor(13, 34, 59).rect(0, 0, 297, 23, "F");
  pdf
    .setTextColor(255)
    .setFontSize(17)
    .text("Financeiro  /  Contas a pagar e a receber", 14, 14);
  pdf
    .setFontSize(10)
    .text("Emissão  " + dia(hoje), 283, 14, { align: "right" });
  const linhas = pdf.splitTextToSize("Vencimentos  ·  " + r.descricao, 265);
  pdf.setTextColor(40, 68, 92).text(linhas, 14, 32);
  let y = 38 + linhas.length * 4;
  for (const [titulo, head, body] of tabelas(r)) {
    if (y > 174) {
      pdf.addPage();
      y = 20;
    }
    pdf.setTextColor(18, 56, 79).setFontSize(12).text(titulo, 14, y);
    autoTable(pdf, {
      startY: y + 4,
      head: [head],
      body: body.map((l) =>
        l.map((v) =>
          typeof v === "number"
            ? dinheiro(Math.round(v * 100)).replaceAll("\u00a0", " ")
            : v,
        ),
      ),
      styles: { fontSize: 8, cellPadding: 2.3 },
      headStyles: { fillColor: [18, 91, 112] },
      alternateRowStyles: { fillColor: [241, 246, 250] },
      rowPageBreak: "avoid",
    });
    y = pdf.lastAutoTable.finalY + 11;
  }
  for (let i = 1; i <= pdf.getNumberOfPages(); i++)
    pdf
      .setPage(i)
      .setFontSize(8)
      .text(i + " / " + pdf.getNumberOfPages(), 283, 204, { align: "right" });
  pdf.save(nome + ".pdf");
}
