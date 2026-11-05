-- =====================================================================
-- CODM Hub — Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to re-run: objects are created only if missing and policies
-- are dropped and recreated.
-- =====================================================================

-- ---------- Roles ----------------------------------------------------
do $$ begin
  create type public.app_role as enum ('user', 'dev', 'admin');
exception when duplicate_object then null; end $$;

-- ---------- Profiles (one per signed-up user) ------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  ign         text check (char_length(ign) <= 24),
  codm_uid    text check (codm_uid ~ '^[0-9]{0,24}$'),
  rank        text check (char_length(rank) <= 20),
  region      text check (char_length(region) <= 30),
  main_mode   text check (char_length(main_mode) <= 20),
  main_weapon text check (char_length(main_weapon) <= 30),
  clan_tag    text check (char_length(clan_tag) <= 8),
  bio         text check (char_length(bio) <= 280),
  role        public.app_role not null default 'user',
  banned      boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

-- Social handles (handle only, never a URL, so nobody can plant a link to somewhere else)
alter table public.profiles add column if not exists tiktok    text check (tiktok    ~ '^[A-Za-z0-9._]{2,24}$');
alter table public.profiles add column if not exists instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$');
alter table public.profiles add column if not exists youtube   text check (youtube   ~ '^[A-Za-z0-9._-]{3,30}$');
alter table public.profiles add column if not exists twitch    text check (twitch    ~ '^[A-Za-z0-9_]{4,25}$');
alter table public.profiles add column if not exists x_handle  text check (x_handle  ~ '^[A-Za-z0-9_]{1,15}$');
alter table public.profiles add column if not exists discord   text check (discord   ~ '^[a-z0-9._]{2,32}$');
-- Team page: set by admins only (see guard_profile)
alter table public.profiles add column if not exists staff_title text check (char_length(staff_title) <= 40);
alter table public.profiles add column if not exists team_order  int not null default 100 check (team_order between 0 and 1000);

-- ---------- Helper functions (used by policies) ----------------------
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not banned);
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('dev', 'admin') and not banned);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not banned);
$$;

-- New sign-up → profile row (username comes from the sign-up form)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wanted text := coalesce(nullif(regexp_replace(new.raw_user_meta_data ->> 'username', '[^A-Za-z0-9_]', '', 'g'), ''), 'player');
  candidate text;
begin
  candidate := left(wanted, 20);
  if char_length(candidate) < 3 then candidate := candidate || '_' || substr(replace(new.id::text, '-', ''), 1, 4); end if;
  if exists (select 1 from public.profiles where lower(username) = lower(candidate)) then
    candidate := left(wanted, 15) || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;
  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins can change role / ban status. Nobody can change an id.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.banned := old.banned;
    new.staff_title := old.staff_title;
    new.team_order := old.team_order;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

