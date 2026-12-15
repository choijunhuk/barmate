// 이름만 읽은 경우 일반 보드카임을 확인할 수 있는 표기만 허용한다.
export function isPlainVodkaName(name: string): boolean {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, ' ')
  return /^(?:커클랜드\s*(?:시그니[처쳐]\s*)?(?:아메리[칸카]\s*)?)?보드카$/.test(normalized)
    || /^(?:kirkland (?:signature )?(?:american )?|absolut |finlandia |belvedere |grey goose |plain )?vodka(?: grain)?$/.test(normalized)
}
