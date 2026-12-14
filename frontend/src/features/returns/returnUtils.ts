import { getDiscountAllocations } from "../reports/reportUtils";
import type { SaleRecord } from "../sales/types";
import type { ReturnRecord } from "./types";

export type ReturnableSaleLine = {
  remainingQuantity: number;
  remainingValueCents: number;
};

export function getReturnableSaleLines(
  sale: SaleRecord,
  returns: ReturnRecord[],
): ReturnableSaleLine[] {
  const discountAllocations = getDiscountAllocations(sale);
  const returnedByLine = new Map<number, { quantity: number; valueCents: number }>();

  for (const returnRecord of returns) {
    if (returnRecord.originalSaleId !== sale.id) continue;
    for (const line of returnRecord.lines) {
      const current = returnedByLine.get(line.saleLineIndex) ?? { quantity: 0, valueCents: 0 };
      current.quantity += line.quantity;
      current.valueCents += line.valueCents;
      returnedByLine.set(line.saleLineIndex, current);
    }
  }

  return sale.items.map((item, index) => {
    const returned = returnedByLine.get(index) ?? { quantity: 0, valueCents: 0 };
    const originalValueCents = Math.max(0, item.lineTotalCents - discountAllocations[index]);
    return {
      remainingQuantity: Math.max(0, item.quantity - returned.quantity),
      remainingValueCents: Math.max(0, originalValueCents - returned.valueCents),
    };
  });
}

export function getReturnLineValueCents(
  balance: ReturnableSaleLine,
  quantity: number,
): number {
  if (quantity <= 0 || balance.remainingQuantity <= 0) return 0;
  if (quantity >= balance.remainingQuantity) return balance.remainingValueCents;
  return Math.round(balance.remainingValueCents * quantity / balance.remainingQuantity);
}

export function getReturnsAttributedToCashier(
  sales: SaleRecord[],
  returns: ReturnRecord[],
  cashierName: string,
  registerName: string,
): ReturnRecord[] {
  const salesById = new Map(sales.map((sale) => [sale.id, sale]));
  return returns.filter((record) => {
    const sale = salesById.get(record.originalSaleId);
    return sale?.merchant.cashierName?.trim() === cashierName &&
      sale.merchant.registerName === registerName;
  });
}
