create table if not exists public.store_catalog (
    item_name text primary key,
    price_gold integer not null check (price_gold >= 0),
    updated_at timestamptz not null default now()
);

do $$
begin
    if exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'store_catalog'
          and column_name = 'price_gold'
          and data_type <> 'integer'
    ) then
        alter table public.store_catalog
            alter column price_gold type integer using round(price_gold)::integer;
    end if;
end;
$$;

insert into public.store_catalog (item_name, price_gold)
values
    ('VIP Rank (6 Months)', 500),
    ('VIP Rank (1 Year)', 1000),
    ('VIP Rank (1 Year 6 Months)', 1500),
    ('VIP Rank (2 Years)', 2000),
    ('MVP Rank (6 Months)', 1200),
    ('MVP Rank (1 Year)', 2400),
    ('MVP Rank (1 Year 6 Months)', 3600),
    ('MVP Rank (2 Years)', 4800),
    ('Titan Rank (6 Months)', 2600),
    ('Titan Rank (1 Year)', 5200),
    ('Titan Rank (1 Year 6 Months)', 7800),
    ('Titan Rank (2 Years)', 10400),
    ('Legend Rank (6 Months)', 5250),
    ('Legend Rank (1 Year)', 10500),
    ('Legend Rank (1 Year 6 Months)', 15750),
    ('Legend Rank (2 Years)', 21000),
    ('5x Rare Keys', 500),
    ('5x Epic Keys', 1000),
    ('5x Ultimate Keys', 2000),
    ('5x Legend Keys', 3500)
on conflict (item_name) do update
set price_gold = excluded.price_gold,
    updated_at = now();

delete from public.store_catalog
where item_name not in (
    'VIP Rank (6 Months)', 'VIP Rank (1 Year)', 'VIP Rank (1 Year 6 Months)', 'VIP Rank (2 Years)',
    'MVP Rank (6 Months)', 'MVP Rank (1 Year)', 'MVP Rank (1 Year 6 Months)', 'MVP Rank (2 Years)',
    'Titan Rank (6 Months)', 'Titan Rank (1 Year)', 'Titan Rank (1 Year 6 Months)', 'Titan Rank (2 Years)',
    'Legend Rank (6 Months)', 'Legend Rank (1 Year)', 'Legend Rank (1 Year 6 Months)', 'Legend Rank (2 Years)',
    '5x Rare Keys', '5x Epic Keys', '5x Ultimate Keys', '5x Legend Keys'
);

create table if not exists public.store_purchases (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    item_name text not null,
    price_gold integer not null check (price_gold >= 0),
    purchased_at timestamptz not null default now()
);

create table if not exists public.store_key_inventory (
    user_id uuid not null references auth.users (id) on delete cascade,
    key_type text not null check (key_type in ('rare', 'epic', 'legend', 'ultimate')),
    key_count integer not null default 0 check (key_count between 0 and 2147483647),
    updated_at timestamptz not null default now(),
    primary key (user_id, key_type)
);

do $$
begin
    if exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'store_purchases'
          and column_name = 'price_gold'
          and data_type <> 'integer'
    ) then
        alter table public.store_purchases
            alter column price_gold type integer using round(price_gold)::integer;
    end if;
end;
$$;
alter table public.store_purchases
    add column if not exists revoked_at timestamptz;
alter table public.store_purchases
    add column if not exists revoked_by uuid references auth.users (id) on delete set null;
alter table public.store_purchases
    add column if not exists granted_by uuid references auth.users (id) on delete set null;
alter table public.store_purchases
    add column if not exists refunded_at timestamptz;
alter table public.store_purchases
    add column if not exists catalog_price_gold integer check (catalog_price_gold >= 0);
alter table public.store_purchases
    add column if not exists discount_percent integer check (discount_percent between 0 and 90);
alter table public.store_purchases
    add column if not exists expires_at timestamptz;
alter table public.store_purchases
    add column if not exists grant_duration text;
alter table public.store_purchases
    add column if not exists gifted_to uuid references auth.users (id);

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'store_purchases_refunded_requires_revoked'
          and conrelid = 'public.store_purchases'::regclass
    ) then
        alter table public.store_purchases
            add constraint store_purchases_refunded_requires_revoked
                check (refunded_at is null or revoked_at is not null);
    end if;
end;
$$;

create table if not exists public.store_owner_wallets (
    user_id uuid primary key references auth.users (id) on delete cascade,
    balance_gold integer not null default 5000000 check (balance_gold between -2147483648 and 2147483647),
    updated_at timestamptz not null default now()
);
alter table public.store_owner_wallets
    drop constraint if exists store_owner_wallets_balance_gold_check;
alter table public.store_owner_wallets
    add constraint store_owner_wallets_balance_gold_check
        check (balance_gold between -2147483648 and 2147483647);

create table if not exists public.store_balance_adjustments (
    user_id uuid primary key references auth.users (id) on delete cascade,
    adjustment_gold bigint not null default 0,
    updated_at timestamptz not null default now()
);
alter table public.store_balance_adjustments
    alter column adjustment_gold type bigint using adjustment_gold::bigint;

create table if not exists public.store_peer_transactions (
    id uuid primary key default gen_random_uuid(),
    sender_id uuid not null references auth.users (id) on delete cascade,
    recipient_id uuid not null references auth.users (id) on delete cascade,
    transaction_type text not null check (transaction_type in ('transfer', 'rank_gift')),
    amount_gold integer not null check (amount_gold > 0),
    item_name text,
    purchase_id uuid references public.store_purchases (id) on delete set null,
    created_at timestamptz not null default now(),
    check (sender_id <> recipient_id),
    check (
        (transaction_type = 'transfer' and item_name is null and purchase_id is null)
        or (transaction_type = 'rank_gift' and item_name is not null and purchase_id is not null)
    )
);
alter table public.store_peer_transactions
    add column if not exists undone_at timestamptz;
alter table public.store_peer_transactions
    add column if not exists undone_by uuid references auth.users (id) on delete set null;
create index if not exists store_peer_transactions_activity_idx
    on public.store_peer_transactions (created_at desc, id desc);
create index if not exists store_peer_transactions_sender_created_idx
    on public.store_peer_transactions (sender_id, created_at desc);
create index if not exists store_peer_transactions_recipient_created_idx
    on public.store_peer_transactions (recipient_id, created_at desc);
create index if not exists store_purchases_gifted_to_idx
    on public.store_purchases (gifted_to, purchased_at desc)
    where gifted_to is not null;
alter table public.store_peer_transactions
    add column if not exists source text not null default 'manual';
alter table public.store_peer_transactions
    add column if not exists recurring_transfer_id uuid;
do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'store_peer_transactions_source_check'
          and conrelid = 'public.store_peer_transactions'::regclass
    ) then
        alter table public.store_peer_transactions
            add constraint store_peer_transactions_source_check
                check (source in ('manual', 'scheduled'));
    end if;
end;
$$;

create table if not exists public.store_bank_accounts (
    user_id uuid primary key references auth.users (id) on delete cascade,
    savings_balance_gold integer not null default 0 check (savings_balance_gold >= 0),
    next_interest_at timestamptz not null default (now() + interval '1 month'),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.store_bank_transactions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    transaction_type text not null check (transaction_type in ('deposit', 'withdrawal', 'interest')),
    amount_gold integer not null check (amount_gold > 0),
    savings_balance_after integer not null check (savings_balance_after >= 0),
    created_at timestamptz not null default now()
);
create index if not exists store_bank_transactions_user_created_idx
    on public.store_bank_transactions (user_id, created_at desc, id desc);

create table if not exists public.store_recurring_transfers (
    id uuid primary key default gen_random_uuid(),
    sender_id uuid not null references auth.users (id) on delete cascade,
    recipient_id uuid not null references auth.users (id) on delete cascade,
    amount_gold integer not null,
    transfer_type text not null default 'purplecoin',
    key_type text,
    key_amount integer,
    frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
    next_run_at timestamptz not null,
    active boolean not null default true,
    last_run_at timestamptz,
    last_status text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (sender_id <> recipient_id)
);
alter table public.store_recurring_transfers
    add column if not exists transfer_type text not null default 'purplecoin';
alter table public.store_recurring_transfers
    add column if not exists key_type text;
alter table public.store_recurring_transfers
    add column if not exists key_amount integer;
alter table public.store_recurring_transfers
    drop constraint if exists store_recurring_transfers_amount_gold_check;
alter table public.store_recurring_transfers
    drop constraint if exists store_recurring_transfers_transfer_details_check;
alter table public.store_recurring_transfers
    add constraint store_recurring_transfers_transfer_details_check
        check (
            (transfer_type = 'purplecoin'
                and amount_gold between 1 and 1000000
                and key_type is null
                and key_amount is null)
            or (transfer_type = 'server_key'
                and amount_gold = 0
                and key_type is not null
                and key_type in ('rare', 'epic', 'legend', 'ultimate')
                and key_amount is not null
                and key_amount between 1 and 1000000)
        );
alter table public.store_recurring_transfers
    drop constraint if exists store_recurring_transfers_last_status_check;
alter table public.store_recurring_transfers
    drop constraint if exists store_recurring_transfers_last_status_valid_check;
alter table public.store_recurring_transfers
    add constraint store_recurring_transfers_last_status_valid_check
        check (last_status in (
            'sent',
            'skipped_insufficient_funds',
            'skipped_insufficient_keys'
        ) or last_status is null);
create index if not exists store_recurring_transfers_due_idx
    on public.store_recurring_transfers (next_run_at, id)
    where active;
create index if not exists store_recurring_transfers_sender_idx
    on public.store_recurring_transfers (sender_id, created_at desc);

create table if not exists public.store_recurring_transfer_runs (
    id uuid primary key default gen_random_uuid(),
    recurring_transfer_id uuid not null references public.store_recurring_transfers (id) on delete cascade,
    scheduled_for timestamptz not null,
    outcome text not null,
    amount_gold integer not null,
    transfer_type text not null default 'purplecoin',
    key_type text,
    key_amount integer,
    peer_transaction_id uuid references public.store_peer_transactions (id) on delete set null,
    created_at timestamptz not null default now(),
    unique (recurring_transfer_id, scheduled_for)
);
alter table public.store_recurring_transfer_runs
    add column if not exists transfer_type text not null default 'purplecoin';
alter table public.store_recurring_transfer_runs
    add column if not exists key_type text;
alter table public.store_recurring_transfer_runs
    add column if not exists key_amount integer;
alter table public.store_recurring_transfer_runs
    drop constraint if exists store_recurring_transfer_runs_outcome_check;
alter table public.store_recurring_transfer_runs
    drop constraint if exists store_recurring_transfer_runs_outcome_valid_check;
alter table public.store_recurring_transfer_runs
    add constraint store_recurring_transfer_runs_outcome_valid_check
        check (outcome in (
            'sent',
            'skipped_insufficient_funds',
            'skipped_insufficient_keys'
        ));
alter table public.store_recurring_transfer_runs
    drop constraint if exists store_recurring_transfer_runs_amount_gold_check;
alter table public.store_recurring_transfer_runs
    drop constraint if exists store_recurring_transfer_runs_transfer_details_check;
alter table public.store_recurring_transfer_runs
    add constraint store_recurring_transfer_runs_transfer_details_check
        check (
            (transfer_type = 'purplecoin'
                and amount_gold between 1 and 1000000
                and key_type is null
                and key_amount is null)
            or (transfer_type = 'server_key'
                and amount_gold = 0
                and key_type is not null
                and key_type in ('rare', 'epic', 'legend', 'ultimate')
                and key_amount is not null
                and key_amount between 1 and 1000000)
        );
create index if not exists store_recurring_transfer_runs_schedule_created_idx
    on public.store_recurring_transfer_runs (recurring_transfer_id, created_at desc);
do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'store_peer_transactions_recurring_transfer_id_fkey'
          and conrelid = 'public.store_peer_transactions'::regclass
    ) then
        alter table public.store_peer_transactions
            add constraint store_peer_transactions_recurring_transfer_id_fkey
                foreign key (recurring_transfer_id)
                references public.store_recurring_transfers (id)
                on delete set null;
    end if;
