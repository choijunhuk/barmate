import { useEffect, useMemo, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import type { CellarEntry } from '../../types'
import { data } from '../../lib/data'
import { GLOSSARY } from './glossary'
import { ROADMAPS } from './roadmaps'
import { SERVING_GUIDES } from './serving'
import { TYPE_LABEL } from '../../components/ui/WineCard'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

export default function GuidePage() {
  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold">📖 와인 입문 가이드</h1>
      <nav className="mt-3 flex gap-2">
        {[
          { to: '', label: '용어사전', end: true },
          { to: 'roadmap', label: '입문 로드맵' },
          { to: 'serving', label: '서빙 가이드' },
          { to: 'bartending', label: '바텐딩 기초' },
        ].map((t) => (
          <NavLink
            key={t.label}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `rounded-full px-4 py-1.5 text-sm font-medium ${
                isActive ? 'bg-wine-600 text-white' : 'bg-gray-100 text-gray-500'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<Glossary />} />
        <Route path="roadmap" element={<Roadmaps />} />
        <Route path="serving" element={<Serving />} />
        <Route path="bartending" element={<Bartending />} />
      </Routes>
    </div>
  )
}

function Glossary() {
  const [q, setQ] = useState('')
  const [openTerm, setOpenTerm] = useState<string | null>(null)
  const filtered = useMemo(
    () =>
      GLOSSARY.filter(
        (g) =>
          g.term.includes(q) || g.term_en.toLowerCase().includes(q.toLowerCase()),
      ),
    [q],
  )

  return (
    <div className="mt-4">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="용어 검색 (예: 탄닌)"
        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-wine-400"
      />
      <div className="mt-3 space-y-2">
        {filtered.map((g) => (
          <button
            key={g.term}
            type="button"
            onClick={() => setOpenTerm(openTerm === g.term ? null : g.term)}
            className="block w-full rounded-2xl bg-white p-4 text-left shadow-sm"
          >
            <div className="flex items-baseline justify-between">
              <p className="font-semibold">
                {g.term} <span className="text-xs font-normal text-gray-400">{g.term_en}</span>
              </p>
              <span className="text-xs text-gray-300">{openTerm === g.term ? '▲' : '▼'}</span>
            </div>
            <p className="mt-0.5 text-xs text-gray-500">{g.short}</p>
            {openTerm === g.term && (
              <p className="mt-2 border-t border-gray-50 pt-2 text-sm leading-relaxed text-gray-600">
                {g.description}
              </p>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

function Roadmaps() {
  const [entries, setEntries] = useState<CellarEntry[]>([])
  useEffect(() => {
    void data.listCellarEntries().then(setEntries)
  }, [])
  // 와인 + 스피릿 기록 모두 로드맵 진행률에 반영
  const drankIds = useMemo(
    () => new Set(entries.flatMap((e) => [e.wine_id, e.spirit_id].filter(Boolean))),
    [entries],
  )
  const { wines, load } = useWineStore()
  const { spirits, load: loadBar } = useBarStore()
  useEffect(() => {
    void load()
    void loadBar()
  }, [load, loadBar])
  const wineById = useMemo(
    () =>
      new Map<string, { name_ko: string }>([
        ...wines.map((w) => [w.id, w] as const),
        ...spirits.map((s) => [s.id, s] as const),
      ]),
    [wines, spirits],
  )

  return (
    <div className="mt-4 space-y-4">
      {ROADMAPS.map((r) => {
        const doneSteps = r.steps.filter((s) => s.wine_ids.some((id) => drankIds.has(id)))
        return (
          <div key={r.id} className="rounded-3xl bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">
                {r.emoji} {r.name}
              </h2>
              <span className="text-xs font-medium text-wine-600">
                {doneSteps.length}/{r.steps.length} 단계
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">{r.description}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-wine-500 transition-all"
                style={{ width: `${(doneSteps.length / r.steps.length) * 100}%` }}
              />
            </div>
            <ol className="mt-3 space-y-2.5">
              {r.steps.map((s) => {
                const done = s.wine_ids.some((id) => drankIds.has(id))
                return (
                  <li key={s.order} className="flex gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done ? 'bg-wine-600 text-white' : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {done ? '✓' : s.order}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{s.title}</p>
                      <p className="text-xs text-gray-500">{s.goal}</p>
                      <p className="mt-0.5 truncate text-[11px] text-wine-500">
                        {s.wine_ids
                          .map((id) => wineById.get(id)?.name_ko)
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )
      })}
      <p className="text-center text-[11px] text-gray-400">
        셀러 다이어리에 기록하면 진행률이 자동으로 채워져요
      </p>
    </div>
  )
}

const BARTENDING_BASICS = [
  {
    emoji: '🍸',
    title: '셰이킹 vs 스터링, 언제 뭘 쓰나',
    body: '주스·시럽·크림·계란처럼 잘 안 섞이는 재료가 들어가면 셰이크(강하게 흔들기), 술로만 이루어진 칵테일(마티니·네그로니·맨해튼)은 스터(저어주기)예요. 셰이킹은 공기가 들어가 텍스처가 가볍고 탁해지고, 스터링은 맑고 실키하게 유지돼요.',
  },
  {
    emoji: '🧊',
    title: '얼음이 반이다',
    body: '집 얼음은 작아서 빨리 녹아 칵테일이 금방 밍밍해져요. 편의점 컵얼음(크고 단단함)이나 대형 얼음틀을 쓰면 확 달라져요. 잔에는 얼음을 아끼지 말고 가득 — 많을수록 천천히 녹아요.',
  },
  {
    emoji: '🧰',
    title: '기본 도구 3종이면 충분',
    body: '① 지거(계량컵, 없으면 소주잔 약 50ml) ② 바 스푼(긴 티스푼으로 대체 가능) ③ 셰이커(밀폐 텀블러로 대체 가능). 전문 도구는 취미가 붙은 다음에 사도 늦지 않아요.',
  },
  {
    emoji: '🍋',
    title: '시트러스는 즉석에서',
    body: '병에 든 레몬·라임즙보다 생과일을 그 자리에서 짜는 게 맛 차이가 가장 커요. 하나 사면 4~5잔 분량이고, 남은 즙은 냉장 3~4일 안에 쓰세요.',
  },
  {
    emoji: '🥃',
    title: '비싼 술로 시작하지 않기',
    body: '칵테일 베이스는 1~3만원대면 충분해요. 진토닉에 몽키47보다 탱커레이가 아깝지 않고, 하이볼엔 가쿠빈이 정석이에요. 좋은 술은 니트로 즐기세요.',
  },
]

function Bartending() {
  return (
    <div className="mt-4 space-y-3">
      {BARTENDING_BASICS.map((b) => (
        <div key={b.title} className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">
            {b.emoji} {b.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{b.body}</p>
        </div>
      ))}
    </div>
  )
}

function Serving() {
  return (
    <div className="mt-4 space-y-3">
      {SERVING_GUIDES.map((s) => (
        <div key={s.type} className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-bold">
            {s.emoji} {TYPE_LABEL[s.type]}{' '}
            <span className="ml-1 rounded-full bg-wine-50 px-2 py-0.5 text-xs font-semibold text-wine-700">
              {s.temp}
            </span>
          </h2>
          <p className="mt-1.5 text-sm text-gray-600">🧊 {s.fridge_tip}</p>
          <p className="mt-1 text-xs text-gray-500">
            {s.glass} — {s.glass_shape}
          </p>
        </div>
      ))}
    </div>
  )
}
