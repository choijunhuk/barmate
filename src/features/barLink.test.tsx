import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import CocktailDetailPage from './cocktail/CocktailDetailPage'
import WineDetailPage from './recommendation/WineDetailPage'
import SpiritDetailPage from './spirits/SpiritDetailPage'

// 이모지는 장식이므로 접근성 이름은 '바에서 마시기' 그대로여야 한다.
const cases: [string, string, string, () => JSX.Element, string][] = [
  ['cocktail', '/cocktails/:id', '/cocktails/gin-tonic', () => <CocktailDetailPage />, '/bars?kind=cocktail'],
  ['wine', '/wines/:id', '/wines/frontera-cabernet-sauvignon', () => <WineDetailPage />, '/bars?kind=wine'],
  ['spirit', '/spirits/:id', '/spirits/johnnie-walker-red', () => <SpiritDetailPage />, '/bars?kind=whisky'],
]

describe('바에서 마시기 link', () => {
  it.each(cases)('%s detail page link has an exact accessible name', async (_n, route, url, el, href) => {
    render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path={route} element={el()} />
        </Routes>
      </MemoryRouter>,
    )
    const link = await screen.findByRole('link', { name: '바에서 마시기' })
    expect(link).toHaveAttribute('href', href)
  })
})
