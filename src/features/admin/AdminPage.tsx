import { useEffect, useState, type FormEvent } from 'react'
import { data } from '../../lib/data'
import { Loading } from '../../components/ui/states'
import { Button } from '../../components/ui/primitives'

interface SyncLog {
  id: string
  adapter: string
  level: string
  message: string
  created_at: string
}

interface PendingImage {
  id: string
  wine_id: string | null
  spirit_id: string | null
  thumb_url: string | null
  url: string
  source: string
  author: string | null
  license: string | null
}

type SupabaseClient = Awaited<
  ReturnType<typeof import('../../lib/data/supabase')['getSupabase']>
>

// 어드민 대시보드 — role 기반 접근(admin_users). Supabase 연결 필요.
export default function AdminPage() {
  const [state, setState] = useState<'loading' | 'no-backend' | 'forbidden' | 'ready'>('loading')
  const [sb, setSb] = useState<SupabaseClient | null>(null)
  const [logs, setLogs] = useState<SyncLog[]>([])
  const [pending, setPending] = useState<PendingImage[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [dealsCount, setDealsCount] = useState(0)

  useEffect(() => {
    if (data.mode !== 'supabase') {
      setState('no-backend')
      return
    }
    void (async () => {
      const { getSupabase } = await import('../../lib/data/supabase')
      const client = getSupabase()
      const { data: user } = await client.auth.getUser()
      if (!user.user) return setState('forbidden')
      const { data: admin } = await client
        .from('admin_users')
        .select('user_id')
        .eq('user_id', user.user.id)
        .maybeSingle()
      if (!admin) return setState('forbidden')

      const [{ data: logRows }, { data: imgRows, count: imgCount }, deals] = await Promise.all([
        client.from('sync_logs').select('*').order('created_at', { ascending: false }).limit(20),
        client
          .from('beverage_images')
          .select('id, wine_id, spirit_id, thumb_url, url, source, author, license', {
            count: 'exact',
          })
          .eq('status', 'pending')
          .limit(10),
        data.listActiveDeals(),
      ])
      setSb(client)
      setLogs((logRows ?? []) as SyncLog[])
      setPending((imgRows ?? []) as PendingImage[])
      setPendingCount(imgCount ?? 0)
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
        <Stat label="검수 대기 이미지" value={pendingCount} />
        <Stat label="게시된 특가" value={dealsCount} />
        <Stat label="동기화 오류" value={errorLogs.length} tone={errorLogs.length ? 'warn' : undefined} />
      </div>

      {sb && (
        <ImageReviewQueue
          sb={sb}
          pending={pending}
          onDecided={(id) => {
            setPending((p) => p.filter((x) => x.id !== id))
            setPendingCount((c) => Math.max(0, c - 1))
          }}
        />
      )}

      {sb && <PriceQuoteForm sb={sb} />}

      <section className="mt-5">
        <h2 className="px-1 text-base font-bold text-ink">시세 동기화 로그</h2>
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
    </div>
  )
}

// 이미지 검수 큐 — 승인(active)/거부(rejected). 유저 제출(tier-3)·자동 수집분 검수
function ImageReviewQueue({
  sb,
  pending,
  onDecided,
}: {
  sb: SupabaseClient
  pending: PendingImage[]
  onDecided: (id: string) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function decide(id: string, status: 'active' | 'rejected') {
    setBusy(id)
    setError(null)
    // .select()로 실제 변경 행 확인 — RLS에 걸리면 에러 없이 0행이라 무음 실패 방지
    const { data: rows, error: err } = await sb
      .from('beverage_images')
      .update({ status })
      .eq('id', id)
      .select('id')
    setBusy(null)
    if (err) return setError(`처리 실패: ${err.message}`)
    if (!rows || rows.length === 0)
      return setError('변경된 행이 없어요 — 어드민 정책(migration 0011) 적용 여부를 확인하세요')
    onDecided(id)
  }

  return (
    <section className="mt-5">
      <h2 className="px-1 text-base font-bold text-ink">이미지 검수 큐</h2>
      {error && <p className="mt-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {pending.length === 0 ? (
        <p className="mt-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">검수 대기 없음 ✅</p>
      ) : (
        <div className="mt-2 space-y-2">
          {pending.map((img) => (
            <div key={img.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm">
              <img
                src={img.thumb_url ?? img.url}
                alt=""
                className="h-16 w-16 shrink-0 rounded-xl bg-surface-2 object-cover"
              />
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-semibold">{img.wine_id ?? img.spirit_id}</p>
                <p className="truncate text-muted">
                  {img.source} · {img.license ?? '라이선스 미기재'} · {img.author ?? '작자 미상'}
                </p>
                <a href={img.url} target="_blank" rel="noreferrer" className="text-wine-600 underline">
                  원본 보기
                </a>
              </div>
              <div className="flex shrink-0 flex-col gap-1.5">
                <Button size="sm" disabled={busy === img.id} onClick={() => void decide(img.id, 'active')}>
                  승인
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy === img.id}
                  onClick={() => void decide(img.id, 'rejected')}
                >
                  거부
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// 시세 수동 입력 — price_quote_queue에 적재, 일일 price-sync(manual adapter)가 반영
function PriceQuoteForm({ sb }: { sb: SupabaseClient }) {
  const [kind, setKind] = useState<'wine' | 'spirit'>('wine')
  const [refId, setRefId] = useState('')
  const [channel, setChannel] = useState('emart')
  const [price, setPrice] = useState('')
  const [isSale, setIsSale] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const priceNum = Number(price)
    // price-sync isSane()과 동일 범위 — 큐 단계에서 선차단
    if (!refId.trim() || !Number.isFinite(priceNum) || priceNum < 1000 || priceNum > 5_000_000) {
      setMsg({ ok: false, text: 'ID와 가격(1,000~5,000,000원)을 확인하세요' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await sb.from('price_quote_queue').insert({
      wine_id: kind === 'wine' ? refId.trim() : null,
      spirit_id: kind === 'spirit' ? refId.trim() : null,
      channel,
      price_krw: priceNum,
      is_sale: isSale,
      applied: false,
    })
    setBusy(false)
    if (error) setMsg({ ok: false, text: `저장 실패: ${error.message}` })
    else {
      setMsg({ ok: true, text: '큐에 저장됨 — 다음 동기화 때 반영돼요' })
      setRefId('')
      setPrice('')
      setIsSale(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-wine-400'
  return (
    <section className="mt-5">
      <h2 className="px-1 text-base font-bold text-ink">시세 수동 입력</h2>
      <form onSubmit={submit} className="mt-2 space-y-2 rounded-2xl bg-surface p-4 shadow-sm">
        <div className="flex gap-1.5">
          {(['wine', 'spirit'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                kind === k ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
              }`}
            >
              {k === 'wine' ? '와인' : '스피릿'}
            </button>
          ))}
        </div>
        <input
          value={refId}
          onChange={(e) => setRefId(e.target.value)}
          placeholder={kind === 'wine' ? 'wine id (예: frontera-cabernet-sauvignon)' : 'spirit id'}
          className={inputCls}
        />
        <div className="flex gap-2">
          <input
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            placeholder="채널 (emart/costco/dailyshot…)"
            className={inputCls}
          />
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="numeric"
            placeholder="가격(원)"
            className={inputCls}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={isSale} onChange={(e) => setIsSale(e.target.checked)} />
          세일가
        </label>
        <Button size="sm" full disabled={busy}>
          {busy ? '저장 중…' : '큐에 추가'}
        </Button>
        {msg && (
          <p className={`text-xs ${msg.ok ? 'text-green-700' : 'text-red-600'}`} role="status">
            {msg.text}
          </p>
        )}
      </form>
    </section>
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
