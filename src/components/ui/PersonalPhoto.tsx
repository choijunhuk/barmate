import { useState } from 'react'
import { compressImage, PhotoError } from '../../lib/cellar'
import { photoKey, setPersonalPhoto, usePersonalPhotos } from '../../stores/usePersonalPhotos'
import type { BeverageRef } from '../../types'

export default function PersonalPhoto(props: BeverageRef & { hasOriginal: boolean }) {
  const key = photoKey(props)
  const saved = usePersonalPhotos((photos) => photos[key])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(file: File | null) {
    setBusy(true)
    setError('')
    try {
      const blob = file && await compressImage(file, { maxBytes: 20 * 1024 * 1024 })
      await setPersonalPhoto(key, blob)
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : '사진을 변경하지 못했어요. 브라우저 저장 공간을 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-2 text-xs text-muted">
      <div className="flex items-center gap-4">
        <label className="relative inline-flex min-h-11 items-center rounded-xl bg-surface px-4 text-sm font-semibold text-ink focus-within:ring-2">
          {busy ? '처리 중…' : saved ? '내 사진 교체' : '내 사진 넣기'}
          <input type="file" accept="image/*" disabled={busy} className="absolute inset-0 w-full cursor-pointer opacity-0"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void save(file)
            }} />
        </label>
        {saved && <button className="min-h-11 underline" disabled={busy} onClick={() => void save(null)}>기본 이미지로 복원</button>}
      </div>
      <p className="mt-1">{!saved && !props.hasOriginal && '임시 일러스트 · '}내 사진은 이 브라우저에만 저장돼요.</p>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
