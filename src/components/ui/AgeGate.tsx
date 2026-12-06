import { useState } from 'react'

const KEY = 'winemate.age_verified'

export function isAgeVerified(): boolean {
  try {
    return localStorage.getItem(KEY) === 'true'
  } catch {
    return false
  }
}

// 첫 방문 시 만 19세 확인 게이트. 주류 정보 서비스 법적 요건.
export default function AgeGate() {
  const [verified, setVerified] = useState(isAgeVerified)
  const [denied, setDenied] = useState(false)

  if (verified) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="age-gate-title"
        className="w-full max-w-sm rounded-3xl bg-surface p-6 text-center"
      >
        {/* 🔞는 "18"로 그려져 만 19세 기준과 어긋나서 직접 그린 배지를 쓴다 */}
        <span
          aria-hidden="true"
          className="font-display mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-wine-600 text-xl text-wine-700 dark:border-wine-400"
        >
          19
        </span>
        <h2 id="age-gate-title" className="mt-3 text-lg font-bold">
          만 19세 이상인가요?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          BarMate는 술 정보를 다루는 서비스라
          <br />
          성인만 이용할 수 있어요.
        </p>
        {denied ? (
          <p className="mt-4 rounded-xl bg-surface-2 p-4 text-sm text-muted">
            성인 인증 후 이용해 주세요. 🙏
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDenied(true)}
              className="rounded-2xl border border-line py-3 text-sm font-medium text-muted"
            >
              아니요
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem(KEY, 'true')
                setVerified(true)
              }}
              className="rounded-2xl bg-wine-600 py-3 text-sm font-bold text-white"
            >
              네, 성인이에요
            </button>
          </div>
        )}
        <p className="mt-4 text-[11px] text-faint">
          주류는 온라인 결제 후 매장 픽업만 가능합니다
        </p>
      </div>
    </div>
  )
}
