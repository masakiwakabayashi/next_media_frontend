-- originals/ には GPS などのメタデータが残る原本を置くため、管理者だけが読めるようにする。
-- 変換後の posts/*.webp などそれ以外は、従来どおりログインユーザーが読める。
drop policy "post_images_select" on storage.objects;

create policy "post_images_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'post-images'
    and (name not like 'originals/%' or public.is_admin())
  );
