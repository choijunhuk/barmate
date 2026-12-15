import { useState } from 'react'
import { createBackup, parseBackup, restoreBackup, type Backup } from '../../lib/backup'
import { useSearchParams } from 'react-router-dom'
import { data } from '../../lib/data'

export default function BackupPage() {
  const [params, setParams] = useSearchParams()
  const [pending, setPending] = useState<Backup | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (data.mode !== 'local') return <p className="mt-4">기기 백업은 로컬 저장 모드에서만 지원해요.</p>

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError('')
    try { await action() } catch { setError(message) } finally { setBusy(false) }
  }

  async function download() {
    const backup = await createBackup()
    const file = new Blob([JSON.stringify(backup)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `BarMate-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  return (
    <section className="mt-5 space-y-4 text-sm">
      {params.has('restored') && <p role="status" className="rounded-xl bg-surface-2 p-3">복원이 완료됐어요. 기존 데이터는 유지했어요.</p>}
      <h2 className="text-lg font-bold">내 데이터 백업과 복원</h2>
      <p className="leading-relaxed text-muted">다이어리, 홈바 재고와 잔량, 별점, 취향, 개인 사진, 가격 기록과 알림을 파일 하나로 옮겨요. AI 키와 작성 중인 리뷰는 제외해요.</p>
      <p className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted">파일은 암호화되지 않으며 사진과 방문 장소가 포함될 수 있어요. 개인 공간에 보관하고 직접 만든 파일만 불러오세요.</p>
      <button type="button" disabled={busy} onClick={() => void run(download, '백업을 만들지 못했어요. 저장소 권한과 기존 기록을 확인해 주세요.')}
        className="min-h-12 w-full rounded-xl bg-wine-600 font-bold text-white">백업 파일 저장</button>
      <label className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line font-semibold focus-within:ring-2">백업 파일 불러오기
        <input className="absolute inset-0 w-full cursor-pointer opacity-0" type="file" accept=".json,application/json" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            setParams({}, { replace: true })
            setPending(null)
            if (file) void run(async () => setPending(parseBackup(await file.text())), '올바른 BarMate 백업 파일이 아니에요. 기존 데이터는 그대로예요.')
          }} />
      </label>
      {pending && (
        <div className="space-y-3 rounded-2xl bg-surface p-4">
          <h3 className="font-bold">복원할 파일 확인</h3>
          <p>기록 {pending.cellar.length}개 · 재료 {pending.bar.length}개 · 별점 {Object.keys(pending.ratings).length}개 · 개인 사진 {Object.keys(pending.photos).length}장</p>
          <p className="text-xs leading-relaxed text-muted">겹치는 항목은 이 기기의 내용을 유지하고 없는 항목만 추가해요. 완료되면 화면을 새로고침해요.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => setPending(null)} className="min-h-11 flex-1 rounded-xl border border-line">취소</button>
            <button type="button" disabled={busy} onClick={() => void run(async () => {
              await restoreBackup(pending)
              window.location.replace('/bar/backup?restored=1')
            }, '복원하지 못했어요. 남은 저장 공간과 파일 상태를 확인해 주세요.')} className="min-h-11 flex-1 rounded-xl bg-wine-600 font-bold text-white">합쳐서 복원</button>
          </div>
        </div>
      )}
      {busy && <p role="status">데이터를 처리하고 있어요…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
