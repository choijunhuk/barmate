import { Link } from 'react-router-dom'

// AI 키가 없을 때 AI 화면에서 공통으로 보여주는 안내
export default function AiKeyRequired({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-5 text-sm leading-relaxed text-muted">
      <p className="font-bold text-ink">{title}</p>
      <p className="mt-1">{description}</p>
      <Link
        to="/settings/ai"
        className="mt-3 inline-block rounded-xl bg-wine-600 px-4 py-2 font-bold text-white"
      >
        AI 키 등록하기
      </Link>
    </div>
  )
}
