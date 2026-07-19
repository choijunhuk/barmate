import { useNavigate } from 'react-router-dom'

// 상세 페이지 공용 back 헤더 — 하단 탭에 상세가 없어 브라우저 제스처에만 의존하던 것 해결.
// 히스토리가 없으면(딥링크 진입) fallback 목록으로 이동. 터치 타깃 44px 보장.
export function DetailHeader({ fallback = '/' }: { fallback?: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      aria-label="뒤로 가기"
      onClick={() => {
        if (window.history.length > 1) navigate(-1)
        else navigate(fallback)
      }}
      className="-ml-2 grid h-11 w-11 place-items-center rounded-full text-xl text-muted transition hover:bg-surface-2"
    >
      ←
    </button>
  )
}
