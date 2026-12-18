# Shared Supabase database

The shared Supabase client in `../auth/supabase.js` is used by PurpleChess's login, registration, forums, and store pages. PurpleChessWeb2 uses the same Supabase project, so both sites share accounts, profiles, boards, posts, comments, purchases, wallets, and sales.

`forums.sql` contains the forum schema, access policies, helper functions, realtime configuration, and starter boards. If setting up a fresh project or the page reports that its database setup is incomplete, review this script and run it in the SQL Editor for that shared Supabase project. Do not run it against another project or rerun it without reviewing its schema, policy, and starter-board updates.

For an existing forum database, run `forum-icons.sql` in the same project's SQL Editor to allow the expanded forum icon choices. This migration only updates the icon check constraint.

For the staff-managed Changelog page, first make sure `forums.sql` has been run, then review and run `changelog.sql` in that same project's SQL Editor. It creates or updates the public changelog table, imports the two original cards, and limits creating or deleting cards to authenticated staff and owners. If you already ran an earlier version of this migration, run the updated script again to add the latest owner-badge and deletion support and import the original cards.

The helper in `../auth/purplechess.js` checks membership against Chess.com's public PurpleChess club member list before registration or login. This client-side check is separate from Supabase; enforcing it against direct API clients requires a server-side verification function.

## PurpleCoin store

The Store owner console provides guided command suggestions: `/give` walks through `key`, `pc`, or `rank`; `/give key` suggests key types and amounts; `/give pc` suggests PurpleCoin amounts; and `/give rank` suggests ranks and durations. These guided grants use the existing key, balance, and rank-grant handlers. Existing forms such as `/givekeys`, `/pay`, `/takekeys`, and `/setkeys` remain supported.

The store uses the existing `forum_profiles` account and verified Chess.com username. To enable balances and purchases in the shared project:

1. Review and run the latest `store.sql` in the SQL Editor for the same Supabase project used by the forums. It creates the server-controlled catalog, private purchase history, per-account Rare/Epic/Legend/Ultimate key inventories, persistent owner wallet, owner balance adjustments and snapshots, per-account command history, sale settings, peer transaction ledger with reversal audit fields, savings accounts and transaction history, monthly interest accrual, recurring transfer schedules and run records, rank-gift beneficiary records, rank-grant/revocation audit fields, purchase-time catalog-price/discount snapshots, rank expiration timestamps, and atomic purchase, key adjustment, chest-opening, transfer, savings, rank-gift, recurring-transfer, and transaction-undo functions. The database keeps its existing `*_gold` column and RPC names for compatibility; the store Edge Function translates those to PurpleCoin values for the client. The script is safe to rerun after updates.
2. From the PurpleChessWeb2 root, deploy the `store` Edge Function with `supabase functions deploy store --remote=wgucjikrstoayngqrydm --no-verify-jwt --use-api`. This is required for signed-out visitors to load active sales and public purchased-rank badges. The function validates authentication and owner status for account, purchase, refill, sale management, account listing, balance and key commands, rank grants, rank revocations, peer transfers, Server Key transfers, rank gifts, Bank savings, recurring PurpleCoin and key transfers, chest openings, global exchange history, and staff/owner transaction reversals. Public rank badges expose only the highest active Community Rank for requested forum profiles; purchased and gifted ranks are attributed to their beneficiary, and revoked and expired ranks are excluded. Community Rank purchases remain blocked for staff and owner accounts; keys can be purchased by those accounts, and owner-granted ranks can apply to any account. Run `store.sql` before deploying the matching function update.
3. Keep the project's default `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` Edge Function secrets configured. The service-role key must remain server-side and must never be added to client files.

The Edge Function verifies the signed-in user and current PurpleChess club membership for regular members, then calculates PurpleCoin from eligible Chess.com games since the club join date (1 PurpleCoin per regular game and 3 per tournament game). Rank terms are 6 months, 1 year, 1 year 6 months, and 2 years. The existing rank prices are the 1-year prices; 6 months costs half, 1 year 6 months costs 1.5×, and 2 years costs 2×. Timed purchases expire after their term and stop producing forum/sidebar badges. Previously purchased lifetime ranks remain active, and lifetime is no longer a store purchase option. Regular members spend their earned PurpleCoin; profiles marked `is_owner` receive a persistent 5,000,000-PurpleCoin wallet, with an owner-only refill action that resets it to 5,000,000. Owner purchases use this wallet rather than Chess.com game earnings. Member balances remain based on eligible Chess.com games minus non-refunded purchases; owner-issued balance adjustments are added to that calculation and are applied during purchases. The owner account console loads account names and cached balances without fetching every member's Chess.com archives. Chess.com profile pictures are shown when available. Select an account to see its command history and rank activity; purchases show the member, time, charged price, term, and sale discount when available. The owner can grant a rank with `/give rank <rank> [duration]`; grants appear in the activity timeline, cost no PurpleCoin, and create the same forum/sidebar badge as a purchase. Omit the duration for a lifetime grant, or enter any positive number of minutes, hours, days, weeks, months, or years; units can be combined (for example, `/give rank VIP 30 minutes` or `/give rank Legend 1 year 6 months`). Rank and duration suggestions appear as you type. Grants can be removed without a refund. Purchased ranks are not applied to staff or owner accounts; owner-granted ranks can be applied to those accounts. A missing balance is calculated on demand. The owner can revoke a purchased rank with or without refunding its original price; refunds update the cached balance, while revocations without refunds remain counted as spent. Revocations are recorded on the rank entry with their refund status. This action removes the rank from the PurpleChess store account only; it does not change Discord roles. Owner commands include `/balance`, `/pay`, `/give rank <VIP|MVP|Titan|Legend> [duration]`, `/take`, `/setbalance`, `/clear`, `/whois`, `/refresh`, `/history`, and `/help`. Balance commands and their results are saved per account.

