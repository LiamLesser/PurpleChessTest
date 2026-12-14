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
    ('VIP Rank', 1000),
    ('MVP Rank', 2400),
    ('Titan Rank', 5200),
    ('Legend Rank', 10500)
on conflict (item_name) do update
set price_gold = excluded.price_gold,
    updated_at = now();

delete from public.store_catalog
where item_name not in ('VIP Rank', 'MVP Rank', 'Titan Rank', 'Legend Rank');

create table if not exists public.store_purchases (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    item_name text not null,
    price_gold integer not null check (price_gold >= 0),
    purchased_at timestamptz not null default now()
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

create table if not exists public.store_owner_wallets (
    user_id uuid primary key references auth.users (id) on delete cascade,
    balance_gold integer not null default 5000000 check (balance_gold between 0 and 5000000),
    updated_at timestamptz not null default now()
);

create table if not exists public.store_balance_adjustments (
    user_id uuid primary key references auth.users (id) on delete cascade,
    adjustment_gold integer not null default 0,
    updated_at timestamptz not null default now()
);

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
alter table public.store_promotions enable row level security;

revoke all on public.store_catalog from anon, authenticated;
revoke all on public.store_purchases from anon, authenticated;
revoke all on public.store_owner_wallets from public, anon, authenticated;
revoke all on public.store_balance_adjustments from public, anon, authenticated;
revoke all on public.store_promotions from public, anon, authenticated;
grant select on public.store_purchases to authenticated;
grant select on public.forum_profiles to service_role;
grant select on public.store_purchases to service_role;
grant select on public.store_catalog to service_role;
grant select on public.store_owner_wallets, public.store_balance_adjustments to service_role;

drop policy if exists "Users can read their own store purchases" on public.store_purchases;
create policy "Users can read their own store purchases"
    on public.store_purchases for select to authenticated
    using (auth.uid() = user_id);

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
    current_adjustment integer;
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
    where p.user_id = p_target_user_id;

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

    return updated_balance::integer;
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
    balance_adjustment integer;
    created_purchases jsonb;
    account_is_owner boolean;
    active_discount integer;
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

    select p.is_owner
    into account_is_owner
    from public.forum_profiles as p
    where p.user_id = p_user_id
    for update;

    if not found then
        raise exception 'No linked account profile was found.'
            using errcode = 'P0002';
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
    where user_id = p_user_id;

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
        insert into public.store_purchases (user_id, item_name, price_gold)
        select p_user_id, requested.item_name,
            case
                when active_discount is not null then
                    greatest(1, floor((catalog.price_gold * (100 - active_discount) + 50) / 100.0)::integer)
                else catalog.price_gold
            end
        from requested
        join public.store_catalog as catalog using (item_name)
        order by requested.ordinality
        returning id, item_name, price_gold, purchased_at
    )
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'item_name', item_name,
                'price_gold', price_gold,
                'purchased_at', purchased_at
            )
            order by purchased_at, id
        ),
        '[]'::jsonb
    )
    into created_purchases
    from created;

    if account_is_owner then
        update public.store_owner_wallets
        set balance_gold = owner_balance - total_cost,
            updated_at = now()
        where user_id = p_user_id;
    end if;

    return jsonb_build_object(
        'purchases', created_purchases,
        'spent_gold', spent_gold + total_cost,
        'balance_gold', (new_balance - total_cost)::integer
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

revoke all on function public.adjust_store_balance(uuid, uuid, text, integer, numeric)
    from public, anon, authenticated;
grant execute on function public.adjust_store_balance(uuid, uuid, text, integer, numeric)
    to service_role;

revoke all on function public.purchase_store_items(uuid, text[], numeric)
    from public, anon, authenticated;
grant execute on function public.purchase_store_items(uuid, text[], numeric)
    to service_role;
