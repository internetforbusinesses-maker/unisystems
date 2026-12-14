import wordmark from "./Primary Logo/Primary logo · export.svg";

type BrandLogoProps = {
  compact?: boolean;
};

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <a className={`brand-lockup${compact ? " brand-lockup--compact" : ""}`} href="/" aria-label="UniSystems home">
      <img src={wordmark} alt="UniSystems" />
    </a>
  );
}