The Bank page (served at the existing `Improved.html` route) provides wallet and account activity, PurpleCoin transfers, one-time Server Key gifts, current-price rank gifts, savings deposits and withdrawals, recurring daily, weekly, or monthly PurpleCoin or key transfers, a key inventory, and matching Rare/Epic/Ultimate/Legend chests. Buying keys adds them to inventory; opening a chest atomically consumes one matching key and may award PurpleCoin, an eligible temporary Community Rank (one week to one month), one or two keys for the next chest tier, or a PurpleCoin loss capped at the available balance. Legend is the highest chest and can award one or two Legend keys. Legend chests have a 0.25% chance to award 10,000 PurpleCoin. The owner account console supports `/keys [type]`, `/givekeys <type> <amount>`, `/takekeys <type> <amount>`, and `/setkeys <type> <amount>`. Savings accrue 4% annual interest, compounded and credited monthly; the server scheduler credits accounts automatically, and bank account access catches up any missed credit. Recurring transfers are processed server-side; PurpleCoin runs skip if the sender lacks available funds, and key runs skip if the sender no longer owns enough keys. Key gifts and scheduled key transfers debit and credit inventories atomically, and cannot send keys the sender does not own. Each account can have up to 20 active schedules. Recipients must use their PurpleChess account username; Chess.com usernames without a PurpleChess account cannot receive transfers or rank gifts. Staff and owner accounts may send and receive PurpleCoin, but cannot receive rank gifts. Transfers and gifts are authorized and balance-checked in atomic database functions; recipient IDs, membership eligibility, rank prices, and gift eligibility are resolved or verified server-side. Staff and owners can undo any logged transfer even if the recipient already spent the coins; the reversal can create balance debt, repaid through future game earnings or incoming transfers (owners can refill their wallet). Undoing a rank gift removes the rank and refunds the original sender. Every undo is recorded on its original transaction.

The Bank chest viewer lists each possible reward and its chance. Each opening has a fixed 25% loss chance, with losses capped at the available balance. Loss amounts range from 10–100 PurpleCoin for Rare, 25–250 for Epic, 50–500 for Ultimate, and 100–1,000 for Legend. Key rewards become more likely by tier: Rare has a 5% chance to award 1–2 Epic keys, Epic has a 10% chance to award 1–2 Ultimate keys, Ultimate has a 15% chance to award 1–2 Legend keys, and Legend has a 20% chance to award 1–2 Legend keys. Legend chests have a 0.25% jackpot chance for 10,000 PurpleCoin. PurpleCoin reward odds adjust to keep each chest's total at 100%. The original rank chances and rank weights are swapped between Legend and Ultimate, with eligible rank selection weighted VIP 50, MVP 30, Titan 15, and Legend 5; weights are normalized to the ranks available in each chest. Staff and owner accounts cannot win ranks.

Recurring transfers need a server scheduler; do not rely on the browser being open. In the Supabase project, enable the `pg_cron`, `pg_net`, and Vault extensions, then store the service-role key in Vault (never in client code):

```sql
select vault.create_secret(
  '<SERVICE_ROLE_KEY>',
  'purplechess_bank_service_role_key',
  'Authorization for the PurpleChess Bank recurring-transfer worker'
);

select cron.unschedule(jobid)
from cron.job
where jobname = 'purplechess-bank-recurring';

select cron.schedule(
  'purplechess-bank-recurring',
  '* * * * *',
  $$
    select net.http_post(
      url := 'https://wgucjikrstoayngqrydm.supabase.co/functions/v1/store',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'purplechess_bank_service_role_key'
        )
      ),
      body := '{"action":"bankProcessScheduled"}'::jsonb
    );
  $$
);
```

Run the secret creation once, replacing the placeholder directly in Supabase SQL Editor. If the Vault secret already exists, update it there rather than creating a duplicate. The cron job runs once per minute, processes due schedules server-side, and limits each invocation to 25 due schedules.

Active-sale and recent-buyer reads are public so visitors can see sale pricing before signing in. Account, purchase, refill, and sale-management actions still require authentication, and sale management is owner-only.

The store catalog prices are 100 times their previous values; game earnings and existing balance quantities are unchanged. Rerun the catalog upsert in `store.sql` to apply the current prices to the server-side catalog. The store's owner-only Sale Manager lets the owner set a 1–90% discount, banner title, badge, description, side text, Material Symbol icon, color, and start/end times. Sales can be scheduled, disabled, or deleted from the store page. Deleting a sale removes its settings, banner, and discount; purchase history continues to retain the prices originally charged. A saved sale applies to all products; discounted prices use nearest-whole-PurpleCoin rounding and a 1-PurpleCoin minimum. The database purchase function recalculates the active discount and records the actual amount charged, so client-side price changes cannot bypass or misstate the sale.

The public `recentBuyer` store action returns only the latest purchase's Chess.com username (or forum username if no Chess.com name is linked), item name, and timestamp for the home-page card. Rerun `store.sql` to create the index supporting this lookup.
