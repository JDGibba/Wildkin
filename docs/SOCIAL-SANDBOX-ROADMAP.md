# Wildkin — a living virtual society
Design baseline, 15 December 2026. Proposal, not implemented functionality.

## Vision
A persistent social sandbox where identity, property, collecting, commerce, friendship, rivalry and community history matter. Creatures are one optional pursuit. No compulsory combat or linear progression. Original mature visual identity: connected streets and public spaces, distinctive fashion, custom interiors, contemporary fantasy.

## Core loops
Discover, earn, collect, customise, display, negotiate, trade, socialise, create events. Players choose careers: collector, designer, merchant, host, explorer, breeder. Public plaza, exchange, residential, fashion, entertainment, wilderness, undercity and event grounds. Properties have visitor permissions and decoration. Profiles expose chosen collections, achievements and reputation, with privacy controls.

## Economy
Earned currency, optional cosmetic premium credits (future, no implementation or purchases now). Direct trade with both parties confirming immutable offers, atomic transfers, inventory ownership validation, transaction history and reporting. No real-value wagering, cash-out, deliberate fraud or paid random rewards. Non-transferable play points for chance-based minigames. Player shops and auctions; transparent fees and optional cosmetic/property currency sinks. Collectible tiers common through unique; rarity labels distinguish drop probability from fixed supply. Numbered editions, provenance, global supply, no undisclosed reissues. Server authoritative minting, balances and trades before public multiplayer. No client-authoritative valuables.

## Onboarding and retention
First 15 minutes: avatar, plaza, starter property, first discovery, marketplace tutorial, optional friend/event discovery. Daily optional gifts and rotating activities without lost streak progress; weekly auctions and competitions; monthly collections; seasonal festivals; surprise merchant and exploration events with fair access across time zones. Midnight Market, Grand Exchange, Fashion Week, Forgotten Expedition. Player-hosted events, clubs, parties, games and businesses. Calendar and reminders opt-in. No artificial activity or fake players presented as real.

## Delivery gates
0. Preserve main and artwork-0.6. Establish this design branch; audit existing prototype and tests. No deployment.
1. Local vertical slice: plaza, avatar wardrobe, starter property, inventory catalogue, item inspection, local simulated economy and event calendar. Keep existing save compatibility; label simulated players and markets. Tests for migration, navigation, wardrobe, inventory and decor.
2. Local economy prototype: deterministic item issuance, serials, trade offer state machine, auction simulation, currency ledger, event rewards with idempotency. Tests for duplicate claims, stale offers, insufficient balances, double spend and supply caps.
3. Social architecture: evaluate authentication, authoritative backend, persistence, realtime presence, chat moderation, privacy, backups and operating costs. No paid service or public multiplayer without approval. Test abuse, access controls, reconnects and transaction races.
4. Closed multiplayer alpha only after infrastructure approval: plaza, profiles, friends, chat, visits, secure trade. Reporting, block/mute, rate limits, moderation and age-appropriate protections before public access.
5. Player commerce and events: shops, auctions, clubs, player-hosted events, cosmetics and property expansions. Monitor inflation and fraud.
6. Discovery depth: wilderness, breeding, genetics, evolution, provenance, seasonal world changes.
7. Public beta only after security, moderation, reliability, mobile performance and operating budget approval.

## Success measures
First-session completion and time to first meaningful choice; voluntary day 1/7/30 return; meaningful social interactions, active creators, event participation, successful trades, concentration of wealth, inflation, reports and moderation response. Measure actual cohorts, no invented metrics. Avoid optimising solely for time spent.

## Constraints
GitHub Pages is static; it cannot securely implement shared inventory, accounts or realtime authoritative trades alone. Free local prototype only until backend and operating budget explicitly approved. Preserve main and prior branches, no deployments, no paid services. Existing artwork and save format retained; migrations tested. EDGE and Junction untouched. Design choices remain proposals pending playtesting.
