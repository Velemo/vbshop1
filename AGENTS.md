# Project architecture
- Treat product image_url as a non-purchasable cover and gallery indexes as purchase options; keep prices, editable names and private deliveries aligned by gallery index so cover selection cannot charge a buyer. Preserve historical indexes when migrating existing options.
- Save private product content through an admin RPC with stable UUID upsert keys and delivered-row guards; manual purchases use unique negative sequence numbers so no delivery snapshot or treasury credit is overwritten. Confirm product delivery through an admin-only transactional RPC over existing mail and chat records.
- Enforce one active P2P order per buyer with a database uniqueness invariant and buyer-scoped transactional lock; synchronize existing chats, orders, offers and wallets through lifecycle-managed subscriptions so sellers can handle different buyers safely.
- Enforce P2P daily quotas and receipt deadlines in server RPCs; a single SQL scheduled job persists expired cancellations and releases reservations even with no connected users.
- Read ADM user directory/history through admin-only RPCs over existing tables; change bans through the authenticated admin edge function and enforce auth bans in the Data API pre-request hook so existing JWTs cannot spend funds.

- Keep the shared bottom navigation in `BottomNav` at the router level so shop, roulette, Correio, profile, and product pages expose consistent destinations.
- Roulette prizes, vb$ wallet, ticket purchase and code redemption run through security-definer RPCs (spin_roulette, buy_tickets, redeem_code) so balances and winners are decided server-side, never by the client.
- Display product media with containment in fixed-size frames and a horizontally scrolling thumbnail strip so portrait and large galleries do not overflow the page.
- Snapshot configured roulette prize content inside the server-side spin transaction into an owner-only inbox so winnings remain private and cannot be forged by clients.
- Store product video URLs alongside image URLs in the existing gallery and render media according to URL type so existing products stay compatible.
- Keep the router's bottom navigation in a separate flex row below a scrollable content viewport so no page can overlap it.
- Process vb$ purchases and consume ordered one-time product content in a single security-definer transaction, then show owner-only delivery snapshots in Correio; client code never debits wallets directly.
- Record site treasury payments from immutable delivery snapshots and debit funded recharge codes at creation through an append-only, admin-only ledger with transactional serialization; keep external recharge issuance separate to preserve existing operations.
- Resolve transfer recipients through an authenticated exact-public-ID RPC exposing only the recipient ID and name, because profiles are owner-only.
- Keep initial ADM navigation in a function grid and its operational views intact; persist appearance independently from animation mode in the shared settings provider.
- Route referral linking, first-deposit bonuses and withdrawals through the existing protected RPCs; expose shared referral panels in Profile and ADM without client-side balance mutations.
- Guard displayed-name changes with a server-managed profile timestamp and database trigger; client edit dialogs show the same cooldown without being the source of enforcement.- VIP news (vip_news, news_likes, news_comments): publishing gated by is_vip in RLS, author/counters set by triggers so clients cannot forge names or like counts; ADM moderates from the Anúncios tab via admin delete policy.
- Delivered product contents are purged after 60 days by a daily SQL cron (purge_old_delivered_contents); buyers' Correio copies are only deleted by the owner, so delivery history is user-controlled. Up to 3 featured products use a unique products.featured_rank (1-3) shown first in the shop.
