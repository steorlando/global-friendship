-- Append to supabase/madrid_2027.sql for a transactional rehearsal with selfhosted-db-query.sh.
select count(*) as drafts from person_documents;
select count(*) as staff from people where staff_preferences is not null;
select count(*) as old_accommodation from edition_2026.stanze;
select count(*) as current_accommodation from public.stanze;
select count(*) as old_paid from edition_2026.participation_fee_bank_payments;
select has_schema_privilege('authenticated','edition_2026','usage') as archive_exposed,
 has_table_privilege('authenticated','public.person_documents','select') as drafts_exposed,
 has_function_privilege('authenticated','public.register_for_madrid(uuid,uuid,jsonb,jsonb)','execute') as rpc_exposed;
-- Use a temporary sequence for test identifiers so live payment references are unaffected.
create temporary sequence test_code start 1000;
alter table public.partecipanti alter column personal_code set default nextval('test_code')::text;
do $$
declare
 uid uuid:=gen_random_uuid(); pid uuid; registration uuid; example jsonb;
 details_draft jsonb:='{"identityDocumentType":"passport","identityDocumentCountry":"Italy"}';
 mail text:='madrid-test@example.invalid';
begin
 insert into auth.users(id,email,email_confirmed_at) values(uid,mail,now());
 if request_account_code(mail,'test','ip',false)<>'send' or request_account_code(mail,'bad','ip',false)<>'pending' then raise exception 'rate';end if;
 if consume_account_code(mail,'bad') is not null then raise exception 'bad code';end if;
 if (consume_account_code(mail,'test')->>'id')::uuid<>uid then raise exception 'code'; end if;
 if consume_account_code(mail,'test') is not null then raise exception 'replay'; end if;
 insert into people(nome,cognome,email) values('A','Test',mail) returning id into pid;
 example:=jsonb_build_object('nome','A','cognome','Test','paese_residenza','Italy','città','Roma','rome_group_id',
  (select group_id from registration_rome_groups where label='Trastevere'),'privacy_accettata',true,'data_nascita','2000-02-01',
  'data_arrivo','2027-08-26','data_partenza','2027-08-30','eta',27,'document',details_draft);
 registration:=register_for_madrid(uid,pid,example,null);
 if not exists(select from partecipanti where id=registration and gruppo_label='Trastevere' and quota_totale=235)
 or not exists(select from person_documents where person_id=pid and person_documents.details=details_draft)
 or exists(select from participant_hostel_check_ins) or exists(select from participant_staff_availability)
 then raise exception 'Rome'; end if;
 begin
  perform register_for_madrid(uid,pid,example,null);
  raise exception 'duplicate accepted';
 exception when unique_violation then null;end;
 insert into people(nome,cognome,email) values('B','Test',mail) returning id into pid;
 registration:=register_for_madrid(uid,pid,example||'{"nome":"B","città":"Milano","staff_confirmed":true}', '{"areas":["choir"],"socialMediaTasks":[]}');
 if not exists(select from partecipanti where id=registration and gruppo_label='Milano') or not exists(select from participant_staff_availability where participant_id=registration) then raise exception 'Italy'; end if;
 insert into people(nome,cognome,email) values('C','Test',mail) returning id into pid;
 registration:=register_for_madrid(uid,pid,example||'{"nome":"C","paese_residenza":"Spain","città":"Madrid","partecipa_intero_evento":true,"data_arrivo":null,"data_partenza":null}',null);
 if not exists(select from partecipanti where id=registration and gruppo_label='Spain' and quota_totale=100 and data_arrivo is null) then raise exception 'Spain'; end if;
 if (select count(*) from participant_event_arrivals)<>3 then raise exception 'QR'; end if;
end $$;
select gruppo_label,quota_totale,giorni_permanenza from partecipanti;
rollback;
