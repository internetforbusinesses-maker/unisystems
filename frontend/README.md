# UniSystems Frontend

React + TypeScript interface for the UniSystems retail platform. The current point-of-sale screen is a design preview using the UniSystems wordmark and colors from `src/components/`.

The preview supports product search, category filtering, basket quantity changes, and checkout review. Sample products and ZAR prices are local demonstration data; it does not persist sales, apply configured tax, or process payments. Connect the Java API before pilot or production use.

Imported product photos belong in `src/assets/catalog/`; use lowercase kebab-case filenames and reference them from product data with static imports so Vite includes and fingerprints them in production builds. Keep `public/` for root-addressable static files such as the favicon.

See `../project-planning/11-mvp-source-structure.md` for the intended source boundaries.
