export type ReturnDisposition = "restock" | "quarantine" | "supplier" | "writeoff";
export type ReturnCondition = "unopened" | "resellable" | "damaged" | "faulty";
export type ReturnOutcome = "original-tender" | "store-credit" | "exchange";

export type ReturnLineInput = {
  saleLineIndex: number;
  quantity: number;
  condition: ReturnCondition;
  disposition: ReturnDisposition;
};

export type ReturnLineRecord = ReturnLineInput & {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  stockQuantity: number;
  stockUnit: string;
  valueCents: number;
};

export type ReturnRecord = {
  id: string;
  returnNumber: string;
  originalSaleId: string;
  originalReceiptNumber: string;
  createdAt: string;
  cashierName: string;
  processorRegisterName: string;
  reason: string;
  notes: string;
  outcome: ReturnOutcome;
  valueCents: number;
  lines: ReturnLineRecord[];
};
