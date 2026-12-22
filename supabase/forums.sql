create table if not exists public.forum_profiles (
    user_id uuid primary key references auth.users (id) on delete cascade,
    username text not null check (username ~ '^[A-Za-z0-9_-]{3,25}$'),
    chess_username text,
    avatar_url text,
    is_staff boolean not null default false,
    is_owner boolean not null default false,
    created_at timestamptz not null default now()
);

alter table public.forum_profiles
    add column if not exists is_staff boolean not null default false;
alter table public.forum_profiles
    add column if not exists is_owner boolean not null default false;
alter table public.forum_profiles
    add column if not exists chess_username text;
alter table public.forum_profiles
    add column if not exists avatar_url text;

alter table public.forum_profiles
    drop constraint if exists forum_profiles_username_check;
alter table public.forum_profiles
    add constraint forum_profiles_username_check
    check (username ~ '^[A-Za-z0-9_-]{3,25}$');

create unique index if not exists forum_profiles_username_lower_idx
    on public.forum_profiles (lower(username));
create unique index if not exists forum_profiles_chess_username_lower_idx
    on public.forum_profiles (lower(chess_username))
    where chess_username is not null;

create or replace function public.create_forum_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    requested_username text;
    requested_chess_username text;
    requested_avatar_url text;
begin
    requested_chess_username := btrim(new.raw_user_meta_data ->> 'chess_username');
    if requested_chess_username is null
       or requested_chess_username !~ '^[A-Za-z0-9_-]{3,25}$' then
        raise exception 'A valid Chess.com username is required to create a forum account.';
    end if;

    requested_username := requested_chess_username;
    requested_chess_username := lower(requested_chess_username);
    if exists (
        select 1 from public.forum_profiles p
        where lower(p.username) = lower(requested_username)
    ) then
        raise exception 'A PurpleChess account already uses this Chess.com username.';
    end if;

    requested_avatar_url := new.raw_user_meta_data ->> 'avatar_url';
    if requested_avatar_url is not null
       and requested_avatar_url not like 'https://images.chesscomfiles.com/%' then
        requested_avatar_url := null;
    end if;

    insert into public.forum_profiles (user_id, username, chess_username, avatar_url)
    values (new.id, requested_username, requested_chess_username, requested_avatar_url)
    on conflict (user_id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created_forum_profile on auth.users;
create trigger on_auth_user_created_forum_profile
    after insert on auth.users
    for each row execute function public.create_forum_profile();

with missing_users as (
    select
        u.id,
        coalesce(
            nullif(btrim(u.raw_user_meta_data ->> 'chess_username'), ''),
            u.raw_user_meta_data ->> 'username'
        ) as requested_username,
        case
            when btrim(u.raw_user_meta_data ->> 'chess_username') ~ '^[A-Za-z0-9_-]{3,25}$'
            then lower(btrim(u.raw_user_meta_data ->> 'chess_username'))
        end as requested_chess_username,
        row_number() over (
            partition by lower(coalesce(
                nullif(btrim(u.raw_user_meta_data ->> 'chess_username'), ''),
                u.raw_user_meta_data ->> 'username'
            ))
            order by u.created_at, u.id
        ) as username_rank
    from auth.users u
    left join public.forum_profiles p on p.user_id = u.id
    where p.user_id is null
)
insert into public.forum_profiles (user_id, username, chess_username)
select
    id,
    requested_username,
    requested_chess_username
from missing_users
where requested_username ~ '^[A-Za-z0-9_-]{3,25}$'
  and username_rank = 1
  and not exists (
      select 1 from public.forum_profiles p
      where lower(p.username) = lower(missing_users.requested_username)
         or (
             missing_users.requested_chess_username is not null
             and lower(p.chess_username) = missing_users.requested_chess_username
         )
  );

create table if not exists public.forum_staff (
    user_id uuid primary key references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);

update public.forum_profiles p
set is_staff = exists (
    select 1 from public.forum_staff s where s.user_id = p.user_id
)
where p.is_staff is distinct from exists (
    select 1 from public.forum_staff s where s.user_id = p.user_id
);

create or replace function public.sync_forum_profile_staff_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'INSERT' then
        update public.forum_profiles
        set is_staff = true
        where user_id = new.user_id;
        return new;
    end if;

    update public.forum_profiles
    set is_staff = false
    where user_id = old.user_id;
    return old;
end;
$$;

drop trigger if exists on_forum_staff_membership_changed on public.forum_staff;
create trigger on_forum_staff_membership_changed
    after insert or delete on public.forum_staff
    for each row execute function public.sync_forum_profile_staff_status();

create table if not exists public.forum_boards (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    heading text not null check (heading in ('official_information', 'community', 'support_appeals')),
    name text not null check (length(btrim(name)) between 3 and 60),
    description text not null default 'Community discussion forum.',
    icon text not null check (icon in (
        'forum', 'campaign', 'event_available', 'lightbulb', 'movie', 'live_help',
        'support_agent', 'contact_support', 'bug_report', 'warning', 'code', 'terminal',
        'developer_board', 'data_object', 'integration_instructions', 'security',
        'task_alt', 'rate_review', 'sports_esports', 'build', 'construction', 'gavel',
        'star', 'emoji_events', 'rocket_launch', 'account_tree', 'chat', 'help'
    )),
    private_posts boolean not null default false,
    created_by uuid references public.forum_profiles (user_id) on delete set null,
    created_at timestamptz not null default now()
);

alter table public.forum_boards
    drop constraint if exists forum_boards_icon_check;
alter table public.forum_boards
    add constraint forum_boards_icon_check check (icon in (
        'forum', 'campaign', 'event_available', 'lightbulb', 'movie', 'live_help',
        'support_agent', 'contact_support', 'bug_report', 'warning', 'code', 'terminal',
        'developer_board', 'data_object', 'integration_instructions', 'security',
        'task_alt', 'rate_review', 'sports_esports', 'build', 'construction', 'gavel',
        'star', 'emoji_events', 'rocket_launch', 'account_tree', 'chat', 'help'
    ));

insert into public.forum_boards (slug, heading, name, description, icon, private_posts)
values
    ('news-announcements', 'official_information', 'News & Announcements',
        'Official server updates, changelogs, and important news from the administration team.',
        'campaign', false),
    ('events-giveaways', 'official_information', 'Events & Giveaways',
        'Participate in community events, build battles, and enter official server giveaways.',
        'event_available', false),
    ('general-discussion', 'community', 'General Discussion',
        'Talk about anything related to the network, share your creations, and meet new players.',
        'forum', false),
    ('suggestions', 'community', 'Suggestions',
        'Have a brilliant idea for the server? Post it here and let the community vote on it.',
        'lightbulb', false),
    ('media-showcase', 'community', 'Media Showcase',
        'Share your videos, streams, screenshots, and artwork created on the server.',
        'movie', false),
    ('community-support', 'support_appeals', 'Community Support',
        'Need help with a command or plugin? Ask the community and staff team for assistance here.',
        'live_help', false),
    ('bug-reports', 'support_appeals', 'Bug Reports',
        'Report bugs privately. Only you and authorized staff can view your threads.',
        'bug_report', true),
    ('punishment-appeals', 'support_appeals', 'Punishment Appeals',
        'Submit an appeal privately for the moderation team to review.',
        'gavel', true)
on conflict (slug) do update
set heading = excluded.heading,
    name = excluded.name,
    description = excluded.description,
    icon = excluded.icon,
    private_posts = excluded.private_posts;

create table if not exists public.forum_threads (
    id uuid primary key default gen_random_uuid(),
    category text check (category in ('general', 'suggestions', 'events', 'media', 'support')),
    title text not null check (length(btrim(title)) between 1 and 120),
    subtitle text not null default '' check (length(subtitle) <= 180),
    body text not null check (length(btrim(body)) between 1 and 4000),
    user_id uuid not null default auth.uid()
        references public.forum_profiles (user_id) on delete cascade,
    created_at timestamptz not null default now()
);

alter table public.forum_threads
    add column if not exists subtitle text not null default '' check (length(subtitle) <= 180);
alter table public.forum_threads
    add column if not exists board_id uuid references public.forum_boards (id) on delete cascade;
alter table public.forum_threads alter column category drop not null;

update public.forum_threads t
set board_id = b.id
from public.forum_boards b
where t.board_id is null
  and b.slug = case t.category
      when 'general' then 'general-discussion'
      when 'suggestions' then 'suggestions'
      when 'events' then 'events-giveaways'
      when 'media' then 'media-showcase'
      when 'support' then 'community-support'
  end;

alter table public.forum_threads alter column board_id set not null;
create index if not exists forum_threads_board_created_at_idx
    on public.forum_threads (board_id, created_at desc);

create table if not exists public.forum_comments (
    id uuid primary key default gen_random_uuid(),
    thread_id uuid not null references public.forum_threads (id) on delete cascade,
    body text not null check (length(btrim(body)) between 1 and 2000),
    user_id uuid not null default auth.uid()
        references public.forum_profiles (user_id) on delete cascade,
    created_at timestamptz not null default now()
);

create index if not exists forum_comments_thread_created_at_idx
    on public.forum_comments (thread_id, created_at);

create or replace function public.is_forum_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.forum_staff
        where user_id = auth.uid()
    );
