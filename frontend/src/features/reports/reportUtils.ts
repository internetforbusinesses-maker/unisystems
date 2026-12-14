import type { SaleRecord } from "../sales/types";

export function getDiscountAllocations(sale: SaleRecord) {
  const subtotalCents = sale.items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const discountCents = Math.min(Math.max(0, sale.discountCents), subtotalCents);
  if (subtotalCents === 0 || discountCents === 0) return sale.items.map(() => 0);

  const shares = sale.items.map((item, index) => {
    const exactShare = (discountCents * item.lineTotalCents) / subtotalCents;
    const allocatedCents = Math.floor(exactShare);
    return { index, allocatedCents, remainder: exactShare - allocatedCents };
  });
  let remainingCents = discountCents - shares.reduce((sum, share) => sum + share.allocatedCents, 0);
  const remainderOrder = [...shares].sort((first, second) =>
    second.remainder - first.remainder || first.index - second.index,
  );
  for (const share of remainderOrder) {
    if (remainingCents <= 0) break;
    shares[share.index].allocatedCents += 1;
    remainingCents -= 1;
  }
  return shares.map((share) => share.allocatedCents);
}

function csvCell(value: string | number) {
  const text = String(value).replace(/[\r\n]/g, " ");
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
