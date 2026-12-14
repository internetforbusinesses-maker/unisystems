export type TenderMethod = "cash" | "card" | "mobile" | "voucher";

export type SaleTender = {
  method: TenderMethod;
  amountCents: number;
  cashReceivedCents?: number;
  reference?: string;
};

export type SaleItem = {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  stockQuantity: number;
  stockUnit: string;
  unitPriceCents: number;
  lineTotalCents: number;
};

export type MerchantReceiptProfile = {
  businessName: string;
  locationName?: string;
  registerName: string;
  cashierName?: string;
  address?: string;
  contact?: string;
  taxNumber?: string;
  returnGuidance: string;
};

export type SaleRecord = {
  id: string;
  receiptNumber: string;
  merchant: MerchantReceiptProfile;
  items: SaleItem[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  tenders: SaleTender[];
  changeCents: number;
  customerReference: string;
  completedAt: string;
};

export type CheckoutSubmission = {
  discountCents: number;
  tenders: SaleTender[];
  customerReference: string;
};

export type CompleteSaleResult =
  | { success: true; sale: SaleRecord }
  | { success: false; error: string };

export const tenderMethodLabels: Record<TenderMethod, string> = {
  cash: "Cash",
  card: "Card / terminal",
  mobile: "Mobile / QR",
  voucher: "Voucher",
};
