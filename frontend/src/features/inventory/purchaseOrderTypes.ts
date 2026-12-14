export type PurchaseOrderLineInput = {
  productId: string;
  quantity: number;
  unitCostCents?: number;
};

export type PurchaseOrderLine = {
  productId: string;
  productName: string;
  sku: string;
  stockUnit: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitCostCents?: number;
};

export type PurchaseOrder = {
  id: string;
  orderNumber: string;
  supplierName: string;
  createdAt: string;
  lines: PurchaseOrderLine[];
};

export type PurchaseOrderReceipt = {
  orderId: string;
  supplierReference: string;
  lines: { productId: string; quantity: number }[];
};

export type PurchaseOrderStatus = "Ordered" | "Partially received" | "Received";

export function getPurchaseOrderStatus(order: PurchaseOrder): PurchaseOrderStatus {
  if (order.lines.every((line) => line.receivedQuantity >= line.orderedQuantity)) return "Received";
  if (order.lines.some((line) => line.receivedQuantity > 0)) return "Partially received";
  return "Ordered";
}
