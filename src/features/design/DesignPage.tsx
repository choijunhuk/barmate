import { Button, Badge, useCountUp } from '../../components/ui/primitives'
import { CardSkeleton, Empty, ErrorState, Loading, Skeleton } from '../../components/ui/states'
import { WINE_CAT_COLOR, SPIRIT_CAT_COLOR, tintStyle } from '../../components/ui/category'
import { useThemeStore } from '../../stores/useThemeStore'
import { useState } from 'react'

// 컴포넌트 카탈로그 — Storybook 없이 내부 라우트로. 디자인 QA·회귀 확인용.
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="font-display mb-2 text-sm font-semibold text-muted">{title}</h2>
      <div className="rounded-2xl border border-line bg-surface p-4">{children}</div>
    </section>
  )
}

function PriceDemo() {
  const [n, setN] = useState(42000)
  const shown = useCountUp(n)
  return (
    <div className="flex items-center gap-3">
      <span className="nums text-lg font-bold text-wine-700">{shown.toLocaleString('ko-KR')}원</span>
      <Button size="sm" variant="secondary" onClick={() => setN(Math.round(20000 + Math.random() * 80000))}>
        변동
      </Button>
    </div>
  )
}

export default function DesignPage() {
  const { theme, toggle } = useThemeStore()
  return (
    <div className="p-4">
      <h1 className="font-display text-xl font-semibold">디자인 시스템</h1>
      <p className="mt-1 text-sm text-muted">
        현재 테마: <b>{theme}</b> · <button onClick={toggle} className="underline">전환</button>
      </p>

      <Section title="타이포그래피">
        <p className="font-display text-2xl text-ink">오늘 밤, 뭐 마실까요?</p>
        <p className="mt-1 text-sm text-muted">본문 — Pretendard 스택, 한글 keep-all 줄바꿈.</p>
        <p className="nums mt-1 text-sm text-ink">가격 tabular-nums 정렬: 12,000 · 145,000</p>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="gold">Gold</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          <Badge tone="wine">입문 추천</Badge>
          <Badge tone="gold">피트</Badge>
          <Badge tone="good">재고 있음</Badge>
          <Badge tone="warn">행사</Badge>
          <Badge tone="neutral">빌드</Badge>
        </div>
      </Section>

      <Section title="카테고리 스펙트럼">
        <div className="flex flex-wrap gap-2">
          {Object.entries(WINE_CAT_COLOR).map(([k, c]) => (
            <span key={k} className="rounded-full px-2.5 py-1 text-[11px] font-medium" style={tintStyle(c)}>
              {k}
            </span>
          ))}
          {(['whisky', 'gin', 'rum'] as const).map((k) => (
            <span key={k} className="rounded-full px-2.5 py-1 text-[11px] font-medium" style={tintStyle(SPIRIT_CAT_COLOR[k])}>
              {k}
            </span>
          ))}
        </div>
      </Section>

      <Section title="가격 카운트업">
        <PriceDemo />
      </Section>

      <Section title="로딩 · 스켈레톤">
        <Loading />
        <div className="mt-3 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <CardSkeleton />
        </div>
      </Section>

      <Section title="빈 · 에러 상태 (병 라인워크)">
        <Empty title="아직 기록이 없어요" hint="첫 병을 등록해보세요" />
        <ErrorState message="불러오지 못했어요" onRetry={() => {}} />
      </Section>
    </div>
  )
}
