-- Execute as one transaction via scripts/selfhosted-db-query.sh. A rerun fails closed.
set local lock_timeout = '5s';
set local search_path = public, extensions, pg_catalog;
do $$
begin
  if not exists (select from admin_event_settings where id and host_city='Budapest'
    and event_start_date='2026-08-28' and event_end_date='2026-08-30') then
    raise exception 'Expected the active Budapest edition';
  end if;
end $$;

create schema edition_2026;
revoke all on schema edition_2026 from public, anon, authenticated, service_role;
create table public.editions (
  year integer primary key, city text not null, starts date not null, ends date not null,
  first_arrival date not null, last_departure date not null, data_schema name not null unique,
  check (first_arrival <= starts and starts <= ends and ends <= last_departure)
);
insert into editions values
 (2026,'Budapest','2026-08-28','2026-08-30','2026-08-27','2026-08-31','edition_2026'),
 (2027,'Madrid','2027-08-27','2027-08-29','2027-08-26','2027-08-30','public');

-- Move the original relations, including indexes, into the private edition schema.
-- Recreate the live tables from their exact production definitions. No row deletion.
create temporary table rollover_tables (rel name primary key, n bigint) on commit drop;
insert into rollover_tables(rel) select unnest(array[
 'admin_event_settings','partecipanti','alberghi','stanze','stanze_gruppi','partecipanti_stanze',
 'participant_event_arrivals','participant_hostel_check_ins','participant_staff_availability',
 'participation_fee_bank_payments','discussion_meeting_group_assignments','duplicate_false_positives',
 'email_send_log_recipients','email_send_logs','email_templates','webhook_events',
 'event_finance_settings','event_finance_budget_items','event_finance_sponsorships',
 'event_finance_sponsorship_allocations','event_finance_transactions','event_finance_transaction_allocations',
 'tours','tour_bookings','tour_waitlist','tour_settings'
]);
do $$
declare r record; total bigint;
begin
  for r in select rel from rollover_tables order by rel loop
    execute format('lock table public.%I in access exclusive mode',r.rel);
    execute format('select count(*) from public.%I',r.rel) into total;
    update rollover_tables set n=total where rel=r.rel;
  end loop;
end $$;
create table edition_2026.gruppi as table public.gruppi;
create table edition_2026.profili as table public.profili;
create table edition_2026.profili_gruppi as table public.profili_gruppi;
create temporary table rollover_ddl on commit drop as
select 1 ord, format('alter table public.%I add constraint %I %s',rel,conname,pg_get_constraintdef(c.oid)) ddl
 from rollover_tables join pg_constraint c on c.conrelid=rel::regclass and contype='f'
union all select 2,pg_get_triggerdef(t.oid)
 from rollover_tables join pg_trigger t on tgrelid=rel::regclass and not tgisinternal
union all select 3, format('create policy %I on public.%I as %s for %s to %s %s %s',
 policyname,rel,permissive,cmd,array_to_string(roles,','),
 coalesce('using ('||qual||')',''),coalesce('with check ('||with_check||')',''))
 from rollover_tables join pg_policies on tablename=rel and schemaname='public';
do $$
declare r record; total bigint;
begin
  for r in select * from rollover_tables loop
    execute format('alter table public.%I set schema edition_2026',r.rel);
    execute format('select count(*) from edition_2026.%I',r.rel) into total;
    if total <> r.n then raise exception 'Archive count mismatch for %',r.rel; end if;
    execute format('create table public.%I (like edition_2026.%I including all)',r.rel,r.rel);
    execute format('alter table public.%I enable row level security',r.rel);
    execute format('revoke all on public.%I from anon, authenticated, public',r.rel);
    execute format('grant all on public.%I to service_role',r.rel);
    -- Preserve authenticated access only where RLS policies are defined.
    if exists(select from pg_policies where schemaname='edition_2026' and tablename=r.rel) then
      execute format('grant select,insert,update,delete on public.%I to authenticated',r.rel);
    end if;
  end loop;
  -- Archive must never follow changes to shared groups or auth accounts.
  for r in select conrelid::regclass tbl,conname from pg_constraint where contype='f'
    and connamespace='edition_2026'::regnamespace and confrelid not in
    (select oid from pg_class where relnamespace='edition_2026'::regnamespace) loop
    execute format('alter table %s drop constraint %I',r.tbl,r.conname);
  end loop;
  for r in select ddl from rollover_ddl order by ord loop execute r.ddl; end loop;
