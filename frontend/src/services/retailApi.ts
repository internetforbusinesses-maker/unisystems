export type ApiErrorBody = {
  code?: string;
  message?: string;
};

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 0, code = "NETWORK_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export type LoginResponse = {
  accessToken: string;
  expiresIn: number;
  email: string;
  displayName: string;
  tenantId: string;
  tenantSlug: string;
  role: "ADMIN" | "MANAGER" | "CASHIER";
};

export type Branch = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
};

export type Register = {
  id: string;
  branchId: string;
  name: string;
};

export type Shift = {
  id: string;
  branchId: string;
  registerId: string;
  cashierId: string;
  status: "OPEN" | "CLOSED";
  openingCashCents: number;
  expectedCashCents: number | null;
  countedCashCents: number | null;
  varianceCents: number | null;
  openedAt: string;
  closedAt: string | null;
};

export type PurchaseOrderLine = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  stockUnit: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitCostCents: number | null;
};

export type PurchaseOrder = {
  id: string;
  branchId: string;
  orderNumber: string;
  supplierName: string;
  status: "OPEN" | "PARTIALLY_RECEIVED" | "RECEIVED";
  createdAt: string;
  lines: PurchaseOrderLine[];
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string | null;
  sellingUnit: string;
  stockUnit: string;
  priceCents: number;
  sellingToStockFactor: number | null;
  quantityPrecision: number;
  taxCategory: string | null;
  reorderLevel: number | null;
  active: boolean;
};

export type StockItem = {
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
};

export type SaleLine = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  sellingUnit: string;
  stockQuantity: number;
  stockUnit: string;
  unitPriceCents: number;
  lineTotalCents: number;
  returnedQuantity: number;
};

export type Sale = {
  id: string;
  branchId: string;
  registerId: string;
  shiftId: string;
  cashierId: string;
  currency: string;
  status: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  createdAt: string;
  lines: SaleLine[];
};

export type SalesReport = {
  currency: string;
  salesBeforeReturnsCents: number;
  returnsCents: number;
  netSalesCents: number;
  saleCount: number;
  cashiers: Array<{
    cashierId: string;
    cashierName: string;
    salesBeforeReturnsCents: number;
    returnsCents: number;
    saleCount: number;
  }>;
};

export type ReturnRecord = {
  id: string;
  saleId: string;
  originalCashierId: string;
  originalCashierName: string;
  processorId: string;
  processorName: string;
  processorShiftId: string;
  processorRegisterId: string;
  reason: string;
  refundCents: number;
  currency: string;
  settlementMethod: string;
  settlementStatus: string;
  createdAt: string;
};

export type StaffMember = {
  id: string;
  email: string;
  displayName: string;
  role: "ADMIN" | "MANAGER" | "CASHIER";
  active: boolean;
};

export type StockMovement = {
  id: string;
  productId: string;
  productName: string;
  actorId: string;
  actorName: string;
  movementType: string;
  quantity: number;
  quantityDelta: number;
  unit: string;
  sourceType: string;
  sourceId: string | null;
  reason: string | null;
  createdAt: string;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
let accessToken: string | null = null;

export function clearAccessToken() {
  accessToken = null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers,
      credentials: "omit",
    });
  } catch {
    throw new ApiClientError("The service could not be reached. Check the connection and try again.");
  }

  const bodyText = await response.text();
  let body: unknown = null;
  if (bodyText) {
    try {
      body = JSON.parse(bodyText) as unknown;
    } catch {
      throw new ApiClientError("The service returned an unreadable response.", response.status, "INVALID_RESPONSE");
    }
  }
  if (!response.ok) {
    const error = body && typeof body === "object" ? body as ApiErrorBody : {};
    throw new ApiClientError(
      error.message ?? `The request failed (${response.status}).`,
      response.status,
      error.code ?? "REQUEST_FAILED",
    );
  }
  return body as T;
}

export async function login(email: string, password: string, tenantSlug: string): Promise<LoginResponse> {
  const response = await request<LoginResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, tenantSlug }),
  });
  if (!response.accessToken || !response.tenantId || !response.role) {
    throw new ApiClientError("The service returned an incomplete sign-in response.", 0, "INVALID_RESPONSE");
  }
  accessToken = response.accessToken;
  return response;
}

export function getBranches() {
  return request<Branch[]>("/api/v1/branches");
}

export function getStaff(branchId: string) {
  return request<StaffMember[]>(`/api/v1/staff?branchId=${encodeURIComponent(branchId)}`);
}

export function createStaff(command: {
  email: string;
  displayName: string;
  password: string;
  role: "ADMIN" | "MANAGER" | "CASHIER";
  branchIds: string[];
}) {
  return request<StaffMember>("/api/v1/staff", {
    method: "POST",
    body: JSON.stringify(command),
  });
}

