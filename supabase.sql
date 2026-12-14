-- Musique: таблицы, права доступа и приватные бакеты.
-- Скрипт совместим с повторным запуском поверх той же схемы.
begin;

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_notes (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  day date not null,
  body text not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.manual_tracks (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  id text not null,
  day date not null,
  service text not null check (
    service in ('yandex', 'spotify', 'apple', 'youtube', 'deezer', 'soundcloud', 'vk', 'zvuk')
  ),
  service_id text not null,
  url text not null check (url ~* '^https?://'),
  artist text not null check (btrim(artist) <> ''),
  title text not null check (btrim(title) <> ''),
  genre text,
  duration_sec integer check (duration_sec between 10 and 1200),
  bpm integer check (bpm between 30 and 300),
  primary key (user_id, id)
);

create index if not exists manual_tracks_user_day_idx
  on public.manual_tracks (user_id, day);

create table if not exists public.song_choices (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  day date not null,
  track_key text not null check (btrim(track_key) <> ''),
  primary key (user_id, day)
);

-- Запись о дне нужна и тогда, когда Яндекс вернул пустой список.
create table if not exists public.yandex_history_days (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);

create table if not exists public.yandex_plays (
  user_id uuid not null default auth.uid(),
  id text not null,
  day date not null,
  ordinal integer not null check (ordinal >= 0),
  track_id text not null,
  artist text,
  title text,
  genre text,
  duration_sec integer check (duration_sec >= 0),
  context text,
  primary key (user_id, id),
  unique (user_id, day, ordinal),
  foreign key (user_id, day)
    references public.yandex_history_days (user_id, day)
    on delete cascade
);

create table if not exists public.yandex_sync_state (
  user_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  yandex_account_id text,
  last_synced_at timestamptz
);

create table if not exists public.media_items (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  id text not null,
  day date not null,
  kind text not null check (kind in ('photo', 'voice')),
  bucket_id text generated always as (
    case kind when 'photo' then 'musique-photos' else 'musique-voice' end
  ) stored,
  object_path text not null,
  mime_type text not null,
  position integer,
  transcript jsonb not null default '[]'::jsonb
    check (jsonb_typeof(transcript) = 'array'),
  status text not null default 'pending'
    check (status in ('pending', 'ready', 'deleting')),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (bucket_id, object_path),
  check (
    split_part(object_path, '/', 1) = user_id::text
    and split_part(object_path, '/', 2) = to_char(day, 'YYYY-MM-DD')
    and split_part(object_path, '/', 3) <> ''
    and split_part(object_path, '/', 4) = ''
  ),
  check (
    (
      kind = 'photo'
      and mime_type = 'image/jpeg'
      and position is not null
      and position between 0 and 9
      and transcript = '[]'::jsonb
    )
    or (
      kind = 'voice'
      and mime_type like 'audio/%'
      and position is null
    )
  )
);

create index if not exists media_items_user_day_idx
  on public.media_items (user_id, day);

create unique index if not exists media_items_photo_position_idx
  on public.media_items (user_id, day, position)
  where kind = 'photo';

-- Прогресс будущего явного импорта. Схема сама импорт не запускает.
create table if not exists public.import_runs (
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  legacy_profile_id text not null,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'completed', 'failed')),
  progress jsonb not null default '{}'::jsonb
    check (jsonb_typeof(progress) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, legacy_profile_id)
);

create table if not exists public.bpm_cache (
  track_id text primary key,
  bpm integer not null check (bpm >= 0),
  checked_at timestamptz not null default now()
);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'daily_notes', 'manual_tracks', 'song_choices',
    'yandex_history_days', 'yandex_plays', 'yandex_sync_state',
    'media_items', 'import_runs'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'revoke all privileges on table public.%I from public, anon, authenticated', table_name
    );
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated', table_name
    );

    execute format('drop policy if exists select_own on public.%I', table_name);
    execute format('drop policy if exists insert_own on public.%I', table_name);
    execute format('drop policy if exists update_own on public.%I', table_name);
    execute format('drop policy if exists delete_own on public.%I', table_name);

    execute format(
      'create policy select_own on public.%I for select to authenticated
       using ((select auth.uid()) = user_id)', table_name
    );
    execute format(
      'create policy insert_own on public.%I for insert to authenticated
       with check ((select auth.uid()) = user_id)', table_name
    );
    execute format(
      'create policy update_own on public.%I for update to authenticated
       using ((select auth.uid()) = user_id)
       with check ((select auth.uid()) = user_id)', table_name
    );
    execute format(
      'create policy delete_own on public.%I for delete to authenticated
       using ((select auth.uid()) = user_id)', table_name
    );
  end loop;