end $$;
revoke all on all tables in schema edition_2026 from public,anon,authenticated,service_role;
revoke all on all sequences in schema edition_2026 from public,anon,authenticated,service_role;
-- Do not recycle old human-facing payment references.
alter sequence edition_2026.participant_personal_code_seq owned by none;
alter sequence edition_2026.participant_personal_code_seq set schema public;
alter sequence public.participant_personal_code_seq owned by public.partecipanti.personal_code;
grant usage, select on sequence public.participant_personal_code_seq to service_role;

alter table public.admin_event_settings alter column host_city set default 'Madrid',
 alter column event_start_date set default '2027-08-27', alter column event_end_date set default '2027-08-29';
insert into public.admin_event_settings(id,host_city,event_start_date,event_end_date,hostel_check_in_enabled)
 values(true,'Madrid','2027-08-27','2027-08-29',false);
insert into public.tour_settings(id,public_enabled,participant_changes_enabled) values(true,false,false);
insert into public.event_finance_settings(id,event_name) values(true,'Global Friendship Madrid 2027');

-- Shared accounts and group memberships stay in place. Writes go through the guarded APIs.
revoke insert, update, delete, truncate on public.profili, public.partecipanti from authenticated, anon;
alter table public.partecipanti drop constraint partecipanti_user_id_key;
alter table public.partecipanti add column edition_year integer not null default 2027 references public.editions(year)
 check (edition_year=2027), add column luogo_nascita text;
alter table edition_2026.partecipanti add column edition_year integer not null default 2026 check (edition_year=2026);
create table public.people (
 id uuid primary key default gen_random_uuid(), email text not null check (email=lower(trim(email))),
 nome text not null,cognome text not null,telefono text,data_nascita date,luogo_nascita text,
 sesso text,nazione text,paese_residenza text,"città" text,rome_group_id text,
 esigenze_alimentari text,allergie text,disabilita_accessibilita boolean,difficolta_accessibilita text,
 staff_preferences jsonb, source_edition integer references editions(year), updated_at timestamptz not null default now()
);
create index people_email on public.people(email);
-- One identity per active registration, never collapse household members by email.
insert into people(id,email,nome,cognome,telefono,data_nascita,sesso,nazione,paese_residenza,"città",
 rome_group_id,esigenze_alimentari,allergie,disabilita_accessibilita,difficolta_accessibilita,staff_preferences,source_edition)
select p.id,lower(trim(p.email)),p.nome,p.cognome,p.telefono,p.data_nascita,p.sesso,p.nazione,p.paese_residenza,p."città",
 case when lower(trim(p."città"))='roma' then p.gruppo_id end,p.esigenze_alimentari,
 nullif(p.allergie,'false'),p.disabilita_accessibilita,p.difficolta_accessibilita,
 case when s.participant_id is not null then to_jsonb(s)-'participant_id'-'updated_at'-'created_at' end,2026
 from edition_2026.partecipanti p left join edition_2026.participant_staff_availability s on s.participant_id=p.id
 where p.deleted_at is null;
alter table public.partecipanti add column person_id uuid not null references public.people(id);
create unique index active_person_edition on partecipanti(person_id,edition_year) where deleted_at is null;
create unique index active_person_details on partecipanti(lower(trim(email)),lower(trim(nome)),lower(trim(cognome)),data_nascita) where deleted_at is null;

-- Refresh the reusable personal fields without copying stays, payments, consent, notes or documents.
create function public.refresh_person() returns trigger language plpgsql set search_path=public as $$
begin
 if new.person_id is not null and new.deleted_at is null then
   update people set nome=new.nome,cognome=new.cognome,telefono=new.telefono,data_nascita=new.data_nascita,
     luogo_nascita=new.luogo_nascita,sesso=new.sesso,nazione=new.nazione,paese_residenza=new.paese_residenza,
     "città"=new."città",rome_group_id=case when new."città"='Roma' then new.gruppo_id end,
     esigenze_alimentari=new.esigenze_alimentari,allergie=new.allergie,disabilita_accessibilita=new.disabilita_accessibilita,
     difficolta_accessibilita=new.difficolta_accessibilita,updated_at=now()
    where id=new.person_id and email=lower(trim(new.email));
 end if;
 return new;
