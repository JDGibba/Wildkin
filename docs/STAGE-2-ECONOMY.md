# Wildkin Stage 2 — local economy vertical slice

This branch is deliberately **not deployed**. All stock counts, balances, serials, merchants, offers, and auctions exist only inside one browser save. Credits have no real-world value, are not purchasable, and cannot be cashed out. The local simulator is not a substitute for a server-authoritative production economy.

## Player loop

* Earn credits and XP from one-time activities: visit the plaza, discover and hatch the existing woodland egg, place furniture, personalise the wardrobe, acquire an item, complete an exchange, and win a practice auction.
* A voluntary 25-credit daily gift uses a UTC calendar day, without streak loss or missed-day penalties. A calendar rollback does not reissue earlier rewards; client clock/cache tampering remains possible in a local-only game.
* Eight original illustrated collectible definitions span common, uncommon, rare, epic, unique and commemorative collections. Copper Lantern and Verdigris Vase have open editions; Sable Figurine (25), Astral Orrery (5), Nocturne Relic (1), Duskling Egg (10), Guild Seal (10) and legacy Founders Token (1) have fixed **simulated** supply caps and serials. Merchant opening stock counts toward local caps. No reissues.
* The original Founders Token is migrated as a bound keepsake, with the original collection field retained. The original workshop chairs, woodland egg and active wolf remain unchanged gameplay items. Duskling Egg is a tradable specimen collectible, not yet hatchable. Collectibles may be displayed in the loft's wall case; placement/editing of regular workshop chairs is unchanged.
* Market desk: fixed-price browse, inspect and acquire. Each item shows its serial, rarity, cap or open-edition status, owner and provenance. Credits spent in the shop are simulation currency sinks.
* Trade desk: clearly labelled simulated merchants Mara Vale and Rowan Ash offer seeded stock. Both sides explicitly list the exact serial and whole-credit amount. Merchant review uses disclosed catalogue reference values, then the resident independently confirms the same immutable terms. Any intervening economy mutation invalidates the review; cancel and recreate. Bound items and auction-listed items cannot be traded. Cancelling does not change balances or ownership.
* A deterministic guild auction has a disclosed reserve of 80 credits and minimum bid of 40. Bids reserve available funds, higher bids reserve only the difference, a cancellation returns reserved credits, and manually closing a round either transfers the collectible and payment or refunds the bid if the reserve is not met. One practice round, no real stakes or randomized outcomes.
* Transaction ledger records credits, items, offer/review/confirm/cancel, rewards, escrow, refunds and ownership transfers. Every balance reconciles to ledger deltas. New saves start with 120 resident credits; eligible existing achievements are awarded once at migration.

## Integrity model and boundaries

The pure economy reducer validates ownership, nonnegative whole credits, unique item IDs and edition counts, auction escrow, exact offer terms, revision freshness, and ledger reconciliation. It returns a new state only on success. The game commits an entire snapshot in one localStorage write, then updates the view; a failed write does not apply an economy action. A stale save from another tab is checked before the action. Existing gameplay and unknown legacy fields are preserved and no economy is silently reset on validation failure.

This is still client-side code. A determined person can freely modify or clear their browser storage, change their clock, or manipulate the script. The compare-before-write check is not a cross-tab database lock, and a browser ledger is not an immutable server audit log. A future backend must enforce authenticated identities, authorization, server-side minting, atomic database transactions, replay prevention, recovery, rate limits, reporting and moderation. No real users, globally scarce items, anti-scam guarantee, real-money credits, or payments are implemented. A real multiplayer release requires explicit infrastructure and budget approval.

## Testing

Run `node --test tests/economy.cjs` for deterministic integrity tests. The existing free public-repository workflow runs these tests then Playwright Chromium against the actual game on mobile and desktop. Screenshots are generated for local visual review; no production publish step is included.
