import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import type { MerchantReceiptProfile } from "../sales/types";

type SettingsWorkspace = "products" | "inventory" | "pos" | "operator";

type SettingsPageProps = {
  merchant: MerchantReceiptProfile;
  onSave: (merchant: MerchantReceiptProfile) => void;
  onNavigate: (workspace: SettingsWorkspace) => void;
};

type EditableField =
  | "businessName"
  | "locationName"
  | "registerName"
  | "cashierName"
  | "address"
  | "contact"
  | "taxNumber"
  | "returnGuidance";

export function SettingsPage({ merchant, onSave, onNavigate }: SettingsPageProps) {
  const [draft, setDraft] = useState<MerchantReceiptProfile>(merchant);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setDraft(merchant);
  }, [merchant]);

  function updateField(field: EditableField, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setFeedback("");
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const updated: MerchantReceiptProfile = {
      ...draft,
      businessName: draft.businessName.trim(),
      locationName: draft.locationName?.trim() || undefined,
      registerName: draft.registerName.trim(),
      cashierName: draft.cashierName?.trim() || undefined,
      address: draft.address?.trim() || undefined,
      contact: draft.contact?.trim() || undefined,
      taxNumber: draft.taxNumber?.trim() || undefined,
      returnGuidance: draft.returnGuidance.trim(),
    };
    if (!updated.businessName || !updated.registerName || !updated.returnGuidance) {
      setFeedback("Business name, register name, and receipt return guidance are required.");
      return;
    }
    onSave(updated);
    setFeedback("Settings saved for this browser session. They are not synced to a server.");
  }

  return (
    <div className="products-page settings-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">STORE CONFIGURATION</div>
          <h1>Settings</h1>
          <p>Manage the store identity and receipt details used by this preview.</p>
        </div>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Store settings are kept in this browser session only. Refreshing the preview resets changes; production settings need authenticated, tenant-scoped storage.</span>
      </div>

      <form onSubmit={saveSettings}>
        <div className="settings-grid">
          <section className="settings-card" aria-labelledby="settings-profile-title">
            <header className="settings-card__header">
              <span className="settings-card__icon"><Icon name="store" size={19} /></span>
              <div>
                <h2 id="settings-profile-title">Store profile</h2>
                <p>Business identity and current branch/register labels.</p>
              </div>
            </header>
            <div className="settings-fields">
              <label className="settings-field settings-field--wide">
                <span>Business name *</span>
                <input
                  value={draft.businessName}
                  onChange={(event) => updateField("businessName", event.target.value)}
                  maxLength={100}
                  required
                />
              </label>
              <label className="settings-field">
                <span>Branch / store name</span>
                <input
                  value={draft.locationName ?? ""}
                  onChange={(event) => updateField("locationName", event.target.value)}
                  placeholder="Main store"
                  maxLength={80}
                />
              </label>
              <label className="settings-field">
                <span>Register name *</span>
                <input
                  value={draft.registerName}
                  onChange={(event) => updateField("registerName", event.target.value)}
                  maxLength={60}
                  required
                />
              </label>
              <label className="settings-field settings-field--wide">
                <span>Cashier assigned to this register</span>
                <input
                  value={draft.cashierName ?? ""}
                  onChange={(event) => updateField("cashierName", event.target.value)}
                  placeholder="Enter the cashier's name"
                  maxLength={80}
                />
                <small>Preview attribution only. New sales and receipts will use this cashier and register; existing sales keep their saved details.</small>
              </label>
              <label className="settings-field settings-field--wide">
                <span>Business address</span>
                <input
                  value={draft.address ?? ""}
                  onChange={(event) => updateField("address", event.target.value)}
                  placeholder="Optional; appears on receipts when provided"
                  maxLength={180}
                />
              </label>
              <label className="settings-field settings-field--wide">
                <span>Business contact</span>
                <input
                  value={draft.contact ?? ""}
                  onChange={(event) => updateField("contact", event.target.value)}
                  placeholder="Phone number or email"
                  maxLength={100}
                />
              </label>
            </div>
          </section>

          <section className="settings-card" aria-labelledby="settings-receipt-title">
            <header className="settings-card__header">
              <span className="settings-card__icon"><Icon name="printer" size={19} /></span>
              <div>
                <h2 id="settings-receipt-title">Receipt & returns</h2>
                <p>These details are snapshotted on new preview receipts.</p>
              </div>
            </header>
            <div className="settings-fields">
              <label className="settings-field settings-field--wide">
                <span>VAT registration number</span>
                <input
                  value={draft.taxNumber ?? ""}
                  onChange={(event) => updateField("taxNumber", event.target.value)}
                  placeholder="Add only after confirming the registered number"
                  maxLength={80}
                />
                <small>Leave blank while the registration number is TBD. This field does not configure tax calculations.</small>
              </label>
              <label className="settings-field settings-field--wide">
                <span>Returns guidance *</span>
                <textarea
                  value={draft.returnGuidance}
                  onChange={(event) => updateField("returnGuidance", event.target.value)}
                  rows={4}
                  maxLength={500}
                  required
                />
                <small>Keep this consistent with your approved store policy and applicable consumer law.</small>
              </label>
              <div className="settings-readonly settings-field--wide">
                <span>Customer information</span>
                <strong>Not collected or printed on the receipt</strong>
              </div>
            </div>
          </section>

          <section className="settings-card" aria-labelledby="settings-tax-title">
            <header className="settings-card__header">
              <span className="settings-card__icon"><Icon name="reports" size={19} /></span>
              <div>
                <h2 id="settings-tax-title">Tax, currency & time</h2>
                <p>Preview defaults; live regional rules are not connected.</p>
              </div>
            </header>
            <dl className="settings-status-list">
              <div><dt>Currency</dt><dd>ZAR · South African rand</dd></div>
              <div><dt>Timezone</dt><dd>Africa/Johannesburg · browser-local dates</dd></div>
              <div><dt>Price presentation</dt><dd>VAT-inclusive preference</dd></div>
              <div><dt>Tax calculation</dt><dd className="settings-status--pending">Not configured per product</dd></div>
            </dl>
            <div className="settings-inline-note">
              Product tax categories must be reviewed per item. No VAT amount is calculated or reported until rates and categories are approved.
            </div>
            <button className="product-secondary-action" type="button" onClick={() => onNavigate("products")}>
              <Icon name="products" size={16} />
              Review product tax categories
            </button>
          </section>

          <section className="settings-card" aria-labelledby="settings-operations-title">
            <header className="settings-card__header">
              <span className="settings-card__icon"><Icon name="inventory" size={19} /></span>
              <div>
                <h2 id="settings-operations-title">Sales & inventory</h2>
                <p>Current preview behavior and where to configure store data.</p>
              </div>
            </header>
            <ul className="settings-check-list">
              <li><span>Cash, card, mobile, and voucher</span><strong>Simulated tenders</strong></li>
              <li><span>Payment provider / terminal</span><strong className="settings-status--pending">Not connected</strong></li>
              <li><span>Low-stock thresholds</span><strong>Set per product</strong></li>
              <li><span>Negative-stock sales</span><strong>Blocked in this preview</strong></li>
            </ul>
            <button className="product-secondary-action" type="button" onClick={() => onNavigate("inventory")}>
              <Icon name="inventory" size={16} />
              Open inventory
            </button>
          </section>

          <section className="settings-card settings-card--wide" aria-labelledby="settings-access-title">
            <header className="settings-card__header">
              <span className="settings-card__icon"><Icon name="settings" size={19} /></span>
              <div>
                <h2 id="settings-access-title">Branches, team & platform access</h2>
                <p>These controls require the SaaS backend before stores can use them safely.</p>
              </div>
            </header>
            <div className="settings-readiness-grid">
              <div><strong>Branches</strong><span>Single preview branch; multi-branch management is not connected.</span></div>
              <div><strong>Staff & roles</strong><span>No sign-in or server-enforced permissions in this preview.</span></div>
              <div><strong>Data storage</strong><span>Sales, stock, orders, and settings are held in browser memory.</span></div>
              <div><strong>Subscription</strong><span>Plan selection, billing, and tenant provisioning are not implemented.</span></div>
            </div>
            <button className="product-secondary-action" type="button" onClick={() => onNavigate("operator")}>
              <Icon name="settings" size={16} />
              View preview operator
            </button>
          </section>
        </div>

        {feedback && <p className="settings-feedback" role="status">{feedback}</p>}
        <div className="settings-save-bar">
          <span>Changes update the workspace name, header, and receipts for new sales.</span>
          <button className="product-primary-action" type="submit">
            <Icon name="check" size={17} />
            Save store settings
          </button>
        </div>
      </form>
    </div>
  );
}