end $$;
create trigger sync_person after insert or update of nome,cognome,telefono,data_nascita,luogo_nascita,sesso,nazione,
 paese_residenza,"città",gruppo_id,esigenze_alimentari,allergie,disabilita_accessibilita,difficolta_accessibilita
 on partecipanti for each row execute function refresh_person();

create function public.refresh_preferences() returns trigger language plpgsql set search_path=public as $$
begin
 update people set staff_preferences=to_jsonb(new)-'participant_id'-'updated_at'-'created_at', updated_at=now()
 where id=(select person_id from partecipanti where id=new.participant_id);
 return new;
end $$;
create trigger sync_preferences after insert or update on participant_staff_availability
 for each row execute function refresh_preferences();
create or replace function public.calculate_participant_total_fee(
  participant_alloggio_short text,
  participant_alloggio text,
  participant_city text,
  participant_arrival date,
  participant_departure date,
  event_host_city text,
  participant_registration_type text,
  participant_operator_accommodation_preference text
)
returns numeric
language sql
immutable
set search_path = public
as $$
  select (
    case
      when lower(btrim(coalesce(participant_alloggio_short, ''))) in ('autonomous', 'atonoumous')
        or lower(coalesce(participant_alloggio, '')) like '%own accommodation%'
        or lower(coalesce(participant_alloggio, '')) like '%alloggio autonomamente%'
        or (
          nullif(btrim(participant_city), '') is not null
          and lower(btrim(participant_city)) = lower(btrim(event_host_city))
        )
        then 100::numeric
      when participant_arrival = date '2027-08-26'
        and participant_departure = date '2027-08-30'
        then 235::numeric
      else 200::numeric
    end
  ) + (
    case
      when lower(btrim(coalesce(participant_registration_type, ''))) = 'operator - operatore'
        and lower(btrim(coalesce(participant_operator_accommodation_preference, ''))) = 'hotel'
        then 100::numeric
      else 0::numeric
    end
  );
$$;

create or replace function public.partecipanti_set_stay_and_fee()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  host_city_value text := 'Madrid';
  nights integer;
begin
  select settings.host_city
  into host_city_value
  from public.admin_event_settings settings
  where settings.id = true;

  host_city_value := coalesce(nullif(btrim(host_city_value), ''), 'Madrid');
  nights := new.data_partenza - new.data_arrivo;

  new.giorni_permanenza := case
    when nights is not null and nights > 0 then nights
    else null
  end;

  new.quota_totale := public.calculate_participant_total_fee(
    new.alloggio_short,
    new.alloggio,
    new."città",
    new.data_arrivo,
    new.data_partenza,
    host_city_value,
    new.tipo_iscrizione,
    new.preferenza_alloggio_operatore
  );

  return new;
end;
$$;


create table public.registration_countries (
 country text primary key check(length(country) between 1 and 90), group_id text references gruppi(id)
);
create table public.registration_cities (
 country text references registration_countries(country), city text check(length(city) between 1 and 90),
 group_id text references gruppi(id),primary key(country,city)
);
create table public.registration_rome_groups (
 group_id text primary key references gruppi(id), label text not null check(length(label) between 1 and 90), enabled boolean not null default true
);
create unique index country_names on registration_countries(lower(country));
create unique index city_names on registration_cities(country,lower(city));
create unique index rome_group_names on registration_rome_groups(lower(label));

create function public.save_registration_option(kind text, label_input text, parent_country text default null,
 existing_group text default null, active boolean default true) returns void language plpgsql set search_path=public as $$
