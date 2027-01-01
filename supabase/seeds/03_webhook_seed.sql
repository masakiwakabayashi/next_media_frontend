-- ローカル用の Webhook 送信先（本番は Vault に手動で登録する）
-- next_media_image_service の .env の WEBHOOK_SECRET と同じ値にする
select vault.create_secret('http://host.docker.internal:8080/webhooks/storage', 'webhook_url');
select vault.create_secret('local-dev-secret', 'webhook_secret');
