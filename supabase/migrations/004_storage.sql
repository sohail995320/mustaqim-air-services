insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('customer-documents','customer-documents',false,5242880,array['application/pdf','image/jpeg','image/png','image/webp']),('agency-media','agency-media',true,2097152,array['image/jpeg','image/png','image/webp']) on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy private_document_insert on storage.objects for insert to authenticated with check(bucket_id='customer-documents' and exists(select 1 from public.documents d where d.path=name and d.uploader_id=auth.uid() and d.status='uploading' and d.created_at>now()-interval '24 hours' and private.can_document(d.id)));
create policy private_document_select on storage.objects for select to authenticated using(bucket_id='customer-documents' and exists(select 1 from public.documents d where d.path=name and private.can_document(d.id) and d.status in ('pending','approved','rejected') or d.path=name and d.status='uploading' and d.uploader_id=auth.uid() and private.can_document(d.id)));
create policy media_insert on storage.objects for insert to authenticated with check(bucket_id='agency-media' and private.admin() and name ~ '^[a-f0-9]{64}\.webp$');
create policy media_read on storage.objects for select to authenticated using(bucket_id='agency-media');
create function public.internal_finalize_document(p_actor uuid,p_id uuid,p_sha256 text,p_size integer,p_mime text) returns void language plpgsql security definer set search_path='' as $$declare d public.documents%rowtype; bid uuid; begin
 select * into d from public.documents where id=p_id for update;
 if not found or d.uploader_id<>p_actor or d.status<>'uploading' or d.sha256<>p_sha256 or d.size_bytes<>p_size or d.mime<>p_mime or d.created_at<now()-interval '24 hours' or not exists(select 1 from public.profiles where id=p_actor and active) or not exists(select 1 from storage.objects where bucket_id='customer-documents' and name=d.path) then raise exception 'Upload verification failed'; end if;
 update public.documents set status='pending' where id=p_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id) values(p_actor,'document_finalized','document',p_id);
 for bid in select booking_id from public.booking_documents where document_id=p_id loop perform private.notify(bid,'document','Document uploaded for review'); end loop;
end$$;
create function public.internal_cleanup(p_actor uuid,p_claim boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$declare result jsonb; begin
 if not exists(select 1 from public.profiles where id=p_actor and active and role in ('super_admin','admin')) then raise exception 'Admin required'; end if;
 if p_claim then
  with picked as(select id from public.documents where (status='archived' and archived_at<now()-interval '30 days') or (status='uploading' and created_at<now()-interval '24 hours') or status='purging' order by created_at limit 100 for update skip locked),changed as(update public.documents d set status='purging' from picked p where d.id=p.id returning d.id,d.path)
  select coalesce(jsonb_agg(to_jsonb(changed)),'[]') into result from changed;
 else select coalesce(jsonb_agg(to_jsonb(x)),'[]') into result from(select id,path from public.documents where (status='archived' and archived_at<now()-interval '30 days') or (status='uploading' and created_at<now()-interval '24 hours') or status='purging' order by created_at limit 100)x; end if;
 return result;
end$$;
create function public.internal_mark_purged(p_actor uuid,p_id uuid) returns void language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.profiles where id=p_actor and active and role in ('super_admin','admin')) then raise exception 'Admin required'; end if;
 update public.documents d set status='purged' where id=p_id and status='purging' and not exists(select 1 from storage.objects where bucket_id='customer-documents' and name=d.path);
 if not found then raise exception 'Storage object must be deleted first'; end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id) values(p_actor,'document_purged','document',p_id);
end$$;
revoke all on function public.internal_finalize_document(uuid,uuid,text,integer,text),public.internal_cleanup(uuid,boolean),public.internal_mark_purged(uuid,uuid) from public,anon,authenticated;
grant execute on function public.internal_finalize_document(uuid,uuid,text,integer,text),public.internal_cleanup(uuid,boolean),public.internal_mark_purged(uuid,uuid) to service_role;
