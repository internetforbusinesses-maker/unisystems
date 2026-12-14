import type { Product } from "../features/pos/products";
import { formatMoney } from "../utils/money";
import { Icon } from "./Icon";

export type OrderLine = {
  product: Product;
  quantity: number;
};

type OrderPanelProps = {
  lines: OrderLine[];
  onChangeQuantity: (productId: string, quantity: number) => void;
  onClear: () => void;
  onPreview: () => void;
};

function formatQuantity(quantity: number) {
  return Number.isInteger(quantity) ? quantity.toString() : quantity.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function OrderPanel({
  lines,
  onChangeQuantity,
  onClear,
  onPreview,
}: OrderPanelProps) {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + Math.round(line.product.priceCents * line.quantity),
    0,
  );
  const lineCount = lines.length;

  return (
    <aside className="order-panel" aria-label="Current sale">
      <div className="order-panel__header">
        <div>
          <div className="section-eyebrow">SALE SUMMARY</div>
          <h2>Current sale</h2>
        </div>
        <span className="sale-status">NEW SALE</span>
      </div>

      <div className="order-context">
        <span><Icon name="store" size={16} /> Main store</span>
        <span>Register 01</span>
      </div>

      <div className="order-lines" aria-live="polite">
        {lines.length === 0 ? (
          <div className="empty-order">
            <div className="empty-order__icon"><Icon name="bag" size={25} /></div>
            <strong>Add products to this sale</strong>
            <p>Scan a product code or select an item from the catalog.</p>
          </div>
        ) : (
          lines.map(({ product, quantity }) => (
            <div className="order-line" key={product.id}>
              <div
                className={`order-line__thumb${product.image ? " order-line__thumb--photo" : ` artwork-${product.art}`}`}
                aria-hidden="true"
              >
                {product.image ? (
                  <img src={product.image} alt="" />
                ) : (
                  <span>{product.symbol}</span>
                )}
              </div>
              <div className="order-line__details">
                <strong>{product.name}</strong>
                <span>{formatMoney(product.priceCents)} / {product.unit}</span>
                <div className="quantity-control">
                  <button
                    type="button"
                    aria-label={`Decrease ${product.name} quantity`}
                    onClick={() => onChangeQuantity(product.id, quantity - product.step)}
                  >
                    <Icon name="minus" size={13} />
                  </button>
                  <span>{formatQuantity(quantity)}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${product.name} quantity`}
                    onClick={() => onChangeQuantity(product.id, quantity + product.step)}
                  >
                    <Icon name="plus" size={13} />
                  </button>
                </div>
              </div>
              <div className="order-line__total">
                <strong>{formatMoney(Math.round(product.priceCents * quantity))}</strong>
                <button
                  type="button"
                  className="remove-line"
                  aria-label={`Remove ${product.name}`}
                  onClick={() => onChangeQuantity(product.id, 0)}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="order-panel__footer">
        {lines.length > 0 && (
          <button className="clear-order" type="button" onClick={onClear}>
            Clear sale
          </button>
        )}
        <div className="sale-summary-row">
          <span>Product lines</span>
          <span>{lineCount}</span>
        </div>
        <div className="sale-summary-row">
          <span>Subtotal</span>
          <strong>{formatMoney(subtotalCents)}</strong>
        </div>
        <div className="sale-summary-row sale-summary-row--tax">
          <span>Tax</span>
          <span>Store settings required</span>
        </div>
        <div className="sale-total">
          <span>Estimated total</span>
          <strong>{formatMoney(subtotalCents)}</strong>
        </div>
        <p className="tax-note">Sample prices only. Tax will use the store configuration in a live POS.</p>
        <button
          className="review-order-button"
          type="button"
          disabled={lines.length === 0}
          onClick={onPreview}
        >
          {lines.length === 0 ? "Add products to continue" : "Review sale"}
          {lines.length > 0 && <span>{formatMoney(subtotalCents)}</span>}
        </button>
        <div className="order-footnote">Preview sale · tender simulated, no provider connected</div>
      </div>
    </aside>
  );
}