end;
$$;

-- Общий справочник. Значение 0 означает «не найдено».
alter table public.bpm_cache enable row level security;
revoke all privileges on table public.bpm_cache from public, anon, authenticated;
grant select on table public.bpm_cache to authenticated;
grant select, insert, update, delete on table public.bpm_cache to service_role;

drop policy if exists bpm_cache_read on public.bpm_cache;
create policy bpm_cache_read
  on public.bpm_cache for select to authenticated
  using (true);

insert into storage.buckets (id, name, public)
values ('musique-photos', 'musique-photos', false), ('musique-voice', 'musique-voice', false)
on conflict (id) do update set public = false;

drop policy if exists musique_storage_owner_required on storage.objects;
drop policy if exists musique_storage_select_own on storage.objects;
drop policy if exists musique_storage_insert_own on storage.objects;
drop policy if exists musique_storage_update_own on storage.objects;
drop policy if exists musique_storage_delete_own on storage.objects;

-- Проверка первого сегмента пути действует и при наличии более широких
-- разрешающих политик Storage. Политики других бакетов сохраняют действие.
create policy musique_storage_owner_required
  on storage.objects as restrictive for all to public
  using (
    coalesce(bucket_id not in ('musique-photos', 'musique-voice'), true)
    or (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    coalesce(bucket_id not in ('musique-photos', 'musique-voice'), true)
    or (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy musique_storage_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id in ('musique-photos', 'musique-voice')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy musique_storage_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('musique-photos', 'musique-voice')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy musique_storage_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id in ('musique-photos', 'musique-voice')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('musique-photos', 'musique-voice')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy musique_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('musique-photos', 'musique-voice')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Обновление всех полученных дней выполняется атомарно с отметкой синхронизации.
create or replace function public.replace_yandex_history(p_user_id uuid, p_days jsonb, p_account_id text)
returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare
  v_day jsonb;
  v_date date;
  v_time timestamptz;
begin
  if auth.uid() is distinct from p_user_id or p_user_id is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if jsonb_typeof(p_days) is distinct from 'array' then
    raise exception 'Expected a history array' using errcode = '22023';
  end if;

  -- Блокировка строки сериализует синхронизацию этого пользователя.
  insert into public.yandex_sync_state(user_id, yandex_account_id, last_synced_at)
    values (p_user_id, p_account_id, now())
  on conflict (user_id) do update
    set yandex_account_id = excluded.yandex_account_id, last_synced_at = clock_timestamp()
  returning last_synced_at into v_time;

  for v_day in select value from jsonb_array_elements(p_days) loop
    v_date := (v_day->>'day')::date;
    insert into public.yandex_history_days(user_id, day) values (p_user_id, v_date)
      on conflict do nothing;
    delete from public.yandex_plays where user_id = p_user_id and day = v_date;

    insert into public.yandex_plays(
      user_id, day, ordinal, id, track_id, artist, title, genre, duration_sec, context
    )
    select p_user_id, v_date, (n - 1)::integer, v_date::text || '-' || (n - 1)::text,
      play->>'track_id', play->>'artist', play->>'title', play->>'genre',
      (play->>'duration_sec')::integer, play->>'context'
    from jsonb_array_elements(v_day->'plays') with ordinality as rows(play, n);
  end loop;
  return v_time;
end
$$;

create or replace function public.remove_manual_track(p_user_id uuid, p_id text)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_track public.manual_tracks;
  v_key text;
begin
  if auth.uid() is distinct from p_user_id or p_user_id is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  delete from public.manual_tracks where user_id = p_user_id and id = p_id returning * into v_track;
  if not found then return; end if;
  v_key := case v_track.service when 'yandex' then 'ya' else v_track.service end || ':' || v_track.service_id;
  delete from public.song_choices
  where user_id = p_user_id and day = v_track.day and track_key = v_key
    and not exists (
      select 1 from public.manual_tracks t where t.user_id = p_user_id and t.day = v_track.day
        and t.service = v_track.service and t.service_id = v_track.service_id
    )
    and not exists (
      select 1 from public.yandex_plays p where p.user_id = p_user_id and p.day = v_track.day
        and v_track.service = 'yandex' and p.track_id = v_track.service_id and p.title is not null
    );
end
$$;

revoke all on function public.replace_yandex_history(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.remove_manual_track(uuid, text) from public, anon, authenticated;
grant execute on function public.replace_yandex_history(uuid, jsonb, text) to authenticated;
grant execute on function public.remove_manual_track(uuid, text) to authenticated;

commit;