$$;

alter table public.forum_profiles enable row level security;
alter table public.forum_staff enable row level security;
alter table public.forum_boards enable row level security;
alter table public.forum_threads enable row level security;
alter table public.forum_comments enable row level security;

revoke all on public.forum_staff from anon, authenticated;
revoke all on public.forum_profiles from anon, authenticated;
grant select on public.forum_profiles, public.forum_boards, public.forum_threads, public.forum_comments to anon, authenticated;
grant update (chess_username, avatar_url) on public.forum_profiles to authenticated;
grant insert on public.forum_boards, public.forum_threads, public.forum_comments to authenticated;
grant delete on public.forum_boards, public.forum_threads, public.forum_comments to authenticated;
grant execute on function public.is_forum_staff() to anon, authenticated;

drop policy if exists "Forum profiles are readable by everyone" on public.forum_profiles;
create policy "Forum profiles are readable by everyone"
    on public.forum_profiles for select using (true);

drop policy if exists "Members can update their linked Chess profile" on public.forum_profiles;
create policy "Members can update their linked Chess profile"
    on public.forum_profiles for update to authenticated
    using (auth.uid() = user_id)
    with check (
        auth.uid() = user_id
        and chess_username ~ '^[A-Za-z0-9_-]{3,25}$'
        and (avatar_url is null or avatar_url like 'https://images.chesscomfiles.com/%')
    );

