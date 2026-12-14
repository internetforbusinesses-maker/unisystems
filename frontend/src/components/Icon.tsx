import type { ReactNode, SVGProps } from "react";

type IconName =
  | "overview"
  | "checkout"
  | "products"
  | "inventory"
  | "sales"
  | "returns"
  | "reports"
  | "settings"
  | "search"
  | "store"
  | "chevron"
  | "scan"
  | "plus"
  | "minus"
  | "close"
  | "bag"
  | "clock"
  | "info"
  | "check"
  | "printer";

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName;
  size?: number;
};

export function Icon({ name, size = 20, ...props }: IconProps) {
  const shared = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
  };

  const drawings: Record<IconName, ReactNode> = {
    overview: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="4" rx="1.5" />
        <rect x="13.5" y="10.5" width="7" height="10" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      </>
    ),
    checkout: (
      <>
        <path d="M4 8.5h16l-1.1 11H5.1L4 8.5Z" />
        <path d="M8 8.5V6a4 4 0 0 1 8 0v2.5" />
        <path d="M9 12v4M15 12v4" />
      </>
    ),
    products: (
      <>
        <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
        <path d="m3.8 7.6 8.2 4.5 8.2-4.5M12 12.1V21M7.8 5.2l8.4 4.6" />
      </>
    ),
    inventory: (
      <>
        <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
        <path d="m4.2 7.6 7.8 4.5 7.8-4.5M12 12.1V21" />
        <path d="m8 5.3 8 4.6" />
      </>
    ),
    sales: (
      <>
        <path d="M4 19.5h16M6.5 16v-5M12 16V6M17.5 16V9" />
        <path d="m5.5 7 5-3 5.2 2.8 3.8-2.3" />
      </>
    ),
    returns: (
      <>
        <path d="M9 10 5 6l4-4" />
        <path d="M5 6h8a6 6 0 0 1 0 12h-2" />
        <path d="M15 14 19 18l-4 4" />
      </>
    ),
    reports: (
      <>
        <path d="M5 20V11M10 20V4M15 20v-7M20 20H3" />
        <path d="m4 8 5-4 5 5 6-5" />
      </>
    ),
    settings: (
      <>
        <path d="M12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z" />
        <path d="m19.4 13.5 1.1.8-1.5 2.6-1.3-.5a7.8 7.8 0 0 1-1.5.9l-.2 1.4h-3l-.2-1.4a7.8 7.8 0 0 1-1.5-.9l-1.3.5-1.5-2.6 1.1-.8a7 7 0 0 1 0-1.8l-1.1-.8L8 8.3l1.3.5a7.8 7.8 0 0 1 1.5-.9l.2-1.4h3l.2 1.4a7.8 7.8 0 0 1 1.5.9l1.3-.5 1.5 2.6-1.1.8a7 7 0 0 1 0 1.8Z" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.2 4.2" />
      </>
    ),
    store: (
      <>
        <path d="M4 10v10h16V10M3 10l2-6h14l2 6" />
        <path d="M3 10a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M9 20v-5h6v5" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
    scan: (
      <>
        <path d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M4 16v3a1 1 0 0 0 1 1h3" />
        <path d="M8 12h8" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    bag: (
      <>
        <path d="M4 8h16l-1.1 12H5.1L4 8Z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7v5l3.5 2" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    check: <path d="m5 12.5 4.5 4.5L19 7" />,
    printer: (
      <>
        <path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M7 14h10v7H7zM17.5 11.5h.01" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      {...shared}
      {...props}
    >
      {drawings[name]}
    </svg>
  );
}
