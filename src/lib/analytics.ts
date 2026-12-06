import { data } from './data'

// 프라이버시 존중 사용 분석 — 핵심 퍼널만. 개인 식별 최소화(user_id·이름·다이어리 내용 미수집).
// 로컬 모드: no-op. Supabase 모드: analytics_events에 배치 전송. 보관 90일(서버 cron 정리).

export type AnalyticsEvent =
  | 'onboarding_start'
  | 'onboarding_complete'
  | 'search'
  | 'pairing_view'
  | 'recommend_view'
  | 'canmake_view'
  | 'scan_use'
  | 'chat_use'
  | 'bars_view'
  | 'bars_record_visit'
  | 'menu_scan'
  | 'aisle_scan' // 개수만 (items, matched, priced, picks, shots) — 매장·이름·가격 없음
  | 'app_install' // 설치 결과만 (outcome: accepted·dismissed / guide: ios·inapp)

interface QueuedEvent {
  event: AnalyticsEvent
  // 자유형 속성 — 식별 정보 금지(검색어는 해시나 카테고리 정도만)
  props?: Record<string, string | number>
  ts: number
}

const queue: QueuedEvent[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null

// 세션 익명 ID (기기 로컬, 개인 식별 아님) — 퍼널 연결용
function anonId(): string {
  try {
    let id = localStorage.getItem('winemate.anon')
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem('winemate.anon', id)
    }
    return id
  } catch {
    return 'anon'
  }
}

async function flush() {
  flushTimer = null
  if (queue.length === 0 || data.mode !== 'supabase') {
    queue.length = 0
    return
  }
  const batch = queue.splice(0, queue.length)
  try {
    const { getSupabase } = await import('./data/supabase')
    await getSupabase()
      .from('analytics_events')
      .insert(
        batch.map((e) => ({
          anon_id: anonId(),
          event: e.event,
          props: e.props ?? {},
          created_at: new Date(e.ts).toISOString(),
        })),
      )
  } catch {
    /* 분석 전송 실패는 무시 (앱 동작에 영향 없음) */
  }
}

export function track(event: AnalyticsEvent, props?: Record<string, string | number>): void {
  queue.push({ event, props, ts: Date.now() })
  if (!flushTimer) flushTimer = setTimeout(flush, 3000)
  if (queue.length >= 20) void flush()
}
