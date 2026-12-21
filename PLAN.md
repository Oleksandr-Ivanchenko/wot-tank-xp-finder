# Tank XP Finder Development Plan

## 1. Project foundation

- Establish the React, TypeScript, Vite, and Zustand structure.
- Configure ESLint, Vitest, and React Testing Library.
- Separate API, core, UI, store, and shared type responsibilities.

## 2. Domain and data contracts

- **In progress/partially complete:** verify Wargaming API EU endpoints and
  response fields.
- **Complete:** add typed, validated public encyclopedia vehicle/module/profile
  request support and environment configuration for the application ID and EU
  endpoint.
- Account/authenticated contracts remain pending official access-token and
  account-data requirements.

## 3. Core research model

- Model tanks, modules, prerequisites, alternatives, and optional modules.
- Build the research graph and dependencies.
- Implement minimum-cost path selection.
- Separate researched tanks/modules and remaining XP calculations.

## 4. Wargaming API integration

- Implement the API client and error handling.
- Load public vehicle data and account research state.
- Normalize verified external responses into domain types.

## 5. Application state

- Expand the Zustand store for filters, loading, errors, and research data.
- Keep asynchronous API work outside React-independent core logic.

## 6. User interface

- Add filters for nation, tier, type, and research state.
- Display unresearched tanks and remaining XP.
- Present minimum research paths and unresolved/API errors.

## 7. Quality and release

- Add focused unit and component tests.
- Verify build and lint checks.
- Review accessibility and responsive behavior.
- Prepare deployment configuration.

## 8. Public player lookup

- **Complete:** live-check `account/list/`, `account/info/`, and
  `account/tanks/` without access_token.
- **Complete:** add public player search, account selection, profile summary,
  and public tank records.
- **Complete:** add persisted manual tank/module/purchase progress.
- `in_garage` remains unavailable in the live-tested API contract and is not
  inferred.
- OAuth, access-token handling, and private account integration remain out of
  scope.

## 9. Account tank display correction

- **Complete:** match account tank records to encyclopedia vehicles.
- **Complete:** display names, nations, tiers, types, official icons, battles,
  wins and win rate.
- **Complete:** separate API statistics from unknown/purchased/researched
  manual states.
- **Complete:** add tank search, filters and sorting.
- **Complete:** keep manual progress across repeated account loads and
  page reloads.
- **Complete:** chunk large encyclopedia vehicle lookups and match records
  numerically.
- **Complete:** render purchased/researched tri-state values as separate,
  responsive radio controls.
- **Complete:** load the complete encyclopedia vehicle catalog independently
  of account statistics.
- **Complete:** preserve account tanks as optional statistics and persist
  selected targetTankId.
- **Complete:** add a target research calculator UI backed by
  calculateRequiredXp/Research Tree Engine.
- **Complete:** add visible Research Diagnostics and dependency inspection.
- Remaining limitation: public API data can lack explicit AND/OR and complete
  research-state semantics, so incomplete calculations are reported.
- **In progress:** separate branch XP and credits calculators, including
  purchased tank/module state and live T30→T110E4 credit fixtures.
- XP calculation remains out of scope.

## 10. Research Tree Engine

- **Complete:** add React-independent graph types and Wargaming graph builder.
- **Complete:** model tank/module nodes, tank unlock, module link and module
  unlock edges.
- **Complete:** add minimum-cost AND/OR requirement evaluation and cycle,
  missing-data and unknown-progress handling.
- **Complete:** add synthetic and real-structure Vitest fixtures.
- XP calculator UI remains out of scope.
