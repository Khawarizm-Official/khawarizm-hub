-- Opportunity thumbnails: one private Supabase Storage bucket.
-- The browser never receives a storage URL. It uploads through the authenticated admin API and
-- reads through /api/media/opportunity-thumbnails/*, which proxies this bucket server-side.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'opportunity-thumbnails',
  'opportunity-thumbnails',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Intentionally no anon/authenticated policies: storage objects stay private. The server's
-- service-role key bypasses RLS, while the public site reads them only through its media proxy.

notify pgrst, 'reload schema';