end;
$$;

create table if not exists public.store_account_balance_cache (
    user_id uuid primary key references auth.users (id) on delete cascade,
    balance_gold integer not null check (balance_gold >= 0),
    earned_gold numeric not null default 0 check (earned_gold >= 0),
    calculated_at timestamptz not null default now()
);
alter table public.store_account_balance_cache
    add column if not exists earned_gold numeric not null default 0 check (earned_gold >= 0);

create table if not exists public.store_balance_command_history (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references auth.users (id) on delete cascade,
    target_user_id uuid not null references auth.users (id) on delete cascade,
    operation text not null check (operation in ('pay', 'take', 'setbalance', 'balance')),
    amount integer check (amount >= 0),
    balance_after integer not null check (balance_after >= 0),
    created_at timestamptz not null default now()
);
alter table public.store_balance_command_history
    alter column amount drop not null;
alter table public.store_balance_command_history
    drop constraint if exists store_balance_command_history_operation_check;
alter table public.store_balance_command_history
    add constraint store_balance_command_history_operation_check
        check (operation in ('pay', 'take', 'setbalance', 'balance'));

create index if not exists store_balance_command_history_owner_target_idx
    on public.store_balance_command_history (owner_id, target_user_id, created_at desc);

create table if not exists public.store_promotions (
    id integer primary key check (id = 1),
    enabled boolean not null,
    title text not null,
    badge_text text not null,
    description text not null,
    side_label text not null,
    icon text not null,
    color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
    discount_percent integer not null check (discount_percent between 1 and 90),
    starts_at timestamptz not null,
    ends_at timestamptz not null check (ends_at > starts_at),
    updated_by uuid references auth.users (id) on delete set null,
    updated_at timestamptz not null default now(),
    check (length(btrim(title)) between 1 and 80),
    check (length(btrim(badge_text)) between 1 and 40),
    check (length(btrim(description)) between 1 and 240),
    check (length(btrim(side_label)) between 1 and 40),
    check (icon ~ '^[A-Za-z0-9_]{1,40}$')
);

create index if not exists store_purchases_user_purchased_at_idx
    on public.store_purchases (user_id, purchased_at desc);
create index if not exists store_purchases_recent_idx
    on public.store_purchases (purchased_at desc);

alter table public.store_catalog enable row level security;
alter table public.store_purchases enable row level security;
alter table public.store_owner_wallets enable row level security;
alter table public.store_balance_adjustments enable row level security;
alter table public.store_account_balance_cache enable row level security;
alter table public.store_balance_command_history enable row level security;
alter table public.store_promotions enable row level security;
alter table public.store_peer_transactions enable row level security;
alter table public.store_bank_accounts enable row level security;
alter table public.store_bank_transactions enable row level security;
alter table public.store_recurring_transfers enable row level security;
alter table public.store_recurring_transfer_runs enable row level security;
alter table public.store_key_inventory enable row level security;

revoke all on public.store_catalog from anon, authenticated;
revoke all on public.store_purchases from anon, authenticated;
revoke all on public.store_owner_wallets from public, anon, authenticated;
revoke all on public.store_balance_adjustments from public, anon, authenticated;
revoke all on public.store_account_balance_cache from public, anon, authenticated;
revoke all on public.store_balance_command_history from public, anon, authenticated;
revoke all on public.store_promotions from public, anon, authenticated;
revoke all on public.store_peer_transactions from public, anon, authenticated;
revoke all on public.store_bank_accounts from public, anon, authenticated;
revoke all on public.store_bank_transactions from public, anon, authenticated;
revoke all on public.store_recurring_transfers from public, anon, authenticated;
revoke all on public.store_recurring_transfer_runs from public, anon, authenticated;
revoke all on public.store_key_inventory from public, anon, authenticated;
grant select on public.store_purchases to authenticated;
grant select on public.forum_profiles to service_role;
grant select on public.store_purchases to service_role;
grant select on public.store_catalog to service_role;
grant select on public.store_owner_wallets, public.store_balance_adjustments to service_role;
grant select on public.store_account_balance_cache, public.store_balance_command_history to service_role;
grant select on public.store_peer_transactions to service_role;
grant select on public.store_bank_accounts, public.store_bank_transactions to service_role;
grant select on public.store_recurring_transfers, public.store_recurring_transfer_runs to service_role;
grant select on public.store_key_inventory to service_role;

