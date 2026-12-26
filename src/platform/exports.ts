import { money, datePK, title } from "./money.ts";
import type { Row } from "./api";
import { business } from "../data/business.ts";
const financialColumns = new Set([
  "amount",
  "total",
  "base_amount",
  "discount",
  "paid",
  "balance",
  "price",
  "refunded",
  "effective_total",
  "debit",
  "credit",
  "running_balance",
  "net_profit",
  "khata_price",
  "khata_discount",
  "payable_owed",
  "payable_paid",
  "payable_remaining",
]);
const text = (v: unknown) => (v == null ? "—" : String(v));
let fontPromise: Promise<string> | null = null;
async function fontData() {
  if (!fontPromise)
    fontPromise = fetch("/fonts/DejaVuSans.ttf")
      .then(async (r) => {
        if (!r.ok)
          throw new Error("The PDF font could not be loaded. Please retry.");
        const bytes = new Uint8Array(await r.arrayBuffer());
        let out = "";
        for (let i = 0; i < bytes.length; i += 8192)
          out += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return btoa(out);
      })
      .catch((e) => {
        fontPromise = null;
        throw e;
      });
  return fontPromise;
}
async function base(heading: string, landscape = false) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
    putOnlyUsedFonts: true,
  });
  doc.addFileToVFS("DejaVuSans.ttf", await fontData());
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.setFont("DejaVu");
  const width = doc.internal.pageSize.getWidth();
  doc.setFillColor(16, 46, 66);
  doc.rect(0, 0, width, 36, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("MUSTAQIM AIR SERVICES", 16, 16);
  doc.setFontSize(8);
  doc.text(
    "Travel & air ticketing | Timergara, Lower Dir | " + business.phone,
    16,
    24,
  );
  doc.setTextColor(22, 61, 73);
  doc.setFontSize(20);
  doc.text(heading, 16, 50);
  return doc;
}
async function table(
  doc: any,
  columns: string[],
  rows: (string | number)[][],
  start = 65,
) {
  const { autoTable } = await import("jspdf-autotable");
  autoTable(doc, {
    head: [columns],
    body: rows,
    startY: start,
    margin: { left: 16, right: 16, bottom: 20 },
    styles: {
      font: "DejaVu",
      fontStyle: "normal",
      fontSize: 8,
      cellPadding: 3.2,
      overflow: "linebreak",
      textColor: [35, 60, 73],
      lineColor: [227, 235, 238],
    },
    headStyles: {
      fillColor: [26, 102, 103],
      textColor: [255, 255, 255],
      fontStyle: "normal",
    },
    alternateRowStyles: { fillColor: [246, 249, 250] },
    showHead: "everyPage",
    rowPageBreak: "avoid",
  });
  return doc.lastAutoTable.finalY as number;
}
function footer(doc: any) {
  const count = doc.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    doc.setPage(i);
    const w = doc.internal.pageSize.getWidth(),
      h = doc.internal.pageSize.getHeight();
    doc.setDrawColor(215, 227, 230);
    doc.line(16, h - 17, w - 16, h - 17);
    doc.setFont("DejaVu");
    doc.setFontSize(7);
    doc.setTextColor(102, 126, 138);
    doc.text(
      "Mustaqim Air Services • Generated " + datePK() + " • PKR",
      16,
      h - 11,
    );
    doc.text(`${i} / ${count}`, w - 16, h - 11, { align: "right" });
  }
}
function downloadBytes(bytes: BlobPart, mime: string, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const notice = document.createElement("div");
  notice.className = "p-download-notice";
  notice.setAttribute("role", "status");
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.textContent =
    document.documentElement.lang === "ur"
      ? "تیار شدہ فائل ڈاؤن لوڈ کریں"
      : "Download prepared file";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.setAttribute(
    "aria-label",
    document.documentElement.lang === "ur" ? "بند کریں" : "Dismiss download",
  );
  const dismiss = () => {
    notice.remove();
    URL.revokeObjectURL(url);
  };
  close.addEventListener("click", dismiss);
  notice.append(anchor, close);
  document.body.appendChild(notice);
  anchor.click();
  setTimeout(dismiss, 300000);
}

