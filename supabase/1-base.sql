-- Mahabba Éditions : base de données du site.
-- À coller dans Supabase > SQL Editor, puis « Run ». On peut le relancer sans rien perdre.

create schema if not exists prive;

-- Les auteurs affichés sur le site
create table if not exists public.auteurs (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  nom text not null check (char_length(nom) between 2 and 80),
  bio text not null default '' check (char_length(bio) <= 800),
  photo_url text check (photo_url ~ '^(https://|img/)'),
  actif boolean not null default true,
  ordre int not null default 0
);

-- Qui a le droit d'entrer, et avec quel rôle (invisible depuis le site)
create table if not exists prive.comptes (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('auteur', 'dev')),
  auteur_id text references public.auteurs(id),
  check ((role = 'auteur') = (auteur_id is not null))
);

-- Articles et livres
create table if not exists public.contenus (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('Article', 'Livre')),
  titre text not null check (char_length(titre) between 1 and 160),
  theme text not null check (char_length(theme) <= 80),
  texte text not null default '' check (char_length(texte) <= 200000),
  image_url text check (image_url ~ '^(https://|img/)'),
  pdf_url text check (pdf_url ~ '^https://'),
  langue text check (char_length(langue) <= 40),
  pages int check (pages > 0),
  auteur_id text not null references public.auteurs(id),
  co_auteur_id text references public.auteurs(id),
  publie boolean not null default false,
  publie_le timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists contenus_publies on public.contenus (type, publie_le desc) where publie;

-- Un compteur par page et par jour. Aucune information sur les visiteurs.
create table if not exists public.vues (
  jour date not null default current_date,
  page text not null,
  nombre int not null default 0,
  primary key (jour, page)
);

-- Dernier réveil automatique de la base
create table if not exists public.reveil (
  id int primary key check (id = 1),
  dernier timestamptz
);
insert into public.reveil (id) values (1) on conflict do nothing;

-- Le compte de la personne connectée, d'après son e-mail confirmé
create or replace function prive.role_actuel() returns text
language sql stable security definer set search_path = '' as $$
  select c.role from prive.comptes c
  join auth.users u on lower(u.email) = c.email and u.email_confirmed_at is not null
  left join public.auteurs a on a.id = c.auteur_id
  where u.id = auth.uid() and (c.role = 'dev' or a.actif)
$$;
create or replace function prive.auteur_actuel() returns text
language sql stable security definer set search_path = '' as $$
  select c.auteur_id from prive.comptes c
  join auth.users u on lower(u.email) = c.email and u.email_confirmed_at is not null
  join public.auteurs a on a.id = c.auteur_id and a.actif
  where u.id = auth.uid()
$$;
create or replace function prive.auteur_visible(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.auteurs where id = p and actif)
$$;
create or replace function public.mon_compte() returns json
language sql stable security invoker set search_path = '' as $$
  select json_build_object('role', prive.role_actuel(), 'auteur_id', prive.auteur_actuel())
$$;

-- Dates tenues par la base
create or replace function prive.dates_contenu() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.maj_le := now();
  if new.publie and (tg_op = 'INSERT' or not old.publie) and new.publie_le is null then
    new.publie_le := now();
  end if;
  return new;
end $$;
drop trigger if exists dates_contenu on public.contenus;
create trigger dates_contenu before insert or update on public.contenus
  for each row execute function prive.dates_contenu();

-- Seule la développeuse peut activer ou désactiver un auteur
create or replace function prive.garde_auteur() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.actif is distinct from old.actif and auth.uid() is not null
     and prive.role_actuel() is distinct from 'dev' then
    raise exception 'Seule la développeuse peut changer cet accès';
  end if;
  return new;
end $$;
drop trigger if exists garde_auteur on public.auteurs;
create trigger garde_auteur before update on public.auteurs
  for each row execute function prive.garde_auteur();

-- Compter une vue
create or replace function public.compter_vue(p_page text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_page <> 'accueil' and not exists (
    select 1 from public.contenus where id::text = p_page and publie) then
    return;
  end if;
  insert into public.vues (jour, page, nombre) values (current_date, p_page, 1)
  on conflict (jour, page) do update set nombre = public.vues.nombre + 1;
end $$;

-- Lire ses vues : la développeuse voit tout, un auteur seulement ses écrits
create or replace function public.mes_vues(p_jours int) returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_agg(json_build_object('j', jour, 'p', page, 'n', nombre)), '[]'::json)
  from public.vues where jour > current_date - least(p_jours, 400)
$$;

create or replace function public.reveiller() returns timestamptz
language sql security definer set search_path = '' as $$
  update public.reveil set dernier = now() where id = 1 returning dernier
$$;

-- Règles d'accès
alter table public.auteurs enable row level security;
alter table public.contenus enable row level security;
alter table public.vues enable row level security;
alter table public.reveil enable row level security;
alter table prive.comptes enable row level security;

drop policy if exists lire on public.auteurs;
create policy lire on public.auteurs for select to anon, authenticated
  using (actif or (select prive.role_actuel()) = 'dev');
