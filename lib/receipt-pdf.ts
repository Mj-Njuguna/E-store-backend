import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import type { ShopperOrder } from "@/lib/shopper-orders";

/**
 * The e-receipt as an A5 PDF: store, order reference, M-Pesa receipt, the
 * pairs with their sizes, delivery, total. Built with the standard PDF fonts,
 * so text is limited to plain Latin characters (anything else is replaced).
 */
const INK = rgb(0, 0, 0);
const GREY = rgb(0.36, 0.36, 0.35);
const ORANGE = rgb(1, 0.31, 0);

const kes = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`;
const safe = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E]/g, "?");
const date = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }).format(new Date(iso)) : "";

export async function receiptPdf(order: ShopperOrder, store: { name: string; location: string; contact: string }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Receipt ${order.ref}`);
  pdf.setAuthor(store.name);
  const page = pdf.addPage([420, 595]); // A5
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const left = 32;
  const right = 420 - 32;
  let y = 595 - 40;

  const text = (p: PDFPage, s: string, x: number, yy: number, font: PDFFont, size: number, color = INK) => p.drawText(safe(s), { x, y: yy, size, font, color });
  const textRight = (s: string, yy: number, font: PDFFont, size: number, color = INK) => text(page, s, right - font.widthOfTextAtSize(safe(s), size), yy, font, size, color);
  const rule = (yy: number, thickness = 0.75) => page.drawLine({ start: { x: left, y: yy }, end: { x: right, y: yy }, thickness, color: INK });

  // Header: the store, then a box-orange band with RECEIPT, like the end of a shoebox.
  text(page, store.name, left, y, bold, 18);
  if (store.location) textRight(store.location, y + 2, regular, 9, GREY);
  y -= 22;
  page.drawRectangle({ x: left, y: y - 30, width: right - left, height: 30, color: ORANGE });
  text(page, "Receipt", left + 10, y - 20, bold, 14);
  const refText = safe(`Order ${order.ref}`);
  text(page, refText, right - 10 - bold.widthOfTextAtSize(refText, 11), y - 19, bold, 11);
  y -= 50;

  const row = (label: string, value: string) => {
    text(page, label, left, y, regular, 9, GREY);
    text(page, value, left + 110, y, bold, 10);
    y -= 15;
  };
  row("Paid", date(order.paidAt ?? order.createdAt));
  if (order.mpesaReceipt) row("M-Pesa receipt", order.mpesaReceipt);
  if (order.delivery) {
    row("Delivery", order.delivery.label);
    row("For", `${order.delivery.name}, ${order.delivery.phone}`);
    if (order.delivery.address) row("To", order.delivery.address.slice(0, 48));
  }
  y -= 6;
  rule(y, 1.2);
  y -= 16;

  // Items
  text(page, "Item", left, y, bold, 9, GREY);
  text(page, "Size", 230, y, bold, 9, GREY);
  text(page, "Qty", 285, y, bold, 9, GREY);
  textRight("Amount", y, bold, 9, GREY);
  y -= 14;
  for (const item of order.items) {
    const name = `${item.brand ? `${item.brand} ` : ""}${item.name}`.replace(/\b\w/g, (c) => c.toUpperCase());
    text(page, name.length > 34 ? `${name.slice(0, 33)}...` : name, left, y, regular, 10);
    text(page, item.size || "-", 230, y, regular, 10);
    text(page, String(item.quantity), 285, y, regular, 10);
    textRight(kes(item.lineTotal), y, regular, 10);
    y -= 16;
  }
  y -= 2;
  rule(y);
  y -= 16;
  text(page, "Pairs", left, y, regular, 10);
  textRight(kes(order.subtotal), y, regular, 10);
  y -= 15;
  if (order.delivery) {
    text(page, order.delivery.label, left, y, regular, 10);
    textRight(order.delivery.fee ? kes(order.delivery.fee) : "Free", y, regular, 10);
    y -= 15;
  }
  y -= 4;
  rule(y, 1.2);
  y -= 22;
  text(page, "Paid with M-Pesa", left, y, bold, 12);
  textRight(kes(order.amount), y - 1, bold, 18);

  // Footer
  text(page, `Keep this receipt for returns. Questions: ${store.contact || store.name}.`, left, 40, regular, 8, GREY);
  return pdf.save();
}