const savePDF = (doc: any, name: string, save: boolean) => {
  footer(doc);
  const bytes = doc.output("arraybuffer") as ArrayBuffer;
  if (save) downloadBytes(bytes, "application/pdf", name + ".pdf");
  return bytes;
};
export async function financialPDF(
  kind: string,
  detail: Row,
  record?: Row,
  save = true,
) {
  const b = detail.booking,
    c = detail.customer;
  if (!b.invoice_number)
    throw new Error(
      "Confirm the booking before generating an invoice or receipt",
    );
  if (kind === "receipt" && (!record || record.reversed_at))
    throw new Error("A valid non-reversed payment is required");
  if (kind === "refund" && record?.status !== "completed")
    throw new Error(
      "Refund receipt is available only after the actual refund is completed",
    );
  if (kind === "credit_note" && b.status !== "cancelled")
    throw new Error("Cancellation is required for a credit note");
  const heading =
    kind === "invoice"
      ? "BOOKING INVOICE"
      : kind === "receipt"
        ? "PAYMENT RECEIPT"
        : kind === "refund"
          ? "REFUND RECEIPT"
          : "CANCELLATION CREDIT NOTE";
  const number =
    kind === "receipt"
      ? record!.receipt_number
      : kind === "refund"
        ? record!.number
        : kind === "credit_note"
          ? "CR-" + b.number
          : b.invoice_number;
  const doc = await base(heading);
  doc.setFontSize(9);
  doc.text(`${number} | Booking ${b.number}`, 16, 59);
  const lines = [
    ["Customer", c.full_name],
    ["Contact", c.phone || c.email || "—"],
    ["Service / Destination", b.service_name + " / " + b.destination],
    [
      "Travel date (Pakistan)",
      new Date(b.departure_at).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
      }),
    ],
    ["Travelers", String(b.travelers_count)],
    [
      "Document date",
      kind === "invoice"
        ? datePK(b.invoiced_at)
        : kind === "credit_note"
          ? datePK(b.cancelled_at)
          : record!.paid_at,
    ],
  ];
  let y = await table(doc, ["Booking information", "Details"], lines, 67);
  const financial =
    kind === "invoice"
      ? [
          ["Base price", money(b.base_amount)],
          ["Discount", money(b.discount)],
          ["Invoice total", money(b.total)],
        ]
      : kind === "credit_note"
        ? [
            ["Original invoice", money(b.total)],
            ["Cancellation charge", money(b.cancellation_fee)],
            ["Credit issued", money(b.total - b.cancellation_fee)],
          ]
        : [
            [
              kind === "receipt" ? "Payment received" : "Refund paid",
              money(record!.amount),
            ],
            ["Method", title(record!.method)],
            ["Transaction reference", record!.reference || "Cash"],
            ["Notes", record!.notes || record!.reason || "—"],
          ];
  y = await table(
    doc,
    ["Description", "Amount / information"],
    financial,
    y + 9,
  );
  if (y > 240) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(10);
  doc.setTextColor(21, 97, 91);
  doc.text("Current account summary", 16, y + 12);
  y = await table(
    doc,
    ["Valid payments", "Completed refunds", "Current balance"],
    [[money(b.paid), money(b.refunded), money(b.balance)]],
    y + 17,
  );
  if (y > 250) {
    doc.addPage();
    y = 15;
  }
  doc.setFontSize(8);
  doc.setTextColor(104, 123, 134);
  const note =
    kind === "invoice"
      ? "An invoice is not proof of payment or an airline ticket. Only issued travel documents confirm travel arrangements."
      : "This document records the transaction above. The current balance is as of download; later transactions may change it.";
  doc.text(doc.splitTextToSize(note, 178), 16, y + 10);
  return savePDF(doc, number, save);
}
function filterText(filters: Row) {
  return Object.entries(filters)
    .filter(([, v]) => v !== "" && v != null)
    .map(([k, v]) => title(k) + ": " + v)
    .join(" | ");
}
export async function reportPDF(
  heading: string,
  columns: string[],
  rows: Row[],
  filters: Row = {},
  totals = "",
  save = true,
  labels: Record<string, string> = {},
) {
  const doc = await base(heading, true);
  doc.setFontSize(8);
  doc.setTextColor(92, 117, 129);
  const lines = doc.splitTextToSize(
    filterText(filters) || "All accessible records",
    265,
  );
  doc.text(lines, 16, 60);
  let y = 65 + lines.length * 4;
  const body = rows.map((r) =>
    columns.map((c) =>
      financialColumns.has(c) ? money(r[c] || 0) : text(r[c]),
    ),
  );
  y = await table(doc, columns.map((c) => labels[c] ?? title(c)), body, y);
  if (totals) {
    if (y > 160) {
      doc.addPage();
      y = 18;
    }
    doc.setFontSize(8);
    doc.text(doc.splitTextToSize(totals, 265), 16, y + 12);
  }
  return savePDF(doc, heading.replace(/\W+/g, "-") + "-" + datePK(), save);
}
export async function reportXLSX(
  heading: string,
  columns: string[],
  rows: Row[],
  filters: Row = {},
  totals = "",
  save = true,
  labels: Record<string, string> = {},
) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  book.creator = business.name;
  book.created = new Date();
  const sheet = book.addWorksheet("Report", {
    views: [{ state: "frozen", ySplit: 5 }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  sheet.columns = columns.map((c) => ({
    key: c,
    width: financialColumns.has(c)
      ? 20
      : c.includes("name") || c === "reference"
        ? 30
        : 22,
  }));
  sheet.mergeCells(1, 1, 1, columns.length);
  sheet.getCell(1, 1).value = business.name;
  sheet.getCell(1, 1).font = {
    bold: true,
    size: 18,
    color: { argb: "FF123A50" },
  };
  sheet.mergeCells(2, 1, 2, columns.length);
  sheet.getCell(2, 1).value = heading;
  sheet.mergeCells(3, 1, 3, columns.length);
  sheet.getCell(3, 1).value = filterText(filters);
  sheet.getRow(3).height = 42;
  sheet.getCell(3, 1).alignment = { wrapText: true, vertical: "top" };
  sheet.getRow(5).values = columns.map((c) => labels[c] ?? title(c));
  sheet.getRow(5).height = 26;
  sheet.getRow(5).eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF176967" },
    };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
  });
  rows.forEach((r, i) => {
    const row = sheet.addRow(
      columns.map((c) =>
        financialColumns.has(c)
          ? Number(r[c] || 0) / 100
          : typeof r[c] === "number"
            ? r[c]
            : text(r[c]),
      ),
    );
    row.eachCell((cell, n) => {
      cell.alignment = { vertical: "top", wrapText: true };
      if (financialColumns.has(columns[n - 1]))
        cell.numFmt = '"PKR "#,##0.00;[Red]("PKR "#,##0.00)';
      if (i % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF0F6F5" },
        };
    });
  });
  sheet.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5, column: columns.length },
  };
  if (totals) {
    const row = sheet.addRow([totals]);
    sheet.mergeCells(row.number, 1, row.number, columns.length);
    row.height = 50;
    row.getCell(1).alignment = { wrapText: true };
    row.font = { bold: true };
  }
  const buffer = await book.xlsx.writeBuffer();
  if (save)
    downloadBytes(
      buffer as BlobPart,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      heading.replace(/\W+/g, "-") + "-" + datePK() + ".xlsx",
    );
  return buffer;
}