drop policy if exists modifier on public.auteurs;
create policy modifier on public.auteurs for update to authenticated
  using ((select prive.role_actuel()) = 'dev' or id = (select prive.auteur_actuel()))
  with check ((select prive.role_actuel()) = 'dev' or id = (select prive.auteur_actuel()));

drop policy if exists lire on public.contenus;
create policy lire on public.contenus for select to anon, authenticated
  using ((publie and (prive.auteur_visible(auteur_id) or prive.auteur_visible(co_auteur_id)))
    or (select prive.role_actuel()) = 'dev'
    or (select prive.auteur_actuel()) in (auteur_id, co_auteur_id));
drop policy if exists ajouter on public.contenus;
create policy ajouter on public.contenus for insert to authenticated
  with check ((select prive.role_actuel()) = 'dev'
    or (auteur_id = (select prive.auteur_actuel()) and co_auteur_id is null));
drop policy if exists modifier on public.contenus;
create policy modifier on public.contenus for update to authenticated
  using ((select prive.role_actuel()) = 'dev' or (select prive.auteur_actuel()) in (auteur_id, co_auteur_id))
  with check ((select prive.role_actuel()) = 'dev' or (select prive.auteur_actuel()) in (auteur_id, co_auteur_id));
drop policy if exists supprimer on public.contenus;
create policy supprimer on public.contenus for delete to authenticated
  using ((select prive.role_actuel()) = 'dev' or auteur_id = (select prive.auteur_actuel()));

drop policy if exists lire on public.vues;
create policy lire on public.vues for select to authenticated
  using ((select prive.role_actuel()) = 'dev' or exists (
    select 1 from public.contenus c where c.id::text = page
      and (select prive.auteur_actuel()) in (c.auteur_id, c.co_auteur_id)));
drop policy if exists lire on public.reveil;
create policy lire on public.reveil for select to authenticated
  using ((select prive.role_actuel()) = 'dev');

-- Autorisations, au plus juste
revoke all on public.auteurs, public.contenus, public.vues, public.reveil from public, anon, authenticated;
revoke all on prive.comptes from public, anon, authenticated;
grant usage on schema public, prive to anon, authenticated;
grant select on public.auteurs, public.contenus to anon, authenticated;
grant select on public.vues, public.reveil to authenticated;
grant update (nom, bio, photo_url, actif) on public.auteurs to authenticated;
grant insert (type, titre, theme, texte, image_url, pdf_url, langue, pages, auteur_id, publie) on public.contenus to authenticated;
grant update (type, titre, theme, texte, image_url, pdf_url, langue, pages, publie) on public.contenus to authenticated;
grant delete on public.contenus to authenticated;
revoke execute on all functions in schema prive from public;
grant execute on function prive.role_actuel(), prive.auteur_actuel(), prive.auteur_visible(text) to anon, authenticated;
revoke execute on function public.mon_compte(), public.mes_vues(int), public.compter_vue(text), public.reveiller() from public, anon, authenticated;
grant execute on function public.mon_compte(), public.mes_vues(int) to authenticated;
grant execute on function public.compter_vue(text), public.reveiller() to anon, authenticated;

-- Images et PDF (50 Mo au plus par fichier)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medias', 'medias', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
drop policy if exists "mahabba lire" on storage.objects;
create policy "mahabba lire" on storage.objects for select to authenticated
  using (bucket_id = 'medias' and ((select prive.role_actuel()) = 'dev' or (storage.foldername(name))[1] = (select prive.auteur_actuel())));
drop policy if exists "mahabba ajouter" on storage.objects;
create policy "mahabba ajouter" on storage.objects for insert to authenticated
  with check (bucket_id = 'medias' and ((select prive.role_actuel()) = 'dev' or (storage.foldername(name))[1] = (select prive.auteur_actuel())));
drop policy if exists "mahabba supprimer" on storage.objects;
create policy "mahabba supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'medias' and ((select prive.role_actuel()) = 'dev' or (storage.foldername(name))[1] = (select prive.auteur_actuel())));

-- Les deux auteurs et le livre déjà présents sur le site
insert into public.auteurs (id, nom, bio, ordre) values
  ('babacar-ba', 'Babacar BA', 'Co-auteur du Mawlid An-Nabawî (Gamou).', 1),
  ('abdallah-gueye', 'Abdallah GUEYE', 'Co-auteur du Mawlid An-Nabawî (Gamou).', 2)
on conflict (id) do nothing;
insert into public.contenus (type, titre, theme, texte, image_url, pdf_url, langue, auteur_id, co_auteur_id, publie)
select 'Livre', 'Le Mawlid An-Nabawî (Gamou)', 'La Sîra',
  'Fondements, pratiques recommandées et dérives à éviter dans la célébration de la naissance du Meilleur des êtres ﷺ. Un guide clair et documenté sur la définition, l’histoire et la légitimité du Mawlid, pour vivre cette célébration avec compréhension et sincérité.',
  'img/mawlid-an-nabawi-2026.png',
  'https://drive.google.com/file/d/1RKf-ZDW19vxR4jI-QMZgu89nTRYEytH0/view?usp=sharing',
  'Français', 'babacar-ba', 'abdallah-gueye', true
where not exists (select 1 from public.contenus);
