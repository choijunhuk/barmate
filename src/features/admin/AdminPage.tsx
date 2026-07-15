import { useEffect, useState } from 'react'
import { data } from '../../lib/data'
import { Loading } from '../../components/ui/states'

interface SyncLog {
  id: string
  adapter: string
  level: string
  message: string
  created_at: string
}

// 어드민 대시보드 — role 기반 접근(admin_users). Supabase 연결 필요.
export default function AdminPage() {
  const [state, setState] = useState<'loading' | 'no-backend' | 'forbidden' | 'ready'>('loading')
  const [logs, setLogs] = useState<SyncLog[]>([])
  const [pendingImages, setPendingImages] = useState(0)
  const [dealsCount, setDealsCount] = useState(0)

  useEffect(() => {
    if (data.mode !== 'supabase') {
      setState('no-backend')
      return
    }
    void (async () => {
      const { getSupabase } = await import('../../lib/data/supabase')
      const sb = getSupabase()
      const { data: user } = await sb.auth.getUser()
      if (!user.user) return setState('forbidden')
      const { data: admin } = await sb
        .from('admin_users')
        .select('user_id')
        .eq('user_id', user.user.id)
        .maybeSingle()
      if (!admin) return setState('forbidden')

      const [{ data: logRows }, { count: imgCount }, deals] = await Promise.all([
        sb.from('sync_logs').select('*').order('created_at', { ascending: false }).limit(20),
        sb.from('beverage_images').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        data.listActiveDeals(),
      ])
      setLogs((logRows ?? []) as SyncLog[])
      setPendingImages(imgCount ?? 0)
      setDealsCount(deals.length)
      setState('ready')
    })().catch(() => setState('forbidden'))
  }, [])

  if (state === 'loading') return <Loading />
  if (state === 'no-backend')
    return (
      <div className="p-6">
        <h1 className="font-display text-xl font-semibold">관리자</h1>
        <p className="mt-3 rounded-2xl bg-surface-2 p-5 text-sm text-muted">
          관리자 기능은 Supabase 연결이 필요합니다. 로컬 모드에서는 사용할 수 없어요.
        </p>
      </div>
    )
  if (state === 'forbidden')
    return (
      <div className="p-6">
        <h1 className="font-display text-xl font-semibold">관리자</h1>
        <p className="mt-3 rounded-2xl bg-red-50 p-5 text-sm text-red-700">
          접근 권한이 없습니다. (admin_users 등록 필요)
        </p>
      </div>
    )

  const errorLogs = logs.filter((l) => l.level === 'error')
  return (
    <div className="p-4">
      <h1 className="font-display text-xl font-semibold">관리자 대시보드</h1>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="검수 대기 이미지" value={pendingImages} />
        <Stat label="게시된 특가" value={dealsCount} />
        <Stat label="동기화 오류" value={errorLogs.length} tone={errorLogs.length ? 'warn' : undefined} />
      </div>

      <section className="mt-5">
        <h2 className="px-1 text-sm font-bold text-ink">시세 동기화 로그</h2>
        {logs.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">아직 로그가 없어요.</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {logs.map((l) => (
              <div
                key={l.id}
                className={`rounded-xl p-3 text-xs ${l.level === 'error' ? 'bg-red-50 text-red-700' : 'bg-surface-2 text-muted'}`}
              >
                <span className="font-semibold">{l.adapter}</span> · {l.message}
                <span className="ml-1 text-faint">({l.created_at.slice(0, 16).replace('T', ' ')})</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="mt-5 text-[11px] text-faint">
        시세 수동 보정·이미지 검수 상세는 Supabase 대시보드 테이블 에디터를 병행 사용하세요.
        (price_quote_queue / beverage_images)
      </p>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'warn' }) {
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm">
      <p className={`text-2xl font-bold ${tone === 'warn' ? 'text-red-600' : 'text-wine-700'}`}>{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  )
}