create or replace function public.save_store_balance_cache(
    p_user_id uuid,
    p_balance_gold integer,
    p_earned_gold numeric
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
    saved_at timestamptz;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store balance snapshots must be saved by the store service.'
            using errcode = '42501';
    end if;

    if p_user_id is null or p_balance_gold is null or p_balance_gold < 0
       or p_earned_gold is null
       or p_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_earned_gold < 0 then
        raise exception 'The store balance snapshot is invalid.'
            using errcode = '22023';
    end if;

    insert into public.store_account_balance_cache (user_id, balance_gold, earned_gold, calculated_at)
    values (p_user_id, p_balance_gold, p_earned_gold, now())
    on conflict (user_id) do update
    set balance_gold = excluded.balance_gold,
        earned_gold = excluded.earned_gold,
        calculated_at = excluded.calculated_at
    returning calculated_at into saved_at;

    return saved_at;
end;
$$;

create or replace function public.log_store_balance_command(
    p_owner_id uuid,
    p_target_user_id uuid,
    p_balance_gold integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_is_owner boolean;
    target_exists boolean;
    history_id uuid;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store commands must be recorded by the store service.'
            using errcode = '42501';
    end if;

    if p_owner_id is null or p_target_user_id is null
       or p_balance_gold is null or p_balance_gold < 0 then
        raise exception 'The store command record is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner
    into owner_is_owner
    from public.forum_profiles as p
    where p.user_id = p_owner_id;
    if not found or owner_is_owner is distinct from true then
        raise exception 'Only the owner can record store commands.'
            using errcode = '42501';
    end if;

    select exists (
        select 1 from public.forum_profiles as p
        where p.user_id = p_target_user_id
    )
    into target_exists;
    if not target_exists then
        raise exception 'The target account was not found.'
            using errcode = 'P0002';
    end if;

    insert into public.store_balance_command_history (
        owner_id, target_user_id, operation, amount, balance_after
    )
    values (p_owner_id, p_target_user_id, 'balance', null, p_balance_gold)
    returning id into history_id;

    return history_id;
end;
$$;

drop policy if exists "Users can read their own store purchases" on public.store_purchases;
create policy "Users can read their own store purchases"
    on public.store_purchases for select to authenticated
    using (auth.uid() = user_id and revoked_at is null);

create or replace function public.get_store_promotion(p_include_expired boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    promotion jsonb;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store promotion settings must be read by the store service.'
            using errcode = '42501';
    end if;

    select jsonb_build_object(
        'enabled', p.enabled,
        'title', p.title,
        'badgeText', p.badge_text,
        'description', p.description,
        'sideLabel', p.side_label,
        'icon', p.icon,
        'color', p.color,
        'discountPercent', p.discount_percent,
        'startsAt', p.starts_at,
        'endsAt', p.ends_at
    )
    into promotion
    from public.store_promotions as p
    where p.id = 1
      and (coalesce(p_include_expired, false) or (p.enabled and p.ends_at > now()));

    return promotion;
end;
$$;

create or replace function public.save_store_promotion(
    p_user_id uuid,
    p_enabled boolean,
    p_title text,
    p_badge_text text,
    p_description text,
    p_side_label text,
    p_icon text,
    p_color text,
    p_discount_percent integer,
    p_starts_at timestamptz,
    p_ends_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_is_owner boolean;
    promotion jsonb;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store promotions must be saved by the store service.'
            using errcode = '42501';
    end if;

    if p_user_id is null
       or p_enabled is null
       or p_title is null or length(btrim(p_title)) not between 1 and 80
       or p_badge_text is null or length(btrim(p_badge_text)) not between 1 and 40
       or p_description is null or length(btrim(p_description)) not between 1 and 240
       or p_side_label is null or length(btrim(p_side_label)) not between 1 and 40
       or p_icon is null or p_icon !~ '^[A-Za-z0-9_]{1,40}$'
       or p_color is null or p_color !~ '^#[0-9A-Fa-f]{6}$'
       or p_discount_percent is null or p_discount_percent not between 1 and 90
       or p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
        raise exception 'The store promotion settings are invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner
    into account_is_owner
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found or account_is_owner is distinct from true then
        raise exception 'Only the owner can manage store promotions.'
            using errcode = '42501';
    end if;

    insert into public.store_promotions (
        id, enabled, title, badge_text, description, side_label, icon, color,
        discount_percent, starts_at, ends_at, updated_by
    )
    values (
        1, p_enabled, btrim(p_title), btrim(p_badge_text), btrim(p_description),
        btrim(p_side_label), p_icon, p_color, p_discount_percent,
        p_starts_at, p_ends_at, p_user_id
    )
    on conflict (id) do update
    set enabled = excluded.enabled,
        title = excluded.title,
        badge_text = excluded.badge_text,
        description = excluded.description,
        side_label = excluded.side_label,
        icon = excluded.icon,
        color = excluded.color,
        discount_percent = excluded.discount_percent,
        starts_at = excluded.starts_at,
        ends_at = excluded.ends_at,
        updated_by = excluded.updated_by,
        updated_at = now();

    select jsonb_build_object(
        'enabled', p.enabled,
        'title', p.title,
        'badgeText', p.badge_text,
        'description', p.description,
        'sideLabel', p.side_label,
        'icon', p.icon,
        'color', p.color,
        'discountPercent', p.discount_percent,
        'startsAt', p.starts_at,
        'endsAt', p.ends_at
    )
    into promotion
    from public.store_promotions as p
    where p.id = 1;

    return promotion;
end;
$$;

create or replace function public.delete_store_promotion(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_is_owner boolean;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store promotions must be deleted by the store service.'
            using errcode = '42501';
    end if;

    if p_user_id is null then
        raise exception 'The store promotion request is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner
    into account_is_owner
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found or account_is_owner is distinct from true then
        raise exception 'Only the owner can delete store promotions.'
            using errcode = '42501';
    end if;

    delete from public.store_promotions
    where id = 1;

    return true;
end;
$$;

create or replace function public.get_store_owner_wallet(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_is_owner boolean;
    current_balance integer;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Owner wallet access must be processed by the store service.'
            using errcode = '42501';
    end if;

    select p.is_owner
    into account_is_owner
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found or account_is_owner is distinct from true then
        raise exception 'Only the owner can access the owner wallet.'
            using errcode = '42501';
    end if;

    insert into public.store_owner_wallets (user_id, balance_gold)
    values (p_user_id, 5000000)
    on conflict (user_id) do nothing;

    select w.balance_gold
    into current_balance
    from public.store_owner_wallets as w
    where w.user_id = p_user_id;

    return current_balance;
end;
$$;

create or replace function public.refill_store_owner_wallet(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_is_owner boolean;
    current_balance integer;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Owner wallet refills must be processed by the store service.'
            using errcode = '42501';
    end if;

    select p.is_owner
    into account_is_owner
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found or account_is_owner is distinct from true then
        raise exception 'Only the owner can refill the owner wallet.'
            using errcode = '42501';
    end if;

    insert into public.store_owner_wallets (user_id, balance_gold)
    values (p_user_id, 5000000)
    on conflict (user_id) do update
    set balance_gold = excluded.balance_gold,
        updated_at = now()
    returning balance_gold into current_balance;

    return current_balance;
end;
$$;

create or replace function public.adjust_store_balance(
    p_owner_id uuid,
    p_target_user_id uuid,
    p_operation text,
    p_amount integer,
    p_earned_gold numeric
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_is_owner boolean;
    target_is_owner boolean;
    current_adjustment bigint;
    total_spent bigint;
    updated_adjustment bigint;
    updated_balance numeric;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store balances must be adjusted by the store service.'
            using errcode = '42501';
    end if;

    if p_owner_id is null or p_target_user_id is null
       or p_operation is null
       or p_operation not in ('pay', 'take', 'setbalance')
       or p_amount is null or p_amount < 0
       or p_earned_gold is null
       or p_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_earned_gold < 0
       or (p_operation in ('pay', 'take') and p_amount = 0) then
        raise exception 'The store balance command is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner
    into owner_is_owner
    from public.forum_profiles as p
    where p.user_id = p_owner_id
    for update;
    if not found or owner_is_owner is distinct from true then
        raise exception 'Only the owner can adjust store balances.'
            using errcode = '42501';
    end if;

    select p.is_owner
    into target_is_owner
    from public.forum_profiles as p
    where p.user_id = p_target_user_id
    for update;
    if not found then
        raise exception 'The target account was not found.'
            using errcode = 'P0002';
    end if;
    if target_is_owner then
        raise exception 'The owner wallet cannot be adjusted with member balance commands.'
            using errcode = '22023';
    end if;

    select coalesce(sum(p.price_gold), 0)::bigint
    into total_spent
    from public.store_purchases as p
    where p.user_id = p_target_user_id
      and p.refunded_at is null;

    select coalesce((
        select a.adjustment_gold
        from public.store_balance_adjustments as a
        where a.user_id = p_target_user_id
    ), 0)
    into current_adjustment;

    if p_operation = 'pay' then
        updated_adjustment := current_adjustment::bigint + p_amount;
    elsif p_operation = 'take' then
        updated_adjustment := current_adjustment::bigint - p_amount;
    else
        updated_adjustment := p_amount::numeric - p_earned_gold + total_spent;
    end if;

    updated_balance := p_earned_gold + updated_adjustment - total_spent;
    if updated_adjustment not between -2147483648 and 2147483647
       or updated_balance not between 0 and 2147483647 then
        raise exception 'That command would put the account balance outside the supported range.'
            using errcode = '22023';
    end if;

    insert into public.store_balance_adjustments (user_id, adjustment_gold)
    values (p_target_user_id, updated_adjustment::integer)
    on conflict (user_id) do update
    set adjustment_gold = excluded.adjustment_gold,
        updated_at = now();

    insert into public.store_balance_command_history (
        owner_id, target_user_id, operation, amount, balance_after
    )
    values (
        p_owner_id, p_target_user_id, p_operation, p_amount, updated_balance::integer
    );

    perform public.save_store_balance_cache(
        p_target_user_id,
        updated_balance::integer,
        p_earned_gold
    );

    return updated_balance::integer;
end;
$$;

create or replace function public.revoke_store_rank_purchase(
    p_owner_id uuid,
    p_target_user_id uuid,
    p_purchase_id uuid,
    p_refund boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_is_owner boolean;
    owner_is_staff boolean;
    target_is_owner boolean;
    payer_is_owner boolean;
    purchase_payer_id uuid;
    purchase_row public.store_purchases%rowtype;
    cached_earned numeric;
    cached_balance integer;
    cached_at timestamptz;
    balance_adjustment bigint;
    total_spent bigint;
    updated_balance numeric;
    owner_balance integer;
    has_cache boolean := false;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store ranks must be revoked by the store service.'
            using errcode = '42501';
    end if;

    if p_owner_id is null or p_target_user_id is null
       or p_purchase_id is null or p_refund is null then
        raise exception 'The rank removal request is invalid.'
            using errcode = '22023';
    end if;

    select p.user_id
    into purchase_payer_id
    from public.store_purchases as p
    where p.id = p_purchase_id
      and coalesce(p.gifted_to, p.user_id) = p_target_user_id
      and p.item_name in (
          'VIP Rank', 'MVP Rank', 'Titan Rank', 'Legend Rank',
          'VIP Rank (6 Months)', 'MVP Rank (6 Months)', 'Titan Rank (6 Months)', 'Legend Rank (6 Months)',
          'VIP Rank (1 Year)', 'VIP Rank (1 Year 6 Months)', 'VIP Rank (2 Years)', 'VIP Rank (Lifetime)',
          'MVP Rank (1 Year)', 'MVP Rank (1 Year 6 Months)', 'MVP Rank (2 Years)', 'MVP Rank (Lifetime)',
          'Titan Rank (1 Year)', 'Titan Rank (1 Year 6 Months)', 'Titan Rank (2 Years)', 'Titan Rank (Lifetime)',
          'Legend Rank (1 Year)', 'Legend Rank (1 Year 6 Months)', 'Legend Rank (2 Years)', 'Legend Rank (Lifetime)'
      )
      and p.revoked_at is null;
    if not found then
        raise exception 'The rank purchase was not found or has already been removed.'
            using errcode = 'P0002';
    end if;

    perform 1
    from public.forum_profiles as p
    where p.user_id in (p_owner_id, p_target_user_id, purchase_payer_id)
    order by p.user_id
    for update;

    select p.is_owner, p.is_staff
    into owner_is_owner, owner_is_staff
    from public.forum_profiles as p
    where p.user_id = p_owner_id;
    if not found or (owner_is_owner is distinct from true
        and owner_is_staff is distinct from true) then
        raise exception 'Only staff or the owner can revoke store ranks.'
            using errcode = '42501';
    end if;

    select p.is_owner
    into target_is_owner
    from public.forum_profiles as p
    where p.user_id = p_target_user_id;
    if not found then
        raise exception 'The target account was not found.'
            using errcode = 'P0002';
    end if;

    select p.*
    into purchase_row
    from public.store_purchases as p
    where p.id = p_purchase_id
      and p.user_id = purchase_payer_id
      and coalesce(p.gifted_to, p.user_id) = p_target_user_id
      and p.item_name in (
          'VIP Rank', 'MVP Rank', 'Titan Rank', 'Legend Rank',
          'VIP Rank (6 Months)', 'MVP Rank (6 Months)', 'Titan Rank (6 Months)', 'Legend Rank (6 Months)',
          'VIP Rank (1 Year)', 'VIP Rank (1 Year 6 Months)', 'VIP Rank (2 Years)', 'VIP Rank (Lifetime)',
          'MVP Rank (1 Year)', 'MVP Rank (1 Year 6 Months)', 'MVP Rank (2 Years)', 'MVP Rank (Lifetime)',
          'Titan Rank (1 Year)', 'Titan Rank (1 Year 6 Months)', 'Titan Rank (2 Years)', 'Titan Rank (Lifetime)',
          'Legend Rank (1 Year)', 'Legend Rank (1 Year 6 Months)', 'Legend Rank (2 Years)', 'Legend Rank (Lifetime)'
      )
      and p.revoked_at is null
    for update;
    if not found then
        raise exception 'The rank purchase was not found or has already been removed.'
            using errcode = 'P0002';
    end if;

    select p.is_owner
    into payer_is_owner
    from public.forum_profiles as p
    where p.user_id = purchase_row.user_id;
    if not found then
        raise exception 'The rank purchaser account was not found.'
            using errcode = 'P0002';
    end if;
    if target_is_owner and purchase_row.granted_by is null then
        raise exception 'The owner account rank purchase cannot be changed here.'
            using errcode = '22023';
    end if;
    if purchase_row.granted_by is not null and p_refund then
        raise exception 'Owner-granted ranks cannot be refunded.'
            using errcode = '22023';
    end if;

    update public.store_purchases as p
    set revoked_at = now(),
        revoked_by = p_owner_id,
        refunded_at = case when p_refund then now() else null end
    where p.id = p_purchase_id;

    select c.earned_gold, c.balance_gold, c.calculated_at
    into cached_earned, cached_balance, cached_at
    from public.store_account_balance_cache as c
    where c.user_id = purchase_row.user_id
    for update;
    has_cache := found;

    if p_refund and payer_is_owner then
        select w.balance_gold
        into owner_balance
        from public.store_owner_wallets as w
        where w.user_id = purchase_row.user_id
        for update;
        if not found then
            raise exception 'The purchaser owner wallet was not found.'
                using errcode = 'P0002';
        end if;
        if owner_balance::bigint + purchase_row.price_gold > 2147483647 then
            raise exception 'The owner wallet refund exceeds the supported balance range.'
                using errcode = '22023';
        end if;
        update public.store_owner_wallets as w
        set balance_gold = (owner_balance::bigint + purchase_row.price_gold)::integer,
            updated_at = now()
        where w.user_id = purchase_row.user_id;
    elsif has_cache and p_refund then
        select coalesce(sum(p.price_gold), 0)::bigint
        into total_spent
        from public.store_purchases as p
        where p.user_id = purchase_row.user_id
          and p.refunded_at is null;

        select coalesce((
            select a.adjustment_gold
            from public.store_balance_adjustments as a
            where a.user_id = purchase_row.user_id
        ), 0)
        into balance_adjustment;

        updated_balance := greatest(
            0,
            cached_earned + coalesce(balance_adjustment, 0) - total_spent
        );
        if updated_balance > 2147483647 then
            raise exception 'The refund would exceed the supported balance range.'
                using errcode = '22023';
        end if;

        update public.store_account_balance_cache as c
        set balance_gold = updated_balance::integer,
            calculated_at = now()
        where c.user_id = purchase_row.user_id
        returning c.balance_gold, c.calculated_at
        into cached_balance, cached_at;
    end if;

    return jsonb_build_object(
        'purchaseId', purchase_row.id,
        'itemName', purchase_row.item_name,
        'refund', p_refund,
        'refundAmountPurpleCoin', case when p_refund then purchase_row.price_gold else 0 end,
        'balancePurpleCoin', case
            when purchase_row.gifted_to is null and not payer_is_owner then cached_balance
            else null
        end,
        'balanceCalculatedAt', case
            when purchase_row.gifted_to is null and not payer_is_owner then cached_at
            else null
        end
    );
end;
$$;

create or replace function public.undo_store_peer_transaction(
    p_actor_id uuid,
    p_transaction_id uuid,
    p_sender_earned_gold numeric,
    p_recipient_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    peer_transaction public.store_peer_transactions%rowtype;
    actor_is_owner boolean;
    actor_is_staff boolean;
    sender_profile public.forum_profiles%rowtype;
    recipient_profile public.forum_profiles%rowtype;
    sender_adjustment bigint;
    recipient_adjustment bigint;
    sender_spent bigint;
    recipient_spent bigint;
    sender_balance numeric;
    recipient_balance numeric;
    sender_balance_after numeric;
    recipient_balance_after numeric;
    sender_adjustment_after bigint;
    recipient_adjustment_after bigint;
    transaction_undone_at timestamptz;
    result jsonb;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Peer transactions must be undone by the store service.'
            using errcode = '42501';
    end if;

    if p_actor_id is null or p_transaction_id is null
       or p_sender_earned_gold is null
       or p_sender_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_sender_earned_gold < 0
       or p_recipient_earned_gold is null
       or p_recipient_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_recipient_earned_gold < 0 then
        raise exception 'The transaction undo request is invalid.'
            using errcode = '22023';
    end if;

    select *
    into peer_transaction
    from public.store_peer_transactions
    where id = p_transaction_id
    for update;
    if not found then
        raise exception 'The transaction was not found.'
            using errcode = 'P0002';
    end if;
    if peer_transaction.undone_at is not null then
        raise exception 'This transaction has already been undone.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles as p
    where p.user_id in (p_actor_id, peer_transaction.sender_id, peer_transaction.recipient_id)
    order by p.user_id
    for update;

    select p.is_owner, p.is_staff
    into actor_is_owner, actor_is_staff
    from public.forum_profiles as p
    where p.user_id = p_actor_id;
    if not found or (actor_is_owner is distinct from true
        and actor_is_staff is distinct from true) then
        raise exception 'Only staff or the owner can undo peer transactions.'
            using errcode = '42501';
    end if;

    select *
    into sender_profile
    from public.forum_profiles as p
    where p.user_id = peer_transaction.sender_id;
    if not found then
        raise exception 'The transaction sender account was not found.'
            using errcode = 'P0002';
    end if;
    select *
    into recipient_profile
    from public.forum_profiles as p
    where p.user_id = peer_transaction.recipient_id;
    if not found then
        raise exception 'The transaction recipient account was not found.'
            using errcode = 'P0002';
    end if;

    if peer_transaction.transaction_type = 'rank_gift' then
        if peer_transaction.purchase_id is null or not exists (
            select 1
            from public.store_purchases as purchase
            where purchase.id = peer_transaction.purchase_id
              and purchase.user_id = peer_transaction.sender_id
              and purchase.gifted_to = peer_transaction.recipient_id
              and purchase.price_gold = peer_transaction.amount_gold
        ) then
            raise exception 'The gifted rank purchase could not be matched to this transaction.'
                using errcode = 'P0002';
        end if;

        result := public.revoke_store_rank_purchase(
            p_actor_id,
            peer_transaction.recipient_id,
            peer_transaction.purchase_id,
            true
        );
    elsif peer_transaction.transaction_type = 'transfer' then
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = peer_transaction.sender_id
        ), 0)
        into sender_adjustment;
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = peer_transaction.recipient_id
        ), 0)
        into recipient_adjustment;

        select coalesce(sum(price_gold), 0)::bigint
        into sender_spent
        from public.store_purchases
        where user_id = peer_transaction.sender_id and refunded_at is null;
        select coalesce(sum(price_gold), 0)::bigint
        into recipient_spent
        from public.store_purchases
        where user_id = peer_transaction.recipient_id and refunded_at is null;

        if sender_profile.is_owner then
            insert into public.store_owner_wallets (user_id, balance_gold)
            values (peer_transaction.sender_id, 5000000)
            on conflict (user_id) do nothing;
            select balance_gold
            into sender_balance
            from public.store_owner_wallets
            where user_id = peer_transaction.sender_id
            for update;
        else
            sender_balance := p_sender_earned_gold + sender_adjustment - sender_spent;
        end if;

        if recipient_profile.is_owner then
            insert into public.store_owner_wallets (user_id, balance_gold)
            values (peer_transaction.recipient_id, 5000000)
            on conflict (user_id) do nothing;
            select balance_gold
            into recipient_balance
            from public.store_owner_wallets
            where user_id = peer_transaction.recipient_id
            for update;
        else
            recipient_balance := p_recipient_earned_gold + recipient_adjustment - recipient_spent;
        end if;

        sender_balance_after := sender_balance + peer_transaction.amount_gold;
        recipient_balance_after := recipient_balance - peer_transaction.amount_gold;
        if (sender_profile.is_owner
                and sender_balance_after not between -2147483648 and 2147483647)
           or (recipient_profile.is_owner
                and recipient_balance_after not between -2147483648 and 2147483647)
           or (not sender_profile.is_owner and sender_balance_after > 2147483647)
           or (not recipient_profile.is_owner and recipient_balance_after > 2147483647) then
            raise exception 'Undoing this transfer would exceed a supported wallet balance.'
                using errcode = '22023';
        end if;

        if sender_profile.is_owner then
            update public.store_owner_wallets
            set balance_gold = sender_balance_after::integer, updated_at = now()
            where user_id = peer_transaction.sender_id;
        else
            sender_adjustment_after := sender_adjustment::bigint + peer_transaction.amount_gold;
            insert into public.store_balance_adjustments (user_id, adjustment_gold)
            values (peer_transaction.sender_id, sender_adjustment_after)
            on conflict (user_id) do update
            set adjustment_gold = excluded.adjustment_gold, updated_at = now();
            perform public.save_store_balance_cache(
                peer_transaction.sender_id,
                greatest(0, sender_balance_after)::integer,
                p_sender_earned_gold
            );
        end if;

        if recipient_profile.is_owner then
            update public.store_owner_wallets
            set balance_gold = recipient_balance_after::integer, updated_at = now()
            where user_id = peer_transaction.recipient_id;
        else
            recipient_adjustment_after := recipient_adjustment::bigint - peer_transaction.amount_gold;
            insert into public.store_balance_adjustments (user_id, adjustment_gold)
            values (peer_transaction.recipient_id, recipient_adjustment_after)
            on conflict (user_id) do update
            set adjustment_gold = excluded.adjustment_gold, updated_at = now();
            perform public.save_store_balance_cache(
                peer_transaction.recipient_id,
                greatest(0, recipient_balance_after)::integer,
                p_recipient_earned_gold
            );
        end if;
    else
        raise exception 'The transaction type is not supported.'
            using errcode = '22023';
    end if;

    update public.store_peer_transactions
    set undone_at = now(), undone_by = p_actor_id
    where id = peer_transaction.id
    returning undone_at into transaction_undone_at;

    return jsonb_build_object(
        'transaction_id', peer_transaction.id,
        'transaction_type', peer_transaction.transaction_type,
        'amount_gold', peer_transaction.amount_gold,
        'undone_at', transaction_undone_at,
        'result', result
    );
end;
$$;

create or replace function public.purchase_store_items(
    p_user_id uuid,
    p_item_names text[],
    p_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    requested_count integer;
    total_cost integer;
    spent_gold numeric;
    new_balance numeric;
    owner_balance integer;
    balance_adjustment bigint;
    created_purchases jsonb;
    account_is_owner boolean;
    account_is_staff boolean;
    active_discount integer;
    requested_item text;
    key_type text;
    key_amount integer;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store purchases must be processed by the store service.'
            using errcode = '42501';
    end if;

    if p_user_id is null
       or p_item_names is null
       or cardinality(p_item_names) < 1
       or cardinality(p_item_names) > 50
       or p_earned_gold is null
       or p_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_earned_gold < 0 then
        raise exception 'The store purchase request is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner, p.is_staff
    into account_is_owner, account_is_staff
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found then
        raise exception 'No linked account profile was found.'
            using errcode = 'P0002';
    end if;
    if (account_is_owner or account_is_staff)
       and exists (
           select 1
           from unnest(p_item_names) as requested(item_name)
           where requested.item_name like '% Rank (%)'
       ) then
        raise exception 'Staff and owner accounts cannot purchase Community Ranks.'
            using errcode = '42501';
    end if;

    select p.discount_percent
    into active_discount
    from public.store_promotions as p
    where p.id = 1
      and p.enabled
      and p.starts_at <= now()
      and p.ends_at > now();

    select count(*)::integer, coalesce(sum(
        case
            when active_discount is not null then
                greatest(1, floor((c.price_gold * (100 - active_discount) + 50) / 100.0)::integer)
            else c.price_gold
        end
    ), 0)
    into requested_count, total_cost
    from unnest(p_item_names) as requested(item_name)
    join public.store_catalog c using (item_name);

    if requested_count <> cardinality(p_item_names) then
        raise exception 'One or more items are not available in the store.'
            using errcode = '22023';
    end if;

    select coalesce(sum(price_gold), 0)
    into spent_gold
    from public.store_purchases
    where user_id = p_user_id
      and refunded_at is null;

    if account_is_owner then
        insert into public.store_owner_wallets (user_id, balance_gold)
        values (p_user_id, 5000000)
        on conflict (user_id) do nothing;

        select w.balance_gold
        into owner_balance
        from public.store_owner_wallets as w
        where w.user_id = p_user_id
        for update;

        new_balance := owner_balance;
    else
        select coalesce(a.adjustment_gold, 0)
        into balance_adjustment
        from public.store_balance_adjustments as a
        where a.user_id = p_user_id;

        new_balance := p_earned_gold + coalesce(balance_adjustment, 0) - spent_gold;
    end if;

    if new_balance < total_cost then
        raise exception 'Not enough Gold for this purchase.'
            using errcode = 'P0001';
    end if;

    with requested as (
        select item_name, ordinality
        from unnest(p_item_names) with ordinality as items(item_name, ordinality)
    ),
    created as (
        insert into public.store_purchases (
            user_id,
            item_name,
            price_gold,
            catalog_price_gold,
            discount_percent,
            expires_at
        )
        select p_user_id, requested.item_name,
            case
                when active_discount is not null then
                    greatest(1, floor((catalog.price_gold * (100 - active_discount) + 50) / 100.0)::integer)
                else catalog.price_gold
            end,
            catalog.price_gold,
            coalesce(active_discount, 0),
            case
                when requested.item_name like '% (6 Months)' then now() + interval '6 months'
                when requested.item_name like '% (1 Year)' then now() + interval '1 year'
                when requested.item_name like '% (1 Year 6 Months)' then now() + interval '18 months'
                when requested.item_name like '% (2 Years)' then now() + interval '2 years'
                else null
            end
        from requested
        join public.store_catalog as catalog using (item_name)
        order by requested.ordinality
        returning id, item_name, price_gold, catalog_price_gold, discount_percent, purchased_at, expires_at
    )
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'item_name', item_name,
                'price_gold', price_gold,
                'catalog_price_gold', catalog_price_gold,
                'discount_percent', discount_percent,
                'purchased_at', purchased_at,
                'expires_at', expires_at
            )
            order by purchased_at, id
        ),
        '[]'::jsonb
    )
    into created_purchases
    from created;

    foreach requested_item in array p_item_names loop
        key_type := case requested_item
            when '5x Rare Keys' then 'rare'
            when '5x Epic Keys' then 'epic'
            when '5x Ultimate Keys' then 'ultimate'
            when '5x Legend Keys' then 'legend'
            else null
        end;
        if key_type is not null then
            key_amount := 5;
            insert into public.store_key_inventory as inventory (user_id, key_type, key_count)
            values (p_user_id, key_type, key_amount)
            on conflict on constraint store_key_inventory_pkey do update
            set key_count = inventory.key_count + excluded.key_count,
                updated_at = now();
        end if;
    end loop;

    if account_is_owner then
        update public.store_owner_wallets
        set balance_gold = owner_balance - total_cost,
            updated_at = now()
        where user_id = p_user_id;
    end if;

    perform public.save_store_balance_cache(
        p_user_id,
        (new_balance - total_cost)::integer,
        p_earned_gold
    );

    return jsonb_build_object(
        'purchases', created_purchases,
        'spent_gold', spent_gold + total_cost,
        'balance_gold', (new_balance - total_cost)::integer
    );
end;
$$;

create or replace function public.adjust_store_key_inventory(
    p_owner_id uuid,
    p_target_user_id uuid,
    p_key_type text,
    p_operation text,
    p_amount integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_is_owner boolean;
    current_count integer;
    updated_count bigint;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Key inventory changes must be processed by the store service.'
            using errcode = '42501';
    end if;
    if p_owner_id is null or p_target_user_id is null
       or p_key_type is null or p_operation is null
       or p_key_type not in ('rare', 'epic', 'legend', 'ultimate')
       or p_operation not in ('give', 'take', 'set', 'get')
       or (p_operation = 'get' and p_amount is not null)
       or (p_operation <> 'get' and (
           p_amount is null or p_amount < 0
           or p_amount > 2147483647
           or (p_operation in ('give', 'take') and p_amount = 0)
       )) then
        raise exception 'The key inventory request is invalid.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles as p
    where p.user_id in (p_owner_id, p_target_user_id)
    order by p.user_id
    for update;
    select p.is_owner
    into owner_is_owner
    from public.forum_profiles as p
    where p.user_id = p_owner_id;
    if not found or owner_is_owner is distinct from true then
        raise exception 'Only the owner can change key inventories.'
            using errcode = '42501';
    end if;
    if not exists (
        select 1 from public.forum_profiles as p where p.user_id = p_target_user_id
    ) then
        raise exception 'The target account was not found.'
            using errcode = 'P0002';
    end if;

    insert into public.store_key_inventory (user_id, key_type, key_count)
    values (p_target_user_id, p_key_type, 0)
    on conflict (user_id, key_type) do nothing;
    select i.key_count
    into current_count
    from public.store_key_inventory as i
    where i.user_id = p_target_user_id
      and i.key_type = p_key_type
    for update;

    updated_count := case p_operation
        when 'give' then current_count::bigint + p_amount
        when 'take' then current_count - p_amount
        when 'set' then p_amount
        else current_count
    end;
    if updated_count < 0 then
        raise exception 'The account does not have that many keys.'
            using errcode = '22023';
    end if;
    if updated_count > 2147483647 then
        raise exception 'The key count exceeds the supported limit.'
            using errcode = '22023';
    end if;

    if p_operation <> 'get' then
        update public.store_key_inventory as i
        set key_count = updated_count,
            updated_at = now()
        where i.user_id = p_target_user_id
          and i.key_type = p_key_type;
    end if;
    return jsonb_build_object(
        'user_id', p_target_user_id,
        'key_type', p_key_type,
        'key_count', updated_count
    );
end;
$$;

create or replace function public.transfer_store_keys(
    p_sender_id uuid,
    p_recipient_id uuid,
    p_key_type text,
    p_key_amount integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    sender_count integer;
    recipient_count integer;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Key transfers must be processed by the store service.'
            using errcode = '42501';
    end if;
    if p_sender_id is null or p_recipient_id is null
       or p_sender_id = p_recipient_id
       or p_key_type is null
       or p_key_type not in ('rare', 'epic', 'legend', 'ultimate')
       or p_key_amount is null
       or p_key_amount < 1
       or p_key_amount > 1000000 then
        raise exception 'The key transfer details are invalid.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles
    where user_id in (p_sender_id, p_recipient_id)
    order by user_id
    for update;
    if not exists (select 1 from public.forum_profiles where user_id = p_sender_id)
       or not exists (select 1 from public.forum_profiles where user_id = p_recipient_id) then
        raise exception 'A PurpleChess account could not be found.'
            using errcode = 'P0002';
    end if;

    insert into public.store_key_inventory (user_id, key_type, key_count)
    values
        (p_sender_id, p_key_type, 0),
        (p_recipient_id, p_key_type, 0)
    on conflict (user_id, key_type) do nothing;
    perform 1
    from public.store_key_inventory
    where user_id in (p_sender_id, p_recipient_id)
      and key_type = p_key_type
    order by user_id
    for update;

    select key_count into sender_count
    from public.store_key_inventory
    where user_id = p_sender_id and key_type = p_key_type;
    select key_count into recipient_count
    from public.store_key_inventory
    where user_id = p_recipient_id and key_type = p_key_type;
    if sender_count < p_key_amount then
        raise exception 'You do not have enough % keys for this transfer.', p_key_type
            using errcode = 'P0001';
    end if;
    if recipient_count > 2147483647 - p_key_amount then
        raise exception 'The recipient key inventory would exceed the supported limit.'
            using errcode = '22023';
    end if;

    update public.store_key_inventory
    set key_count = sender_count - p_key_amount,
        updated_at = now()
    where user_id = p_sender_id and key_type = p_key_type;
    update public.store_key_inventory
    set key_count = recipient_count + p_key_amount,
        updated_at = now()
    where user_id = p_recipient_id and key_type = p_key_type;

    return jsonb_build_object(
        'key_type', p_key_type,
        'key_amount', p_key_amount,
        'sender_key_count', sender_count - p_key_amount,
        'recipient_key_count', recipient_count + p_key_amount
    );
end;
$$;

create or replace function public.open_store_crate(
    p_user_id uuid,
    p_key_type text,
    p_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_is_owner boolean;
    account_is_staff boolean;
    remaining_keys integer;
    reward_kind text;
    reward_amount integer;
    reward_rank text;
    reward_duration text;
    reward_key_type text;
    reward_key_count integer;
    next_key_type text;
    coin_min integer;
    coin_max integer;
    rank_chance numeric;
    effective_rank_chance numeric;
    jackpot_chance numeric;
    loss_chance numeric;
    key_reward_chance numeric;
    outcome_roll numeric;
    loss_min integer;
    loss_max integer;
    loss_amount integer;
    available_balance numeric;
    rank_choices text[];
    rank_weights integer[];
    rank_weight_total integer;
    rank_roll numeric;
    rank_index integer;
    duration_choices text[] := array['1 week', '2 weeks', '3 weeks', '1 month'];
    spent_gold numeric;
    adjustment_gold numeric;
    raw_balance numeric;
    new_balance numeric;
    debt_balance numeric;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Crates must be opened by the store service.'
            using errcode = '42501';
    end if;
    if p_user_id is null
       or p_key_type is null
       or p_key_type not in ('rare', 'epic', 'legend', 'ultimate')
       or p_earned_gold is null
       or p_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_earned_gold < 0 then
        raise exception 'The crate request is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner, p.is_staff
    into account_is_owner, account_is_staff
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;
    if not found then
        raise exception 'The account was not found.'
            using errcode = 'P0002';
    end if;

    insert into public.store_key_inventory (user_id, key_type, key_count)
    values (p_user_id, p_key_type, 0)
    on conflict (user_id, key_type) do nothing;
    select i.key_count
    into remaining_keys
    from public.store_key_inventory as i
    where i.user_id = p_user_id
      and i.key_type = p_key_type
    for update;
    if remaining_keys < 1 then
        raise exception 'You do not have a key for this chest.'
            using errcode = 'P0001';
    end if;
    update public.store_key_inventory as i
    set key_count = remaining_keys - 1,
        updated_at = now()
    where i.user_id = p_user_id
      and i.key_type = p_key_type
    returning i.key_count into remaining_keys;

    case p_key_type
        when 'rare' then
            coin_min := 50; coin_max := 150; rank_chance := 0.15;
            rank_choices := array['VIP Rank']; rank_weights := array[100]; rank_weight_total := 100;
            key_reward_chance := 0.05; next_key_type := 'epic';
        when 'epic' then
            coin_min := 100; coin_max := 300; rank_chance := 0.25;
            rank_choices := array['VIP Rank', 'MVP Rank'];
            rank_weights := array[50, 30]; rank_weight_total := 80;
            key_reward_chance := 0.10; next_key_type := 'ultimate';
        when 'ultimate' then
            coin_min := 200; coin_max := 600; rank_chance := 0.35;
            rank_choices := array['VIP Rank', 'MVP Rank', 'Titan Rank'];
            rank_weights := array[50, 30, 15]; rank_weight_total := 95;
            key_reward_chance := 0.15; next_key_type := 'legend';
        when 'legend' then
            coin_min := 250; coin_max := 750; rank_chance := 0.45;
            rank_choices := array['VIP Rank', 'MVP Rank', 'Titan Rank', 'Legend Rank'];
            rank_weights := array[50, 30, 15, 5]; rank_weight_total := 100;
            key_reward_chance := 0.20; next_key_type := 'legend';
    end case;

    effective_rank_chance := case
        when account_is_owner or account_is_staff then 0
        else rank_chance
    end;
    jackpot_chance := case when p_key_type = 'legend' then 0.0025 else 0 end;
    loss_chance := 0.25;
    outcome_roll := random();

    if outcome_roll < effective_rank_chance then
        reward_kind := 'rank';
        rank_roll := random() * rank_weight_total;
        rank_index := 1;
        while rank_index < array_length(rank_choices, 1)
              and rank_roll >= rank_weights[rank_index] loop
            rank_roll := rank_roll - rank_weights[rank_index];
            rank_index := rank_index + 1;
        end loop;
        reward_rank := rank_choices[rank_index];
        reward_duration := duration_choices[1 + floor(random() * array_length(duration_choices, 1))::integer];
        insert into public.store_purchases (
            user_id, item_name, price_gold, grant_duration, expires_at
        )
        values (
            p_user_id,
            reward_rank,
            0,
            reward_duration,
            case reward_duration
                when '1 week' then now() + interval '1 week'
                when '2 weeks' then now() + interval '2 weeks'
                when '3 weeks' then now() + interval '3 weeks'
                else now() + interval '1 month'
            end
        );
        select coalesce(a.adjustment_gold, 0)
        into adjustment_gold
        from public.store_balance_adjustments as a
        where a.user_id = p_user_id;
        select coalesce(sum(p.price_gold), 0)
        into spent_gold
        from public.store_purchases as p
        where p.user_id = p_user_id
          and p.refunded_at is null;
        raw_balance := round(p_earned_gold + coalesce(adjustment_gold, 0) - spent_gold);
        new_balance := greatest(0, raw_balance);
        debt_balance := greatest(0, -raw_balance);
        insert into public.store_account_balance_cache (
            user_id, balance_gold, earned_gold, calculated_at
        )
        values (
            p_user_id, new_balance::integer, p_earned_gold, now()
        )
        on conflict (user_id) do update
        set balance_gold = excluded.balance_gold,
            earned_gold = excluded.earned_gold,
            calculated_at = excluded.calculated_at;
    else
        if outcome_roll < effective_rank_chance + jackpot_chance then
            reward_kind := 'purplecoin';
            reward_amount := 10000;
        elsif outcome_roll < effective_rank_chance + jackpot_chance + key_reward_chance then
            reward_kind := 'key';
            reward_key_type := next_key_type;
            reward_key_count := 1 + floor(random() * 2)::integer;

            insert into public.store_key_inventory as inventory (user_id, key_type, key_count)
            values (p_user_id, reward_key_type, reward_key_count)
            on conflict on constraint store_key_inventory_pkey do update
            set key_count = inventory.key_count + excluded.key_count,
                updated_at = now();

            if account_is_owner then
                insert into public.store_owner_wallets (user_id, balance_gold)
                values (p_user_id, 5000000)
                on conflict (user_id) do nothing;
                select w.balance_gold
                into raw_balance
                from public.store_owner_wallets as w
                where w.user_id = p_user_id
                for update;
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
            else
                select coalesce(a.adjustment_gold, 0)
                into adjustment_gold
                from public.store_balance_adjustments as a
                where a.user_id = p_user_id;
                select coalesce(sum(p.price_gold), 0)
                into spent_gold
                from public.store_purchases as p
                where p.user_id = p_user_id
                  and p.refunded_at is null;
                raw_balance := round(p_earned_gold + coalesce(adjustment_gold, 0) - spent_gold);
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
                insert into public.store_account_balance_cache (
                    user_id, balance_gold, earned_gold, calculated_at
                )
                values (
                    p_user_id, new_balance::integer, p_earned_gold, now()
                )
                on conflict (user_id) do update
                set balance_gold = excluded.balance_gold,
                    earned_gold = excluded.earned_gold,
                    calculated_at = excluded.calculated_at;
            end if;
        elsif outcome_roll < effective_rank_chance + jackpot_chance + key_reward_chance + loss_chance then
            reward_kind := 'loss';
            case p_key_type
                when 'rare' then loss_min := 10; loss_max := 100;
                when 'epic' then loss_min := 25; loss_max := 250;
                when 'ultimate' then loss_min := 50; loss_max := 500;
                when 'legend' then loss_min := 100; loss_max := 1000;
            end case;
            reward_amount := loss_min + floor(random() * (loss_max - loss_min + 1))::integer;
        else
            reward_kind := 'purplecoin';
            reward_amount := coin_min + floor(random() * (coin_max - coin_min + 1))::integer;
        end if;

        if reward_kind = 'purplecoin' then
            if account_is_owner then
                insert into public.store_owner_wallets (user_id, balance_gold)
                values (p_user_id, 5000000)
                on conflict (user_id) do nothing;
                update public.store_owner_wallets as w
                set balance_gold = w.balance_gold + reward_amount,
                    updated_at = now()
                where w.user_id = p_user_id
                returning w.balance_gold into raw_balance;
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
            else
                insert into public.store_balance_adjustments as adjustment (user_id, adjustment_gold)
                values (p_user_id, reward_amount)
                on conflict (user_id) do update
                set adjustment_gold = adjustment.adjustment_gold + excluded.adjustment_gold,
                    updated_at = now()
                returning adjustment.adjustment_gold into adjustment_gold;

                select coalesce(sum(p.price_gold), 0)
                into spent_gold
                from public.store_purchases as p
                where p.user_id = p_user_id
                  and p.refunded_at is null;
                raw_balance := round(p_earned_gold + adjustment_gold - spent_gold);
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
                insert into public.store_account_balance_cache (
                    user_id, balance_gold, earned_gold, calculated_at
                )
                values (
                    p_user_id, new_balance::integer, p_earned_gold, now()
                )
                on conflict (user_id) do update
                set balance_gold = excluded.balance_gold,
                    earned_gold = excluded.earned_gold,
                    calculated_at = excluded.calculated_at;
            end if;
        elsif reward_kind = 'loss' then
            if account_is_owner then
                insert into public.store_owner_wallets (user_id, balance_gold)
                values (p_user_id, 5000000)
                on conflict (user_id) do nothing;
                select w.balance_gold
                into raw_balance
                from public.store_owner_wallets as w
                where w.user_id = p_user_id
                for update;
                available_balance := greatest(0, raw_balance);
                loss_amount := least(reward_amount::numeric, available_balance)::integer;
                update public.store_owner_wallets as w
                set balance_gold = w.balance_gold - loss_amount,
                    updated_at = now()
                where w.user_id = p_user_id
                returning w.balance_gold into raw_balance;
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
            else
                select coalesce(a.adjustment_gold, 0)
                into adjustment_gold
                from public.store_balance_adjustments as a
                where a.user_id = p_user_id;
                select coalesce(sum(p.price_gold), 0)
                into spent_gold
                from public.store_purchases as p
                where p.user_id = p_user_id
                  and p.refunded_at is null;
                raw_balance := round(p_earned_gold + coalesce(adjustment_gold, 0) - spent_gold);
                available_balance := greatest(0, raw_balance);
                loss_amount := least(reward_amount::numeric, available_balance)::integer;
                if loss_amount > 0 then
                    insert into public.store_balance_adjustments as adjustment (user_id, adjustment_gold)
                    values (p_user_id, -loss_amount)
                    on conflict (user_id) do update
                    set adjustment_gold = adjustment.adjustment_gold + excluded.adjustment_gold,
                        updated_at = now()
                    returning adjustment.adjustment_gold into adjustment_gold;
                end if;
                raw_balance := round(p_earned_gold + coalesce(adjustment_gold, 0) - spent_gold);
                new_balance := greatest(0, raw_balance);
                debt_balance := greatest(0, -raw_balance);
                insert into public.store_account_balance_cache (
                    user_id, balance_gold, earned_gold, calculated_at
                )
                values (
                    p_user_id, new_balance::integer, p_earned_gold, now()
                )
                on conflict (user_id) do update
                set balance_gold = excluded.balance_gold,
                    earned_gold = excluded.earned_gold,
                    calculated_at = excluded.calculated_at;
            end if;
            reward_amount := loss_amount;
        end if;
    end if;

    return jsonb_build_object(
        'crate_type', p_key_type,
        'reward_type', reward_kind,
        'reward_purplecoin', reward_amount,
        'reward_rank', reward_rank,
        'reward_duration', reward_duration,
        'reward_key_type', reward_key_type,
        'reward_key_count', reward_key_count,
        'loss_chance', loss_chance,
        'key_count', remaining_keys,
        'balance_purplecoin', new_balance,
        'debt_purplecoin', debt_balance
    );
end;
$$;

create or replace function public.transfer_store_balance(
    p_sender_id uuid,
    p_recipient_id uuid,
    p_amount integer,
    p_sender_earned_gold numeric,
    p_recipient_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    sender_profile public.forum_profiles%rowtype;
    recipient_profile public.forum_profiles%rowtype;
    sender_adjustment bigint;
    recipient_adjustment bigint;
    sender_spent bigint;
    recipient_spent bigint;
    sender_balance numeric;
    recipient_balance numeric;
    sender_balance_after numeric;
    recipient_balance_after numeric;
    sender_adjustment_after bigint;
    recipient_adjustment_after bigint;
    transaction_id uuid;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Peer transfers must be processed by the store service.'
            using errcode = '42501';
    end if;

    if p_sender_id is null or p_recipient_id is null
       or p_sender_id = p_recipient_id
       or p_amount is null or p_amount < 1 or p_amount > 1000000
       or p_sender_earned_gold is null
       or p_sender_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_sender_earned_gold < 0
       or p_recipient_earned_gold is null
       or p_recipient_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_recipient_earned_gold < 0 then
        raise exception 'The peer transfer details are invalid.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles
    where user_id in (p_sender_id, p_recipient_id)
    order by user_id
    for update;

    select * into sender_profile
    from public.forum_profiles
    where user_id = p_sender_id;
    if not found then
        raise exception 'The sender account was not found.'
            using errcode = 'P0002';
    end if;
    select * into recipient_profile
    from public.forum_profiles
    where user_id = p_recipient_id;
    if not found then
        raise exception 'The recipient account was not found.'
            using errcode = 'P0002';
    end if;

    if sender_profile.is_owner then
        insert into public.store_owner_wallets (user_id, balance_gold)
        values (p_sender_id, 5000000)
        on conflict (user_id) do nothing;
        select balance_gold into sender_balance
        from public.store_owner_wallets
        where user_id = p_sender_id
        for update;
    else
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = p_sender_id
        ), 0) into sender_adjustment;
        select coalesce(sum(price_gold), 0)::bigint into sender_spent
        from public.store_purchases
        where user_id = p_sender_id and refunded_at is null;
        sender_balance := p_sender_earned_gold + sender_adjustment - sender_spent;
    end if;

    if recipient_profile.is_owner then
        insert into public.store_owner_wallets (user_id, balance_gold)
        values (p_recipient_id, 5000000)
        on conflict (user_id) do nothing;
        select balance_gold into recipient_balance
        from public.store_owner_wallets
        where user_id = p_recipient_id
        for update;
    else
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = p_recipient_id
        ), 0) into recipient_adjustment;
        select coalesce(sum(price_gold), 0)::bigint into recipient_spent
        from public.store_purchases
        where user_id = p_recipient_id and refunded_at is null;
        recipient_balance := p_recipient_earned_gold + recipient_adjustment - recipient_spent;
    end if;

    if sender_balance < p_amount then
        raise exception 'Not enough PurpleCoin for this transfer.'
            using errcode = 'P0001';
    end if;
    sender_balance_after := sender_balance - p_amount;
    recipient_balance_after := recipient_balance + p_amount;
    if sender_balance_after < 0 or sender_balance_after > 2147483647
       or recipient_balance_after > 2147483647
       or (recipient_profile.is_owner and recipient_balance_after > 5000000) then
        raise exception 'This transfer would exceed the supported wallet balance.'
            using errcode = '22023';
    end if;

    if sender_profile.is_owner then
        update public.store_owner_wallets
        set balance_gold = sender_balance_after::integer, updated_at = now()
        where user_id = p_sender_id;
    else
        sender_adjustment_after := sender_adjustment::bigint - p_amount;
        if sender_adjustment_after not between -2147483648 and 2147483647 then
            raise exception 'This transfer would exceed the supported balance range.'
                using errcode = '22023';
        end if;
        insert into public.store_balance_adjustments (user_id, adjustment_gold)
        values (p_sender_id, sender_adjustment_after::integer)
        on conflict (user_id) do update
        set adjustment_gold = excluded.adjustment_gold, updated_at = now();
        perform public.save_store_balance_cache(
            p_sender_id, sender_balance_after::integer, p_sender_earned_gold
        );
    end if;

    if recipient_profile.is_owner then
        update public.store_owner_wallets
        set balance_gold = recipient_balance_after::integer, updated_at = now()
        where user_id = p_recipient_id;
    else
        recipient_adjustment_after := recipient_adjustment::bigint + p_amount;
        insert into public.store_balance_adjustments (user_id, adjustment_gold)
        values (p_recipient_id, recipient_adjustment_after)
        on conflict (user_id) do update
        set adjustment_gold = excluded.adjustment_gold, updated_at = now();
        perform public.save_store_balance_cache(
            p_recipient_id, greatest(0, recipient_balance_after)::integer, p_recipient_earned_gold
        );
    end if;

    insert into public.store_peer_transactions (
        sender_id, recipient_id, transaction_type, amount_gold
    )
    values (p_sender_id, p_recipient_id, 'transfer', p_amount)
    returning id into transaction_id;

    return jsonb_build_object(
        'transaction_id', transaction_id,
        'sender_balance_gold', sender_balance_after::integer,
        'amount_gold', p_amount
    );
end;
$$;

create or replace function public.gift_store_rank(
    p_sender_id uuid,
    p_recipient_id uuid,
    p_item_name text,
    p_sender_earned_gold numeric,
    p_expected_price integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    sender_profile public.forum_profiles%rowtype;
    recipient_profile public.forum_profiles%rowtype;
    sender_adjustment bigint;
    sender_spent bigint;
    sender_balance numeric;
    sender_balance_after numeric;
    sender_adjustment_after bigint;
    catalog_price integer;
    active_discount integer;
    gift_price integer;
    gift_expires_at timestamptz;
    purchase_id uuid;
    transaction_id uuid;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Rank gifts must be processed by the store service.'
            using errcode = '42501';
    end if;

    if p_sender_id is null or p_recipient_id is null
       or p_sender_id = p_recipient_id
       or p_item_name is null
       or p_item_name !~ '^(VIP|MVP|Titan|Legend) Rank \((6 Months|1 Year|1 Year 6 Months|2 Years)\)$'
       or p_expected_price is null or p_expected_price < 1
       or p_sender_earned_gold is null
       or p_sender_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_sender_earned_gold < 0 then
        raise exception 'The rank gift details are invalid.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles
    where user_id in (p_sender_id, p_recipient_id)
    order by user_id
    for update;

    select * into sender_profile
    from public.forum_profiles
    where user_id = p_sender_id;
    if not found then
        raise exception 'The sender account was not found.'
            using errcode = 'P0002';
    end if;
    select * into recipient_profile
    from public.forum_profiles
    where user_id = p_recipient_id;
    if not found then
        raise exception 'The recipient account was not found.'
            using errcode = 'P0002';
    end if;
    if recipient_profile.is_owner or recipient_profile.is_staff then
        raise exception 'Staff and owner accounts cannot receive rank gifts.'
            using errcode = '22023';
    end if;
    if recipient_profile.chess_username is null or btrim(recipient_profile.chess_username) = '' then
        raise exception 'Rank gifts can only be sent to a linked PurpleChess member.'
            using errcode = '22023';
    end if;

    select price_gold into catalog_price
    from public.store_catalog
    where item_name = p_item_name;
    if not found then
        raise exception 'This rank and duration are not available.'
            using errcode = '22023';
    end if;

    select discount_percent into active_discount
    from public.store_promotions
    where id = 1 and enabled and starts_at <= now() and ends_at > now();
    gift_price := case
        when active_discount is not null then
            greatest(1, floor((catalog_price * (100 - active_discount) + 50) / 100.0)::integer)
        else catalog_price
    end;
    if p_expected_price <> gift_price then
        raise exception 'The rank gift price changed. Refresh the current prices and try again.'
            using errcode = '22023';
    end if;
    gift_expires_at := case
        when p_item_name like '% (6 Months)' then now() + interval '6 months'
        when p_item_name like '% (1 Year)' then now() + interval '1 year'
        when p_item_name like '% (1 Year 6 Months)' then now() + interval '18 months'
        when p_item_name like '% (2 Years)' then now() + interval '2 years'
        else null
    end;

    if sender_profile.is_owner then
        insert into public.store_owner_wallets (user_id, balance_gold)
        values (p_sender_id, 5000000)
        on conflict (user_id) do nothing;
        select balance_gold into sender_balance
        from public.store_owner_wallets
        where user_id = p_sender_id
        for update;
    else
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = p_sender_id
        ), 0) into sender_adjustment;
        select coalesce(sum(price_gold), 0)::bigint into sender_spent
        from public.store_purchases
        where user_id = p_sender_id and refunded_at is null;
        sender_balance := p_sender_earned_gold + sender_adjustment - sender_spent;
    end if;

    if sender_balance < gift_price then
        raise exception 'Not enough PurpleCoin for this rank gift.'
            using errcode = 'P0001';
    end if;
    sender_balance_after := sender_balance - gift_price;
    if sender_balance_after < 0 or sender_balance_after > 2147483647 then
        raise exception 'This rank gift would exceed the supported balance range.'
            using errcode = '22023';
    end if;

    if sender_profile.is_owner then
        update public.store_owner_wallets
        set balance_gold = sender_balance_after::integer, updated_at = now()
        where user_id = p_sender_id;
    else
        sender_adjustment_after := sender_adjustment;
        insert into public.store_balance_adjustments (user_id, adjustment_gold)
        values (p_sender_id, sender_adjustment_after)
        on conflict (user_id) do nothing;
    end if;

    insert into public.store_purchases (
        user_id,
        gifted_to,
        item_name,
        price_gold,
        catalog_price_gold,
        discount_percent,
        expires_at
    )
    values (
        p_sender_id,
        p_recipient_id,
        p_item_name,
        gift_price,
        catalog_price,
        coalesce(active_discount, 0),
        gift_expires_at
    )
    returning id into purchase_id;

    insert into public.store_peer_transactions (
        sender_id, recipient_id, transaction_type, amount_gold, item_name, purchase_id
    )
    values (
        p_sender_id, p_recipient_id, 'rank_gift', gift_price, p_item_name, purchase_id
    )
    returning id into transaction_id;

    if not sender_profile.is_owner then
        perform public.save_store_balance_cache(
            p_sender_id, sender_balance_after::integer, p_sender_earned_gold
        );
    end if;

    return jsonb_build_object(
        'transaction_id', transaction_id,
        'purchase_id', purchase_id,
        'sender_balance_gold', sender_balance_after::integer,
        'amount_gold', gift_price,
        'item_name', p_item_name
    );
end;
$$;

drop function if exists public.grant_store_rank(uuid, uuid, text);

create or replace function public.grant_store_rank(
    p_owner_id uuid,
    p_target_user_id uuid,
    p_item_name text,
    p_grant_duration text,
    p_expires_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_is_owner boolean;
    grant_id uuid;
    grant_timestamp timestamptz;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Store ranks must be granted by the store service.'
            using errcode = '42501';
    end if;

    if p_owner_id is null or p_target_user_id is null or p_item_name is null
       or p_item_name not in ('VIP Rank', 'MVP Rank', 'Titan Rank', 'Legend Rank') then
        raise exception 'Choose a valid Community Rank and account.'
            using errcode = '22023';
    end if;
    if p_grant_duration is null
       or length(btrim(p_grant_duration)) not between 1 and 120
       or (
           p_expires_at is null
           and lower(btrim(p_grant_duration)) <> 'lifetime'
       )
       or (
           p_expires_at is not null
           and (
               p_expires_at <= now()
               or lower(btrim(p_grant_duration)) = 'lifetime'
               or p_grant_duration !~ '^[1-9][0-9]* (minutes?|hours?|days?|weeks?|months?|years?)( [1-9][0-9]* (minutes?|hours?|days?|weeks?|months?|years?))*$'
           )
       ) then
        raise exception 'The rank duration is invalid.'
            using errcode = '22023';
    end if;

    select p.is_owner
    into owner_is_owner
    from public.forum_profiles as p
    where p.user_id = p_owner_id
    for update;
    if not found or owner_is_owner is distinct from true then
        raise exception 'Only the owner can grant Community Ranks.'
            using errcode = '42501';
    end if;

    perform 1
    from public.forum_profiles as p
    where p.user_id = p_target_user_id
    for update;
    if not found then
        raise exception 'The target account was not found.'
            using errcode = 'P0002';
    end if;

    if exists (
        select 1
        from public.store_purchases as p
        where p.user_id = p_target_user_id
          and p.item_name = p_item_name
          and p.expires_at is null
          and p.revoked_at is null
    ) then
        raise exception 'This account already has an active %.', p_item_name
            using errcode = '22023';
    end if;

    insert into public.store_purchases (
        user_id,
        item_name,
        price_gold,
        granted_by,
        grant_duration,
        expires_at
    )
    values (
        p_target_user_id,
        p_item_name,
        0,
        p_owner_id,
        lower(btrim(p_grant_duration)),
        p_expires_at
    )
    returning id, purchased_at into grant_id, grant_timestamp;

    return jsonb_build_object(
        'purchaseId', grant_id,
        'userId', p_target_user_id,
        'itemName', p_item_name,
        'grantedAt', grant_timestamp,
        'grantDuration', lower(btrim(p_grant_duration)),
        'expiresAt', p_expires_at
    );
end;
$$;

revoke all on function public.get_store_promotion(boolean)
    from public, anon, authenticated;
grant execute on function public.get_store_promotion(boolean)
    to service_role;

revoke all on function public.save_store_promotion(
    uuid, boolean, text, text, text, text, text, text, integer, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.save_store_promotion(
    uuid, boolean, text, text, text, text, text, text, integer, timestamptz, timestamptz
) to service_role;

revoke all on function public.delete_store_promotion(uuid)
    from public, anon, authenticated;
grant execute on function public.delete_store_promotion(uuid)
    to service_role;

revoke all on function public.get_store_owner_wallet(uuid)
    from public, anon, authenticated;
grant execute on function public.get_store_owner_wallet(uuid)
    to service_role;

revoke all on function public.refill_store_owner_wallet(uuid)
    from public, anon, authenticated;
grant execute on function public.refill_store_owner_wallet(uuid)
    to service_role;

revoke all on function public.save_store_balance_cache(uuid, integer, numeric)
    from public, anon, authenticated;
grant execute on function public.save_store_balance_cache(uuid, integer, numeric)
    to service_role;

revoke all on function public.log_store_balance_command(uuid, uuid, integer)
    from public, anon, authenticated;
grant execute on function public.log_store_balance_command(uuid, uuid, integer)
    to service_role;

revoke all on function public.adjust_store_balance(uuid, uuid, text, integer, numeric)
    from public, anon, authenticated;
grant execute on function public.adjust_store_balance(uuid, uuid, text, integer, numeric)
    to service_role;

revoke all on function public.purchase_store_items(uuid, text[], numeric)
    from public, anon, authenticated;
grant execute on function public.purchase_store_items(uuid, text[], numeric)
    to service_role;

revoke all on function public.adjust_store_key_inventory(uuid, uuid, text, text, integer)
    from public, anon, authenticated;
grant execute on function public.adjust_store_key_inventory(uuid, uuid, text, text, integer)
    to service_role;

revoke all on function public.transfer_store_keys(uuid, uuid, text, integer)
    from public, anon, authenticated;
grant execute on function public.transfer_store_keys(uuid, uuid, text, integer)
    to service_role;

revoke all on function public.open_store_crate(uuid, text, numeric)
    from public, anon, authenticated;
grant execute on function public.open_store_crate(uuid, text, numeric)
    to service_role;

revoke all on function public.transfer_store_balance(uuid, uuid, integer, numeric, numeric)
    from public, anon, authenticated;
grant execute on function public.transfer_store_balance(uuid, uuid, integer, numeric, numeric)
    to service_role;

revoke all on function public.gift_store_rank(uuid, uuid, text, numeric, integer)
    from public, anon, authenticated;
grant execute on function public.gift_store_rank(uuid, uuid, text, numeric, integer)
    to service_role;

revoke all on function public.undo_store_peer_transaction(uuid, uuid, numeric, numeric)
    from public, anon, authenticated;
grant execute on function public.undo_store_peer_transaction(uuid, uuid, numeric, numeric)
    to service_role;

revoke all on function public.grant_store_rank(uuid, uuid, text, text, timestamptz)
    from public, anon, authenticated;
grant execute on function public.grant_store_rank(uuid, uuid, text, text, timestamptz)
    to service_role;

revoke all on function public.revoke_store_rank_purchase(uuid, uuid, uuid, boolean)
    from public, anon, authenticated;
grant execute on function public.revoke_store_rank_purchase(uuid, uuid, uuid, boolean)
    to service_role;

create or replace function public.accrue_store_bank_interest(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    bank_account public.store_bank_accounts%rowtype;
    savings_balance integer;
    credited_interest integer;
    next_interest_at timestamptz;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Bank interest must be processed by the store service.'
            using errcode = '42501';
    end if;
    if p_user_id is null then
        raise exception 'The bank account is invalid.'
            using errcode = '22023';
    end if;

    insert into public.store_bank_accounts (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;
    select *
    into bank_account
    from public.store_bank_accounts
    where user_id = p_user_id
    for update;
    if not found then
        raise exception 'The bank account could not be created.'
            using errcode = 'P0002';
    end if;

    savings_balance := bank_account.savings_balance_gold;
    next_interest_at := bank_account.next_interest_at;
    while next_interest_at <= now() loop
        credited_interest := least(
            2147483647 - savings_balance,
            floor(savings_balance::numeric * 0.04 / 12 + 0.5)::integer
        );
        if credited_interest > 0 then
            savings_balance := savings_balance + credited_interest;
            insert into public.store_bank_transactions (
                user_id, transaction_type, amount_gold, savings_balance_after, created_at
            )
            values (
                p_user_id, 'interest', credited_interest, savings_balance, next_interest_at
            );
        end if;
        next_interest_at := next_interest_at + interval '1 month';
    end loop;

    update public.store_bank_accounts
    set savings_balance_gold = savings_balance,
        next_interest_at = next_interest_at,
        updated_at = now()
    where user_id = p_user_id;

    return jsonb_build_object(
        'savings_balance_gold', savings_balance,
        'next_interest_at', next_interest_at
    );
end;
$$;

create or replace function public.get_store_bank_snapshot(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
    return public.accrue_store_bank_interest(p_user_id);
end;
$$;

create or replace function public.move_store_bank_savings(
    p_user_id uuid,
    p_direction text,
    p_amount integer,
    p_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    account_profile public.forum_profiles%rowtype;
    bank_account public.store_bank_accounts%rowtype;
    balance_adjustment bigint;
    total_spent bigint;
    main_balance numeric;
    main_balance_after numeric;
    savings_balance_after integer;
    adjustment_after bigint;
    transaction_type text;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Savings transfers must be processed by the store service.'
            using errcode = '42501';
    end if;
    if p_user_id is null
       or p_direction is null
       or p_direction not in ('deposit', 'withdraw')
       or p_amount is null or p_amount < 1 or p_amount > 1000000
       or p_earned_gold is null
       or p_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_earned_gold < 0 then
        raise exception 'The savings transfer details are invalid.'
            using errcode = '22023';
    end if;

    select *
    into account_profile
    from public.forum_profiles
    where user_id = p_user_id
    for update;
    if not found then
        raise exception 'The bank account was not found.'
            using errcode = 'P0002';
    end if;

    insert into public.store_bank_accounts (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;
    perform public.accrue_store_bank_interest(p_user_id);
    select *
    into bank_account
    from public.store_bank_accounts
    where user_id = p_user_id
    for update;

    if account_profile.is_owner then
        insert into public.store_owner_wallets (user_id, balance_gold)
        values (p_user_id, 5000000)
        on conflict (user_id) do nothing;
        select balance_gold
        into main_balance
        from public.store_owner_wallets
        where user_id = p_user_id
        for update;
    else
        select coalesce((
            select adjustment_gold
            from public.store_balance_adjustments
            where user_id = p_user_id
        ), 0)
        into balance_adjustment;
        select coalesce(sum(price_gold), 0)::bigint
        into total_spent
        from public.store_purchases
        where user_id = p_user_id and refunded_at is null;
        main_balance := p_earned_gold + balance_adjustment - total_spent;
    end if;

    if p_direction = 'deposit' then
        if main_balance < p_amount then
            raise exception 'Not enough available PurpleCoin for this deposit.'
                using errcode = 'P0001';
        end if;
        if bank_account.savings_balance_gold > 2147483647 - p_amount then
            raise exception 'This deposit would exceed the supported savings balance.'
                using errcode = '22023';
        end if;
        main_balance_after := main_balance - p_amount;
        savings_balance_after := bank_account.savings_balance_gold + p_amount;
        transaction_type := 'deposit';
    else
        if bank_account.savings_balance_gold < p_amount then
            raise exception 'Not enough PurpleCoin in savings for this withdrawal.'
                using errcode = 'P0001';
        end if;
        main_balance_after := main_balance + p_amount;
        if account_profile.is_owner and main_balance_after > 2147483647 then
            raise exception 'This withdrawal would exceed the supported wallet balance.'
                using errcode = '22023';
        end if;
        savings_balance_after := bank_account.savings_balance_gold - p_amount;
        transaction_type := 'withdrawal';
    end if;
    if main_balance_after > 2147483647 then
        raise exception 'This transfer would exceed the supported wallet balance.'
            using errcode = '22023';
    end if;

    if account_profile.is_owner then
        update public.store_owner_wallets
        set balance_gold = main_balance_after::integer, updated_at = now()
        where user_id = p_user_id;
    else
        adjustment_after := balance_adjustment
            + case when p_direction = 'deposit' then -p_amount else p_amount end;
        if adjustment_after not between -2147483648 and 2147483647 then
            raise exception 'This transfer would exceed the supported balance range.'
                using errcode = '22023';
        end if;
        insert into public.store_balance_adjustments (user_id, adjustment_gold)
        values (p_user_id, adjustment_after)
        on conflict (user_id) do update
        set adjustment_gold = excluded.adjustment_gold, updated_at = now();
        perform public.save_store_balance_cache(
            p_user_id,
            greatest(0, main_balance_after)::integer,
            p_earned_gold
        );
    end if;

    update public.store_bank_accounts
    set savings_balance_gold = savings_balance_after,
        next_interest_at = case
            when p_direction = 'deposit' and bank_account.savings_balance_gold = 0
                then now() + interval '1 month'
            else next_interest_at
        end,
        updated_at = now()
    where user_id = p_user_id;
    insert into public.store_bank_transactions (
        user_id, transaction_type, amount_gold, savings_balance_after
    )
    values (p_user_id, transaction_type, p_amount, savings_balance_after);

    return jsonb_build_object(
        'direction', p_direction,
        'amount_gold', p_amount,
        'balance_gold', greatest(0, main_balance_after),
        'savings_balance_gold', savings_balance_after
    );
end;
$$;

create or replace function public.create_store_recurring_transfer(
    p_sender_id uuid,
    p_recipient_id uuid,
    p_amount integer,
    p_frequency text
)
returns public.store_recurring_transfers
language plpgsql
security definer
set search_path = ''
as $$
declare
    created_schedule public.store_recurring_transfers%rowtype;
    first_run_at timestamptz;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Recurring transfers must be created by the store service.'
            using errcode = '42501';
    end if;
    if p_sender_id is null or p_recipient_id is null
       or p_sender_id = p_recipient_id
       or p_amount is null or p_amount < 1 or p_amount > 1000000
       or p_frequency is null
       or p_frequency not in ('daily', 'weekly', 'monthly') then
        raise exception 'The recurring transfer details are invalid.'
            using errcode = '22023';
    end if;
    perform 1
    from public.forum_profiles
    where user_id in (p_sender_id, p_recipient_id)
    order by user_id
    for update;
    if not exists (select 1 from public.forum_profiles where user_id = p_sender_id)
       or not exists (select 1 from public.forum_profiles where user_id = p_recipient_id) then
        raise exception 'A PurpleChess account could not be found.'
            using errcode = 'P0002';
    end if;
    if (
        select count(*)
        from public.store_recurring_transfers
        where sender_id = p_sender_id and active
    ) >= 20 then
        raise exception 'You can have up to 20 active recurring transfers.'
            using errcode = '22023';
    end if;

    first_run_at := now() + case p_frequency
        when 'daily' then interval '1 day'
        when 'weekly' then interval '1 week'
        else interval '1 month'
    end;
    insert into public.store_recurring_transfers (
        sender_id, recipient_id, amount_gold, frequency, next_run_at
    )
    values (p_sender_id, p_recipient_id, p_amount, p_frequency, first_run_at)
    returning * into created_schedule;
    return created_schedule;
end;
$$;

create or replace function public.create_store_recurring_transfer_v2(
    p_sender_id uuid,
    p_recipient_id uuid,
    p_transfer_type text,
    p_amount_gold integer,
    p_key_type text,
    p_key_amount integer,
    p_frequency text
)
returns public.store_recurring_transfers
language plpgsql
security definer
set search_path = ''
as $$
declare
    created_schedule public.store_recurring_transfers%rowtype;
    first_run_at timestamptz;
    sender_key_count integer;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Recurring transfers must be created by the store service.'
            using errcode = '42501';
    end if;
    if p_sender_id is null or p_recipient_id is null
       or p_sender_id = p_recipient_id
       or p_transfer_type is null
       or p_frequency is null
       or p_frequency not in ('daily', 'weekly', 'monthly')
       or not (
           (p_transfer_type = 'purplecoin'
               and p_amount_gold is not null
               and p_amount_gold between 1 and 1000000
               and p_key_type is null
               and p_key_amount is null)
           or (p_transfer_type = 'server_key'
               and p_amount_gold is null
               and p_key_type is not null
               and p_key_type in ('rare', 'epic', 'legend', 'ultimate')
               and p_key_amount is not null
               and p_key_amount between 1 and 1000000)
       ) then
        raise exception 'The recurring transfer details are invalid.'
            using errcode = '22023';
    end if;

    perform 1
    from public.forum_profiles
    where user_id in (p_sender_id, p_recipient_id)
    order by user_id
    for update;
    if not exists (select 1 from public.forum_profiles where user_id = p_sender_id)
       or not exists (select 1 from public.forum_profiles where user_id = p_recipient_id) then
        raise exception 'A PurpleChess account could not be found.'
            using errcode = 'P0002';
    end if;
    if (
        select count(*)
        from public.store_recurring_transfers
        where sender_id = p_sender_id and active
    ) >= 20 then
        raise exception 'You can have up to 20 active recurring transfers.'
            using errcode = '22023';
    end if;

    if p_transfer_type = 'server_key' then
        insert into public.store_key_inventory (user_id, key_type, key_count)
        values (p_sender_id, p_key_type, 0)
        on conflict (user_id, key_type) do nothing;
        select key_count into sender_key_count
        from public.store_key_inventory
        where user_id = p_sender_id and key_type = p_key_type
        for update;
        if sender_key_count < p_key_amount then
            raise exception 'You do not have enough % keys to create this schedule.', p_key_type
                using errcode = 'P0001';
        end if;
    end if;

    first_run_at := now() + case p_frequency
        when 'daily' then interval '1 day'
        when 'weekly' then interval '1 week'
        else interval '1 month'
    end;
    insert into public.store_recurring_transfers (
        sender_id,
        recipient_id,
        amount_gold,
        transfer_type,
        key_type,
        key_amount,
        frequency,
        next_run_at
    )
    values (
        p_sender_id,
        p_recipient_id,
        coalesce(p_amount_gold, 0),
        p_transfer_type,
        p_key_type,
        p_key_amount,
        p_frequency,
        first_run_at
    )
    returning * into created_schedule;
    return created_schedule;
end;
$$;

create or replace function public.cancel_store_recurring_transfer(
    p_user_id uuid,
    p_schedule_id uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
    cancelled_at timestamptz;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Recurring transfers must be cancelled by the store service.'
            using errcode = '42501';
    end if;
    if p_user_id is null or p_schedule_id is null then
        raise exception 'The recurring transfer is invalid.'
            using errcode = '22023';
    end if;

    update public.store_recurring_transfers
    set active = false, updated_at = now()
    where id = p_schedule_id and sender_id = p_user_id and active
    returning updated_at into cancelled_at;
    if not found then
        raise exception 'The active recurring transfer was not found.'
            using errcode = 'P0002';
    end if;
    return cancelled_at;
end;
$$;

create or replace function public.process_store_recurring_transfer(
    p_schedule_id uuid,
    p_sender_earned_gold numeric,
    p_recipient_earned_gold numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    schedule public.store_recurring_transfers%rowtype;
    scheduled_for timestamptz;
    next_run timestamptz;
    transfer_result jsonb;
    peer_transaction_id uuid;
    run_outcome text;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Recurring transfers must be processed by the store service.'
            using errcode = '42501';
    end if;
    if p_schedule_id is null
       or p_sender_earned_gold is null
       or p_sender_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_sender_earned_gold < 0
       or p_recipient_earned_gold is null
       or p_recipient_earned_gold::text in ('NaN', 'Infinity', '-Infinity')
       or p_recipient_earned_gold < 0 then
        raise exception 'The scheduled transfer request is invalid.'
            using errcode = '22023';
    end if;

    select *
    into schedule
    from public.store_recurring_transfers
    where id = p_schedule_id
    for update;
    if not found then
        raise exception 'The recurring transfer was not found.'
            using errcode = 'P0002';
    end if;
    if not schedule.active or schedule.next_run_at > now() then
        return jsonb_build_object('status', 'not_due');
    end if;

    scheduled_for := schedule.next_run_at;
    next_run := scheduled_for + case schedule.frequency
        when 'daily' then interval '1 day'
        when 'weekly' then interval '1 week'
        else interval '1 month'
    end;

    begin
        if schedule.transfer_type = 'server_key' then
            transfer_result := public.transfer_store_keys(
                schedule.sender_id,
                schedule.recipient_id,
                schedule.key_type,
                schedule.key_amount
            );
            run_outcome := 'sent';
        else
            transfer_result := public.transfer_store_balance(
                schedule.sender_id,
                schedule.recipient_id,
                schedule.amount_gold,
                p_sender_earned_gold,
                p_recipient_earned_gold
            );
            peer_transaction_id := (transfer_result ->> 'transaction_id')::uuid;
            run_outcome := 'sent';
        end if;
    exception
        when sqlstate 'P0001' then
            run_outcome := case schedule.transfer_type
                when 'server_key' then 'skipped_insufficient_keys'
                else 'skipped_insufficient_funds'
            end;
    end;

    if run_outcome = 'sent' and schedule.transfer_type = 'purplecoin' then
        update public.store_peer_transactions
        set source = 'scheduled', recurring_transfer_id = schedule.id
        where id = peer_transaction_id;
    end if;

    update public.store_recurring_transfers
    set next_run_at = next_run,
        last_run_at = now(),
        last_status = run_outcome,
        updated_at = now()
    where id = schedule.id;
    insert into public.store_recurring_transfer_runs (
        recurring_transfer_id,
        scheduled_for,
        outcome,
        amount_gold,
        transfer_type,
        key_type,
        key_amount,
        peer_transaction_id
    )
    values (
        schedule.id,
        scheduled_for,
        run_outcome,
        schedule.amount_gold,
        schedule.transfer_type,
        schedule.key_type,
        schedule.key_amount,
        peer_transaction_id
    );

    return jsonb_build_object(
        'status', run_outcome,
        'transfer_type', schedule.transfer_type,
        'key_type', schedule.key_type,
        'key_amount', schedule.key_amount,
        'schedule_id', schedule.id,
        'scheduled_for', scheduled_for,
        'next_run_at', next_run,
        'transaction_id', peer_transaction_id
    );
end;
$$;

revoke all on function public.accrue_store_bank_interest(uuid)
    from public, anon, authenticated;
grant execute on function public.accrue_store_bank_interest(uuid)
    to service_role;

revoke all on function public.get_store_bank_snapshot(uuid)
    from public, anon, authenticated;
grant execute on function public.get_store_bank_snapshot(uuid)
    to service_role;

revoke all on function public.move_store_bank_savings(uuid, text, integer, numeric)
    from public, anon, authenticated;
grant execute on function public.move_store_bank_savings(uuid, text, integer, numeric)
    to service_role;

revoke all on function public.create_store_recurring_transfer(uuid, uuid, integer, text)
    from public, anon, authenticated;
grant execute on function public.create_store_recurring_transfer(uuid, uuid, integer, text)
    to service_role;

revoke all on function public.create_store_recurring_transfer_v2(
    uuid, uuid, text, integer, text, integer, text
) from public, anon, authenticated;
grant execute on function public.create_store_recurring_transfer_v2(
    uuid, uuid, text, integer, text, integer, text
) to service_role;

revoke all on function public.cancel_store_recurring_transfer(uuid, uuid)
    from public, anon, authenticated;
grant execute on function public.cancel_store_recurring_transfer(uuid, uuid)
    to service_role;

revoke all on function public.process_store_recurring_transfer(uuid, numeric, numeric)
    from public, anon, authenticated;
grant execute on function public.process_store_recurring_transfer(uuid, numeric, numeric)
    to service_role;
