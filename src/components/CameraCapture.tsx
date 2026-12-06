import { useEffect, useRef, useState } from 'react'

// 화면 안 카메라: 뷰파인더 + 셔터. 사진은 셔터를 누를 때만 부모에게 넘어간다(압축·전송은 부모가).
// 셔터·닫기·화면 이탈 시 카메라를 바로 끈다. 카메라를 쓸 수 없으면 기기 카메라 앱 입력으로 대신한다.

type Mode = 'idle' | 'starting' | 'live' | 'fallback'

interface Props {
  disabled: boolean
  onCapture: (file: File) => void
}

const JPEG_QUALITY = 0.92
const FAIL_OPEN = '카메라를 열 수 없어요. 아래 버튼으로 찍거나 사진을 골라주세요'
const FAIL_SHOT = '사진을 찍지 못했어요. 다시 찍어주세요'

const cameraSupported = () =>
  typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}

export default function CameraCapture({ disabled, onCapture }: Props) {
  const [mode, setMode] = useState<Mode>(() => (cameraSupported() ? 'idle' : 'fallback'))
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      stopStream(streamRef.current)
      streamRef.current = null
    }
  }, [])

  // 카메라가 켜지면 화면에 붙인다
  useEffect(() => {
    const video = videoRef.current
    if (mode !== 'live' || !video) return
    video.srcObject = streamRef.current
    Promise.resolve()
      .then(() => video.play())
      .catch(() => {
        // autoPlay가 막혀도 muted·playsInline이라 대부분 그대로 재생된다
      })
  }, [mode])

  async function open() {
    setMessage(null)
    setReady(false)
    setMode('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      if (!aliveRef.current) {
        stopStream(stream) // 켜지는 사이에 화면을 떠났다
        return
      }
      streamRef.current = stream
      setMode('live')
    } catch {
      if (!aliveRef.current) return
      setMessage(FAIL_OPEN)
      setMode('fallback')
    }
  }

  function close() {
    stopStream(streamRef.current)
    streamRef.current = null
    setReady(false)
    setMode('idle')
  }

  function shoot() {
    const video = videoRef.current
    if (!video || !ready || disabled) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setMessage(FAIL_SHOT)
      return
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    close() // 프레임은 이미 캔버스에 있다 — 카메라는 바로 끈다
    canvas.toBlob(
      (blob) => {
        if (!aliveRef.current) return
        if (!blob) {
          setMessage(FAIL_SHOT)
          return
        }
        onCapture(new File([blob], `aisle-${Date.now()}.jpg`, { type: 'image/jpeg' }))
      },
      'image/jpeg',
      JPEG_QUALITY,
    )
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) onCapture(f)
  }

  if (mode === 'live') {
    return (
      <div className="overflow-hidden rounded-3xl bg-black">
        <video
          ref={videoRef}
          aria-label="카메라 화면"
          playsInline
          muted
          autoPlay
          onLoadedMetadata={(e) => setReady(e.currentTarget.videoWidth > 0)}
          className="aspect-[4/3] w-full object-cover"
        />
        <p className="px-4 pt-2 text-center text-xs text-white/80">라벨과 가격표가 함께 보이게 찍어주세요</p>
        <div className="flex items-center justify-between px-4 pb-4 pt-2">
          <button type="button" onClick={close} className="min-h-11 min-w-16 rounded-xl px-3 text-sm font-medium text-white">
            닫기
          </button>
          <button
            type="button"
            onClick={shoot}
            disabled={disabled || !ready}
            className="h-16 w-16 rounded-full border-4 border-white/60 bg-white text-sm font-bold text-wine-700 disabled:opacity-40"
          >
            찍기
          </button>
          <span className="min-w-16" aria-hidden="true" />
        </div>
      </div>
    )
  }

  if (mode === 'fallback') {
    return (
      <div>
        {message && <p className="mb-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}
        <label className="flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-wine-300 bg-wine-50/50">
          <span className="text-4xl" aria-hidden="true">
            📷
          </span>
          <span className="text-sm font-medium text-wine-700">카메라로 진열대 찍기</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="카메라로 진열대 찍기"
            disabled={disabled}
            className="hidden"
            onChange={pick}
          />
        </label>
      </div>
    )
  }

  return (
    <div>
      {message && <p className="mb-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}
      <button
        type="button"
        onClick={() => void open()}
        disabled={disabled || mode === 'starting'}
        className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-wine-300 bg-wine-50/50 disabled:opacity-60"
      >
        <span className="text-4xl" aria-hidden="true">
          📷
        </span>
        <span className="text-sm font-medium text-wine-700">
          {mode === 'starting' ? '카메라 켜는 중…' : '카메라로 찍기'}
        </span>
      </button>
    </div>
  )
}