-- ---------- Site settings (single row) -------------------------------
create table if not exists public.site_settings (
  id           int primary key default 1 check (id = 1),
  name         text not null default 'CODM Hub' check (char_length(name) between 1 and 40),
  tagline      text not null default 'Loadouts, clans, scrims and highlights from our squad.' check (char_length(tagline) <= 200),
  discord_url  text check (discord_url is null or discord_url ~ '^https://'),
  announcement text check (char_length(announcement) <= 200),
  updated_at   timestamptz not null default now()
);
alter table public.site_settings add column if not exists show_players boolean not null default false;
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- ---------- Weapons (managed by staff, used everywhere) --------------
create table if not exists public.weapons (
  id         serial primary key,
  name       text not null unique check (char_length(name) between 1 and 40),
  category   text not null check (category in ('Assault rifle','SMG','Sniper','Marksman','LMG','Shotgun','Pistol','Launcher','Melee')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Loadouts (Gunsmith screenshots) --------------------------
create table if not exists public.loadouts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  weapon_id       int not null references public.weapons (id),
  title           text not null check (char_length(title) between 2 and 60),
  mode            text not null check (mode in ('Multiplayer','Battle Royale','Both')),
  playstyle       text not null check (playstyle in ('Aggressive','All-round','Long range','Support','Objective')),
  notes           text check (char_length(notes) <= 600),
  screenshot_path text not null check (char_length(screenshot_path) <= 300),
  vote_count      int not null default 0,
  created_at      timestamptz not null default now()
);
create index if not exists loadouts_created on public.loadouts (created_at desc);
create index if not exists loadouts_votes on public.loadouts (vote_count desc);

create table if not exists public.loadout_votes (
  loadout_id uuid not null references public.loadouts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (loadout_id, user_id)
);

-- ---------- Loadout codes (library for the random generator) ---------
create table if not exists public.loadout_codes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  weapon_id   int not null references public.weapons (id),
  code        text not null check (char_length(code) between 6 and 60 and code ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]*-[A-Za-z0-9]{4,}$'),
  mode        text not null default 'Multiplayer' check (mode in ('Multiplayer','Battle Royale','Both')),
  note        text check (char_length(note) <= 160),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  report_count int not null default 0,
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create unique index if not exists loadout_codes_code_upper on public.loadout_codes (upper(code));
create index if not exists loadout_codes_status on public.loadout_codes (status);

create table if not exists public.code_reports (
  code_id    uuid not null references public.loadout_codes (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason     text check (char_length(reason) <= 160),
  created_at timestamptz not null default now(),
  primary key (code_id, user_id)
);

-- ---------- Tier list (single row) -----------------------------------
create table if not exists public.tier_list (
  id         int primary key default 1 check (id = 1),
  season     text check (char_length(season) <= 60),
  tier_s     text[] not null default '{}',
  tier_a     text[] not null default '{}',
  tier_b     text[] not null default '{}',
  tier_c     text[] not null default '{}',
  tier_d     text[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.tier_list (id) values (1) on conflict (id) do nothing;

-- ---------- Clans ----------------------------------------------------
create table if not exists public.clans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 40),
  tag        text check (char_length(tag) <= 8),
  region     text not null check (char_length(region) <= 30),
  min_rank   text not null check (char_length(min_rank) <= 20),
  focus      text not null check (char_length(focus) <= 30),
  languages  text check (char_length(languages) <= 60),
  contact    text not null check (char_length(contact) between 2 and 80),
  about      text check (char_length(about) <= 500),
  recruiting boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- LFG posts (expire after 24h) -----------------------------
create table if not exists public.lfg_posts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  mode       text not null check (char_length(mode) <= 30),
  rank       text not null check (char_length(rank) <= 20),
  need       int not null check (need between 1 and 4),
  region     text not null check (char_length(region) <= 30),
  play_time  text check (char_length(play_time) <= 60),
  contact    text not null check (char_length(contact) between 2 and 80),
  note       text check (char_length(note) <= 160),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists lfg_expires on public.lfg_posts (expires_at desc);

-- ---------- Clips ----------------------------------------------------
create table if not exists public.clips (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 80),
  url        text check (url is null or (url ~ '^https?://' and char_length(url) <= 500)),
  video_path text check (char_length(video_path) <= 300),
  weapon     text check (char_length(weapon) <= 40),
  mode       text not null default 'Multiplayer' check (mode in ('Multiplayer','Battle Royale')),
  vote_count int not null default 0,
  created_at timestamptz not null default now(),
  check (url is not null or video_path is not null)
);
create index if not exists clips_created on public.clips (created_at desc);
alter table public.clips add column if not exists duration_s numeric check (duration_s is null or (duration_s > 0 and duration_s <= 31));
alter table public.clips drop constraint if exists clips_url_https;
alter table public.clips add constraint clips_url_https check (url is null or url ~ '^https://') not valid;
-- Clips are TikTok links now (no uploads, to save storage) and disappear after 7 days
alter table public.clips add column if not exists expires_at timestamptz not null default (now() + interval '7 days');
create index if not exists clips_expires on public.clips (expires_at);
alter table public.clips drop constraint if exists clips_tiktok_only;
alter table public.clips add constraint clips_tiktok_only check (
  video_path is null and (
    url ~ '^https://((www|m)\.)?tiktok\.com/@[A-Za-z0-9._]{2,24}/video/[0-9]{6,25}([/?#].*)?$'
    or url ~ '^https://(vm|vt)\.tiktok\.com/[A-Za-z0-9]{5,20}/?$'
  ) and char_length(url) <= 300
) not valid;

create table if not exists public.clip_votes (
  clip_id    uuid not null references public.clips (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (clip_id, user_id)
);

-- ---------- Tournaments ----------------------------------------------
create table if not exists public.tournaments (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 80),
  mode       text check (char_length(mode) <= 60),
  starts_at  timestamptz,
  slots      int not null default 16 check (slots between 2 and 256),
  prize      text check (char_length(prize) <= 80),
  rules      text check (char_length(rules) <= 3000),
  status     text not null default 'open' check (status in ('open','closed','finished')),
  winner     text check (char_length(winner) <= 40),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.tournaments add column if not exists host_id uuid references public.profiles (id) on delete set null;
alter table public.tournaments add column if not exists live_on_tiktok boolean not null default false;

create table if not exists public.tournament_entries (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  team_name     text not null check (char_length(team_name) between 2 and 30),
  created_at    timestamptz not null default now(),
  unique (tournament_id, user_id)
);
create unique index if not exists entries_team_unique on public.tournament_entries (tournament_id, lower(team_name));

-- ---------- Polls ----------------------------------------------------
create table if not exists public.polls (
  id         uuid primary key default gen_random_uuid(),
  question   text not null check (char_length(question) between 3 and 140),
  options    text[] not null check (array_length(options, 1) between 2 and 8),
  active     boolean not null default true,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.poll_votes (
  poll_id      uuid not null references public.polls (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  option_index int not null check (option_index >= 0),
  created_at   timestamptz not null default now(),
  primary key (poll_id, user_id)
);

-- ---------- DMZ: Recon board (trades, show-offs, squad-ups) ----------
create table if not exists public.dmz_posts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind            text not null check (kind in ('Trade','Show off','Squad up')),
  title           text not null check (char_length(title) between 2 and 60),
  offering        text check (char_length(offering) <= 120),
  wanted          text check (char_length(wanted) <= 120),
  details         text check (char_length(details) <= 600),
  contact         text check (char_length(contact) <= 80),
  screenshot_path text not null check (char_length(screenshot_path) <= 300),
  resolved        boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists dmz_posts_created on public.dmz_posts (created_at desc);

-- ---------- Text posts (community board) -----------------------------
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category      text not null check (category in ('Discussion','Question','Guide','News','Off-topic')),
  title         text not null check (char_length(title) between 3 and 120),
  body          text not null check (char_length(body) between 1 and 5000),
  vote_count    int not null default 0,
  comment_count int not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists posts_created on public.posts (created_at desc);
create index if not exists posts_votes on public.posts (vote_count desc);

create table if not exists public.post_votes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post on public.post_comments (post_id, created_at);

-- ---------- Gunsmith data (attachment names in in-game order) ----------
-- One row per weapon, or one per class as a fallback. `slots` holds 9 lists, one per Gunsmith
-- slot, each listing that slot's attachments in the order the game shows them (A, B, C...).
create table if not exists public.gunsmith_data (
  id         serial primary key,
  weapon_id  int unique references public.weapons (id) on delete cascade,
  category   text unique check (category in ('Assault rifle','SMG','Sniper','Marksman','LMG','Shotgun','Pistol')),
  slots      jsonb not null default '[]'::jsonb check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) <= 9 and pg_column_size(slots) <= 20000),
  updated_at timestamptz not null default now(),
  check ((weapon_id is null) <> (category is null))
);
-- How many options (letters) each slot 1-9 has: [6, 5, 0, ...] means slot 1 = A-F, slot 2 = A-E, slot 3 doesn't exist
alter table public.gunsmith_data add column if not exists counts jsonb
  check (counts is null or (jsonb_typeof(counts) = 'array' and jsonb_array_length(counts) = 9));

-- ---------- Editable site text (admin "Site content" page) ----------
create table if not exists public.site_content (
  key        text primary key check (key ~ '^[a-z0-9_.]{1,60}$'),
  value      jsonb not null check (pg_column_size(value) <= 20000),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Integrity triggers
-- =====================================================================

-- A stored file path must sit in the caller's own upload folder: "<user id>/<file>".
create or replace function public.own_media_path(path text) returns boolean
language sql stable as $$
  select path is not null
     and path like auth.uid()::text || '/%'
     and position('..' in path) = 0
     and path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$';
$$;

-- Owner, timestamps and counters can never be changed by a normal write.
-- pg_trigger_depth() = 1 means "called directly by a user", not by a counter trigger.
create or replace function public.guard_owned_row() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if pg_trigger_depth() = 1 and auth.uid() is not null then
      new.user_id := auth.uid();
      new.created_at := now();
      if tg_table_name in ('loadouts', 'clips', 'posts') then new.vote_count := 0; end if;
      if tg_table_name = 'posts' then new.comment_count := 0; end if;
      if tg_table_name = 'loadout_codes' then
        new.report_count := 0;
        new.reviewed_by := null;
        if not public.is_staff() then new.status := 'pending'; end if;
      end if;
      if tg_table_name = 'lfg_posts' then new.expires_at := now() + interval '24 hours'; end if;
      if tg_table_name = 'clips' then new.expires_at := now() + interval '7 days'; end if;
      if tg_table_name in ('loadouts', 'dmz_posts') and not public.own_media_path(new.screenshot_path) then
        raise exception 'Invalid upload.';
      end if;
      if tg_table_name = 'clips' and new.video_path is not null and not public.own_media_path(new.video_path) then
        raise exception 'Invalid upload.';
      end if;
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    if pg_trigger_depth() = 1 then
      if tg_table_name in ('loadouts', 'clips', 'posts') then new.vote_count := old.vote_count; end if;
      if tg_table_name = 'posts' then new.comment_count := old.comment_count; end if;
      if tg_table_name = 'loadout_codes' then
        if not (new.report_count = 0 and public.is_staff()) then new.report_count := old.report_count; end if;
      end if;
      if tg_table_name = 'lfg_posts' then new.expires_at := old.expires_at; end if;
      if tg_table_name in ('loadouts', 'dmz_posts') then new.screenshot_path := old.screenshot_path; end if;
      if tg_table_name = 'clips' then new.video_path := old.video_path; new.expires_at := old.expires_at; end if;
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['loadouts','loadout_codes','clans','lfg_posts','clips','tournament_entries','dmz_posts','posts','post_comments'] loop
    execute format('drop trigger if exists guard_owned_row on public.%I', t);
    execute format('create trigger guard_owned_row before insert or update on public.%I for each row execute function public.guard_owned_row()', t);
  end loop;
end $$;

-- Votes → counters
create or replace function public.bump_vote_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'loadout_votes' then
    update public.loadouts set vote_count = (select count(*) from public.loadout_votes where loadout_id = coalesce(new.loadout_id, old.loadout_id))
      where id = coalesce(new.loadout_id, old.loadout_id);
  elsif tg_table_name = 'clip_votes' then
    update public.clips set vote_count = (select count(*) from public.clip_votes where clip_id = coalesce(new.clip_id, old.clip_id))
      where id = coalesce(new.clip_id, old.clip_id);
  elsif tg_table_name = 'post_votes' then
    update public.posts set vote_count = (select count(*) from public.post_votes where post_id = coalesce(new.post_id, old.post_id))
      where id = coalesce(new.post_id, old.post_id);
  end if;
  return null;
end $$;

drop trigger if exists bump_vote_count on public.post_votes;
create trigger bump_vote_count after insert or delete on public.post_votes
  for each row execute function public.bump_vote_count();

-- Comments -> counter
create or replace function public.bump_comment_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.posts set comment_count = (select count(*) from public.post_comments where post_id = coalesce(new.post_id, old.post_id))
    where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;

drop trigger if exists bump_comment_count on public.post_comments;
create trigger bump_comment_count after insert or delete on public.post_comments
  for each row execute function public.bump_comment_count();

drop trigger if exists bump_vote_count on public.loadout_votes;
create trigger bump_vote_count after insert or delete on public.loadout_votes
  for each row execute function public.bump_vote_count();
drop trigger if exists bump_vote_count on public.clip_votes;
create trigger bump_vote_count after insert or delete on public.clip_votes
  for each row execute function public.bump_vote_count();

-- Code reports → counter; 3 reports send an approved code back to review
create or replace function public.on_code_report() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from public.code_reports where code_id = new.code_id;
  update public.loadout_codes
     set report_count = n,
         status = case when n >= 3 and status = 'approved' then 'pending' else status end
   where id = new.code_id;
  return null;
end $$;

drop trigger if exists on_code_report on public.code_reports;
create trigger on_code_report after insert on public.code_reports
  for each row execute function public.on_code_report();

-- Staff review stamp
create or replace function public.stamp_code_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() = 1 and new.report_count = 0 and old.report_count > 0 then
    delete from public.code_reports where code_id = new.id;
  end if;
  if new.status is distinct from old.status and pg_trigger_depth() = 1 then
    new.reviewed_by := auth.uid();
    if new.status = 'approved' then
      delete from public.code_reports where code_id = new.id;
      new.report_count := 0;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists stamp_code_review on public.loadout_codes;
create trigger stamp_code_review before update on public.loadout_codes
  for each row execute function public.stamp_code_review();

-- LFG spam limit: 3 live posts per person
create or replace function public.limit_lfg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.lfg_posts where user_id = new.user_id and expires_at > now()) >= 3 then
    raise exception 'You already have 3 active LFG posts. Delete one first.';
  end if;
  return new;
end $$;

drop trigger if exists limit_lfg on public.lfg_posts;
create trigger limit_lfg before insert on public.lfg_posts
  for each row execute function public.limit_lfg();

-- Anti-spam: at most N new rows per person per time window (staff are exempt).
-- Used as: execute function public.rate_limit('<max rows>', '<window>')
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  n int;
  max_n int := tg_argv[0]::int;
  win interval := tg_argv[1]::interval;
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  execute format('select count(*) from public.%I where user_id = $1 and created_at > now() - $2', tg_table_name)
    into n using auth.uid(), win;
  if n >= max_n then
    raise exception 'Slow down! You have posted a lot recently. Try again in a little while.';
  end if;
  return new;
end $$;

do $$
declare r record;
begin
  for r in select * from (values
    ('posts', '5', '10 minutes'), ('post_comments', '15', '5 minutes'), ('loadouts', '10', '1 hour'),
    ('clips', '6', '1 hour'), ('clans', '3', '1 day'), ('loadout_codes', '20', '1 hour'),
    ('code_reports', '30', '1 hour'), ('dmz_posts', '5', '1 hour'), ('tournament_entries', '10', '1 hour')
  ) as t(tbl, max_n, win) loop
    execute format('drop trigger if exists rate_limit on public.%I', r.tbl);
    execute format('create trigger rate_limit before insert on public.%I for each row execute function public.rate_limit(%L, %L)', r.tbl, r.max_n, r.win);
  end loop;
end $$;

-- Deletes clips older than 7 days. Safe for anyone to call (it only removes expired rows);
-- /api/keepalive runs it every day.
create or replace function public.purge_expired_clips() returns int
language sql security definer set search_path = public as $$
  with gone as (delete from public.clips where expires_at < now() returning 1)
  select count(*)::int from gone;
$$;
revoke all on function public.purge_expired_clips() from public;
grant execute on function public.purge_expired_clips() to anon, authenticated;

-- Tournament hosts must be staff; going live on TikTok needs a host
create or replace function public.check_tournament_host() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.host_id is not null and not exists (select 1 from public.profiles where id = new.host_id and role in ('dev', 'admin') and not banned) then
    raise exception 'The host must be an admin or dev.';
  end if;
  if new.live_on_tiktok and new.host_id is null then
    raise exception 'Pick a host for the TikTok live.';
  end if;
  return new;
end $$;

drop trigger if exists check_tournament_host on public.tournaments;
create trigger check_tournament_host before insert or update on public.tournaments
  for each row execute function public.check_tournament_host();

-- Tournament sign-ups: only while open, not started, not full
create or replace function public.check_entry() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = new.tournament_id;
  if t.status <> 'open' then raise exception 'Registration for this tournament is closed.'; end if;
  if t.starts_at is not null and t.starts_at <= now() then raise exception 'This tournament has already started.'; end if;
  if (select count(*) from public.tournament_entries where tournament_id = t.id) >= t.slots then
    raise exception 'This tournament is full.';
  end if;
  return new;
end $$;

drop trigger if exists check_entry on public.tournament_entries;
create trigger check_entry before insert on public.tournament_entries
  for each row execute function public.check_entry();

-- Poll votes: poll must be active and option must exist
create or replace function public.check_poll_vote() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.polls;
begin
  select * into p from public.polls where id = new.poll_id;
  if not p.active then raise exception 'This poll is closed.'; end if;
  if new.option_index >= array_length(p.options, 1) then raise exception 'Invalid option.'; end if;
  new.user_id := coalesce(auth.uid(), new.user_id);
  return new;
end $$;

drop trigger if exists check_poll_vote on public.poll_votes;
create trigger check_poll_vote before insert or update on public.poll_votes
  for each row execute function public.check_poll_vote();

-- Admin: list users with email + last sign-in
create or replace function public.admin_list_users()
returns table (id uuid, email text, last_sign_in_at timestamptz, email_confirmed_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select u.id, u.email::text, u.last_sign_in_at, u.email_confirmed_at from auth.users u;
end $$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- =====================================================================
-- Row Level Security
-- Everyone (even logged out) can read community content.
-- Signed-in, non-banned users write their own rows.
-- Devs and admins moderate everything; only admins manage people & settings.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['profiles','site_settings','weapons','loadouts','loadout_votes','loadout_codes','code_reports',
                           'tier_list','clans','lfg_posts','clips','clip_votes','tournaments','tournament_entries','polls','poll_votes','dmz_posts','posts','post_votes','post_comments','gunsmith_data','site_content'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- drop old policies so this file can be re-run
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles
create policy "profiles read"   on public.profiles for select using (true);
create policy "profiles update" on public.profiles for update using ((id = auth.uid() and public.is_active()) or public.is_admin()) with check ((id = auth.uid() and public.is_active()) or public.is_admin());

-- gunsmith data: staff; site content: admins
create policy "gunsmith read"   on public.gunsmith_data for select using (true);
create policy "gunsmith insert" on public.gunsmith_data for insert with check (public.is_staff());
create policy "gunsmith update" on public.gunsmith_data for update using (public.is_staff()) with check (public.is_staff());
create policy "gunsmith delete" on public.gunsmith_data for delete using (public.is_staff());
create policy "content read"    on public.site_content for select using (true);
create policy "content insert"  on public.site_content for insert with check (public.is_admin());
create policy "content update"  on public.site_content for update using (public.is_admin()) with check (public.is_admin());
create policy "content delete"  on public.site_content for delete using (public.is_admin());

-- site settings / tier list / weapons
create policy "settings read"   on public.site_settings for select using (true);
create policy "settings write"  on public.site_settings for update using (public.is_admin()) with check (public.is_admin());
create policy "tier read"       on public.tier_list for select using (true);
create policy "tier write"      on public.tier_list for update using (public.is_staff()) with check (public.is_staff());
create policy "weapons read"    on public.weapons for select using (true);
create policy "weapons insert"  on public.weapons for insert with check (public.is_staff());
create policy "weapons update"  on public.weapons for update using (public.is_staff()) with check (public.is_staff());
create policy "weapons delete"  on public.weapons for delete using (public.is_staff());

-- owned community tables: read all, insert own, update own (or staff), delete own (or staff)
do $$
declare t text;
begin
  foreach t in array array['loadouts','clans','lfg_posts','clips','dmz_posts','posts','post_comments'] loop
    execute format('create policy "%1$s read" on public.%1$I for select using (true)', t);
    execute format('create policy "%1$s insert" on public.%1$I for insert with check (user_id = auth.uid() and public.is_active())', t);
    execute format('create policy "%1$s update" on public.%1$I for update using ((user_id = auth.uid() and public.is_active()) or public.is_staff()) with check ((user_id = auth.uid() and public.is_active()) or public.is_staff())', t);
    execute format('create policy "%1$s delete" on public.%1$I for delete using (user_id = auth.uid() or public.is_staff())', t);
  end loop;
end $$;

drop policy if exists "clips read" on public.clips;
create policy "clips read" on public.clips for select using (expires_at > now() or public.is_staff());

-- votes: one per person (primary key), only your own
create policy "lv read"   on public.loadout_votes for select using (true);
create policy "lv insert" on public.loadout_votes for insert with check (user_id = auth.uid() and public.is_active());
create policy "lv delete" on public.loadout_votes for delete using (user_id = auth.uid());
create policy "cv read"   on public.clip_votes for select using (true);
create policy "cv insert" on public.clip_votes for insert with check (user_id = auth.uid() and public.is_active());
create policy "cv delete" on public.clip_votes for delete using (user_id = auth.uid());
create policy "postv read"   on public.post_votes for select using (true);
create policy "postv insert" on public.post_votes for insert with check (user_id = auth.uid() and public.is_active());
create policy "postv delete" on public.post_votes for delete using (user_id = auth.uid());

-- loadout codes: approved are public; you see your own; staff see all
create policy "codes read"   on public.loadout_codes for select using (status = 'approved' or user_id = auth.uid() or public.is_staff());
create policy "codes insert" on public.loadout_codes for insert with check (user_id = auth.uid() and public.is_active());
create policy "codes update" on public.loadout_codes for update using (public.is_staff()) with check (public.is_staff());
create policy "codes delete" on public.loadout_codes for delete using ((user_id = auth.uid() and status <> 'approved') or public.is_staff());

create policy "reports read"   on public.code_reports for select using (user_id = auth.uid() or public.is_staff());
create policy "reports insert" on public.code_reports for insert with check (user_id = auth.uid() and public.is_active());
create policy "reports delete" on public.code_reports for delete using (public.is_staff());

-- tournaments
create policy "tour read"   on public.tournaments for select using (true);
create policy "tour insert" on public.tournaments for insert with check (public.is_staff());
create policy "tour update" on public.tournaments for update using (public.is_staff()) with check (public.is_staff());
create policy "tour delete" on public.tournaments for delete using (public.is_staff());
create policy "entry read"   on public.tournament_entries for select using (true);
create policy "entry insert" on public.tournament_entries for insert with check (user_id = auth.uid() and public.is_active());
create policy "entry delete" on public.tournament_entries for delete using (user_id = auth.uid() or public.is_staff());

-- polls
create policy "poll read"   on public.polls for select using (true);
create policy "poll insert" on public.polls for insert with check (public.is_staff());
create policy "poll update" on public.polls for update using (public.is_staff()) with check (public.is_staff());
create policy "poll delete" on public.polls for delete using (public.is_staff());
create policy "pv read"   on public.poll_votes for select using (true);
create policy "pv insert" on public.poll_votes for insert with check (user_id = auth.uid() and public.is_active());
create policy "pv update" on public.poll_votes for update using (user_id = auth.uid() and public.is_active()) with check (user_id = auth.uid());
create policy "pv delete" on public.poll_votes for delete using (user_id = auth.uid());

-- =====================================================================
-- Storage: public buckets for screenshots and clips.
-- Users upload only into a folder named after their own user id.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('screenshots', 'screenshots', true, 5242880,  array['image/png','image/jpeg','image/webp']),
  ('clips',       'clips',       true, 26214400, array['video/mp4','video/webm'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Per-person file quota so one account can't fill the free storage plan
create or replace function public.media_quota_ok(bucket text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select public.is_staff() or (
    select count(*) from storage.objects
     where bucket_id = bucket and (storage.foldername(name))[1] = auth.uid()::text
  ) < case bucket when 'clips' then 15 else 60 end;
$$;

drop policy if exists "media read"   on storage.objects;
drop policy if exists "media upload" on storage.objects;
drop policy if exists "media delete" on storage.objects;

create policy "media read" on storage.objects for select
  using (bucket_id in ('screenshots', 'clips'));
create policy "media upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'screenshots'
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.is_active()
              and public.media_quota_ok(bucket_id));
create policy "media delete" on storage.objects for delete to authenticated
  using (bucket_id in ('screenshots', 'clips')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

-- =====================================================================
-- Starter weapon list (staff can add/remove more in the dashboard)
-- =====================================================================
insert into public.weapons (name, category) values
  ('AK117','Assault rifle'),('AK-47','Assault rifle'),('M4','Assault rifle'),('M16','Assault rifle'),('Type 25','Assault rifle'),
  ('ASM10','Assault rifle'),('BK57','Assault rifle'),('LK24','Assault rifle'),('ICR-1','Assault rifle'),('Man-O-War','Assault rifle'),
  ('KN-44','Assault rifle'),('HBRa3','Assault rifle'),('HVK-30','Assault rifle'),('DR-H','Assault rifle'),('Peacekeeper MK2','Assault rifle'),
  ('FR .556','Assault rifle'),('AS VAL','Assault rifle'),('CR-56 AMAX','Assault rifle'),('M13','Assault rifle'),('Swordfish','Assault rifle'),
  ('Kilo 141','Assault rifle'),('Oden','Assault rifle'),('Krig 6','Assault rifle'),('EM2','Assault rifle'),('Grau 5.56','Assault rifle'),
  ('Type 19','Assault rifle'),('BP50','Assault rifle'),('LAG 53','Assault rifle'),('FFAR 1','Assault rifle'),('Groza','Assault rifle'),('Maddox','Assault rifle'),
  ('MSMC','SMG'),('Chicom','SMG'),('PDW-57','SMG'),('Razorback','SMG'),('HG 40','SMG'),('Pharo','SMG'),('GKS','SMG'),('Cordite','SMG'),
  ('QQ9','SMG'),('Fennec','SMG'),('AGR 556','SMG'),('QXR','SMG'),('PP19 Bizon','SMG'),('MX9','SMG'),('CBR4','SMG'),('RUS-79U','SMG'),
  ('PPSh-41','SMG'),('MAC-10','SMG'),('KSP 45','SMG'),('LAPA','SMG'),('Striker 45','SMG'),('OTs 9','SMG'),('Switchblade X9','SMG'),('CX-9','SMG'),('Tec-9','SMG'),
  ('DL Q33','Sniper'),('Locus','Sniper'),('Arctic .50','Sniper'),('Outlaw','Sniper'),('Rytec AMR','Sniper'),('XPR-50','Sniper'),('NA-45','Sniper'),
  ('M21 EBR','Sniper'),('SVD','Sniper'),('Koshka','Sniper'),('ZRG 20mm','Sniper'),('HDR','Sniper'),('LW3-Tundra','Sniper'),
  ('Kilo Bolt-Action','Marksman'),('SKS','Marksman'),('SP-R 208','Marksman'),('MK2','Marksman'),
  ('RPD','LMG'),('M4LMG','LMG'),('UL736','LMG'),('S36','LMG'),('Chopper','LMG'),('Holger 26','LMG'),('Hades','LMG'),('PKM','LMG'),('Bruen MK9','LMG'),('MG42','LMG'),
  ('HS2126','Shotgun'),('BY15','Shotgun'),('Striker','Shotgun'),('KRM-262','Shotgun'),('Echo','Shotgun'),('HS0405','Shotgun'),('R9-0','Shotgun'),('JAK-12','Shotgun'),('Argus','Shotgun'),
  ('J358','Pistol'),('MW11','Pistol'),('.50 GS','Pistol'),('Renetti','Pistol'),('Shorty','Pistol')
on conflict (name) do nothing;

-- Newer additions, through Season 9 (2026). Re-running adds any that are missing.
insert into public.weapons (name, category) values
  ('XM4','Assault rifle'),('Lachmann 556','Assault rifle'),('Cronen Squall','Assault rifle'),('BAL-27','Assault rifle'),
  ('ISO Hemlock','Assault rifle'),('Grav','Assault rifle'),
  ('Sten','SMG'),('LC10','SMG'),('VMP','SMG'),('USS 9','SMG'),('FSS Hurricane','SMG'),('Static-HV','SMG'),
  ('AMR Mod 4','Sniper'),
  ('Type 63','Marksman'),('SO-14','Marksman'),('Crossbow','Marksman'),
  ('DP27','LMG'),
  ('MX Guardian','Shotgun'),
  ('L-CAR 9','Pistol'),('Dobvra','Pistol'),
  ('SMRS','Launcher'),('FHJ-18','Launcher'),('Thumper','Launcher'),('D13 Sector','Launcher')
on conflict (name) do nothing;

-- Starter tier list (Season 9, 2026 meta). Only fills it if staff haven't set one yet.
update public.tier_list set
  season = 'Season 9 (2026)',
  tier_s = array['Static-HV','Switchblade X9','BAL-27','FSS Hurricane'],
  tier_a = array['LW3-Tundra','HVK-30','Grav','SO-14','R9-0','L-CAR 9'],
  tier_b = array['QQ9','VMP','USS 9','LC10','DR-H','Oden','AS VAL','Type 63','KRM-262','Locus'],
  tier_c = array['XM4','Lachmann 556','ISO Hemlock','Cronen Squall','Fennec','CX-9','Type 25','BK57','HS0405','DP27'],
  updated_at = now()
where id = 1 and cardinality(tier_s) = 0 and cardinality(tier_a) = 0 and cardinality(tier_b) = 0
  and cardinality(tier_c) = 0 and cardinality(tier_d) = 0;

-- =====================================================================
-- AFTER you sign up on the site, make yourself admin by running:
--   update public.profiles set role = 'admin' where username = 'YOUR_USERNAME';
-- Give a dev access:
--   (or use the Users page in the dashboard once you are admin)
-- =====================================================================
