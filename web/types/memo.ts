// 管理者が自分用に残すメモ（web の管理画面だけで使うため shared には置かない）
export type Memo = {
  id: string
  body: string
  created_at: string
  updated_at: string
}
