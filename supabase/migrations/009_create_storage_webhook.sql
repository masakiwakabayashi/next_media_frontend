-- post-images バケットへのアップロードを画像最適化サービス
-- (next_media_image_service) に Webhook で通知する。
-- 送信先 URL とシークレットは環境ごとに Vault (webhook_url / webhook_secret) へ登録する。
-- webhook_url が未登録の環境では何も送信しない。

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_storage_object_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url    text;
  v_secret text;
begin
  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'webhook_url';
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'webhook_secret';

  if v_url is null then
    return new;
  end if;

  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Webhook-Secret', coalesce(v_secret, '')
    ),
    body    := jsonb_build_object(
      'type', tg_op,
      'schema', tg_table_schema,
      'table', tg_table_name,
      'record', to_jsonb(new),
      'old_record', null
    )
  );

  return new;
end;
$$;

create trigger on_post_image_uploaded
after insert on storage.objects
for each row
when (new.bucket_id = 'post-images')
execute function public.notify_storage_object_insert();
