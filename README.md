# Tank XP Finder

Tank XP Finder is a React application for the World of Tanks EU region that
helps players plan tank and module research XP. It searches public accounts,
loads the vehicle encyclopedia, allows manual entry of researched and purchased
progress, and calculates an available research plan for a selected target tank.

## Current features

- Search for World of Tanks EU players by nickname.
- Browse the public vehicle encyclopedia and filter/sort its tank table.
- Select a target tank from the full catalog.
- Build a tank/module research graph from encyclopedia vehicle and module data.
- Calculate remaining research XP, already researched XP, and research progress.
- Choose lower-cost alternatives when the graph represents multiple incoming
  tank or module paths.
- Mark tanks and modules as researched manually.
- Track purchased tanks and modules independently and calculate purchase-credit
  estimates from available API prices.
- Persist target and progress selections in browser local storage.
- Show dependency and diagnostic information, including missing or incomplete
  API data and dependency ambiguity.

## Technology stack

- React 19
- TypeScript
- Vite
- Zustand
- Vitest and React Testing Library
- ESLint
- CSS

## Requirements

- Node.js and npm
- A Wargaming Developer application ID for public API requests

Use a Node.js version compatible with the installed Vite and TypeScript toolchain.
The repository does not currently declare a required Node.js version.

## Installation

```bash
npm install
```

Create local environment configuration:

```bash
cp .env.example .env
```

On Windows PowerShell, `Copy-Item .env.example .env` can be used instead.

## Environment configuration

Set the Wargaming public API application ID in `.env`:

```dotenv
VITE_WARGAMING_APPLICATION_ID=your_application_id
VITE_WARGAMING_API_ENDPOINT=https://api.worldoftanks.eu
```

- `VITE_WARGAMING_APPLICATION_ID` is required for API requests.
- `VITE_WARGAMING_API_ENDPOINT` is optional and defaults to the EU API endpoint.
  It can be changed to another supported Wargaming endpoint.

Do not commit a real application ID or `.env`. Vite exposes `VITE_*` variables
to browser code; use a public application ID rather than a secret.

## Development commands

Start the development server:

```bash
npm run dev
```

Run the test suite once:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run lint:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

Preview a production build:

```bash
npm run preview
```

## GitHub Pages deployment

The Vite base is configured for this repository's subpath:
`/wot-tank-xp-finder/`. Repository Pages URLs use
`https://<owner>.github.io/<repository>/`; for the configured GitHub remote this
format resolves to `https://oleksandr-ivanchenko.github.io/wot-tank-xp-finder/`
once Pages is enabled and a deployment succeeds. This is the derived format,
not a claim that this site is currently deployed.

Automatic deployment runs from `.github/workflows/deploy.yml` on pushes to
`main` and can also be started manually from the Actions tab. The workflow
installs from `package-lock.json`, runs lint and tests, creates the production
build, and deploys `dist` with the official GitHub Pages actions.

Before the first deployment:

1. In the GitHub repository, open **Settings > Pages**.
2. Set **Build and deployment > Source** to **GitHub Actions**.
3. Open **Settings > Secrets and variables > Actions > Variables**.
4. Create `VITE_WARGAMING_APPLICATION_ID` as a repository variable containing
   the public Wargaming application ID used by the browser.
5. Optionally create `VITE_WARGAMING_API_ENDPOINT`; if omitted, the workflow
   uses `https://api.worldoftanks.eu`.
6. Push to `main` or run **Deploy to GitHub Pages** manually.

`VITE_*` values are embedded in the browser bundle and are publicly visible;
`VITE_WARGAMING_APPLICATION_ID` is a public API configuration value, not a
secret. GitHub Pages is static hosting and has no private backend for hiding
credentials or running a secure OAuth flow. Do not put access tokens,
passwords, or private credentials in repository variables or `VITE_*` values.

## How the research calculator works

The application loads public encyclopedia vehicle and module data and builds a
research graph from `modules_tree`, tank/module unlock links, XP prices, and
available credit prices. For a selected target, the calculator resolves the
graph, compares alternative routes by cost where alternatives are represented,
and removes manually researched nodes from the remaining XP cost.

Research progress is maintained by manual selections in the UI and persisted in
the `tank-xp-finder-player-progress` Zustand/localStorage state. Purchased
tanks and modules are tracked separately for credit calculations. Missing,
cyclic, or unconfirmed graph data can produce an incomplete calculation or
warnings instead of a definitive total.

The public API is used without account credentials for player lookup and public
account/catalog data. No OAuth or private-account flow is implemented.

## Known limitations

- Public account API data does not reliably expose automatic researched
  tank/module progress. Research progress must be entered manually.
- Public API tank records are not sufficient to infer purchased or in-garage
  state; the application also uses manual purchase selections.
- Public encyclopedia fields do not always establish exact AND/OR dependency
  semantics. The graph may treat ambiguous unlock modules as alternatives and
  reports when public data does not prove that listed dependencies are mandatory.
- Broad or incomplete dependency chains are not guaranteed to be complete or
  fully verified. The UI displays warnings and incomplete-data states rather
  than presenting uncertain totals as guaranteed.
- Optional-module handling is not a complete policy implementation. Modules
  may still be included when they are part of represented unlock/module links;
  isolated optional modules are not automatically added by the graph.
- Tank/module XP discounts entered manually are not implemented.
- Credit estimates depend on available encyclopedia credit prices and separate
  purchase marks; missing prices are reported.
- Private account fields depend on Wargaming API availability and account
  authorization. There is no OAuth/private-account integration in this project.
- GitHub Pages is static hosting. There is no private backend, secrets cannot
  be kept confidential in a browser bundle, and direct API requests remain
  subject to browser/CORS and Wargaming API configuration.

## Roadmap

- Improve and verify AND/OR and optional-module dependency semantics.
- Expand dependency coverage and validation against confirmed data.
- Add manual XP discount configuration for tanks and modules.
- Improve handling of private account data only if OAuth/private account support
  is implemented.
- Continue to improve diagnostics and tests for incomplete API responses.