declare v_label text:=trim(label_input); v_id text;
begin
 if v_label='' or v_label is null then raise exception 'Missing name'; end if;
 perform pg_advisory_xact_lock(hashtext('registration_catalog'));
 if kind='rome' and existing_group is not null then
   update registration_rome_groups set label=v_label,enabled=active where group_id=existing_group;
   if not found then raise exception 'Unknown Rome group'; end if;
   update gruppi set nome=v_label where id=existing_group;
   update partecipanti set gruppo_label=v_label where gruppo_id=existing_group;
   return;
 end if;
 if (kind='country' and v_label<>'Italy') or (kind='city' and parent_country='Italy' and v_label<>'Roma') or kind='rome' then
   select id into v_id from gruppi where lower(trim(nome))=lower(v_label) or lower(id)=lower(v_label)
   order by (id=v_label) desc,id limit 1;
   if v_id is null then
     v_id:=gen_random_uuid()::text;
     insert into gruppi(id,nome) values(v_id,v_label);
   end if;
 end if;
 if kind='country' then insert into registration_countries values(v_label,v_id);
 elsif kind='city' then insert into registration_cities values(parent_country,v_label,v_id);
 elsif kind='rome' then insert into registration_rome_groups values(v_id,v_label,active);
 else raise exception 'Unknown option type'; end if;
end $$;

-- Published form dWxYro. Keep Vicenza and Universitari EUR, omitted by two SHOW rules.
do $$
declare item record; city_name text;
begin
 for item in select * from jsonb_each($data${
 "Austria": [
  "Wien"
 ],
 "Belgium": [
  "Antwerpen",
  "Brussels",
  "Leuven"
 ],
 "Czech Republic": [
  "Prague"
 ],
 "Denmark": [
  "Copenaghen"
 ],
 "France": [
  "Besançon",
  "Charenton",
  "Lyon",
  "Paris"
 ],
 "Germany": [
  "Berlin",
  "Köln",
  "Mönchengladbach",
  "München",
  "Würzburg"
 ],
 "Holland": [
  "Amsterdam",
  "Apeldoorn"
 ],
 "Hungary": [
  "Budapest",
  "Pécs",
  "Szombathely"
 ],
 "Italy": [
  "Bologna",
  "Brindisi",
  "Catania",
  "Colleferro",
  "Firenze",
  "Foggia",
  "Frosinone",
  "Genova",
  "Lecce",
  "Lucca",
  "Mantova",
  "Melito di Porto Salvo",
  "Messina",
  "Milano",
  "Napoli",
  "Novara",
  "Osilo",
  "Padova",
  "Parma",
  "Pavia",
  "Roma",
  "Sassari",
  "Torino",
  "Treviso",
  "Trieste",
  "Vicenza"
 ],
 "Poland": [
  "Chojna",
  "Poznań",
  "Warsaw"
 ],
 "Portugal": [
  "Coimbra",
  "Lisbon",
  "Porto",
  "Santarém"
 ],
 "Romania": [
  "Bucarest",
  "Satu Mare"
 ],
 "Russian Federation": [
  "Moscow"
 ],
 "Slovakia": [
  "Banská Bystrica",
  "Bratislava",
  "Nitra"
 ],
 "Spain": [
  "Barcelona",
  "Madrid",
  "Manresa",
  "Tarragona"
 ],
 "Ukraine": [
  "Ivano-Frankivsk",
  "Kiev",
  "Lviv",
  "Pustomyty",
  "Бориспіль"
 ],
 "United Kingdom": [
  "London"
 ]
}$data$::jsonb) loop
  perform save_registration_option('country',item.key);
  for city_name in select jsonb_array_elements_text(item.value) loop
   perform save_registration_option('city',city_name,item.key);
  end loop;
 end loop;
 for city_name in select jsonb_array_elements_text($data$[
 "Assemblea di Trastevere",
 "Acilia",
 "Castrense",
 "Castel Romano",
 "Corviale",
 "Engim",
 "Esquilino",
 "Fiumicino",
 "Garbatella",
 "Genti di Pace",
 "Laurentino",
 "Magliana",
 "Marconi",
 "Montespaccato",
 "Nomentano",
 "Ostia",
 "Primaporta",
 "Primavalle",
 "Primavalle liceali",
 "San Basilio",
 "San Bartolomeo",
 "Serpentara",
 "Spinaceto",
 "Tor Bella Monaca",
 "Tor Pignattara",
 "Trullo",
 "Tuscolano",
 "Trastevere",
 "Universitari EUR",
 "W La Scuola"
]$data$::jsonb) loop
  perform save_registration_option('rome',city_name);
 end loop;
