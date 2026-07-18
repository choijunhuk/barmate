import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QUESTIONS, buildProfile, type Answers, type Question } from './questions'
import { track } from '../../lib/analytics'
import { useProfileStore } from '../../stores/useProfileStore'

export default function OnboardingPage() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Partial<Answers>>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const save = useProfileStore((s) => s.save)
  const navigate = useNavigate()

  const q: Question = QUESTIONS[step]

  async function pick(value: number) {
    const next = { ...answers, [q.id]: value }
    setAnswers(next)
    if (step < QUESTIONS.length - 1) {
      setStep(step + 1)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await save(buildProfile(next as Answers))
      track('onboarding_complete')
      navigate('/recommend')
    } catch {
      // 저장 실패 시 마지막 질문에 머무름 — 같은 옵션 다시 누르면 재시도
      setSaveError('저장에 실패했어요. 네트워크 확인 후 다시 선택해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-[80svh] flex-col p-6">
      <div className="mb-6 flex items-center gap-2">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="text-faint"
            aria-label="이전 질문"
          >
            ←
          </button>
        )}
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-wine-500 transition-all"
            style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }}
          />
        </div>
        <span className="text-xs text-faint">
          {step + 1}/{QUESTIONS.length}
        </span>
      </div>

      <h2 className="text-xl font-bold">{q.title}</h2>
      <p className="mt-1 text-sm text-muted">{q.subtitle}</p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        {q.options.map((o) => (
          <button
            key={o.label}
            type="button"
            disabled={saving}
            onClick={() => pick(o.value)}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-5 text-center transition active:scale-95 ${
              answers[q.id] === o.value
                ? 'border-wine-500 bg-wine-50'
                : 'border-line bg-surface hover:border-wine-200'
            }`}
          >
            <span className="text-3xl">{o.emoji}</span>
            <span className="font-semibold">{o.label}</span>
            <span className="text-xs leading-snug text-muted">{o.desc}</span>
          </button>
        ))}
      </div>

      {saving && <p className="mt-6 text-center text-sm text-faint">저장 중…</p>}
      {saveError && (
        <p className="mt-6 text-center text-sm font-medium text-wine-600" role="alert">
          {saveError}
        </p>
      )}
    </div>
  )
}