drop policy if exists "Forum boards are readable by everyone" on public.forum_boards;
create policy "Forum boards are readable by everyone"
    on public.forum_boards for select using (true);

drop policy if exists "Signed-in members can create public forums" on public.forum_boards;
drop policy if exists "Staff and owner can create public forums" on public.forum_boards;
create policy "Staff and owner can create public forums"
    on public.forum_boards for insert to authenticated
    with check (
        auth.uid() = created_by
        and private_posts = false
        and (
            public.is_forum_staff()
            or exists (
                select 1
                from public.forum_profiles p
                where p.user_id = auth.uid()
                  and p.is_owner = true
            )
        )
    );

drop policy if exists "Staff can delete forums" on public.forum_boards;
create policy "Staff can delete forums"
    on public.forum_boards for delete to authenticated
    using (public.is_forum_staff());

drop policy if exists "Forum threads are readable by everyone" on public.forum_threads;
drop policy if exists "Forum threads are readable when public or authorized" on public.forum_threads;
create policy "Forum threads are readable when public or authorized"
    on public.forum_threads for select
    using (
        user_id = auth.uid()
        or public.is_forum_staff()
        or exists (
            select 1
            from public.forum_boards b
            where b.id = forum_threads.board_id
              and b.private_posts = false
        )
    );

drop policy if exists "Signed-in members can create forum threads" on public.forum_threads;
drop policy if exists "Signed-in members can create threads in forums" on public.forum_threads;
drop policy if exists "Staff and owner can create posts in forums" on public.forum_threads;
drop policy if exists "Signed-in members can create posts in forums" on public.forum_threads;
create policy "Signed-in members can create posts in forums"
    on public.forum_threads for insert to authenticated
    with check (
        auth.uid() = user_id
        and exists (
            select 1 from public.forum_boards b
            where b.id = forum_threads.board_id
        )
    );

drop policy if exists "Staff can delete threads" on public.forum_threads;
create policy "Staff can delete threads"
    on public.forum_threads for delete to authenticated
    using (public.is_forum_staff());

drop policy if exists "Forum comments are readable by everyone" on public.forum_comments;
drop policy if exists "Forum comments are readable when thread is visible" on public.forum_comments;
create policy "Forum comments are readable when thread is visible"
    on public.forum_comments for select
    using (
        exists (
            select 1
            from public.forum_threads t
            join public.forum_boards b on b.id = t.board_id
            where t.id = forum_comments.thread_id
              and (
                  b.private_posts = false
                  or t.user_id = auth.uid()
                  or public.is_forum_staff()
              )
        )
    );

drop policy if exists "Signed-in members can create forum comments" on public.forum_comments;
drop policy if exists "Signed-in members can comment on visible threads" on public.forum_comments;
create policy "Signed-in members can comment on visible threads"
    on public.forum_comments for insert to authenticated
    with check (
        auth.uid() = user_id
        and exists (
            select 1
            from public.forum_threads t
            join public.forum_boards b on b.id = t.board_id
            where t.id = forum_comments.thread_id
              and (
                  b.private_posts = false
                  or t.user_id = auth.uid()
                  or public.is_forum_staff()
              )
        )
    );

drop policy if exists "Staff can delete comments" on public.forum_comments;
create policy "Staff can delete comments"
    on public.forum_comments for delete to authenticated
    using (public.is_forum_staff());

create or replace view public.forum_board_comment_counts
with (security_invoker = true)
as
select b.id as board_id, count(c.id)::bigint as comment_count
from public.forum_boards b
left join public.forum_threads t on t.board_id = b.id
left join public.forum_comments c on c.thread_id = t.id
group by b.id;

create or replace view public.forum_thread_comment_counts
with (security_invoker = true)
as
select t.id as thread_id, count(c.id)::bigint as comment_count
from public.forum_threads t
left join public.forum_comments c on c.thread_id = t.id
group by t.id;

grant select on public.forum_board_comment_counts, public.forum_thread_comment_counts to anon, authenticated;

do $$
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'forum_boards'
        ) then
            execute 'alter publication supabase_realtime add table public.forum_boards';
        end if;
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'forum_threads'
        ) then
            execute 'alter publication supabase_realtime add table public.forum_threads';
        end if;
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'forum_comments'
        ) then
            execute 'alter publication supabase_realtime add table public.forum_comments';
        end if;
    end if;
end;
$$;
