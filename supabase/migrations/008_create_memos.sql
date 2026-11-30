-- メモ（管理者が自分用に残すメモ。記事とは独立していて、本文だけを持つ）
create table public.memos (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index memos_author_id_created_at_idx
  on public.memos (author_id, created_at desc);

create trigger memos_set_updated_at
before update on public.memos
for each row execute function public.set_updated_at();

-- RLS を有効化
ALTER TABLE public.memos ENABLE ROW LEVEL SECURITY;

-- memos: 管理者が、自分の書いたメモだけを読み書きできる。
-- 一般ユーザーは使えず、管理者どうしでもほかの人のメモは見えない（未ログインユーザーも不可）。
CREATE POLICY "memos_select"
  ON public.memos FOR SELECT
  TO authenticated
  USING (public.is_admin() AND author_id = auth.uid());

CREATE POLICY "memos_insert"
  ON public.memos FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin() AND author_id = auth.uid());

-- WITH CHECK も付けて、author_id をほかの人に書き換えられないようにする
CREATE POLICY "memos_update"
  ON public.memos FOR UPDATE
  TO authenticated
  USING (public.is_admin() AND author_id = auth.uid())
  WITH CHECK (public.is_admin() AND author_id = auth.uid());

CREATE POLICY "memos_delete"
  ON public.memos FOR DELETE
  TO authenticated
  USING (public.is_admin() AND author_id = auth.uid());

-- テーブル権限（007 と同じ方針。anon には付与しない）
GRANT SELECT, INSERT, UPDATE, DELETE ON public.memos TO authenticated;
GRANT ALL ON public.memos TO service_role;
