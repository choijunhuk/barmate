import { useState } from 'react'
import { GLOSSARY } from '../../features/guide/glossary'

// 용어 밑줄 + 탭하면 툴팁. 사전에 없는 단어면 그냥 텍스트.
export default function Term({ children }: { children: string }) {
  const [open, setOpen] = useState(false)
  const entry = GLOSSARY.find((g) => g.term === children)

  if (!entry) return <>{children}</>

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="underline decoration-wine-300 decoration-dotted underline-offset-2"
      >
        {children}
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-1.5 w-48 -translate-x-1/2 rounded-xl bg-gray-900 px-3 py-2 text-left text-[11px] font-normal leading-snug text-white shadow-lg"
        >
          <b>{entry.term}</b> ({entry.term_en})
          <br />
          {entry.short}
        </span>
      )}
    </span>
  )
}
