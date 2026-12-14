import { Icon } from "../../components/Icon";
import type { Product } from "../pos/products";
import { InventoryPage, type InventoryMovement, type InventoryMovementInput } from "./InventoryPage";
import { PurchaseOrdersPage } from "./PurchaseOrdersPage";
import type { PurchaseOrder, PurchaseOrderLineInput, PurchaseOrderReceipt } from "./purchaseOrderTypes";

export type InventorySection = "stock" | "orders";

type InventoryWorkspaceProps = {
  activeSection: InventorySection;
  onSectionChange: (section: InventorySection) => void;
  products: Product[];
  movements: InventoryMovement[];
  orders: PurchaseOrder[];
  onRecordMovement: (productId: string, input: InventoryMovementInput) => boolean;
  onCreateOrder: (supplierName: string, lines: PurchaseOrderLineInput[]) => string | undefined;
  onReceiveOrder: (receipt: PurchaseOrderReceipt) => string | undefined;
};

export function InventoryWorkspace({
  activeSection,
  onSectionChange,
  products,
  movements,
  orders,
  onRecordMovement,
  onCreateOrder,
  onReceiveOrder,
}: InventoryWorkspaceProps) {
  return (
    <div className="inventory-workspace">
      <nav className="inventory-workspace__tabs" aria-label="Inventory sections">
        <button
          type="button"
          className={activeSection === "stock" ? "inventory-workspace__tab inventory-workspace__tab--active" : "inventory-workspace__tab"}
          aria-current={activeSection === "stock" ? "page" : undefined}
          onClick={() => onSectionChange("stock")}
        >
          <Icon name="inventory" size={17} />
          Stock control
        </button>
        <button
          type="button"
          className={activeSection === "orders" ? "inventory-workspace__tab inventory-workspace__tab--active" : "inventory-workspace__tab"}
          aria-current={activeSection === "orders" ? "page" : undefined}
          onClick={() => onSectionChange("orders")}
        >
          <Icon name="bag" size={17} />
          Purchase orders
          {orders.length > 0 && <span>{orders.length}</span>}
        </button>
      </nav>
      {activeSection === "stock" ? (
        <InventoryPage
          products={products}
          movements={movements}
          onRecordMovement={onRecordMovement}
        />
      ) : (
        <PurchaseOrdersPage
          products={products}
          orders={orders}
          onCreateOrder={onCreateOrder}
          onReceiveOrder={onReceiveOrder}
        />
      )}
    </div>
  );
}
