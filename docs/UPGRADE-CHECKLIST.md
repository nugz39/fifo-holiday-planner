# SwingAway upgrade register

## Baseline (production commit 9bd2cff1)
- Existing: Coastal Escape palette, theme switch, common/custom repeating rosters, six upcoming breaks, local roster storage, ICS, destination suggestions, provider links, optional free SerpApi quotes, budget and text itinerary export.
- Existing quotes are not verified return itineraries or live bookable inventory.

## This branch
- [x] Extract a separate date/roster/annual leave engine.
- [x] Add interactive monthly and twelve-month roster view with work/R&R/buffer/unknown labels.
- [x] Add annual leave optimisation with dates, max shifts, minimum nights and requested dates.
- [x] Add date-first conflict calculator and lower-leave alternatives within 14 days.
- [x] Manrope headings; darker accessible coral CTA; coral dark theme.
- [x] Eight engine assertions executed on the same functions before commit; UI references checked statically. Regression suite committed at tests/planning-engine.test.cjs (run with node).
- [ ] Preview build and rendered desktop/mobile browser checks; no production release before checks.

## Remaining work
- Stage 1: licensed photos with attribution, logo/icons/social artwork, distinct navigable views, persistent mobile navigation, CSS/UI separation.
- Stage 2: irregular and multiple rosters, manual overrides, verified state holiday overlays, leave-hours/employer rules, integration of selected leave dates into booking searches and annual ICS export.
- Stage 3: destination ranking and filters, verified return-to-site compatibility using actual arrival/time zones, flexible date comparisons, hotel room/age support, separated quote results, API quota protection review, independent budgets and expanded itinerary.
- Stage 4: saved trip workspace/dashboard, comparison, print/share, offline PWA.
- Stage 5: useful SEO pages, first-party analytics, legal pages, affiliate-ready link architecture, security and final browser tests. No paid services or affiliate activation.

## Release constraints
No invented fares, availability, or travel schedules. Calendar dates are planning assumptions only. No new infrastructure or paid API calls. Do not declare the full directive finished on the basis of this branch.