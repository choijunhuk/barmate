import { beforeEach, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import ScanPage from './ScanPage'
import { scanLabel, type ScanResult } from '../../lib/ai'

vi.mock('../../lib/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/ai')>()),
  aiAvailable: () => true,
  scanLabel: vi.fn(),
}))
vi.mock('../../lib/cellar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/cellar')>()),
  compressImage: vi.fn(async (file: File) => file),
}))

function Destination() {
  const state = useLocation().state as { addDrink: { name: string; kind?: string; id?: string; photo?: File } }
  return <div>{state.addDrink.name}|{state.addDrink.kind}|{state.addDrink.id}|{state.addDrink.photo?.name}</div>
}

const result = (name: string, matched_wine_id: string | null, matched_spirit_id: string | null): ScanResult => ({
  found: true, kind: matched_wine_id ? 'wine' : 'spirit', name_ko: name, name_en: null,
  grape: null, category: null, country: null, confidence: 'high',
  matched_wine_id, matched_spirit_id,
})

beforeEach(() => vi.clearAllMocks())

it.each([
  [0, '기존 와인|wine|wine-1|scan.jpg'],
  [1, '기존 양주|spirit|spirit-1|scan.jpg'],
  [2, '새 양주|||scan.jpg'],
])('passes bottle %i and photo to the diary', async (index, expected) => {
  vi.mocked(scanLabel).mockResolvedValue([
    result('기존 와인', 'wine-1', null),
    result('기존 양주', null, 'spirit-1'),
    result('새 양주', null, null),
  ])
  const user = userEvent.setup()
  render(<MemoryRouter initialEntries={['/scan']}>
    <Routes>
      <Route path="/scan" element={<ScanPage />} />
      <Route path="/cellar" element={<Destination />} />
    </Routes>
  </MemoryRouter>)
  await user.upload(document.querySelector('input[type=file]') as HTMLInputElement, new File(['photo'], 'scan.jpg', { type: 'image/jpeg' }))
  expect(await screen.findByText('기존 와인')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /상세 정보/ })).toHaveLength(2)
  await user.click(screen.getAllByRole('link', { name: /이 술 리뷰 쓰기/ })[index])
  expect(screen.getByText(expected)).toBeInTheDocument()
})
