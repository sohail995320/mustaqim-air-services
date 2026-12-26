import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  financialPDF,
  reportPDF,
  reportXLSX,
} from "../src/platform/exports.ts";
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) =>
  url === "/fonts/DejaVuSans.ttf"
    ? new Response(await readFile("public/fonts/DejaVuSans.ttf"))
    : originalFetch(url);
await mkdir("test-output", { recursive: true });
const detail = {
  customer: { full_name: "احمد خان / Ahmad Khan", phone: "+92 300 0000000" },
  booking: {
    number: "MAS-TEST-001",
    invoice_number: "INV-TEST-001",
    invoiced_at: "2026-10-07T10:00:00+05:00",
    service_name: "Flight Booking",
    destination: "Dubai",
    departure_at: "2026-10-14T12:00:00+05:00",
    travelers_count: 1,
    base_amount: 1400000,
    discount: 200000,
    total: 1200000,
    paid: 400000,
    refunded: 0,
    balance: 800000,
  },
};
await writeFile(
  "test-output/invoice.pdf",
  new Uint8Array(await financialPDF("invoice", detail, undefined, false)),
);
await writeFile(
  "test-output/receipt.pdf",
  new Uint8Array(
    await financialPDF(
      "receipt",
      detail,
      {
        receipt_number: "REC-TEST-001",
        amount: 400000,
        method: "cash",
        paid_at: "2026-10-07",
      },
      false,
    ),
  ),
);
await assert.rejects(() =>
  financialPDF(
    "invoice",
    { ...detail, booking: { ...detail.booking, invoice_number: null } },
    undefined,
    false,
  ),
);
await assert.rejects(() =>
  financialPDF("receipt", detail, { reversed_at: "2026-10-07" }, false),
);
await assert.rejects(() =>
  financialPDF("refund", detail, { status: "requested" }, false),
);
const rows = Array.from({ length: 70 }, (_, i) => ({
  reference: i === 0 ? '=HYPERLINK("https://example.test")' : "REC-TEST-" + i,
  customer_name: i % 2 ? "احمد خان" : "Test Customer",
  amount: 400000 + i,
  posted_on: "2026-10-07",
}));
const cols = ["posted_on", "reference", "customer_name", "amount"];
const filters = { from: "2026-10-01", to: "2026-10-31" };
await writeFile(
  "test-output/report.pdf",
  new Uint8Array(
    await reportPDF(
      "Payments Report",
      cols,
      rows,
      filters,
      "Cash basis",
      false,
    ),
  ),
);
const buffer = await reportXLSX(
  "Payments Report",
  cols,
  rows,
  filters,
  "Cash basis",
  false,
);
await writeFile("test-output/report.xlsx", buffer);
const book = new ExcelJS.Workbook();
await book.xlsx.load(buffer);
const sheet = book.getWorksheet("Report");
assert.equal(sheet.getCell("B6").type, ExcelJS.ValueType.String);
assert.equal(sheet.getCell("D6").value, 4000);
assert.equal(sheet.getCell("B75").value, "REC-TEST-69");
console.log(
  "Exports passed: invoice/receipt guards, multi-page PDF, 70-row XLSX, numeric money, formula text safety.",
);
