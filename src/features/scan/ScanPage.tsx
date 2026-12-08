import { useState } from 'react'
import { Link } from 'react-router-dom'
import { aiAvailable, aiErrorView, scanLabel, type ScanResult } from '../../lib/ai'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import { compressImage } from '../../lib/cellar'
import { MENU_IMAGE } from '../../lib/ai/menu'

export default function ScanPage() {
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<ScanResult[] | null>(null)
  const [error, setError] = useState<{ message: string; showSettingsLink: boolean } | null>(null)

  if (!aiAvailable()) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold font-display">📷 라벨 스캔</h1>
        <div className="mt-4">
          <AiKeyRequired
            title="라벨 스캔"
            description="AI 키를 등록하면 술 라벨을 찍어 어떤 술인지 알아볼 수 있어요"
          />
        </div>
        <p className="mt-4 px-1 text-sm text-muted">
          키 없이도 <Link to="/cellar" className="font-medium text-wine-600 underline">셀러 다이어리</Link>에서
          직접 입력으로 기록할 수 있어요.
        </p>
        <MenuScanLink />
      </div>
    )
  }

  async function onFile(file: File) {
    setBusy(true)
    setError(null)
    setResults(null)
    try {
      // 900px 기본값이면 여러 병을 찍었을 때 라벨 글씨가 뭉개진다 — 메뉴판·매대 스캔과 같은 해상도로
      const compressed = await compressImage(file, MENU_IMAGE)
      setResults(await scanLabel(compressed))
    } catch (e) {
      setError(aiErrorView(e, '라벨을 읽지 못했어요. 라벨이 잘 보이게 다시 찍어주세요 📷'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">📷 라벨 스캔</h1>
      <p className="mt-1 px-1 text-sm text-muted">
        라벨을 찍으면 어떤 술인지 알려드려요. 여러 병을 한 번에 찍어도 돼요
      </p>

      <label className="mt-4 flex h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-wine-300 bg-wine-50/50">
        <span className="text-4xl">{busy ? '🔍' : '📸'}</span>
        <span className="text-sm font-medium text-wine-700">
          {busy ? '라벨 읽는 중…' : '카메라 / 갤러리에서 선택'}
        </span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onFile(f)
          }}
        />
      </label>

      {error && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600">
          {error.message}
          {error.showSettingsLink && (
            <Link to="/settings/ai" className="mt-2 block font-medium underline">
              AI 키 설정 열기
            </Link>
          )}
        </div>
      )}

      {results?.length === 0 && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
          라벨을 알아보지 못했어요 😢 라벨 글씨가 보이게, 밝은 곳에서 다시 찍어보세요.
        </div>
      )}

      {results && results.length > 0 && (
        <div className="mt-4 space-y-3">
          {results.length > 1 && <p className="px-1 text-sm font-medium text-muted">{results.length}병을 읽었어요</p>}
          {results.map((r, i) => (
            <LabelCard key={`${r.name_en ?? ''}|${r.name_ko ?? ''}|${i}`} result={r} />
          ))}
          {results.some((r) => !r.matched_wine_id && !r.matched_spirit_id) && (
            <Link
              to="/cellar"
              className="block rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
            >
              📔 DB에 없는 술은 다이어리에 직접 기록하기
            </Link>
          )}
        </div>
      )}
      <MenuScanLink />
    </div>
  )
}

function LabelCard({ result }: { result: ScanResult }) {
  const to = result.matched_wine_id
    ? `/wine/${result.matched_wine_id}`
    : result.matched_spirit_id
      ? `/spirit/${result.matched_spirit_id}`
      : null
  return (
    <div className="rounded-2xl bg-surface p-5 shadow-sm">
      <p className="text-xs font-bold text-wine-600">
        판독 결과 {result.confidence === 'high' ? '(확실!)' : '(추정)'}
      </p>
      <h2 className="mt-1 text-lg font-bold">{result.name_ko ?? result.name_en}</h2>
      {result.name_ko && result.name_en && <p className="text-sm text-faint">{result.name_en}</p>}
      <p className="mt-1 text-sm text-muted">
        {[result.kind === 'spirit' ? result.category : result.grape, result.country].filter(Boolean).join(' · ')}
      </p>
      {to ? (
        <Link to={to} className="mt-4 block rounded-2xl bg-wine-600 py-3 text-center font-bold text-white">
          {result.matched_wine_id ? '🍷' : '🥃'} 상세 정보 · 시세 보기
        </Link>
      ) : (
        <p className="mt-3 rounded-xl bg-surface-2 p-3 text-xs text-muted">
          아직 DB에 없는 술이에요. 다이어리에 기록해두면 취향 학습에 반영돼요!
        </p>
      )}
    </div>
  )
}

function MenuScanLink() {
  return (
    <div className="mt-4 space-y-2 px-1 text-sm">
      <p>
        <Link to="/menu-scan" className="font-medium text-wine-600 underline">
          바에 있나요? 메뉴판을 찍어 한 잔 고르기 →
        </Link>
      </p>
      <p>
        <Link to="/aisle-scan" className="font-medium text-wine-600 underline">
          마트에 있나요? 진열대를 찍어 가격 비교하기 →
        </Link>
      </p>
    </div>
  )
}
