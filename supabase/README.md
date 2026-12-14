# Shared Supabase database

The shared Supabase client in `../auth/supabase.js` is used by PurpleChess's login, registration, forums, and store pages. PurpleChessWeb2 uses the same Supabase project, so both sites share accounts, profiles, boards, posts, comments, purchases, wallets, and sales.

`forums.sql` contains the forum schema, access policies, helper functions, realtime configuration, and starter boards. If setting up a fresh project or the page reports that its database setup is incomplete, review this script and run it in the SQL Editor for that shared Supabase project. Do not run it against another project or rerun it without reviewing its schema, policy, and starter-board updates.

For an existing forum database, run `forum-icons.sql` in the same project's SQL Editor to allow the expanded forum icon choices. This migration only updates the icon check constraint.

For the staff-managed Changelog page, first make sure `forums.sql` has been run, then review and run `changelog.sql` in that same project's SQL Editor. It creates or updates the public changelog table, imports the two original cards, and limits creating or deleting cards to authenticated staff and owners. If you already ran an earlier version of this migration, run the updated script again to add the latest owner-badge and deletion support and import the original cards.

The helper in `../auth/purplechess.js` checks membership against Chess.com's public PurpleChess club member list before registration or login. This client-side check is separate from Supabase; enforcing it against direct API clients requires a server-side verification function.

## PurpleCoin store

The store uses the existing `forum_profiles` account and verified Chess.com username. To enable balances and purchases in the shared project:

1. Review and run `store.sql` in the SQL Editor for the same Supabase project used by the forums. It creates the server-controlled catalog, private purchase history, persistent owner wallet, sale settings, and atomic purchase function, and grants the Edge Function service role read access to profiles and purchase history. The database keeps its existing `*_gold` column and RPC names for compatibility; the store Edge Function translates those to PurpleCoin values for the client. The script is safe to rerun after updates.
2. From the PurpleChessWeb2 root, deploy the `store` Edge Function with `supabase functions deploy store --remote=wgucjikrstoayngqrydm --no-verify-jwt`. This is required for signed-out visitors to load active sales. The function itself validates authentication for account, purchase, refill, and sale-management actions, including checking owner status before sale changes. If the database schema is already set up, redeploying this function is sufficient; no database migration is needed.
3. Keep the project's default `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` Edge Function secrets configured. The service-role key must remain server-side and must never be added to client files.

The Edge Function verifies the signed-in user and current PurpleChess club membership for regular members, then calculates PurpleCoin from eligible Chess.com games since the club join date (1 PurpleCoin per regular game and 3 per tournament game). Item prices are rounded to whole PurpleCoin. Regular members spend their earned PurpleCoin; profiles marked `is_owner` receive a persistent 5,000,000-PurpleCoin wallet, with an owner-only refill action that resets it to 5,000,000. Owner purchases use this wallet rather than Chess.com game earnings.

Active-sale and recent-buyer reads are public so visitors can see sale pricing before signing in. Account, purchase, refill, and sale-management actions still require authentication, and sale management is owner-only.

The store catalog prices are 100 times their previous values; game earnings and existing balance quantities are unchanged. Rerun the catalog upsert in `store.sql` to apply the current prices to the server-side catalog. The store's owner-only Sale Manager lets the owner set a 1–90% discount, banner title, badge, description, side text, Material Symbol icon, color, and start/end times. Sales can be scheduled, disabled, or deleted from the store page. Deleting a sale removes its settings, banner, and discount; purchase history continues to retain the prices originally charged. A saved sale applies to all products; discounted prices use nearest-whole-PurpleCoin rounding and a 1-PurpleCoin minimum. The database purchase function recalculates the active discount and records the actual amount charged, so client-side price changes cannot bypass or misstate the sale.

The public `recentBuyer` store action returns only the latest purchase's Chess.com username (or forum username if no Chess.com name is linked), item name, and timestamp for the home-page card. Rerun `store.sql` to create the index supporting this lookup.
