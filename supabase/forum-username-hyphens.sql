alter table public.forum_profiles
    drop constraint if exists forum_profiles_username_check;
alter table public.forum_profiles
    add constraint forum_profiles_username_check
    check (username ~ '^[A-Za-z0-9_-]{3,25}$');

update public.forum_profiles as profile
set username = profile.chess_username
where profile.username ~ '^PC_[0-9a-f]{16,17}$'
  and profile.chess_username ~ '^[A-Za-z0-9_-]{3,25}$'
  and not exists (
      select 1
      from public.forum_profiles as other_profile
      where other_profile.user_id <> profile.user_id
        and lower(other_profile.username) = lower(profile.chess_username)
  );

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
