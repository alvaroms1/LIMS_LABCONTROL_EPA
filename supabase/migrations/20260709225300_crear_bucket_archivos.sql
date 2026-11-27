-- Create a bucket for equipment files (photos and certificates)
insert into storage.buckets (id, name, public)
values ('archivos_equipos', 'archivos_equipos', true)
on conflict (id) do nothing;

-- Create policies for public access and authenticated uploads
create policy "Public Access"
  on storage.objects for select
  using ( bucket_id = 'archivos_equipos' );

create policy "Authenticated Users can upload files"
  on storage.objects for insert
  with check ( bucket_id = 'archivos_equipos' AND auth.role() = 'authenticated' );

create policy "Authenticated Users can update files"
  on storage.objects for update
  using ( bucket_id = 'archivos_equipos' AND auth.role() = 'authenticated' );

create policy "Authenticated Users can delete files"
  on storage.objects for delete
  using ( bucket_id = 'archivos_equipos' AND auth.role() = 'authenticated' );
