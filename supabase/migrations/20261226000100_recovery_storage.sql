insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('summit-recovery', 'summit-recovery', false, 33554432, array['application/json']);

create policy "Summit users can stage their own archives"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'summit-recovery'
  and storage.foldername(name) = array[(select auth.uid())::text]
);

create policy "Summit users can read their own staged archives"
on storage.objects for select to authenticated
using (
  bucket_id = 'summit-recovery'
  and storage.foldername(name) = array[(select auth.uid())::text]
);

create policy "Summit users can remove their own staged archives"
on storage.objects for delete to authenticated
using (
  bucket_id = 'summit-recovery'
  and storage.foldername(name) = array[(select auth.uid())::text]
);
