import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { track } from '../../lib/analytics'
import {
  currentEnv,
  hintSnoozed,
  installMode,
  promptInstall,
  snoozeHint,
  useInstallStore,
} from '../../lib/install'

type GuideMode = 'ios' | 'inapp'

// 설치 메뉴 위치는 브라우저·버전마다 달라 "공유 버튼"과 "메뉴"로만 가리킨다
const GUIDE: Record<GuideMode, { title: string; steps: string[] }> = {
  ios: {
    title: '홈 화면에 BarMate 추가',
    steps: [
      '브라우저의 공유 버튼(네모에 위쪽 화살표)을 눌러요. 안 보이면 ⋯ 메뉴 안에 있어요',
      "목록에서 '홈 화면에 추가'를 골라요",
      '홈 화면의 BarMate 아이콘으로 열면 앱처럼 전체 화면으로 열려요',
    ],
  },
  inapp: {
    title: '다른 브라우저에서 열어 주세요',
    steps: [
      '카카오톡·인스타그램 같은 앱 안 브라우저에서는 설치할 수 없어요',
      "화면 위나 아래의 메뉴(⋯ 또는 ⋮)에서 '다른 브라우저로 열기'를 눌러요",
      'Safari나 Chrome에서 열리면 다시 앱 설치를 눌러 주세요',
    ],
  },
}

function GuideSheet({ mode, onClose }: { mode: GuideMode; onClose: () => void }) {
  const titleId = useId()
  const okRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const { title, steps } = GUIDE[mode]
  // body로 띄운다 — 헤더의 backdrop-blur가 fixed 요소의 기준 상자가 돼 시트가 헤더 안에 갇힌다
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg rounded-t-3xl bg-surface px-5 pb-8 pt-5 text-ink shadow-xl"
      >
        <h2 id={titleId} className="font-display text-lg font-semibold">
          {title}
        </h2>
        <ol className="mt-3 space-y-2.5 text-sm text-muted">
          {steps.map((step, i) => (
            <li key={step} className="flex gap-2.5">
              <span className="font-bold text-wine-700">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <button
          ref={okRef}
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-full bg-wine-600 py-3 text-sm font-bold text-white"
        >
          확인
        </button>
      </div>
    </div>,
    document.body,
  )
}

function InstallPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mr-1 rounded-full bg-wine-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-wine-700"
    >
      앱 설치
    </button>
  )
}

// 헤더의 "앱 설치" — 브라우저가 설치를 제안하면 바로 설치 창, iOS·앱 안 브라우저면 방법 안내.
// 이미 앱으로 열렸거나 설치할 수 없는 브라우저면 아무것도 그리지 않는다.
export default function InstallButton() {
  const hasPrompt = useInstallStore((s) => s.deferred !== null)
  const installed = useInstallStore((s) => s.installed)
  const [snoozed, setSnoozed] = useState(hintSnoozed)
  const [guide, setGuide] = useState<GuideMode | null>(null)

  const closeGuide = useCallback(() => {
    snoozeHint()
    setSnoozed(true)
    setGuide(null)
  }, [])

  if (installed) return null
  const mode = installMode(currentEnv(hasPrompt))
  if (mode === 'prompt') return <InstallPill onClick={() => void promptInstall()} />
  if ((mode !== 'ios' && mode !== 'inapp') || snoozed) return null
  return (
    <>
      <InstallPill
        onClick={() => {
          track('app_install', { outcome: 'guide', mode })
          setGuide(mode)
        }}
      />
      {guide && <GuideSheet mode={guide} onClose={closeGuide} />}
    </>
  )
}