end $$;

-- Optional personal draft, independent of the edition's completed hostel check-ins.
create table public.person_documents (
 person_id uuid primary key references people(id), details jsonb not null, updated_at timestamptz not null default now()
);
insert into person_documents(person_id,details)
 select p.id,jsonb_build_object('identityDocumentType',d.identity_document_type,
 'identityDocumentNumber',d.identity_document_number,'identityDocumentCountry',d.identity_document_country,
 'identityDocumentIssuingCity',d.identity_document_issuing_city,'identityDocumentIssueDate',d.identity_document_issue_date,
 'identityDocumentExpirationDate',d.identity_document_expiration_date)
 from people p join edition_2026.participant_hostel_check_ins d on d.participant_id=p.id;

create function public.refresh_document() returns trigger language plpgsql set search_path=public as $$
begin
 insert into person_documents(person_id,details)
 select p.id,jsonb_build_object('identityDocumentType',new.identity_document_type,
 'identityDocumentNumber',new.identity_document_number,'identityDocumentCountry',new.identity_document_country,
 'identityDocumentIssuingCity',new.identity_document_issuing_city,'identityDocumentIssueDate',new.identity_document_issue_date,
 'identityDocumentExpirationDate',new.identity_document_expiration_date)
 from people p join partecipanti a on a.person_id=p.id and p.email=lower(trim(a.email))
 where a.id=new.participant_id
 on conflict(person_id) do update set details=excluded.details,updated_at=now();
 return new;
end $$;
create trigger sync_document after insert or update on participant_hostel_check_ins
 for each row execute function refresh_document();

