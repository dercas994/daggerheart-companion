-- =====================================================================
--  Daggerheart Companion — schema Supabase
--  Esegui tutto questo file nel SQL Editor del tuo progetto Supabase.
--  È idempotente: puoi rilanciarlo senza perdere dati.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Tabelle
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Avventuriero',
  created_at   timestamptz not null default now()
);

create table if not exists public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  gm_id       uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique,
  fear        int  not null default 0 check (fear between 0 and 12),
  created_at  timestamptz not null default now()
);

create table if not exists public.campaign_members (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  role        text not null check (role in ('gm','player')),
  joined_at   timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create table if not exists public.characters (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns(id) on delete cascade,
  owner_id      uuid not null references public.profiles(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  level         int  not null default 1  check (level between 1 and 10),
  hp_max        int  not null default 6  check (hp_max between 1 and 12),
  hp_marked     int  not null default 0  check (hp_marked >= 0),
  stress_max    int  not null default 6  check (stress_max between 1 and 12),
  stress_marked int  not null default 0  check (stress_marked >= 0),
  hope          int  not null default 2  check (hope between 0 and 12),
  armor_max     int  not null default 0  check (armor_max between 0 and 12),
  armor_marked  int  not null default 0  check (armor_marked >= 0),
  data          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists characters_campaign_idx on public.characters(campaign_id);

create table if not exists public.rolls (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  roller_name  text not null default '',
  label        text not null default '',
  hope_die     int  not null,
  fear_die     int  not null,
  adv_die      int  not null default 0,   -- positivo = vantaggio, negativo = svantaggio
  modifier     int  not null default 0,
  total        int  not null,
  outcome      text not null check (outcome in ('hope','fear','crit')),
  created_at   timestamptz not null default now()
);
alter table public.rolls add column if not exists manual boolean not null default false;
-- effetti realmente applicati dal tiro (servono per annullarlo)
alter table public.rolls add column if not exists hope_gain int;
alter table public.rolls add column if not exists stress_cleared int;
alter table public.rolls add column if not exists fear_gain int;
create index if not exists rolls_campaign_idx on public.rolls(campaign_id, created_at desc);

-- ---------------------------------------------------------------------
--  Helper (security definer per evitare ricorsione nelle policy)
-- ---------------------------------------------------------------------

create or replace function public.is_member(p_campaign uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from campaign_members
                 where campaign_id = p_campaign and user_id = auth.uid());
$$;

create or replace function public.is_gm(p_campaign uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from campaigns
                 where id = p_campaign and gm_id = auth.uid());
$$;

-- profilo automatico alla registrazione
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''),
                           split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at + clamp dei contatori
create or replace function public.characters_before_write()
returns trigger language plpgsql as $$
begin
  new.updated_at    := now();
  new.hp_marked     := least(greatest(new.hp_marked, 0), new.hp_max);
  new.stress_marked := least(greatest(new.stress_marked, 0), new.stress_max);
  new.armor_marked  := least(greatest(new.armor_marked, 0), new.armor_max);
  new.hope          := least(greatest(new.hope, 0), coalesce((new.data->>'hope_max')::int, 6));
  return new;
end $$;

drop trigger if exists characters_bw on public.characters;
create trigger characters_bw before insert or update on public.characters
  for each row execute function public.characters_before_write();

-- ---------------------------------------------------------------------
--  RPC
-- ---------------------------------------------------------------------

-- Crea una campagna con codice invito e inserisce il master tra i membri
create or replace function public.create_campaign(p_name text, p_description text default '')
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare
  c campaigns;
  code text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    code := substr(code,1,3) || '-' || substr(code,4,3);
    exit when not exists (select 1 from campaigns where invite_code = code);
  end loop;
  insert into campaigns (name, description, gm_id, invite_code)
  values (p_name, coalesce(p_description,''), auth.uid(), code)
  returning * into c;
  insert into campaign_members (campaign_id, user_id, role) values (c.id, auth.uid(), 'gm');
  return c;
end $$;

-- Entra in una campagna con il codice invito
create or replace function public.join_campaign(p_code text)
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare c campaigns;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  select * into c from campaigns where invite_code = upper(trim(p_code));
  if not found then raise exception 'Nessuna campagna con questo codice'; end if;
  insert into campaign_members (campaign_id, user_id, role)
  values (c.id, auth.uid(), 'player')
  on conflict do nothing;
  return c;
end $$;

-- Tiro di Dualità. Di norma i dadi si tirano sul server (niente trucchi);
-- con p_hope/p_fear il giocatore registra il risultato di dadi fisici.
-- Poi si aggiornano Speranza del PG o Paura del master.
drop function if exists public.roll_duality(uuid, uuid, int, text, int);
create or replace function public.roll_duality(
  p_campaign  uuid,
  p_character uuid,
  p_modifier  int  default 0,
  p_label     text default '',
  p_advantage int  default 0,      -- 1 vantaggio, -1 svantaggio, 0 nessuno
  p_hope      int  default null,   -- dadi fisici: valori inseriti a mano
  p_fear      int  default null,
  p_adv       int  default null    -- valore del d6 (sempre positivo)
) returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  manual boolean := p_hope is not null or p_fear is not null;
  h int;
  f int;
  a int := 0;
  res text;
  who text;
  fb int;
  nh int;
  ns int;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;

  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then
      raise exception 'Non puoi tirare per questo personaggio';
    end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;

  if manual then
    if p_hope is null or p_fear is null or p_hope not between 1 and 12 or p_fear not between 1 and 12 then
      raise exception 'I dadi di Speranza e Paura vanno da 1 a 12';
    end if;
    if p_advantage <> 0 and (p_adv is null or p_adv not between 1 and 6) then
      raise exception 'Il dado di vantaggio va da 1 a 6';
    end if;
    h := p_hope; f := p_fear;
    if p_advantage <> 0 then a := sign(p_advantage) * p_adv; end if;
  else
    h := 1 + floor(random() * 12)::int;
    f := 1 + floor(random() * 12)::int;
    if p_advantage > 0 then a := 1 + floor(random() * 6)::int;
    elsif p_advantage < 0 then a := -(1 + floor(random() * 6)::int);
    end if;
  end if;

  if h = f then res := 'crit';
  elsif h > f then res := 'hope';
  else res := 'fear';
  end if;

  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          h, f, a, coalesce(p_modifier,0), h + f + a + coalesce(p_modifier,0), res, manual)
  returning * into r;

  if res = 'fear' then
    select fear into fb from campaigns where id = p_campaign for update;
    update campaigns set fear = least(fb + 1, 12) where id = p_campaign;
    update rolls set fear_gain = least(fb + 1, 12) - fb where id = r.id;
  elsif p_character is not null then
    update characters
       set hope = least(hope + 1, coalesce((data->>'hope_max')::int, 6)),
           stress_marked = case when res = 'crit' then greatest(stress_marked - 1, 0)
                                else stress_marked end
     where id = p_character
     returning hope, stress_marked into nh, ns;
    update rolls set hope_gain = nh - ch.hope, stress_cleared = ch.stress_marked - ns where id = r.id;
  end if;

  select * into r from rolls where id = r.id;
  return r;
end $$;

-- I progetti Supabase recenti non danno più permessi automatici sulle nuove tabelle:
-- li concedo esplicitamente al ruolo degli utenti loggati (poi decide la RLS).
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update, delete on public.campaigns to authenticated;
grant select, delete on public.campaign_members to authenticated;
grant select, insert, update, delete on public.characters to authenticated;
grant select on public.rolls to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_gm(uuid) to authenticated;

grant execute on function public.create_campaign(text, text) to authenticated;
grant execute on function public.join_campaign(text) to authenticated;
grant execute on function public.roll_duality(uuid, uuid, int, text, int, int, int, int) to authenticated;

-- ---------------------------------------------------------------------
--  Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.campaigns        enable row level security;
alter table public.campaign_members enable row level security;
alter table public.characters       enable row level security;
alter table public.rolls            enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select to authenticated using (true);
create policy "profiles update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "campaigns read"   on public.campaigns;
drop policy if exists "campaigns update" on public.campaigns;
drop policy if exists "campaigns delete" on public.campaigns;
create policy "campaigns read"   on public.campaigns for select to authenticated using (is_member(id));
create policy "campaigns update" on public.campaigns for update to authenticated
  using (gm_id = auth.uid()) with check (gm_id = auth.uid());
create policy "campaigns delete" on public.campaigns for delete to authenticated using (gm_id = auth.uid());

drop policy if exists "members read"  on public.campaign_members;
drop policy if exists "members leave" on public.campaign_members;
create policy "members read"  on public.campaign_members for select to authenticated using (is_member(campaign_id));
create policy "members leave" on public.campaign_members for delete to authenticated
  using ((user_id = auth.uid() and role = 'player') or is_gm(campaign_id));

drop policy if exists "characters read"   on public.characters;
drop policy if exists "characters insert" on public.characters;
drop policy if exists "characters update" on public.characters;
drop policy if exists "characters delete" on public.characters;
create policy "characters read"   on public.characters for select to authenticated using (is_member(campaign_id));
create policy "characters insert" on public.characters for insert to authenticated
  with check (owner_id = auth.uid() and is_member(campaign_id));
create policy "characters update" on public.characters for update to authenticated
  using (owner_id = auth.uid() or is_gm(campaign_id))
  with check (is_member(campaign_id));
create policy "characters delete" on public.characters for delete to authenticated
  using (owner_id = auth.uid() or is_gm(campaign_id));

drop policy if exists "rolls read" on public.rolls;
create policy "rolls read" on public.rolls for select to authenticated using (is_member(campaign_id));
-- nessuna policy di insert: i tiri passano solo da roll_duality()

-- ---------------------------------------------------------------------
--  Realtime
-- ---------------------------------------------------------------------
alter table public.characters replica identity full;
alter table public.campaigns  replica identity full;

do $$
declare t text;
begin
  foreach t in array array['characters','campaigns','rolls','campaign_members'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Migrazione 2: slot Speranza variabili (retaggi homebrew). Idempotente.
alter table public.characters drop constraint if exists characters_hope_check;
alter table public.characters add constraint characters_hope_check check (hope between 0 and 12);

-- ---------------------------------------------------------------------
--  Migrazione 3: ritratti dei personaggi (Supabase Storage)
--  Percorso dei file: <campaign_id>/<character_id>/<timestamp>.webp
--  Lettura pubblica (bucket public); scrittura solo per chi può
--  modificare quel personaggio (proprietario o master della campagna).
-- ---------------------------------------------------------------------
create or replace function public.can_edit_character(p_campaign text, p_character text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from characters ch
    where ch.id::text = p_character and ch.campaign_id::text = p_campaign
      and (ch.owner_id = auth.uid() or is_gm(ch.campaign_id))
  );
$$;
grant execute on function public.can_edit_character(text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portraits', 'portraits', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "portraits read"   on storage.objects;
drop policy if exists "portraits insert" on storage.objects;
drop policy if exists "portraits update" on storage.objects;
drop policy if exists "portraits delete" on storage.objects;
create policy "portraits read" on storage.objects for select
  using (bucket_id = 'portraits');
create policy "portraits insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits'
              and public.can_edit_character((storage.foldername(name))[1], (storage.foldername(name))[2]));
create policy "portraits update" on storage.objects for update to authenticated
  using (bucket_id = 'portraits'
         and public.can_edit_character((storage.foldername(name))[1], (storage.foldername(name))[2]));
create policy "portraits delete" on storage.objects for delete to authenticated
  using (bucket_id = 'portraits'
         and public.can_edit_character((storage.foldername(name))[1], (storage.foldername(name))[2]));

-- ---------------------------------------------------------------------
--  Migrazione 4: Storia (recap delle sessioni), Galleria e Musica
-- ---------------------------------------------------------------------
create table if not exists public.session_recaps (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  number      int,
  title       text not null default '' check (char_length(title) <= 140),
  played_on   date,
  body        text not null default '' check (char_length(body) <= 40000),
  author_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists session_recaps_campaign on public.session_recaps(campaign_id, number);

create table if not exists public.campaign_media (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  kind        text not null check (kind in ('image','audio')),
  title       text not null default '' check (char_length(title) <= 200),
  album       text not null default '' check (char_length(album) <= 80),
  url         text,
  drive_id    text check (drive_id ~ '^[A-Za-z0-9_-]{10,80}$'),
  sort        int not null default 0,
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (url is not null or drive_id is not null)
);
create index if not exists campaign_media_campaign on public.campaign_media(campaign_id, kind, album, sort);

alter table public.session_recaps enable row level security;
alter table public.campaign_media enable row level security;
grant select, insert, update, delete on public.session_recaps to authenticated;
grant select, insert, update, delete on public.campaign_media to authenticated;

drop policy if exists "recaps read"   on public.session_recaps;
drop policy if exists "recaps insert" on public.session_recaps;
drop policy if exists "recaps update" on public.session_recaps;
drop policy if exists "recaps delete" on public.session_recaps;
create policy "recaps read"   on public.session_recaps for select to authenticated using (is_member(campaign_id));
create policy "recaps insert" on public.session_recaps for insert to authenticated
  with check (author_id = auth.uid() and is_member(campaign_id));
create policy "recaps update" on public.session_recaps for update to authenticated
  using (author_id = auth.uid() or is_gm(campaign_id)) with check (is_member(campaign_id));
create policy "recaps delete" on public.session_recaps for delete to authenticated
  using (author_id = auth.uid() or is_gm(campaign_id));

drop policy if exists "media read"   on public.campaign_media;
drop policy if exists "media insert" on public.campaign_media;
drop policy if exists "media update" on public.campaign_media;
drop policy if exists "media delete" on public.campaign_media;
create policy "media read"   on public.campaign_media for select to authenticated using (is_member(campaign_id));
create policy "media insert" on public.campaign_media for insert to authenticated
  with check (created_by = auth.uid() and is_member(campaign_id));
create policy "media update" on public.campaign_media for update to authenticated
  using (created_by = auth.uid() or is_gm(campaign_id)) with check (is_member(campaign_id));
create policy "media delete" on public.campaign_media for delete to authenticated
  using (created_by = auth.uid() or is_gm(campaign_id));

alter table public.session_recaps replica identity full;
alter table public.campaign_media replica identity full;
do $$
declare t text;
begin
  foreach t in array array['session_recaps','campaign_media'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- File caricati: <campaign_id>/<timestamp>-<nome>  (immagini fino a 10 MB, audio fino a 50 MB per il limite del piano free)
create or replace function public.is_member_text(p_campaign text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from campaign_members
                 where campaign_id::text = p_campaign and user_id = auth.uid());
$$;
grant execute on function public.is_member_text(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-media', 'campaign-media', true, 52428800,
        array['image/webp','image/jpeg','image/png','image/gif','audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/mp4','audio/aac','audio/x-m4a','audio/webm','audio/flac'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media files read"   on storage.objects;
drop policy if exists "media files insert" on storage.objects;
drop policy if exists "media files delete" on storage.objects;
create policy "media files read" on storage.objects for select using (bucket_id = 'campaign-media');
create policy "media files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'campaign-media' and public.is_member_text((storage.foldername(name))[1]));
create policy "media files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'campaign-media' and (owner = auth.uid()
         or exists (select 1 from public.campaigns c where c.id::text = (storage.foldername(name))[1] and c.gm_id = auth.uid())));

-- ---------------------------------------------------------------------
--  Migrazione 5: il master può annullare un tiro della sessione,
--  togliendo la Speranza/Paura (e ridando lo Stress) assegnate dal tiro.
-- ---------------------------------------------------------------------
create or replace function public.undo_roll(p_roll uuid, p_revert boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare
  r rolls;
begin
  select * into r from rolls where id = p_roll;
  if not found then return; end if;
  if not is_gm(r.campaign_id) then raise exception 'Solo il master può annullare i tiri'; end if;
  if p_revert and r.kind = 'duality' then
    if r.outcome = 'fear' then
      update campaigns set fear = greatest(fear - coalesce(r.fear_gain, 1), 0) where id = r.campaign_id;
    elsif r.character_id is not null then
      -- tiri vecchi (prima di questa versione): +1 Speranza nota, Stress tolto sconosciuto
      update characters
         set hope = greatest(hope - coalesce(r.hope_gain, 1), 0),
             stress_marked = least(stress_marked + coalesce(r.stress_cleared, 0), stress_max)
       where id = r.character_id;
    end if;
  end if;
  delete from rolls where id = p_roll;
end $$;
grant execute on function public.undo_roll(uuid, boolean) to authenticated;

-- Migrazione 6: la Edge Function drive-audio chiede se un file di Drive è un brano registrato
create or replace function public.is_drive_audio(p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from campaign_media where kind = 'audio' and drive_id = p_id);
$$;
revoke all on function public.is_drive_audio(text) from public;
grant execute on function public.is_drive_audio(text) to anon, authenticated;

-- ---------------------------------------------------------------------
--  Migrazione 7: tiri di danno e dadi liberi (d4…d20), nella stessa cronologia.
--  dice = {"groups":[{"sides":10,"rolls":[3,7]}],"bonus":3,"crit_bonus":20}
-- ---------------------------------------------------------------------
alter table public.rolls add column if not exists kind text not null default 'duality';
alter table public.rolls drop constraint if exists rolls_kind_check;
alter table public.rolls add constraint rolls_kind_check check (kind in ('duality','damage','dice'));
alter table public.rolls add column if not exists dice jsonb;
alter table public.rolls add column if not exists damage_type text;
alter table public.rolls add column if not exists crit boolean not null default false;
alter table public.rolls alter column outcome drop not null;

create or replace function public.roll_dice(
  p_campaign  uuid,
  p_character uuid,
  p_label     text,
  p_groups    jsonb,             -- [{"n":2,"sides":10}, ...]
  p_bonus     int  default 0,
  p_kind      text default 'damage',
  p_type      text default null, -- 'phy' | 'mag'
  p_crit      boolean default false,
  p_manual    int  default null  -- dadi fisici: somma dei dadi letta sul tavolo
) returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  who text;
  g jsonb;
  n int; s int; v int; i int;
  rolls_arr int[];
  out_groups jsonb := '[]'::jsonb;
  dice_sum int := 0;
  crit_bonus int := 0;
  count_all int := 0;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;
  if p_kind not in ('damage','dice') then raise exception 'Tipo di tiro non valido'; end if;
  if p_type is not null and p_type not in ('phy','mag') then raise exception 'Tipo di danno non valido'; end if;

  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then
      raise exception 'Non puoi tirare per questo personaggio';
    end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;

  if jsonb_typeof(p_groups) <> 'array' or jsonb_array_length(p_groups) = 0 then
    raise exception 'Scegli almeno un dado';
  end if;

  for g in select * from jsonb_array_elements(p_groups) loop
    n := (g->>'n')::int; s := (g->>'sides')::int;
    if n is null or n < 1 or s not in (4,6,8,10,12,20,100) then raise exception 'Dadi non validi'; end if;
    count_all := count_all + n;
    if count_all > 40 then raise exception 'Massimo 40 dadi per tiro'; end if;
    rolls_arr := '{}';
    if p_manual is null then
      for i in 1..n loop
        v := 1 + floor(random() * s)::int;
        rolls_arr := rolls_arr || v;
        dice_sum := dice_sum + v;
      end loop;
    end if;
    if p_crit then crit_bonus := crit_bonus + n * s; end if;
    out_groups := out_groups || jsonb_build_object('sides', s, 'n', n, 'rolls', to_jsonb(rolls_arr));
  end loop;

  if p_manual is not null then
    if p_manual < count_all then raise exception 'La somma dei dadi è troppo bassa'; end if;
    dice_sum := p_manual;
  end if;

  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual,
                     kind, dice, damage_type, crit)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          0, 0, 0, coalesce(p_bonus,0), dice_sum + crit_bonus + coalesce(p_bonus,0), null, p_manual is not null,
          p_kind, jsonb_build_object('groups', out_groups, 'bonus', coalesce(p_bonus,0), 'crit_bonus', crit_bonus),
          case when p_kind = 'damage' then coalesce(p_type, 'phy') end, p_crit)
  returning * into r;
  return r;
end $$;
grant execute on function public.roll_dice(uuid, uuid, text, jsonb, int, text, text, boolean, int) to authenticated;

-- ---------------------------------------------------------------------
--  Migrazione 8: mosse di gruppo (tiri di reazione, Tiro Combinato)
--  e privilegio Speranza del Serafino che cura un alleato.
-- ---------------------------------------------------------------------
alter table public.rolls add column if not exists reaction boolean not null default false;
alter table public.rolls add column if not exists group_id uuid;
alter table public.rolls add column if not exists pending boolean not null default false;
-- effetti applicati da un tiro su più personaggi: {"hope":{"<id>":1},"stress":{"<id>":1},"fear":2}
alter table public.rolls add column if not exists effects jsonb;

drop function if exists public.roll_duality(uuid, uuid, int, text, int, int, int, int);
create or replace function public.roll_duality(
  p_campaign  uuid,
  p_character uuid,
  p_modifier  int  default 0,
  p_label     text default '',
  p_advantage int  default 0,      -- 1 vantaggio, -1 svantaggio, 0 nessuno
  p_hope      int  default null,   -- dadi fisici: valori inseriti a mano
  p_fear      int  default null,
  p_adv       int  default null,   -- valore del d6 (sempre positivo)
  p_reaction  boolean default false -- tiro di reazione: niente Speranza né Paura
) returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  manual boolean := p_hope is not null or p_fear is not null;
  h int;
  f int;
  a int := 0;
  res text;
  who text;
  fb int;
  nh int;
  ns int;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;

  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then
      raise exception 'Non puoi tirare per questo personaggio';
    end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;

  if manual then
    if p_hope is null or p_fear is null or p_hope not between 1 and 12 or p_fear not between 1 and 12 then
      raise exception 'I dadi di Speranza e Paura vanno da 1 a 12';
    end if;
    if p_advantage <> 0 and (p_adv is null or p_adv not between 1 and 6) then
      raise exception 'Il dado di vantaggio va da 1 a 6';
    end if;
    h := p_hope; f := p_fear;
    if p_advantage <> 0 then a := sign(p_advantage) * p_adv; end if;
  else
    h := 1 + floor(random() * 12)::int;
    f := 1 + floor(random() * 12)::int;
    if p_advantage > 0 then a := 1 + floor(random() * 6)::int;
    elsif p_advantage < 0 then a := -(1 + floor(random() * 6)::int);
    end if;
  end if;

  if h = f then res := 'crit';
  elsif h > f then res := 'hope';
  else res := 'fear';
  end if;

  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual, reaction)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          h, f, a, coalesce(p_modifier,0), h + f + a + coalesce(p_modifier,0), res, manual, coalesce(p_reaction, false))
  returning * into r;

  if coalesce(p_reaction, false) then
    return r;
  elsif res = 'fear' then
    select fear into fb from campaigns where id = p_campaign for update;
    update campaigns set fear = least(fb + 1, 12) where id = p_campaign;
    update rolls set fear_gain = least(fb + 1, 12) - fb where id = r.id;
  elsif p_character is not null then
    update characters
       set hope = least(hope + 1, coalesce((data->>'hope_max')::int, 6)),
           stress_marked = case when res = 'crit' then greatest(stress_marked - 1, 0)
                                else stress_marked end
     where id = p_character
     returning hope, stress_marked into nh, ns;
    update rolls set hope_gain = nh - ch.hope, stress_cleared = ch.stress_marked - ns where id = r.id;
  end if;

  select * into r from rolls where id = r.id;
  return r;
end $$;
grant execute on function public.roll_duality(uuid, uuid, int, text, int, int, int, int, boolean) to authenticated;

-- Tiro Combinato: chi lo avvia spende 3 Speranza, si tirano entrambi i tiri senza effetti;
-- poi si sceglie quale risultato vale per tutti e due (resolve_tag_team).
create or replace function public.roll_tag_team(
  p_campaign uuid, p_a uuid, p_mod_a int, p_label_a text, p_b uuid, p_mod_b int, p_label_b text
) returns setof public.rolls language plpgsql security definer set search_path = public as $$
declare
  ca characters; cb characters; g uuid := gen_random_uuid();
  h int; f int; res text;
  who uuid; ch characters; m int; lab text;
begin
  select * into ca from characters where id = p_a and campaign_id = p_campaign;
  select * into cb from characters where id = p_b and campaign_id = p_campaign;
  if ca.id is null or cb.id is null or ca.id = cb.id then raise exception 'Scegli due personaggi diversi della campagna'; end if;
  if ca.owner_id <> auth.uid() and not is_gm(p_campaign) then raise exception 'Non puoi avviare il tiro per questo personaggio'; end if;
  if ca.hope < 3 then raise exception 'Servono 3 Speranza per il Tiro Combinato'; end if;
  update characters set hope = hope - 3 where id = ca.id;
  foreach who in array array[ca.id, cb.id] loop
    if who = ca.id then ch := ca; m := p_mod_a; lab := p_label_a; else ch := cb; m := p_mod_b; lab := p_label_b; end if;
    h := 1 + floor(random() * 12)::int;
    f := 1 + floor(random() * 12)::int;
    res := case when h = f then 'crit' when h > f then 'hope' else 'fear' end;
    return query
      insert into rolls (campaign_id, character_id, user_id, roller_name, label, hope_die, fear_die, adv_die,
                         modifier, total, outcome, group_id, pending)
      values (p_campaign, ch.id, auth.uid(), ch.name, trim('Tiro Combinato ' || coalesce(lab, '')), h, f, 0,
              coalesce(m, 0), h + f + coalesce(m, 0), res, g, true)
      returning *;
  end loop;
end $$;
grant execute on function public.roll_tag_team(uuid, uuid, int, text, uuid, int, text) to authenticated;

create or replace function public.resolve_tag_team(p_group uuid, p_chosen uuid)
returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  r rolls; other rolls; ids uuid[]; eff jsonb := '{}'::jsonb; cid uuid; nh int; ns int; fb int;
begin
  select * into r from rolls where id = p_chosen and group_id = p_group and pending;
  if not found then raise exception 'Tiro già risolto'; end if;
  if not exists (select 1 from rolls x join characters c on c.id = x.character_id
                 where x.group_id = p_group and (c.owner_id = auth.uid()))
     and not is_gm(r.campaign_id) then
    raise exception 'Non partecipi a questo Tiro Combinato';
  end if;
  select array_agg(character_id) into ids from rolls where group_id = p_group;
  if r.outcome = 'fear' then
    select fear into fb from campaigns where id = r.campaign_id for update;
    update campaigns set fear = least(fb + array_length(ids, 1), 12) where id = r.campaign_id;
    eff := jsonb_build_object('fear', least(fb + array_length(ids, 1), 12) - fb);
  else
    eff := jsonb_build_object('hope', '{}'::jsonb, 'stress', '{}'::jsonb);
    foreach cid in array ids loop
      select hope, stress_marked into nh, ns from characters where id = cid for update;
      update characters
         set hope = least(hope + 1, coalesce((data->>'hope_max')::int, 6)),
             stress_marked = case when r.outcome = 'crit' then greatest(stress_marked - 1, 0) else stress_marked end
       where id = cid;
      eff := jsonb_set(eff, array['hope', cid::text], to_jsonb((select hope from characters where id = cid) - nh));
      eff := jsonb_set(eff, array['stress', cid::text], to_jsonb(ns - (select stress_marked from characters where id = cid)));
    end loop;
  end if;
  delete from rolls where group_id = p_group and id <> p_chosen;
  update rolls set pending = false, effects = eff, label = trim(label || ' (scelto)') where id = p_chosen returning * into r;
  return r;
end $$;
grant execute on function public.resolve_tag_team(uuid, uuid) to authenticated;

-- Annullare: anche i tiri combinati (effetti su più personaggi)
create or replace function public.undo_roll(p_roll uuid, p_revert boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare
  r rolls; k text; v jsonb;
begin
  select * into r from rolls where id = p_roll;
  if not found then return; end if;
  if not is_gm(r.campaign_id) then raise exception 'Solo il master può annullare i tiri'; end if;
  if p_revert and r.kind = 'duality' and not r.reaction and not r.pending then
    if r.effects is not null then
      if r.effects ? 'fear' then
        update campaigns set fear = greatest(fear - (r.effects->>'fear')::int, 0) where id = r.campaign_id;
      end if;
      for k, v in select * from jsonb_each(coalesce(r.effects->'hope', '{}'::jsonb)) loop
        update characters set hope = greatest(hope - v::int, 0) where id = k::uuid;
      end loop;
      for k, v in select * from jsonb_each(coalesce(r.effects->'stress', '{}'::jsonb)) loop
        update characters set stress_marked = least(stress_marked + v::int, stress_max) where id = k::uuid;
      end loop;
    elsif r.outcome = 'fear' then
      update campaigns set fear = greatest(fear - coalesce(r.fear_gain, 1), 0) where id = r.campaign_id;
    elsif r.character_id is not null then
      update characters
         set hope = greatest(hope - coalesce(r.hope_gain, 1), 0),
             stress_marked = least(stress_marked + coalesce(r.stress_cleared, 0), stress_max)
       where id = r.character_id;
    end if;
  end if;
  if r.group_id is not null and r.pending then
    delete from rolls where group_id = r.group_id;
  else
    delete from rolls where id = p_roll;
  end if;
end $$;

-- Serafino, "Proteggere la Vita": 3 Speranza per togliere 1 PF a un alleato
create or replace function public.protect_life(p_from uuid, p_to uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a characters; b characters;
begin
  select * into a from characters where id = p_from;
  select * into b from characters where id = p_to;
  if a.id is null or b.id is null or a.campaign_id <> b.campaign_id then raise exception 'Alleato non valido'; end if;
  if a.owner_id <> auth.uid() and not is_gm(a.campaign_id) then raise exception 'Non puoi usare questo personaggio'; end if;
  if a.hope < 3 then raise exception 'Servono 3 Speranza'; end if;
  update characters set hope = hope - 3 where id = a.id;
  update characters set hp_marked = greatest(hp_marked - 1, 0) where id = b.id;
end $$;
grant execute on function public.protect_life(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
--  Migrazione 9: Tiro Combinato su invito.
--  Chi lo propone spende 3 Speranza; gli altri giocatori ricevono l'invito,
--  il primo che accetta partecipa; ognuno tira i propri dadi; il master fissa
--  la Difficoltà; si sceglie un risultato che vale per entrambi; se riesce si tirano i danni.
-- ---------------------------------------------------------------------
create table if not exists public.tag_teams (
  id             uuid primary key default gen_random_uuid(),
  campaign_id    uuid not null references public.campaigns(id) on delete cascade,
  initiator_char uuid not null references public.characters(id) on delete cascade,
  initiator_user uuid not null references auth.users(id) on delete cascade,
  partner_char   uuid references public.characters(id) on delete cascade,
  partner_user   uuid references auth.users(id) on delete cascade,
  difficulty     int check (difficulty between 1 and 40),
  status         text not null default 'open' check (status in ('open','joined','resolved','cancelled')),
  chosen_roll    uuid,
  success        boolean,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists tag_teams_campaign on public.tag_teams(campaign_id, created_at desc);
alter table public.tag_teams enable row level security;
grant select on public.tag_teams to authenticated;
drop policy if exists "tag read" on public.tag_teams;
create policy "tag read" on public.tag_teams for select to authenticated using (is_member(campaign_id));
alter table public.tag_teams replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tag_teams') then
    alter publication supabase_realtime add table public.tag_teams;
  end if;
end $$;

-- i danni del Tiro Combinato si legano al tiro con group_id
drop function if exists public.roll_dice(uuid, uuid, text, jsonb, int, text, text, boolean, int);
create or replace function public.roll_dice(
  p_campaign  uuid,
  p_character uuid,
  p_label     text,
  p_groups    jsonb,             -- [{"n":2,"sides":10}, ...]
  p_bonus     int  default 0,
  p_kind      text default 'damage',
  p_type      text default null, -- 'phy' | 'mag'
  p_crit      boolean default false,
  p_manual    int  default null, -- dadi fisici: somma dei dadi letta sul tavolo
  p_group     uuid default null  -- danni di un Tiro Combinato
) returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  who text;
  g jsonb;
  n int; s int; v int; i int;
  rolls_arr int[];
  out_groups jsonb := '[]'::jsonb;
  dice_sum int := 0;
  crit_bonus int := 0;
  count_all int := 0;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;
  if p_kind not in ('damage','dice') then raise exception 'Tipo di tiro non valido'; end if;
  if p_type is not null and p_type not in ('phy','mag') then raise exception 'Tipo di danno non valido'; end if;

  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then
      raise exception 'Non puoi tirare per questo personaggio';
    end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;

  if jsonb_typeof(p_groups) <> 'array' or jsonb_array_length(p_groups) = 0 then
    raise exception 'Scegli almeno un dado';
  end if;

  for g in select * from jsonb_array_elements(p_groups) loop
    n := (g->>'n')::int; s := (g->>'sides')::int;
    if n is null or n < 1 or s not in (4,6,8,10,12,20,100) then raise exception 'Dadi non validi'; end if;
    count_all := count_all + n;
    if count_all > 40 then raise exception 'Massimo 40 dadi per tiro'; end if;
    rolls_arr := '{}';
    if p_manual is null then
      for i in 1..n loop
        v := 1 + floor(random() * s)::int;
        rolls_arr := rolls_arr || v;
        dice_sum := dice_sum + v;
      end loop;
    end if;
    if p_crit then crit_bonus := crit_bonus + n * s; end if;
    out_groups := out_groups || jsonb_build_object('sides', s, 'n', n, 'rolls', to_jsonb(rolls_arr));
  end loop;

  if p_manual is not null then
    if p_manual < count_all then raise exception 'La somma dei dadi è troppo bassa'; end if;
    dice_sum := p_manual;
  end if;

  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual,
                     kind, dice, damage_type, crit, group_id)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          0, 0, 0, coalesce(p_bonus,0), dice_sum + crit_bonus + coalesce(p_bonus,0), null, p_manual is not null,
          p_kind, jsonb_build_object('groups', out_groups, 'bonus', coalesce(p_bonus,0), 'crit_bonus', crit_bonus),
          case when p_kind = 'damage' then coalesce(p_type, 'phy') end, p_crit, p_group)
  returning * into r;
  return r;
end $$;
grant execute on function public.roll_dice(uuid, uuid, text, jsonb, int, text, text, boolean, int, uuid) to authenticated;

create or replace function public.tag_open(p_char uuid)
returns public.tag_teams language plpgsql security definer set search_path = public as $$
declare c characters; t tag_teams;
begin
  select * into c from characters where id = p_char;
  if not found then raise exception 'Personaggio non trovato'; end if;
  if c.owner_id <> auth.uid() and not is_gm(c.campaign_id) then raise exception 'Non puoi usare questo personaggio'; end if;
  if exists (select 1 from tag_teams where campaign_id = c.campaign_id and status in ('open','joined') and created_at > now() - interval '2 hours') then
    raise exception 'C''è già un Tiro Combinato in corso';
  end if;
  if c.hope < 3 then raise exception 'Servono 3 Speranza per il Tiro Combinato'; end if;
  update characters set hope = hope - 3 where id = c.id;
  insert into tag_teams (campaign_id, initiator_char, initiator_user) values (c.campaign_id, c.id, auth.uid()) returning * into t;
  return t;
end $$;

create or replace function public.tag_join(p_tag uuid, p_char uuid)
returns public.tag_teams language plpgsql security definer set search_path = public as $$
declare c characters; t tag_teams;
begin
  select * into c from characters where id = p_char;
  if not found or c.owner_id <> auth.uid() then raise exception 'Personaggio non valido'; end if;
  update tag_teams set partner_char = c.id, partner_user = auth.uid(), status = 'joined', updated_at = now()
   where id = p_tag and status = 'open' and campaign_id = c.campaign_id and initiator_char <> c.id
  returning * into t;
  if not found then raise exception 'Qualcun altro ha già accettato, o il tiro è stato annullato'; end if;
  return t;
end $$;

create or replace function public.tag_cancel(p_tag uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t tag_teams;
begin
  select * into t from tag_teams where id = p_tag for update;
  if not found or t.status not in ('open','joined') then return; end if;
  if t.initiator_user <> auth.uid() and not is_gm(t.campaign_id) then raise exception 'Solo chi l''ha proposto o il master può annullarlo'; end if;
  update characters set hope = least(hope + 3, coalesce((data->>'hope_max')::int, 6)) where id = t.initiator_char;
  delete from rolls where group_id = t.id;
  update tag_teams set status = 'cancelled', updated_at = now() where id = t.id;
end $$;

create or replace function public.tag_set_difficulty(p_tag uuid, p_difficulty int)
returns void language plpgsql security definer set search_path = public as $$
declare t tag_teams;
begin
  select * into t from tag_teams where id = p_tag;
  if not found or not is_gm(t.campaign_id) then raise exception 'Solo il master fissa la Difficoltà'; end if;
  if t.status not in ('open','joined') then raise exception 'Il tiro è già concluso'; end if;
  update tag_teams set difficulty = p_difficulty, updated_at = now() where id = p_tag;
end $$;

create or replace function public.tag_roll(p_tag uuid, p_char uuid, p_modifier int, p_label text,
                                           p_hope int default null, p_fear int default null)
returns public.rolls language plpgsql security definer set search_path = public as $$
declare t tag_teams; c characters; r rolls; h int; f int; res text;
begin
  select * into t from tag_teams where id = p_tag;
  if not found or t.status <> 'joined' then raise exception 'Il Tiro Combinato non è pronto'; end if;
  if p_char not in (t.initiator_char, t.partner_char) then raise exception 'Questo personaggio non partecipa'; end if;
  select * into c from characters where id = p_char;
  if c.owner_id <> auth.uid() and not is_gm(t.campaign_id) then raise exception 'Non puoi tirare per questo personaggio'; end if;
  if exists (select 1 from rolls where group_id = t.id and character_id = p_char and kind = 'duality') then raise exception 'Hai già tirato'; end if;
  if p_hope is not null or p_fear is not null then
    if p_hope not between 1 and 12 or p_fear not between 1 and 12 then raise exception 'I dadi vanno da 1 a 12'; end if;
    h := p_hope; f := p_fear;
  else
    h := 1 + floor(random() * 12)::int; f := 1 + floor(random() * 12)::int;
  end if;
  res := case when h = f then 'crit' when h > f then 'hope' else 'fear' end;
  insert into rolls (campaign_id, character_id, user_id, roller_name, label, hope_die, fear_die, adv_die,
                     modifier, total, outcome, group_id, pending, manual)
  values (t.campaign_id, c.id, auth.uid(), c.name, trim('Tiro Combinato ' || coalesce(p_label, '')), h, f, 0,
          coalesce(p_modifier, 0), h + f + coalesce(p_modifier, 0), res, t.id, true, p_hope is not null)
  returning * into r;
  update tag_teams set updated_at = now() where id = t.id;
  return r;
end $$;

create or replace function public.tag_resolve(p_tag uuid, p_roll uuid)
returns public.tag_teams language plpgsql security definer set search_path = public as $$
declare t tag_teams; r rolls; eff jsonb; cid uuid; nh int; ns int; fb int; ids uuid[];
begin
  select * into t from tag_teams where id = p_tag for update;
  if not found or t.status <> 'joined' then raise exception 'Il Tiro Combinato non è pronto'; end if;
  if auth.uid() not in (t.initiator_user, t.partner_user) and not is_gm(t.campaign_id) then raise exception 'Non partecipi a questo tiro'; end if;
  if t.difficulty is null then raise exception 'Il master non ha ancora fissato la Difficoltà'; end if;
  if (select count(*) from rolls where group_id = t.id and kind = 'duality') < 2 then raise exception 'Mancano ancora dei tiri'; end if;
  select * into r from rolls where id = p_roll and group_id = t.id and kind = 'duality';
  if not found then raise exception 'Tiro non valido'; end if;
  ids := array[t.initiator_char, t.partner_char];
  if r.outcome = 'fear' then
    select fear into fb from campaigns where id = t.campaign_id for update;
    update campaigns set fear = least(fb + 2, 12) where id = t.campaign_id;
    eff := jsonb_build_object('fear', least(fb + 2, 12) - fb);
  else
    eff := jsonb_build_object('hope', '{}'::jsonb, 'stress', '{}'::jsonb);
    foreach cid in array ids loop
      select hope, stress_marked into nh, ns from characters where id = cid for update;
      update characters
         set hope = least(hope + 1, coalesce((data->>'hope_max')::int, 6)),
             stress_marked = case when r.outcome = 'crit' then greatest(stress_marked - 1, 0) else stress_marked end
       where id = cid;
      eff := jsonb_set(eff, array['hope', cid::text], to_jsonb((select hope from characters where id = cid) - nh));
      eff := jsonb_set(eff, array['stress', cid::text], to_jsonb(ns - (select stress_marked from characters where id = cid)));
    end loop;
  end if;
  delete from rolls where group_id = t.id and kind = 'duality' and id <> r.id;
  update rolls set pending = false, effects = eff,
         label = trim(label || case when r.outcome = 'crit' or r.total >= t.difficulty then ' (riuscito)' else ' (fallito)' end)
   where id = r.id;
  update tag_teams set status = 'resolved', chosen_roll = r.id,
         success = (r.outcome = 'crit' or r.total >= t.difficulty), updated_at = now()
   where id = t.id returning * into t;
  return t;
end $$;

grant execute on function public.tag_open(uuid) to authenticated;
grant execute on function public.tag_join(uuid, uuid) to authenticated;
grant execute on function public.tag_cancel(uuid) to authenticated;
grant execute on function public.tag_set_difficulty(uuid, int) to authenticated;
grant execute on function public.tag_roll(uuid, uuid, int, text, int, int) to authenticated;
grant execute on function public.tag_resolve(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
--  Migrazione 10: Conti alla rovescia.
--  Il master li crea e li muove; i giocatori vedono quelli visibili.
--  "auto_tick": scende di 1 a ogni tiro di Dualità dei giocatori.
-- ---------------------------------------------------------------------
create table if not exists public.countdowns (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 80),
  note        text not null default '' check (char_length(note) <= 400),
  max         int  not null default 4 check (max between 1 and 20),
  value       int  not null default 4 check (value between 0 and 20),
  kind        text not null default 'consequence' check (kind in ('progress','consequence')),
  visible     boolean not null default true,
  auto_tick   boolean not null default false,
  loop        boolean not null default false,
  sort        int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists countdowns_campaign on public.countdowns(campaign_id, sort);
alter table public.countdowns enable row level security;
grant select, insert, update, delete on public.countdowns to authenticated;
drop policy if exists "countdowns read"  on public.countdowns;
drop policy if exists "countdowns write" on public.countdowns;
create policy "countdowns read"  on public.countdowns for select to authenticated
  using (is_gm(campaign_id) or (visible and is_member(campaign_id)));
create policy "countdowns write" on public.countdowns for all to authenticated
  using (is_gm(campaign_id)) with check (is_gm(campaign_id));
alter table public.countdowns replica identity full;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'countdowns') then
    alter publication supabase_realtime add table public.countdowns;
  end if;
end $$;

-- ogni tiro di Dualità di un PG (non di reazione, non combinato) fa scendere i conti automatici
create or replace function public.countdowns_on_roll()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'duality' and new.character_id is not null and not new.reaction and new.group_id is null then
    update countdowns
       set value = case when value - 1 <= 0 and loop then max else greatest(value - 1, 0) end,
           updated_at = now()
     where campaign_id = new.campaign_id and auto_tick and value > 0;
  end if;
  return new;
end $$;
drop trigger if exists rolls_tick_countdowns on public.rolls;
create trigger rolls_tick_countdowns after insert on public.rolls
  for each row execute function public.countdowns_on_roll();

-- ---------------------------------------------------------------------
--  Migrazione 11: Scontri e avversari personalizzati (solo master).
--  units = [{"uid","adv","name","hp","stress","defeated","note"}]
-- ---------------------------------------------------------------------
create table if not exists public.encounters (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 80),
  units       jsonb not null default '[]'::jsonb,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists encounters_campaign on public.encounters(campaign_id, updated_at desc);
alter table public.encounters enable row level security;
grant select, insert, update, delete on public.encounters to authenticated;
drop policy if exists "encounters gm" on public.encounters;
create policy "encounters gm" on public.encounters for all to authenticated
  using (is_gm(campaign_id)) with check (is_gm(campaign_id));

create table if not exists public.custom_adversaries (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.custom_adversaries enable row level security;
grant select, insert, update, delete on public.custom_adversaries to authenticated;
drop policy if exists "custom adversaries owner" on public.custom_adversaries;
create policy "custom adversaries owner" on public.custom_adversaries for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------
--  Migrazione 12: Homebrew del master.
--  Il master crea armi, armature, oggetti e capacità nel compendio della
--  campagna e li assegna ai PG. I giocatori possono usarli (equipaggiarli,
--  segnare usi e quantità, scartarli) ma non crearli né modificarli.
-- ---------------------------------------------------------------------
create table if not exists public.campaign_homebrew (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists campaign_homebrew_campaign on public.campaign_homebrew(campaign_id, created_at);
alter table public.campaign_homebrew enable row level security;
grant select, insert, update, delete on public.campaign_homebrew to authenticated;
drop policy if exists "campaign homebrew gm" on public.campaign_homebrew;
create policy "campaign homebrew gm" on public.campaign_homebrew for all to authenticated
  using (is_gm(campaign_id)) with check (is_gm(campaign_id));

-- definizioni homebrew della scheda, senza i campi che cambiano giocando
create or replace function public.homebrew_defs(p_data jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(e - 'used' - 'quantity'), '[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(p_data->'homebrew') = 'array'
                                 then p_data->'homebrew' else '[]'::jsonb end) e;
$$;

-- solo il master aggiunge o modifica l'homebrew di un PG; il giocatore può solo
-- usarlo o toglierlo. L'homebrew già presente sulle schede resta com'è.
create or replace function public.characters_homebrew_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_new jsonb := homebrew_defs(new.data);
  v_old jsonb := case when tg_op = 'UPDATE' then homebrew_defs(old.data) else '[]'::jsonb end;
begin
  if auth.uid() is null or is_gm(new.campaign_id) then return new; end if;
  if exists (select 1 from jsonb_array_elements(v_new) x
             where not exists (select 1 from jsonb_array_elements(v_old) o where o = x)) then
    raise exception 'Solo il master può creare o modificare l''homebrew.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists characters_homebrew_guard on public.characters;
create trigger characters_homebrew_guard before insert or update on public.characters
  for each row execute function public.characters_homebrew_guard();

-- fa vedere subito le tabelle nuove all'app (senza aspettare la cache di Supabase)
-- ---------------------------------------------------------------------
--  Schede personali: una campagna "solo" nascosta per utente, max 5 PG
-- ---------------------------------------------------------------------
alter table public.campaigns add column if not exists solo boolean not null default false;
create unique index if not exists campaigns_one_solo on public.campaigns(gm_id) where solo;

create or replace function public.solo_campaign()
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare
  c campaigns;
  code text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  select * into c from campaigns where gm_id = auth.uid() and solo;
  if found then return c; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    code := substr(code,1,3) || '-' || substr(code,4,3);
    exit when not exists (select 1 from campaigns where invite_code = code);
  end loop;
  insert into campaigns (name, description, gm_id, invite_code, solo)
  values ('Schede personali', '', auth.uid(), code, true)
  returning * into c;
  insert into campaign_members (campaign_id, user_id, role) values (c.id, auth.uid(), 'gm');
  return c;
end $$;
grant execute on function public.solo_campaign() to authenticated;

-- Al massimo 5 schede personali
create or replace function public.characters_solo_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from campaigns where id = new.campaign_id and solo)
     and (select count(*) from characters where campaign_id = new.campaign_id) >= 5 then
    raise exception 'Puoi avere al massimo 5 schede personali';
  end if;
  return new;
end $$;
drop trigger if exists characters_solo_limit on public.characters;
create trigger characters_solo_limit before insert on public.characters
  for each row execute function public.characters_solo_limit();

-- Le schede personali non si raggiungono con un codice invito
create or replace function public.join_campaign(p_code text)
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare c campaigns;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  select * into c from campaigns where invite_code = upper(trim(p_code)) and not solo;
  if not found then raise exception 'Nessuna campagna con questo codice'; end if;
  insert into campaign_members (campaign_id, user_id, role)
  values (c.id, auth.uid(), 'player')
  on conflict do nothing;
  return c;
end $$;

-- Scontri: ambienti, bottino e note
alter table public.encounters add column if not exists environments jsonb not null default '[]'::jsonb;
alter table public.encounters add column if not exists loot jsonb not null default '[]'::jsonb;
alter table public.encounters add column if not exists notes text not null default '' check (char_length(notes) <= 20000);

-- Reimpostare la password senza email: l'amministratore genera una password temporanea
create table if not exists public.app_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
-- inserire a mano l'id dell'amministratore: insert into public.app_admins (user_id) values ('...');

alter table public.profiles add column if not exists must_change_password boolean not null default false;

create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = auth.uid())
$$;
grant execute on function public.is_app_admin() to authenticated;

create or replace function public.admin_list_users()
returns table (id uuid, display_name text, email text, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_app_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  return query select u.id, coalesce(p.display_name, ''), u.email::text, u.last_sign_in_at
    from auth.users u left join profiles p on p.id = u.id order by lower(coalesce(p.display_name, u.email));
end $$;
grant execute on function public.admin_list_users() to authenticated;
revoke execute on function public.admin_list_users() from anon;

create or replace function public.admin_reset_password(p_user uuid)
returns text language plpgsql volatile security definer set search_path = public, auth, extensions as $$
declare
  alphabet text := 'abcdefghjkmnpqrstuvwxyz23456789';
  pw text := '';
  i int;
begin
  if not is_app_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  if p_user = auth.uid() then raise exception 'La tua password cambiala dal tuo account'; end if;
  for i in 1..10 loop
    pw := pw || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  update auth.users set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf', 10)), updated_at = now() where id = p_user;
  if not found then raise exception 'Utente non trovato'; end if;
  update profiles set must_change_password = true where id = p_user;
  return pw;
end $$;
grant execute on function public.admin_reset_password(uuid) to authenticated;
revoke execute on function public.admin_reset_password(uuid) from anon;

create or replace function public.password_changed()
returns void language sql volatile security definer set search_path = public as $$
  update profiles set must_change_password = false where id = auth.uid()
$$;
grant execute on function public.password_changed() to authenticated;

-- Logo personale della campagna (al posto dello stemma generato)
alter table public.campaigns add column if not exists logo_url text check (logo_url is null or char_length(logo_url) <= 500);

-- ---------------------------------------------------------------------
--  Wildsea: campagne per gioco, schede personali per gioco, tiro a riserva di d6,
--  nave condivisa e contenuti del manuale (privati, solo per chi ha un account)
-- ---------------------------------------------------------------------
alter table public.campaigns add column if not exists game text not null default 'daggerheart';
alter table public.campaigns drop constraint if exists campaigns_game_check;
alter table public.campaigns add constraint campaigns_game_check check (game in ('daggerheart','wildsea'));
drop index if exists campaigns_one_solo;
create unique index if not exists campaigns_one_solo_game on public.campaigns(gm_id, game) where solo;

drop function if exists public.solo_campaign();
create or replace function public.solo_campaign(p_game text default 'daggerheart')
returns public.campaigns language plpgsql security definer set search_path = public as $$
declare
  c campaigns;
  code text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  if p_game not in ('daggerheart','wildsea') then raise exception 'Gioco non valido'; end if;
  select * into c from campaigns where gm_id = auth.uid() and solo and game = p_game;
  if found then return c; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    code := substr(code,1,3) || '-' || substr(code,4,3);
    exit when not exists (select 1 from campaigns where invite_code = code);
  end loop;
  insert into campaigns (name, description, gm_id, invite_code, solo, game)
  values ('Schede personali', '', auth.uid(), code, true, p_game)
  returning * into c;
  insert into campaign_members (campaign_id, user_id, role) values (c.id, auth.uid(), 'gm');
  return c;
end $$;
grant execute on function public.solo_campaign(text) to authenticated;

-- tiro con la riserva di d6: si tiene il dado più alto dopo la riduzione
alter table public.rolls drop constraint if exists rolls_kind_check;
alter table public.rolls add constraint rolls_kind_check check (kind in ('duality','damage','dice','pool'));

create or replace function public.roll_pool(
  p_campaign  uuid,
  p_character uuid,
  p_label     text,
  p_dice      int,
  p_cut       int default 0,
  p_type      text default 'azione'
) returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  who text;
  arr int[] := '{}';
  kept int[];
  i int; v int;
  top int := 0;
  twist boolean := false;
  res text;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;
  if p_dice is null or p_dice < 1 or p_dice > 8 then raise exception 'La riserva va da 1 a 8 dadi'; end if;
  if p_cut is null or p_cut < 0 or p_cut > 8 then raise exception 'Riduzione non valida'; end if;
  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then raise exception 'Non puoi tirare per questo personaggio'; end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;
  for i in 1..p_dice loop
    v := 1 + floor(random() * 6)::int;
    arr := arr || v;
  end loop;
  -- la riduzione toglie i dadi più alti
  select coalesce(array_agg(x order by x desc), '{}') into kept from (
    select x from unnest(arr) x order by x desc offset p_cut
  ) s;
  if array_length(kept, 1) is null then
    top := 1; res := 'disastro';
  else
    top := kept[1];
    res := case when top = 6 then 'trionfo' when top >= 4 then 'conflitto' else 'disastro' end;
    select exists (select 1 from unnest(kept) x group by x having count(*) > 1) into twist;
  end if;
  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual, kind, dice)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          0, 0, 0, 0, top, null, false, 'pool',
          jsonb_build_object('pool', to_jsonb(arr), 'cut', p_cut, 'kept', to_jsonb(kept), 'result', res, 'twist', twist, 'type', coalesce(p_type,'azione')))
  returning * into r;
  return r;
end $$;
grant execute on function public.roll_pool(uuid, uuid, text, int, int, text) to authenticated;
revoke execute on function public.roll_pool(uuid, uuid, text, int, int, text) from anon;

-- nave della ciurma, una per campagna, modificabile da tutti i membri
create table if not exists public.ws_ships (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.ws_ships enable row level security;
drop policy if exists "ws_ships read" on public.ws_ships;
create policy "ws_ships read" on public.ws_ships for select using (is_member(campaign_id));
drop policy if exists "ws_ships write" on public.ws_ships;
create policy "ws_ships write" on public.ws_ships for insert with check (is_member(campaign_id));
drop policy if exists "ws_ships update" on public.ws_ships;
create policy "ws_ships update" on public.ws_ships for update using (is_member(campaign_id)) with check (is_member(campaign_id));
grant select, insert, update on public.ws_ships to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.ws_ships;
exception when duplicate_object then null; end $$;

-- contenuti dei manuali (testi protetti): leggibili solo da chi ha un account
create table if not exists public.game_content (
  game  text not null,
  kind  text not null,
  id    text not null,
  data  jsonb not null,
  primary key (game, kind, id)
);
alter table public.game_content enable row level security;
drop policy if exists "game_content read" on public.game_content;
create policy "game_content read" on public.game_content for select using (auth.uid() is not null);
revoke all on public.game_content from anon;
grant select on public.game_content to authenticated;

notify pgrst, 'reload schema';

-- Import dei contenuti dei manuali da pacchetto cifrato (supabase/contenuti/*.pgp.b64).
-- La chiave sta in private.app_secrets (name = 'content_key') e NON è in questo file:
-- va inserita a mano nel database.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, value text not null);
create or replace function public.import_game_content(p_game text, p_blob text)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare
  k text;
  j jsonb;
  e jsonb;
  n int := 0;
begin
  select value into k from private.app_secrets where name = 'content_key';
  if k is null then raise exception 'Import disattivato'; end if;
  begin
    j := convert_from(pgp_sym_decrypt_bytea(decode(p_blob, 'base64'), k), 'UTF8')::jsonb;
  exception when others then raise exception 'Pacchetto non valido';
  end;
  if p_game not in ('wildsea','totem') then raise exception 'Gioco non valido'; end if;
  if coalesce((j->>'replace')::boolean, false) then
    delete from game_content where game = p_game;
  end if;
  for e in select * from jsonb_array_elements(j->'items') loop
    insert into game_content(game, kind, id, data) values (p_game, e->>'kind', e->>'id', e->'data')
      on conflict (game, kind, id) do update set data = excluded.data;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.import_game_content(text, text) from public;
grant execute on function public.import_game_content(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Strumenti della Lucciola (viaggio, pericoli, tiri segreti): visibili solo al master
create table if not exists public.ws_gm (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.ws_gm enable row level security;
drop policy if exists "ws_gm all" on public.ws_gm;
create policy "ws_gm all" on public.ws_gm for all using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update on public.ws_gm to authenticated;

-- ---------------------------------------------------------------------
--  Totem: terzo gioco, Moneta del Destino, stato condiviso del tavolo
-- ---------------------------------------------------------------------
alter table public.campaigns drop constraint if exists campaigns_game_check;
alter table public.campaigns add constraint campaigns_game_check check (game in ('daggerheart','wildsea','totem'));
alter table public.rolls drop constraint if exists rolls_kind_check;
alter table public.rolls add constraint rolls_kind_check check (kind in ('duality','damage','dice','pool','coin'));

create or replace function public.roll_coin(p_campaign uuid, p_character uuid, p_label text, p_fatal text)
returns public.rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters;
  r rolls;
  who text;
  side text;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;
  if p_fatal not in ('testa','croce') then raise exception 'Lato fatale non valido'; end if;
  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then raise exception 'Non puoi tirare per questo personaggio'; end if;
    who := ch.name;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;
  side := case when random() < 0.5 then 'testa' else 'croce' end;
  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual, kind, dice)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          0, 0, 0, 0, case when side = p_fatal then 0 else 1 end, null, false, 'coin',
          jsonb_build_object('side', side, 'fatal', p_fatal, 'success', side <> p_fatal))
  returning * into r;
  return r;
end $$;
grant execute on function public.roll_coin(uuid, uuid, text, text) to authenticated;
revoke execute on function public.roll_coin(uuid, uuid, text, text) from anon;

create table if not exists public.table_state (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.table_state enable row level security;
drop policy if exists "table_state read" on public.table_state;
create policy "table_state read" on public.table_state for select using (is_member(campaign_id));
drop policy if exists "table_state write" on public.table_state;
create policy "table_state write" on public.table_state for insert with check (is_gm(campaign_id));
drop policy if exists "table_state update" on public.table_state;
create policy "table_state update" on public.table_state for update using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update on public.table_state to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.table_state;
exception when duplicate_object then null; end $$;
notify pgrst, 'reload schema';

-- Appunti del master: PNG, luoghi, trame, sessioni. Solo il master li vede.
create table if not exists public.gm_notes (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  kind        text not null default 'nota' check (kind in ('sessione','png','luogo','trama','nota')),
  title       text not null default '' check (char_length(title) <= 120),
  body        text not null default '' check (char_length(body) <= 20000),
  pinned      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists gm_notes_campaign_idx on public.gm_notes(campaign_id);
alter table public.gm_notes enable row level security;
drop policy if exists "gm_notes gm" on public.gm_notes;
create policy "gm_notes gm" on public.gm_notes for all using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update, delete on public.gm_notes to authenticated;

alter table public.campaigns add column if not exists archived_at timestamptz;
-- ---------------------------------------------------------------------
--  Un PG per giocatore per campagna; schede personali <-> campagne
-- ---------------------------------------------------------------------
create or replace function public.characters_one_pc()
returns trigger language plpgsql security definer set search_path = public as $$
declare k campaigns;
begin
  if tg_op = 'UPDATE' and new.campaign_id = old.campaign_id and new.owner_id = old.owner_id then return new; end if;
  select * into k from campaigns where id = new.campaign_id;
  if k.solo or new.owner_id = k.gm_id then return new; end if;
  if exists (select 1 from characters where campaign_id = new.campaign_id and owner_id = new.owner_id and id <> new.id) then
    raise exception 'Hai già un personaggio in questa campagna: puoi averne uno solo.';
  end if;
  return new;
end $$;
drop trigger if exists characters_one_pc on public.characters;
create trigger characters_one_pc before insert or update on public.characters
  for each row execute function public.characters_one_pc();

-- Porta una scheda personale in una campagna di cui fai parte
create or replace function public.move_character(p_char uuid, p_campaign uuid)
returns public.characters language plpgsql security definer set search_path = public as $$
declare ch characters; src campaigns; dst campaigns;
begin
  select * into ch from characters where id = p_char;
  if not found or ch.owner_id <> auth.uid() then raise exception 'Personaggio non trovato'; end if;
  select * into src from campaigns where id = ch.campaign_id;
  if not src.solo then raise exception 'Si possono spostare solo le schede personali'; end if;
  select * into dst from campaigns where id = p_campaign;
  if not found or dst.solo or not is_member(dst.id) then raise exception 'Campagna non trovata'; end if;
  if dst.game <> src.game then raise exception 'La scheda è di un altro gioco'; end if;
  if dst.archived_at is not null then raise exception 'La campagna è archiviata'; end if;
  update characters set campaign_id = dst.id where id = ch.id returning * into ch;
  return ch;
end $$;
grant execute on function public.move_character(uuid, uuid) to authenticated;

-- Lascia la campagna: i tuoi PG tornano tra le schede personali,
-- mentre al master ne resta una copia come PNG.
create or replace function public.leave_campaign(p_campaign uuid)
returns int language plpgsql security definer set search_path = public as $$
declare k campaigns; s campaigns; ch characters; n int := 0;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  select * into k from campaigns where id = p_campaign;
  if not found or not exists (select 1 from campaign_members where campaign_id = p_campaign and user_id = auth.uid() and role = 'player') then
    raise exception 'Non fai parte di questa campagna come giocatore';
  end if;
  for ch in select * from characters where campaign_id = p_campaign and owner_id = auth.uid() loop
    if k.game in ('daggerheart','wildsea') then
      s := solo_campaign(k.game);
      if (select count(*) from characters where campaign_id = s.id) >= 5 then
        raise exception 'Le tue schede personali sono piene (massimo 5): liberane una prima di lasciare la campagna.';
      end if;
      insert into characters (campaign_id, owner_id, name, level, hp_max, hp_marked, stress_max, stress_marked, hope, armor_max, armor_marked, data)
      values (s.id, auth.uid(), ch.name, ch.level, ch.hp_max, ch.hp_marked, ch.stress_max, ch.stress_marked, ch.hope, ch.armor_max, ch.armor_marked, ch.data);
      n := n + 1;
    end if;
    update characters set owner_id = k.gm_id where id = ch.id;
  end loop;
  delete from campaign_members where campaign_id = p_campaign and user_id = auth.uid() and role = 'player';
  return n;
end $$;
grant execute on function public.leave_campaign(uuid) to authenticated;
-- ---------------------------------------------------------------------
--  Bozze di creazione del personaggio: restano 7 giorni, poi si cancellano
-- ---------------------------------------------------------------------
create table if not exists public.character_drafts (
  user_id     uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  game        text not null default 'daggerheart',
  name        text not null default '',
  state       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  primary key (user_id, campaign_id)
);
alter table public.character_drafts enable row level security;
drop policy if exists "drafts own" on public.character_drafts;
create policy "drafts own" on public.character_drafts for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and is_member(campaign_id));
grant select, insert, update, delete on public.character_drafts to authenticated;

create or replace function public.character_drafts_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.expires_at := now() + interval '7 days';
  return new;
end $$;
drop trigger if exists character_drafts_touch on public.character_drafts;
create trigger character_drafts_touch before insert or update on public.character_drafts
  for each row execute function public.character_drafts_touch();

create extension if not exists pg_cron;
select cron.unschedule('character-drafts-cleanup') where exists (select 1 from cron.job where jobname = 'character-drafts-cleanup');
select cron.schedule('character-drafts-cleanup', '17 4 * * *', $$delete from public.character_drafts where expires_at < now()$$);

-- Scontri preparati: pronto -> in corso -> concluso, con la Paura da cui partire
alter table public.encounters add column if not exists stage text not null default 'pronto';
alter table public.encounters drop constraint if exists encounters_stage_check;
alter table public.encounters add constraint encounters_stage_check check (stage in ('pronto','in_corso','concluso'));
alter table public.encounters add column if not exists start_fear int check (start_fear between 0 and 12);

alter table public.campaigns add column if not exists theme text not null default '' check (char_length(theme) <= 20);
-- ---------------------------------------------------------------------
--  Inviti all'app: ci si registra solo con un codice generato dall'amministratore
-- ---------------------------------------------------------------------
create table if not exists public.app_invites (
  code        text primary key,
  note        text not null default '' check (char_length(note) <= 80),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  used_by     uuid,
  used_email  text,
  used_at     timestamptz
);
alter table public.app_invites enable row level security;
revoke all on public.app_invites from anon, authenticated;
drop policy if exists "invites admin" on public.app_invites;
create policy "invites admin" on public.app_invites for select to authenticated using (is_app_admin());
grant select on public.app_invites to authenticated;

create or replace function public.create_app_invite(p_note text default '')
returns public.app_invites language plpgsql security definer set search_path = public as $$
declare r app_invites; v_code text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if not is_app_admin() then raise exception 'Solo l''amministratore può creare inviti'; end if;
  loop
    v_code := '';
    for i in 1..8 loop v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
    exit when not exists (select 1 from app_invites where app_invites.code = v_code);
  end loop;
  insert into app_invites (code, note, created_by) values (v_code, coalesce(left(p_note, 80), ''), auth.uid()) returning * into r;
  return r;
end $$;
grant execute on function public.create_app_invite(text) to authenticated;

create or replace function public.delete_app_invite(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_app_admin() then raise exception 'Solo l''amministratore può farlo'; end if;
  delete from app_invites where code = upper(trim(p_code)) and used_at is null;
end $$;
grant execute on function public.delete_app_invite(text) to authenticated;

-- controllo prima della registrazione (solo sì/no, nessun dettaglio)
create or replace function public.check_app_invite(p_code text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from app_invites where code = upper(trim(p_code)) and used_at is null);
$$;
grant execute on function public.check_app_invite(text) to anon, authenticated;

-- il vero blocco: senza un codice valido l'account non viene creato
create or replace function public.require_app_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text := upper(trim(coalesce(new.raw_user_meta_data->>'invite', '')));
begin
  update app_invites set used_by = new.id, used_email = new.email, used_at = now()
   where code = c and used_at is null;
  if not found then raise exception 'INVITO_NON_VALIDO'; end if;
  return new;
end $$;
drop trigger if exists require_app_invite on auth.users;
create trigger require_app_invite before insert on auth.users
  for each row execute function public.require_app_invite();
-- ---------------------------------------------------------------------
--  Privacy: presa visione dell'informativa, export e cancellazione dell'account
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists privacy_version text;
alter table public.profiles add column if not exists privacy_accepted_at timestamptz;

-- alla registrazione la presa visione è registrata insieme al profilo
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name, privacy_version, privacy_accepted_at)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1)),
          nullif(new.raw_user_meta_data->>'privacy', ''),
          case when coalesce(new.raw_user_meta_data->>'privacy', '') <> '' then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

-- registrazione: servono un invito valido e la presa visione dell'informativa
create or replace function public.require_app_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text := upper(trim(coalesce(new.raw_user_meta_data->>'invite', '')));
begin
  if coalesce(new.raw_user_meta_data->>'privacy', '') = '' then raise exception 'PRIVACY_NON_ACCETTATA'; end if;
  update app_invites set used_by = new.id, used_email = new.email, used_at = now()
   where code = c and used_at is null;
  if not found then raise exception 'INVITO_NON_VALIDO'; end if;
  return new;
end $$;

-- chi era già registrato prende visione dalla app (non blocca nulla)
create or replace function public.accept_privacy(p_version text)
returns void language sql security definer set search_path = public as $$
  update profiles set privacy_version = left(p_version, 20), privacy_accepted_at = now() where id = auth.uid();
$$;
grant execute on function public.accept_privacy(text) to authenticated;

-- cancellazione dell'account: le campagne con altri giocatori passano al giocatore
-- entrato per primo, così nessuno perde i propri personaggi; il resto si cancella
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k record; heir uuid;
begin
  if me is null then raise exception 'Devi essere autenticato'; end if;
  for k in select id from campaigns where gm_id = me and not solo loop
    select user_id into heir from campaign_members
     where campaign_id = k.id and user_id <> me order by joined_at nulls last limit 1;
    if heir is not null then
      update campaign_members set role = 'gm' where campaign_id = k.id and user_id = heir;
      update campaigns set gm_id = heir where id = k.id;
    end if;
  end loop;
  delete from app_admins where user_id = me;
  delete from auth.users where id = me;
end $$;
grant execute on function public.delete_my_account() to authenticated;

-- Pagina demo ad accesso libero: i dati restano nel browser dei visitatori.
-- Qui solo l'interruttore (aperta/chiusa) e un contatore: quando cambia, ogni browser
-- cancella i dati demo che aveva salvato.
create table if not exists public.app_settings (key text primary key, value jsonb not null default '{}'::jsonb);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings(key, value) values ('demo', '{"open": false, "epoch": 1}') on conflict (key) do nothing;

create or replace function public.demo_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select value from app_settings where key = 'demo'), '{"open": false, "epoch": 1}'::jsonb)
$$;
revoke all on function public.demo_status() from public;
grant execute on function public.demo_status() to anon, authenticated;

create or replace function public.set_demo(p_open boolean, p_reset boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_epoch int;
begin
  if not public.is_app_admin() then raise exception 'Solo l''amministratore può gestire la demo.'; end if;
  select value into v from app_settings where key = 'demo';
  v_epoch := coalesce((v->>'epoch')::int, 1);
  -- chiudere o azzerare cancella i dati dei visitatori: nuovo contatore
  if p_reset or not p_open then v_epoch := v_epoch + 1; end if;
  v := jsonb_build_object('open', p_open, 'epoch', v_epoch);
  insert into app_settings(key, value) values ('demo', v) on conflict (key) do update set value = excluded.value;
  return v;
end $$;
revoke all on function public.set_demo(boolean, boolean) from public, anon;
grant execute on function public.set_demo(boolean, boolean) to authenticated;

-- Appunti dei giocatori: ognuno ha i suoi; quelli condivisi li vede tutto il tavolo (master compreso).
create table if not exists public.player_notes (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind        text not null default 'nota' check (kind in ('nota','persona','luogo','indizio','obiettivo')),
  title       text not null default '' check (char_length(title) <= 120),
  body        text not null default '' check (char_length(body) <= 20000),
  shared      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists player_notes_campaign_idx on public.player_notes(campaign_id);
alter table public.player_notes enable row level security;
drop policy if exists "player_notes read" on public.player_notes;
create policy "player_notes read" on public.player_notes for select
  using (user_id = auth.uid() or (shared and is_member(campaign_id)));
drop policy if exists "player_notes insert" on public.player_notes;
create policy "player_notes insert" on public.player_notes for insert
  with check (user_id = auth.uid() and is_member(campaign_id));
drop policy if exists "player_notes update" on public.player_notes;
create policy "player_notes update" on public.player_notes for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_member(campaign_id));
drop policy if exists "player_notes delete" on public.player_notes;
create policy "player_notes delete" on public.player_notes for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.player_notes to authenticated;
notify pgrst, 'reload schema';

-- Materiali dal master: lettere, mappe, indizi mandati solo ad alcuni giocatori.
-- recipients vuoto = tutto il tavolo; revealed = da ora lo vedono tutti.
create table if not exists public.handouts (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  title       text not null default '' check (char_length(title) <= 120),
  body        text not null default '' check (char_length(body) <= 20000),
  image_url   text,
  recipients  uuid[] not null default '{}',
  revealed    boolean not null default false,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists handouts_campaign_idx on public.handouts(campaign_id);
alter table public.handouts enable row level security;
drop policy if exists "handouts read" on public.handouts;
create policy "handouts read" on public.handouts for select using (
  is_gm(campaign_id)
  or (sent_at is not null and is_member(campaign_id)
      and (revealed or cardinality(recipients) = 0 or auth.uid() = any(recipients))));
drop policy if exists "handouts gm" on public.handouts;
create policy "handouts gm" on public.handouts for all using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update, delete on public.handouts to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.handouts;
exception when duplicate_object then null; end $$;

-- Riflettore di Daggerheart: chi ha la scena. Lo può passare chiunque sia al tavolo;
-- azzerare i conteggi spetta al master.
create or replace function public.set_spotlight(p_campaign uuid, p_target text, p_reset boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb; s jsonb; counts jsonb;
begin
  if not is_member(p_campaign) then raise exception 'Non sei in questa campagna.'; end if;
  if p_reset and not is_gm(p_campaign) then raise exception 'Solo il master può azzerare il riflettore.'; end if;
  select data into d from table_state where campaign_id = p_campaign for update;
  d := coalesce(d, '{}'::jsonb);
  s := coalesce(d->'spotlight', '{}'::jsonb);
  counts := case when p_reset then '{}'::jsonb else coalesce(s->'counts', '{}'::jsonb) end;
  if p_target is not null and p_target <> coalesce(s->>'id', '') then
    counts := counts || jsonb_build_object(p_target, coalesce((counts->>p_target)::int, 0) + 1);
  end if;
  s := jsonb_build_object('id', p_target, 'at', now(), 'by', auth.uid(), 'counts', counts);
  d := d || jsonb_build_object('spotlight', s);
  insert into table_state(campaign_id, data, updated_at) values (p_campaign, d, now())
    on conflict (campaign_id) do update set data = excluded.data, updated_at = now();
  return s;
end $$;
revoke all on function public.set_spotlight(uuid, text, boolean) from public, anon;
grant execute on function public.set_spotlight(uuid, text, boolean) to authenticated;
notify pgrst, 'reload schema';

-- Prossima sessione: il master propone una o più date, i giocatori dicono se ci sono,
-- il master ne conferma una.
create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  starts_at   timestamptz not null,
  confirmed   boolean not null default false,
  note        text not null default '' check (char_length(note) <= 300),
  created_at  timestamptz not null default now()
);
create index if not exists sessions_campaign_idx on public.sessions(campaign_id, starts_at);
alter table public.sessions enable row level security;
drop policy if exists "sessions read" on public.sessions;
create policy "sessions read" on public.sessions for select using (is_member(campaign_id));
drop policy if exists "sessions gm" on public.sessions;
create policy "sessions gm" on public.sessions for all using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update, delete on public.sessions to authenticated;

create table if not exists public.session_votes (
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  vote       text not null check (vote in ('si','forse','no')),
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
alter table public.session_votes enable row level security;
drop policy if exists "session_votes read" on public.session_votes;
create policy "session_votes read" on public.session_votes for select
  using (exists (select 1 from sessions s where s.id = session_id and is_member(s.campaign_id)));
drop policy if exists "session_votes own" on public.session_votes;
create policy "session_votes own" on public.session_votes for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from sessions s where s.id = session_id and is_member(s.campaign_id)));
grant select, insert, update, delete on public.session_votes to authenticated;
do $$ begin alter publication supabase_realtime add table public.sessions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.session_votes; exception when duplicate_object then null; end $$;
notify pgrst, 'reload schema';

-- Notifiche interne (la campanella): le scrivono i trigger, così arrivano anche a chi
-- in quel momento non ha l'app aperta. Ognuno legge e cancella solo le sue.
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text not null default '',
  link        text not null default '',
  ref         text,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "notifications own read" on public.notifications;
create policy "notifications own read" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notifications own update" on public.notifications;
create policy "notifications own update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications own delete" on public.notifications;
create policy "notifications own delete" on public.notifications for delete using (user_id = auth.uid());
grant select, update, delete on public.notifications to authenticated;
do $$ begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end $$;

-- "sabato 6 dicembre, 21:00" (ora italiana)
create or replace function public.it_when(ts timestamptz) returns text language sql immutable as $$
  select (array['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'])[extract(dow from ts at time zone 'Europe/Rome')::int + 1]
    || ' ' || extract(day from ts at time zone 'Europe/Rome')::int || ' '
    || (array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'])[extract(month from ts at time zone 'Europe/Rome')::int]
    || ', ' || to_char(ts at time zone 'Europe/Rome', 'HH24:MI')
$$;

-- avvisa i membri della campagna (escludendo chi ha fatto l'azione); p_role: 'player', 'gm' o null per tutti
create or replace function public.notify_members(p_campaign uuid, p_role text, p_except uuid, p_kind text, p_title text, p_body text, p_link text, p_ref text default null)
returns void language sql security definer set search_path = public as $$
  insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
  select m.user_id, p_campaign, p_kind, p_title, coalesce(p_body, ''), p_link, p_ref
    from campaign_members m
   where m.campaign_id = p_campaign and (p_role is null or m.role = p_role) and m.user_id is distinct from p_except
$$;
revoke all on function public.notify_members(uuid, text, uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.trg_notify_handout() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sent_at is not null and (tg_op = 'INSERT' or old.sent_at is null) then
    if cardinality(new.recipients) = 0 then
      perform notify_members(new.campaign_id, 'player', null, 'materiale', 'Il master ti ha mandato qualcosa', new.title, '#/c/' || new.campaign_id || '/materiali', new.id::text);
    else
      insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
      select m.user_id, new.campaign_id, 'materiale', 'Il master ti ha mandato qualcosa', new.title, '#/c/' || new.campaign_id || '/materiali', new.id::text
        from campaign_members m where m.campaign_id = new.campaign_id and m.user_id = any(new.recipients);
    end if;
  elsif tg_op = 'UPDATE' and new.sent_at is not null and new.revealed and not old.revealed and cardinality(new.recipients) > 0 then
    insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
    select m.user_id, new.campaign_id, 'materiale', 'Nuovo materiale per tutto il tavolo', new.title, '#/c/' || new.campaign_id || '/materiali', new.id::text
      from campaign_members m where m.campaign_id = new.campaign_id and m.role = 'player' and not (m.user_id = any(new.recipients));
  end if;
  return new;
end $$;
drop trigger if exists handouts_notify on public.handouts;
create trigger handouts_notify after insert or update on public.handouts for each row execute function public.trg_notify_handout();

create or replace function public.trg_notify_session() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not new.confirmed then
    perform notify_members(new.campaign_id, 'player', null, 'data', 'Nuova data proposta: ci sei?', it_when(new.starts_at), '#/c/' || new.campaign_id, new.id::text);
  elsif tg_op = 'UPDATE' and new.confirmed and not old.confirmed then
    -- le notifiche "ci sei?" per le altre date non servono più
    delete from notifications n where n.campaign_id = new.campaign_id and n.kind = 'data' and n.read_at is null;
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id, new.id::text);
  elsif tg_op = 'DELETE' and old.confirmed and old.starts_at > now() then
    perform notify_members(old.campaign_id, 'player', null, 'annullata', 'Sessione annullata', 'Era ' || it_when(old.starts_at), '#/c/' || old.campaign_id, old.id::text);
  elsif tg_op = 'DELETE' then
    delete from notifications n where n.ref = old.id::text and n.kind = 'data';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists sessions_notify on public.sessions;
create trigger sessions_notify after insert or update or delete on public.sessions for each row execute function public.trg_notify_session();

create or replace function public.trg_notify_vote() returns trigger language plpgsql security definer set search_path = public as $$
declare s record; who text; what text;
begin
  select * into s from sessions where id = new.session_id;
  select display_name into who from profiles where id = new.user_id;
  what := case new.vote when 'si' then 'ci sarà' when 'forse' then 'forse ci sarà' else 'non ci sarà' end;
  -- una sola notifica per giocatore e data: l'ultima risposta sostituisce la precedente non letta
  delete from notifications where ref = new.session_id::text || ':' || new.user_id::text and read_at is null;
  insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
  select c.gm_id, s.campaign_id, 'voto', coalesce(who, 'Un giocatore') || ' ' || what, it_when(s.starts_at), '#/c/' || s.campaign_id, new.session_id::text || ':' || new.user_id::text
    from campaigns c where c.id = s.campaign_id and c.gm_id <> new.user_id;
  return new;
end $$;
drop trigger if exists session_votes_notify on public.session_votes;
create trigger session_votes_notify after insert or update on public.session_votes for each row execute function public.trg_notify_vote();

create or replace function public.trg_notify_recap() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform notify_members(new.campaign_id, null, new.author_id, 'resoconto', 'Nuovo resoconto', coalesce(nullif(new.title, ''), 'Sessione ' || coalesce(new.number::text, '')), '#/c/' || new.campaign_id || '/storia', new.id::text);
  return new;
end $$;
drop trigger if exists recaps_notify on public.session_recaps;
create trigger recaps_notify after insert on public.session_recaps for each row execute function public.trg_notify_recap();

create or replace function public.trg_notify_pnote() returns trigger language plpgsql security definer set search_path = public as $$
declare who text;
begin
  if new.shared and (tg_op = 'INSERT' or not old.shared) then
    select display_name into who from profiles where id = new.user_id;
    perform notify_members(new.campaign_id, null, new.user_id, 'appunto', coalesce(who, 'Un giocatore') || ' ha condiviso un appunto', coalesce(nullif(new.title, ''), 'Senza titolo'), '#/c/' || new.campaign_id || '/appunti', new.id::text);
  end if;
  return new;
end $$;
drop trigger if exists pnotes_notify on public.player_notes;
create trigger pnotes_notify after insert or update on public.player_notes for each row execute function public.trg_notify_pnote();

-- pulizia: le notifiche più vecchie di 60 giorni spariscono
do $$ begin
  perform cron.schedule('notifications-cleanup', '17 4 * * *', $c$delete from public.notifications where created_at < now() - interval '60 days'$c$);
exception when others then null; end $$;
notify pgrst, 'reload schema';

-- Calendario personale da collegare a Google / Apple / Outlook: un link segreto per
-- utente, letto dalla funzione "calendario" con le sessioni confermate delle sue campagne.
create table if not exists public.calendar_tokens (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  token      text not null unique,
  created_at timestamptz not null default now()
);
alter table public.calendar_tokens enable row level security;
revoke all on public.calendar_tokens from anon, authenticated;

create or replace function public.my_calendar_token(p_regenerate boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Devi essere entrato.'; end if;
  if not p_regenerate then select token into t from calendar_tokens where user_id = auth.uid(); end if;
  if t is null then
    t := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into calendar_tokens(user_id, token) values (auth.uid(), t)
      on conflict (user_id) do update set token = excluded.token, created_at = now();
  end if;
  return t;
end $$;
revoke all on function public.my_calendar_token(boolean) from public, anon;
grant execute on function public.my_calendar_token(boolean) to authenticated;

-- solo per la funzione del calendario (chiave di servizio)
create or replace function public.calendar_feed(p_token text)
returns table(id uuid, starts_at timestamptz, campaign_id uuid, campaign_name text, game text, is_gm boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.campaign_id, c.name, coalesce(c.game, 'daggerheart'), m.role = 'gm'
    from calendar_tokens t
    join campaign_members m on m.user_id = t.user_id
    join campaigns c on c.id = m.campaign_id and c.archived_at is null
    join sessions s on s.campaign_id = c.id and s.confirmed and s.starts_at > now() - interval '60 days'
   where t.token = p_token
   order by s.starts_at
$$;
revoke all on function public.calendar_feed(text) from public, anon, authenticated;
grant execute on function public.calendar_feed(text) to service_role;

-- gli avvisi sulle date portano alla scheda Calendario
update public.notifications set link = link || '/calendario' where kind in ('data','sessione','annullata','voto') and link !~ '/calendario$';
create or replace function public.trg_notify_session() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not new.confirmed then
    perform notify_members(new.campaign_id, 'player', null, 'data', 'Nuova data proposta: ci sei?', it_when(new.starts_at), '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'UPDATE' and new.confirmed and not old.confirmed then
    delete from notifications n where n.campaign_id = new.campaign_id and n.kind = 'data' and n.read_at is null;
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'DELETE' and old.confirmed and old.starts_at > now() then
    perform notify_members(old.campaign_id, 'player', null, 'annullata', 'Sessione annullata', 'Era ' || it_when(old.starts_at), '#/c/' || old.campaign_id || '/calendario', old.id::text);
  elsif tg_op = 'DELETE' then
    delete from notifications n where n.ref = old.id::text and n.kind = 'data';
  end if;
  return coalesce(new, old);
end $$;
create or replace function public.trg_notify_vote() returns trigger language plpgsql security definer set search_path = public as $$
declare s record; who text; what text;
begin
  select * into s from sessions where id = new.session_id;
  select display_name into who from profiles where id = new.user_id;
  what := case new.vote when 'si' then 'ci sarà' when 'forse' then 'forse ci sarà' else 'non ci sarà' end;
  delete from notifications where ref = new.session_id::text || ':' || new.user_id::text and read_at is null;
  insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
  select c.gm_id, s.campaign_id, 'voto', coalesce(who, 'Un giocatore') || ' ' || what, it_when(s.starts_at), '#/c/' || s.campaign_id || '/calendario', new.session_id::text || ':' || new.user_id::text
    from campaigns c where c.id = s.campaign_id and c.gm_id <> new.user_id;
  return new;
end $$;
notify pgrst, 'reload schema';

-- nel calendario esterno: solo le date confermate dal master, e non quelle a cui ho risposto "non ci sono"
create or replace function public.calendar_feed(p_token text)
returns table(id uuid, starts_at timestamptz, campaign_id uuid, campaign_name text, game text, is_gm boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.campaign_id, c.name, coalesce(c.game, 'daggerheart'), m.role = 'gm'
    from calendar_tokens t
    join campaign_members m on m.user_id = t.user_id
    join campaigns c on c.id = m.campaign_id and c.archived_at is null
    join sessions s on s.campaign_id = c.id and s.confirmed and s.starts_at > now() - interval '60 days'
    left join session_votes v on v.session_id = s.id and v.user_id = t.user_id
   where t.token = p_token and v.vote is distinct from 'no'
   order by s.starts_at
$$;
revoke all on function public.calendar_feed(text) from public, anon, authenticated;
grant execute on function public.calendar_feed(text) to service_role;

-- Collegamento vero a Google Calendar: l'app crea un calendario "GdR Companion" nell'account
-- Google dell'utente e ci mette, sposta e toglie le sessioni confermate. I token stanno solo
-- qui e li legge solo la funzione google-calendar (chiave di servizio).
create table if not exists public.google_links (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  refresh_token text not null,
  calendar_id   text not null,
  google_email  text,
  created_at    timestamptz not null default now()
);
create table if not exists public.google_events (
  user_id    uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  event_id   text not null,
  primary key (user_id, session_id)
);
create table if not exists public.google_oauth_states (
  state      text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.google_links enable row level security;
alter table public.google_events enable row level security;
alter table public.google_oauth_states enable row level security;
revoke all on public.google_links, public.google_events, public.google_oauth_states from anon, authenticated;

-- le sessioni che devono stare nel calendario Google di un utente
create or replace function public.google_desired(p_user uuid)
returns table(session_id uuid, starts_at timestamptz, campaign_id uuid, campaign_name text, game text, is_gm boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.campaign_id, c.name, coalesce(c.game, 'daggerheart'), m.role = 'gm'
    from campaign_members m
    join campaigns c on c.id = m.campaign_id and c.archived_at is null
    join sessions s on s.campaign_id = c.id and s.confirmed and s.starts_at > now() - interval '1 day'
    left join session_votes v on v.session_id = s.id and v.user_id = m.user_id
   where m.user_id = p_user and v.vote is distinct from 'no'
$$;
revoke all on function public.google_desired(uuid) from public, anon, authenticated;
grant execute on function public.google_desired(uuid) to service_role;
grant select, insert, update, delete on public.google_links, public.google_events, public.google_oauth_states to service_role;

do $$ begin
  perform cron.schedule('google-oauth-states-cleanup', '23 * * * *', $c$delete from public.google_oauth_states where created_at < now() - interval '1 hour'$c$);
exception when others then null; end $$;

-- la funzione google-calendar (chiave di servizio) deve sapere chi è in una campagna
grant select on public.campaign_members to service_role;

-- Sessioni fissate direttamente (senza proposta): avvisa i giocatori come una conferma
create or replace function public.trg_notify_session() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not new.confirmed then
    perform notify_members(new.campaign_id, 'player', null, 'data', 'Nuova data proposta: ci sei?', it_when(new.starts_at), '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'INSERT' and new.confirmed then
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'UPDATE' and new.confirmed and not old.confirmed then
    delete from notifications n where n.campaign_id = new.campaign_id and n.kind = 'data' and n.read_at is null;
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'DELETE' and old.confirmed and old.starts_at > now() then
    perform notify_members(old.campaign_id, 'player', null, 'annullata', 'Sessione annullata', 'Era ' || it_when(old.starts_at), '#/c/' || old.campaign_id || '/calendario', old.id::text);
  elsif tg_op = 'DELETE' then
    delete from notifications n where n.ref = old.id::text and n.kind = 'data';
  end if;
  return coalesce(new, old);
end $$;

-- Promemoria il giorno prima delle sessioni fissate (cron orario)
alter table public.sessions add column if not exists reminded_at timestamptz;
-- public.session_reminders(): vedi migrazione session_reminders (notifica 'promemoria' a chi non ha risposto + riepilogo al master)
-- select cron.schedule('session-reminders', '41 * * * *', 'select public.session_reminders()');

-- Giro di benvenuto (tour): versione vista, uguale su tutti i dispositivi
alter table public.profiles add column if not exists tour_seen int not null default 0;
create or replace function public.set_tour_seen(p_version int) returns void
language sql security definer set search_path = public as $$
  update profiles set tour_seen = greatest(tour_seen, p_version) where id = auth.uid()
$$;
revoke all on function public.set_tour_seen(int) from public, anon;
grant execute on function public.set_tour_seen(int) to authenticated;

-- ============================================================ Kids on Brooms
alter table public.campaigns drop constraint if exists campaigns_game_check;
alter table public.campaigns add constraint campaigns_game_check check (game in ('daggerheart','wildsea','totem','kob'));
alter table public.rolls drop constraint if exists rolls_kind_check;
alter table public.rolls add constraint rolls_kind_check check (kind in ('duality','damage','dice','pool','coin','kob'));

-- Creazione condivisa al tavolo (confini, tono, la scuola, dicerie, relazioni): una riga per contributo
create table if not exists public.kob_entries (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  kind        text not null check (char_length(kind) <= 30),
  slot        text not null default '' check (char_length(slot) <= 120),
  text        text not null default '' check (char_length(text) <= 2000),
  data        jsonb not null default '{}'::jsonb,
  author_id   uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists kob_entries_campaign on public.kob_entries(campaign_id, created_at);
alter table public.kob_entries enable row level security;
drop policy if exists "kob read" on public.kob_entries;
create policy "kob read" on public.kob_entries for select using (is_member(campaign_id));
drop policy if exists "kob add" on public.kob_entries;
-- author_id nullo = contributo anonimo (per i confini)
create policy "kob add" on public.kob_entries for insert with check (is_member(campaign_id) and (author_id = auth.uid() or author_id is null));
drop policy if exists "kob edit" on public.kob_entries;
create policy "kob edit" on public.kob_entries for update using (is_gm(campaign_id) or author_id = auth.uid()) with check (is_member(campaign_id));
drop policy if exists "kob del" on public.kob_entries;
create policy "kob del" on public.kob_entries for delete using (is_gm(campaign_id) or author_id = auth.uid());
-- solo l'id negli eventi di cancellazione: i testi (anche anonimi) non escono dalla campagna
alter table public.kob_entries replica identity default;
do $$ begin
  alter publication supabase_realtime add table public.kob_entries;
exception when duplicate_object then null; end $$;

-- Prova di Kids on Brooms: dado di caratteristica (con Colpo di Fortuna), dado magia d4, bonus,
-- Segnalini Avversità spesi e guadagnati (aggiornati sulla scheda, in un colpo solo)
create or replace function public.roll_kob(
  p_campaign uuid, p_character uuid, p_label text, p_sides int, p_target int,
  p_half boolean default false, p_magic boolean default false, p_bonus int default 0,
  p_tokens int default 0, p_help int default 0, p_penalty int default 0, p_stat text default '', p_mode text default 'avventata',
  p_gain int default 1, p_token_value int default 1
) returns rolls language plpgsql security definer set search_path = public as $$
declare
  ch characters; r rolls; who text;
  arr int[] := '{}'; v int; base int := 0; md int := null; tot int; ok boolean; have int;
begin
  if not is_member(p_campaign) then raise exception 'Non fai parte di questa campagna'; end if;
  if p_sides not in (4,6,8,10,12,20) then raise exception 'Dado non valido'; end if;
  if p_target is not null and (p_target < 0 or p_target > 60) then raise exception 'Difficoltà non valida'; end if;
  if coalesce(p_tokens,0) < 0 or p_tokens > 30 or coalesce(p_help,0) < 0 or p_help > 30 then raise exception 'Segnalini non validi'; end if;
  if abs(coalesce(p_bonus,0)) > 30 or coalesce(p_penalty,0) < 0 or p_penalty > 3 then raise exception 'Bonus non validi'; end if;
  if coalesce(p_gain,1) not in (1,2) or coalesce(p_token_value,1) not in (1,2) then raise exception 'Valori non validi'; end if;
  if p_character is not null then
    select * into ch from characters where id = p_character and campaign_id = p_campaign for update;
    if not found then raise exception 'Personaggio non trovato'; end if;
    if ch.owner_id <> auth.uid() and not is_gm(p_campaign) then raise exception 'Non puoi tirare per questo personaggio'; end if;
    who := ch.name;
    have := coalesce((ch.data->>'tokens')::int, 0);
    if p_tokens > have then raise exception 'Non hai abbastanza Segnalini Avversità'; end if;
  else
    select display_name into who from profiles where id = auth.uid();
  end if;
  if p_half then
    base := p_sides / 2; arr := array[base];
  else
    v := 1 + floor(random() * p_sides)::int; arr := array[v]; base := v;
    -- Colpo di Fortuna: col massimo del dado, se non basta ancora, si ritira e si somma
    while v = p_sides and p_target is not null and base < p_target loop
      v := 1 + floor(random() * p_sides)::int; arr := arr || v; base := base + v;
    end loop;
  end if;
  if p_magic then md := 1 + floor(random() * 4)::int; end if;
  tot := base + coalesce(md,0) + coalesce(p_bonus,0) + coalesce(p_tokens,0) * coalesce(p_token_value,1) + coalesce(p_help,0) - coalesce(p_penalty,0);
  ok := case when p_target is null then null else tot >= p_target end;
  if p_character is not null then
    update characters set data = jsonb_set(data, '{tokens}', to_jsonb(greatest(0, have - coalesce(p_tokens,0) + case when ok = false then coalesce(p_gain,1) else 0 end)))
      where id = p_character;
  end if;
  insert into rolls (campaign_id, character_id, user_id, roller_name, label,
                     hope_die, fear_die, adv_die, modifier, total, outcome, manual, kind, dice)
  values (p_campaign, p_character, auth.uid(), coalesce(who,''), coalesce(p_label,''),
          0, 0, 0, coalesce(p_bonus,0), tot, null, false, 'kob',
          jsonb_build_object('sides', p_sides, 'rolls', to_jsonb(arr), 'half', p_half, 'magic', md, 'bonus', coalesce(p_bonus,0),
            'tokens', coalesce(p_tokens,0), 'token_value', coalesce(p_token_value,1), 'help', coalesce(p_help,0), 'penalty', coalesce(p_penalty,0),
            'target', p_target, 'success', ok, 'margin', case when p_target is null then null else tot - p_target end,
            'stat', coalesce(p_stat,''), 'mode', coalesce(p_mode,'avventata'), 'lucky', array_length(arr,1) > 1, 'gain', case when ok = false then coalesce(p_gain,1) else 0 end))
  returning * into r;
  return r;
end $$;
revoke all on function public.roll_kob(uuid,uuid,text,int,int,boolean,boolean,int,int,int,int,text,text,int,int) from public, anon;
grant execute on function public.roll_kob(uuid,uuid,text,int,int,boolean,boolean,int,int,int,int,text,text,int,int) to authenticated;
create or replace function public.import_game_content(p_game text, p_blob text)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare
  k text;
  j jsonb;
  e jsonb;
  n int := 0;
begin
  select value into k from private.app_secrets where name = 'content_key';
  if k is null then raise exception 'Import disattivato'; end if;
  begin
    j := convert_from(pgp_sym_decrypt_bytea(decode(p_blob, 'base64'), k), 'UTF8')::jsonb;
  exception when others then raise exception 'Pacchetto non valido';
  end;
  if p_game not in ('wildsea','totem','kob') then raise exception 'Gioco non valido'; end if;
  if coalesce((j->>'replace')::boolean, false) then
    delete from game_content where game = p_game;
  end if;
  for e in select * from jsonb_array_elements(j->'items') loop
    insert into game_content(game, kind, id, data) values (p_game, e->>'kind', e->>'id', e->'data')
      on conflict (game, kind, id) do update set data = excluded.data;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.import_game_content(text, text) from public;
grant execute on function public.import_game_content(text, text) to anon, authenticated;


-- ---------------------------------------------------------------------
-- Il master toglie un giocatore: le schede del giocatore restano al master come PNG
-- e, se il giocatore ha spazio tra le schede personali, ne riceve una copia.
create or replace function public.remove_member(p_campaign uuid, p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare k campaigns; s campaigns; ch characters; n int := 0;
begin
  if auth.uid() is null then raise exception 'Devi essere autenticato'; end if;
  select * into k from campaigns where id = p_campaign;
  if not found or k.gm_id <> auth.uid() then raise exception 'Solo il master può togliere i giocatori'; end if;
  if p_user = k.gm_id then raise exception 'Il master non può togliere sé stesso'; end if;
  if not exists (select 1 from campaign_members where campaign_id = p_campaign and user_id = p_user and role = 'player') then
    raise exception 'Questa persona non fa parte della campagna';
  end if;
  for ch in select * from characters where campaign_id = p_campaign and owner_id = p_user loop
    if k.game in ('daggerheart','wildsea') then
      select * into s from campaigns where gm_id = p_user and solo and coalesce(game,'daggerheart') = k.game limit 1;
      if found and (select count(*) from characters where campaign_id = s.id) < 5 then
        insert into characters (campaign_id, owner_id, name, level, hp_max, hp_marked, stress_max, stress_marked, hope, armor_max, armor_marked, data)
        values (s.id, p_user, ch.name, ch.level, ch.hp_max, ch.hp_marked, ch.stress_max, ch.stress_marked, ch.hope, ch.armor_max, ch.armor_marked, ch.data);
        n := n + 1;
      end if;
    end if;
    update characters set owner_id = k.gm_id where id = ch.id;
  end loop;
  delete from campaign_members where campaign_id = p_campaign and user_id = p_user and role = 'player';
  return n;
end $$;
revoke execute on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
--  Notifiche sui dispositivi (web push + app Android): vedi migrazione push_notifications
--  push_subscriptions, save_push_subscription, profiles.push_off, set_push_off,
--  push_private (chiavi VAPID create dalla funzione "push", segreto del trigger),
--  push_public_key(), notifications.pushed_at, trigger notifications_push (pg_net → funzione push).
--  grant select, insert, update, delete on push_private, push_subscriptions to service_role.

-- ---------------------------------------------------------------------
-- I giocatori possono proporre date (fissare e annullare restano del master)
alter table public.sessions add column if not exists proposed_by uuid references auth.users(id) on delete set null default auth.uid();
drop policy if exists "sessions propose" on public.sessions;
create policy "sessions propose" on public.sessions for insert to authenticated
  with check (is_member(campaign_id) and not confirmed and proposed_by = auth.uid());
drop policy if exists "sessions withdraw" on public.sessions;
create policy "sessions withdraw" on public.sessions for delete to authenticated
  using (proposed_by = auth.uid() and not confirmed);
grant insert, delete on public.sessions to authenticated;

create or replace function public.trg_notify_session() returns trigger
language plpgsql security definer set search_path = public as $$
declare gm uuid; who text;
begin
  if tg_op = 'INSERT' and not new.confirmed then
    select gm_id into gm from campaigns where id = new.campaign_id;
    if new.proposed_by is not null and new.proposed_by <> gm then
      -- proposta di un giocatore: lui ci sta di sicuro, avviso tutti gli altri (master compreso)
      insert into session_votes(session_id, user_id, vote) values (new.id, new.proposed_by, 'si') on conflict do nothing;
      select coalesce(display_name, 'Un giocatore') into who from profiles where id = new.proposed_by;
      perform notify_members(new.campaign_id, null, new.proposed_by, 'data', coalesce(who, 'Un giocatore') || ' propone una data: ci sei?', it_when(new.starts_at), '#/c/' || new.campaign_id || '/calendario', new.id::text);
    else
      perform notify_members(new.campaign_id, 'player', null, 'data', 'Nuova data proposta: ci sei?', it_when(new.starts_at), '#/c/' || new.campaign_id || '/calendario', new.id::text);
    end if;
  elsif tg_op = 'INSERT' and new.confirmed then
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'UPDATE' and new.confirmed and not old.confirmed then
    delete from notifications n where n.campaign_id = new.campaign_id and n.kind = 'data' and n.read_at is null;
    perform notify_members(new.campaign_id, 'player', null, 'sessione', 'Si gioca ' || it_when(new.starts_at), '', '#/c/' || new.campaign_id || '/calendario', new.id::text);
  elsif tg_op = 'DELETE' and old.confirmed and old.starts_at > now() then
    perform notify_members(old.campaign_id, 'player', null, 'annullata', 'Sessione annullata', 'Era ' || it_when(old.starts_at), '#/c/' || old.campaign_id || '/calendario', old.id::text);
  elsif tg_op = 'DELETE' then
    delete from notifications n where n.ref = old.id::text and n.kind = 'data';
  end if;
  return coalesce(new, old);
end $$;

-- ---------------------------------------------------------------------
-- Se tutti i giocatori rispondono "ci sono" a una data proposta, si fissa da sola
create or replace function public.trg_session_autofix() returns trigger
language plpgsql security definer set search_path = public as $$
declare s sessions; gm uuid; n_players int; n_yes int;
begin
  if new.vote <> 'si' then return new; end if;
  select * into s from sessions where id = new.session_id;
  if not found or s.confirmed or s.starts_at < now() then return new; end if;
  -- le date proposte da un giocatore le conferma comunque il master (deve esserci anche lui)
  select gm_id into gm from campaigns where id = s.campaign_id;
  if s.proposed_by is not null and s.proposed_by <> gm then return new; end if;
  select count(*) into n_players from campaign_members where campaign_id = s.campaign_id and role = 'player';
  select count(*) into n_yes from session_votes v join campaign_members m on m.user_id = v.user_id and m.campaign_id = s.campaign_id and m.role = 'player'
   where v.session_id = s.id and v.vote = 'si';
  if n_players > 0 and n_yes >= n_players then
    update sessions set confirmed = true where id = s.id;
    perform notify_members(s.campaign_id, 'gm', null, 'sessione', 'Ci sono tutti: si gioca ' || it_when(s.starts_at), 'Data fissata in automatico', '#/c/' || s.campaign_id || '/calendario', s.id::text);
  end if;
  return new;
end $$;
drop trigger if exists session_autofix on public.session_votes;
create trigger session_autofix after insert or update of vote on public.session_votes for each row execute function public.trg_session_autofix();

-- trg_notify_vote: niente avviso "X ci sarà" per chi ha proposto la data (ci sta di sicuro)
-- né quando con quel voto la data si fissa da sola (il master riceve già "Ci sono tutti"): vedi migrazione vote_notify_no_doubles

-- ---------------------------------------------------------------------
--  Mappe condivise (migrazione "maps"): tabelle maps e map_tokens (lettura ai membri,
--  scrittura al master), move_token() per i giocatori (solo il proprio PG, mappa non bloccata),
--  set_active_map() (una sola mappa in tavola), realtime su entrambe le tabelle.

-- Nebbia sulle mappe (migrazione map_fog): maps.fog_on, fog (bytea, 1 bit per cella = svelato),
-- fog_cols, fog_rows, fog_auto (raggio della visione dei PG); move_token svela il cerchio intorno al PG.

-- Schermo esterno (migrazione map_screens): map_screens(campaign_id, code), screen_code() per il master,
-- screen_state(code) leggibile senza accesso: mappa in tavola + segnalini. I movimenti in diretta passano
-- dal canale broadcast "map:<campaign_id>".
-- move_token_path(token, x, y, path real[]): come move_token ma svela anche lungo il percorso (visione dei PG)

-- Muri (migrazione map_walls): maps.walls (bytea, 1 bit per cella = muro), wall_cols, wall_rows;
-- wall_line_free() e move_token_path() con linea di vista (la visione non passa i muri);
-- screen_state include i muri (migrazione screen_state_walls).

-- Stanze (migrazioni map_rooms, map_rooms_manual, map_dim_explored): maps.rooms (un byte per cella della
-- nebbia = numero della stanza), room_reveal, rooms_manual, dim_explored; move_token_path svela la stanza intera.

-- campaigns.hidden_tabs (migrazione campaign_hidden_tabs): schede extra spente dal master
-- ---------------------------------------------------------------------
--  Oneshot: il master crea i PG e li assegna ai giocatori
-- ---------------------------------------------------------------------
alter table public.campaigns add column if not exists oneshot boolean not null default false;

-- Il master passa un PG a un giocatore della campagna (p_user null = lo riprende lui).
create or replace function public.assign_character(p_char uuid, p_user uuid)
returns public.characters language plpgsql security definer set search_path = public as $$
declare ch characters; k campaigns; target uuid;
begin
  select * into ch from characters where id = p_char;
  if not found then raise exception 'Personaggio non trovato'; end if;
  select * into k from campaigns where id = ch.campaign_id;
  if k.gm_id <> auth.uid() then raise exception 'Solo il master può assegnare i personaggi'; end if;
  target := coalesce(p_user, k.gm_id);
  if target <> k.gm_id and not exists (select 1 from campaign_members where campaign_id = k.id and user_id = target and role = 'player') then
    raise exception 'Questo giocatore non fa parte della campagna';
  end if;
  if exists (select 1 from characters where campaign_id = k.id and owner_id = target and id <> ch.id and target <> k.gm_id) then
    raise exception 'Questo giocatore ha già un personaggio';
  end if;
  update characters set owner_id = target where id = ch.id returning * into ch;
  if target <> k.gm_id then
    insert into notifications(user_id, campaign_id, kind, title, body, link, ref)
    values (target, k.id, 'personaggio', 'Il master ti ha dato un personaggio', ch.name, '#/pg/' || ch.id, ch.id::text);
  end if;
  return ch;
end $$;
revoke all on function public.assign_character(uuid, uuid) from public, anon;
grant execute on function public.assign_character(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
--  Scontro visto dai giocatori: nomi dei nemici e stato descrittivo
--  (Illeso/Ferito/…), scritto dal master; niente PF né difficoltà.
-- ---------------------------------------------------------------------
create table if not exists public.encounter_view (
  campaign_id  uuid primary key references public.campaigns(id) on delete cascade,
  encounter_id uuid,
  name         text not null default '',
  foes         jsonb not null default '[]'::jsonb,
  updated_at   timestamptz not null default now()
);
alter table public.encounter_view enable row level security;
drop policy if exists "encounter_view read" on public.encounter_view;
create policy "encounter_view read" on public.encounter_view for select to authenticated using (is_member(campaign_id));
drop policy if exists "encounter_view insert" on public.encounter_view;
create policy "encounter_view insert" on public.encounter_view for insert to authenticated with check (is_gm(campaign_id));
drop policy if exists "encounter_view update" on public.encounter_view;
create policy "encounter_view update" on public.encounter_view for update to authenticated using (is_gm(campaign_id)) with check (is_gm(campaign_id));
grant select, insert, update on public.encounter_view to authenticated;
alter table public.encounter_view replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.encounter_view;
exception when duplicate_object then null; end $$;
notify pgrst, 'reload schema';