export function updateStaff(userId: string, command: {
  role: "ADMIN" | "MANAGER" | "CASHIER";
  active: boolean;
  branchIds: string[];
}) {
  return request<StaffMember>(`/api/v1/staff/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(command),
  });
}

export function changePassword(currentPassword: string, newPassword: string) {
  return request<void>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function getRegisters(branchId: string) {
  return request<Register[]>(`/api/v1/registers?branchId=${encodeURIComponent(branchId)}`);
}

export function getProducts(query = "") {
  const suffix = query ? `?query=${encodeURIComponent(query)}` : "";
  return request<Product[]>(`/api/v1/products${suffix}`);
}

export function saveProduct(productId: string | null, product: {
  name: string;
  sku: string;
  barcode: string | null;
  category: string | null;
  sellingUnit: string;
  stockUnit: string;
  priceCents: number;
  sellingToStockFactor: number | null;
  quantityPrecision: number;
  taxCategory: string | null;
  reorderLevel: number | null;
}) {
  return request<Product>(productId ? `/api/v1/products/${encodeURIComponent(productId)}` : "/api/v1/products", {
    method: productId ? "PUT" : "POST",
    body: JSON.stringify({
      ...product,
      sellingToStockFactor: product.sellingToStockFactor,
      reorderLevel: product.reorderLevel,
    }),
  });
}

export function setProductActive(productId: string, active: boolean) {
  return request<Product>(`/api/v1/products/${encodeURIComponent(productId)}/active`, {
    method: "PATCH",
    body: JSON.stringify({ active }),
  });
}

export function getStock(branchId: string) {
  return request<StockItem[]>(`/api/v1/inventory/stock?branchId=${encodeURIComponent(branchId)}`);
}

export function getMovements(branchId: string) {
  return request<StockMovement[]>(`/api/v1/inventory/movements?branchId=${encodeURIComponent(branchId)}`);
}

export function getCurrentShift(branchId: string, registerId: string) {
  return request<Shift>(
    `/api/v1/register-shifts/current?branchId=${encodeURIComponent(branchId)}&registerId=${encodeURIComponent(registerId)}`,
  );
}

export function getOpenShifts(branchId: string) {
  return request<Shift[]>(
    `/api/v1/register-shifts/open?branchId=${encodeURIComponent(branchId)}`,
  );
}

export function openShift(branchId: string, registerId: string, openingCashCents: number) {
  return request<Shift>("/api/v1/register-shifts", {
    method: "POST",
    body: JSON.stringify({ branchId, registerId, openingCashCents }),
  });
}

export function closeShift(shiftId: string, countedCashCents: number, note: string) {
  return request<Shift>(`/api/v1/register-shifts/${encodeURIComponent(shiftId)}/close`, {
    method: "POST",
    body: JSON.stringify({ countedCashCents, note }),
  });
}

export function completeSale(command: {
  idempotencyKey: string;
  branchId: string;
  registerId: string;
  shiftId: string;
  cashReceivedCents: number;
  lines: Array<{ productId: string; quantity: number }>;
}) {
  return request<Sale>("/api/v1/sales", {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify(command),
  });
}

export function getSales(branchId: string) {
  return request<Sale[]>(`/api/v1/sales?branchId=${encodeURIComponent(branchId)}`);
}

export function getReturns(branchId: string) {
  return request<ReturnRecord[]>(`/api/v1/returns?branchId=${encodeURIComponent(branchId)}`);
}

export function recordReturn(command: {
  idempotencyKey: string;
  branchId: string;
  saleId: string;
  processorShiftId: string;
  reason: string;
  cashRefunded: boolean;
  lines: Array<{
    saleLineId: string;
    quantity: number;
    disposition: "SELLABLE" | "QUARANTINE" | "SUPPLIER_RETURN" | "WRITE_OFF";
    condition: "SEALED" | "GOOD" | "DAMAGED" | "EXPIRED" | "UNKNOWN";
  }>;
}) {
  return request<{
    id: string;
    saleId: string;
    refundCents: number;
    currency: string;
    settlementMethod: string;
    settlementStatus: string;
  }>("/api/v1/returns", {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify(command),
  });
}

export function recordStockMovement(command: {
  idempotencyKey: string;
  branchId: string;
  productId: string;
  movementType: "OPENING" | "COUNT_ADJUSTMENT" | "WASTE";
  quantity: number;
  unit: string;
  reason: string;
}) {
  return request<StockItem>("/api/v1/inventory/movements", {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify(command),
  });
}

export function recordDelivery(command: {
  idempotencyKey: string;
  branchId: string;
  supplierName: string;
  reference: string;
  lines: Array<{ productId: string; quantity: number; unit: string; unitCostCents: number }>;
}) {
  return request<{
    id: string;
    supplierName: string;
    reference: string;
    receivedAt: string;
    totalCostCents: number;
  }>("/api/v1/deliveries", {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify(command),
  });
}

export function getPurchaseOrders(branchId: string) {
  return request<PurchaseOrder[]>(`/api/v1/purchase-orders?branchId=${encodeURIComponent(branchId)}`);
}

export function createPurchaseOrder(command: {
  idempotencyKey: string;
  branchId: string;
  supplierName: string;
  lines: Array<{ productId: string; quantity: number; unitCostCents: number | null }>;
}) {
  return request<PurchaseOrder>("/api/v1/purchase-orders", {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify(command),
  });
}

export function receivePurchaseOrder(command: {
  idempotencyKey: string;
  orderId: string;
  branchId: string;
  supplierReference: string;
  lines: Array<{ orderLineId: string; quantity: number; unitCostCents: number }>;
}) {
  return request<PurchaseOrder>(`/api/v1/purchase-orders/${encodeURIComponent(command.orderId)}/receipts`, {
    method: "POST",
    headers: { "Idempotency-Key": command.idempotencyKey },
    body: JSON.stringify({
      branchId: command.branchId,
      supplierReference: command.supplierReference,
      lines: command.lines,
    }),
  });
}

export function getSalesReport(branchId: string, from?: string, to?: string) {
  const params = new URLSearchParams({ branchId });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return request<SalesReport>(`/api/v1/reports/sales?${params.toString()}`);
}