create function public.register_for_madrid(account uuid, person uuid, form jsonb, staff jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
 mail text; v_id uuid; residence text:=form->>'paese_residenza'; city_name text:=form->>'città';
 group_key text; group_name text; arrival date:=(form->>'data_arrivo')::date;
 departure date:=(form->>'data_partenza')::date;
begin
 select lower(trim(email)) into strict mail from auth.users where id=account and email_confirmed_at is not null;
 perform pg_advisory_xact_lock(hashtext(mail));
 if not exists (select from people where id=person and email=mail for update)
   or exists (select from partecipanti where person_id=person and deleted_at is null)
   then raise exception 'Invalid person or duplicate registration' using errcode='23505'; end if;
 if (form->>'privacy_accettata')::boolean is not true or (staff is not null and (form->>'staff_confirmed')::boolean is not true)
  then raise exception 'Confirmation required'; end if;
 if (arrival between '2027-08-26' and '2027-08-28' and departure between '2027-08-28' and '2027-08-30'
     and arrival<=departure) is not true and not (city_name='Madrid' and residence='Spain'
       and arrival is null and departure is null and form->>'partecipa_intero_evento' is not null)
   then raise exception 'Invalid stay'; end if;
 select group_id into strict group_key from registration_countries where country=residence;
 if residence='Italy' then
   if city_name='Roma' then
     select group_id into strict group_key from registration_rome_groups
      where group_id=form->>'rome_group_id' and enabled for share;
   else
     select group_id into group_key from registration_cities where country=residence and city=city_name;
     if not found and (form->>'other_city')::boolean then
       -- Free text may identify an Italian city, never select an unrelated staff group.
       group_key:='city:'||lower(city_name);
       insert into gruppi(id,nome) values(group_key,city_name) on conflict(id) do nothing;
     end if;
   end if;
 elsif not exists(select from registration_cities where country=residence and city=city_name)
   and (form->>'other_city')::boolean is not true then raise exception 'Unknown city'; end if;
 select nome into strict group_name from gruppi where id=group_key;
 insert into partecipanti(user_id,person_id,email,nome,cognome,telefono,data_nascita,luogo_nascita,sesso,nazione,
   paese_residenza,"città",gruppo_id,gruppo_label,gruppo_leader,tipo_iscrizione,data_arrivo,data_partenza,
   alloggio,alloggio_short,preferenza_alloggio_operatore,partecipa_intero_evento,presenza_dettaglio,
   esigenze_alimentari,allergie,disabilita_accessibilita,difficolta_accessibilita,note,privacy_accettata,
   eta,is_minorenne,fee_paid)
 values(account,person,mail,form->>'nome',form->>'cognome',form->>'telefono',(form->>'data_nascita')::date,
   form->>'luogo_nascita',form->>'sesso',form->>'nazione',residence,city_name,group_key,group_name,
   form->>'gruppo_leader',form->>'tipo_iscrizione',arrival,departure,form->>'alloggio',form->>'alloggio_short',
   form->>'preferenza_alloggio_operatore',(form->>'partecipa_intero_evento')::boolean,nullif(form->'presenza_dettaglio','null'::jsonb),
   form->>'esigenze_alimentari',form->>'allergie',(form->>'disabilita_accessibilita')::boolean,form->>'difficolta_accessibilita',
   form->>'note',true,(form->>'eta')::integer,(form->>'eta')::integer<18,0) returning id into v_id;
 if jsonb_typeof(form->'document')='object' then
   insert into person_documents(person_id,details) values(person,form->'document')
   on conflict(person_id) do update set details=excluded.details,updated_at=now();
 end if;
 if staff is not null then
   insert into participant_staff_availability(participant_id,areas,band_role,band_instrument,social_media_tasks,social_media_other)
   values(v_id,array(select jsonb_array_elements_text(staff->'areas')),staff->>'bandRole',staff->>'bandInstrument',
          array(select jsonb_array_elements_text(staff->'socialMediaTasks')),staff->>'socialMediaOther');

 end if;
 return v_id;
end $$;

-- First password / recovery. The emailed code never creates a session on its own.
create table public.account_challenges (
 email text primary key, digest text not null, ip_key text not null,
 sent_at timestamptz not null default now(), attempts int not null default 0
);
create table public.password_accounts (
 account_id uuid primary key references auth.users(id) on delete cascade, activated_at timestamptz not null default now()
);
create function public.request_account_code(mail text, code_digest text, ip_hash text, recovery boolean)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform pg_advisory_xact_lock(hashtext('account_challenges'));
 if not recovery and exists(select from auth.users u join password_accounts a on a.account_id=u.id where lower(u.email)=mail)
 then return 'password'; end if;
 delete from account_challenges where sent_at<now()-interval '1 hour';
 if exists(select from account_challenges where email=mail and sent_at>now()-interval '1 minute') then return 'pending'; end if;
 if (select count(*) from account_challenges where ip_key=ip_hash and sent_at>now()-interval '10 minutes')>=20
   then return 'limited'; end if;
 insert into account_challenges(email,digest,ip_key) values(mail,code_digest,ip_hash)
 on conflict(email) do update set digest=excluded.digest,ip_key=excluded.ip_key,sent_at=now(),attempts=0;
 return 'send';
end $$;
create function public.consume_account_code(mail text, code_digest text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare expected text;
begin
 update account_challenges set attempts=attempts+1 where email=mail and attempts<5
 and sent_at>now()-interval '15 minutes' returning digest into expected;
 if expected is null or expected<>code_digest then return null; end if;
 update account_challenges set attempts=5,digest='' where email=mail;
 return jsonb_build_object('id',(select id from auth.users where lower(email)=mail and deleted_at is null));
end $$;

do $$
declare tbl text; fn regprocedure;
begin
 foreach tbl in array array['editions','people','person_documents','registration_countries','registration_cities',
  'registration_rome_groups','account_challenges','password_accounts'] loop
   execute format('alter table %I enable row level security',tbl);
   execute format('revoke all on %I from public,anon,authenticated',tbl);
   execute format('grant all on %I to service_role',tbl);
 end loop;
 for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('request_account_code','consume_account_code','register_for_madrid','save_registration_option','refresh_person','refresh_preferences','refresh_document') loop
   execute format('revoke execute on function %s from public,anon,authenticated',fn);
   execute format('grant execute on function %s to service_role',fn);
 end loop;
 if exists(select from partecipanti) or exists(select from stanze) or exists(select from alberghi)
 or (select count(*) from people)<>(select count(*) from edition_2026.partecipanti where deleted_at is null)
 or (select count(*) from registration_cities)<>69 or (select count(*) from registration_rome_groups)<>30
 then raise exception 'Madrid migration invariant failed'; end if;
end $$;
notify pgrst,'reload schema';
