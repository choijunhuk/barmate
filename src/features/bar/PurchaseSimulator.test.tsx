import { expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useBarStore } from '../../stores/useBarStore'
import ingredients from '../../data/seed/ingredients.json'
import cocktails from '../../data/seed/cocktails.json'
import recipes from '../../data/seed/cocktail_ingredients.json'
import substitutions from '../../data/seed/substitutions.json'
import PurchaseSimulator from './PurchaseSimulator'
import type { Ingredient, Cocktail, CocktailIngredient, IngredientSubstitution } from '../../types'

it('compares hypothetical purchases without changing real inventory', () => {
  useBarStore.setState({
    ingredients: ingredients as Ingredient[], cocktails: cocktails as Cocktail[],
    recipes: recipes as CocktailIngredient[], substitutions: substitutions as IngredientSubstitution[],
    inventory: [], loaded: true,
  })
  const added: string[] = []
  const first = render(<MemoryRouter><PurchaseSimulator picks={['vodka-plain']} onAdd={(id) => added.push(id)} onRemove={() => {}} onReset={() => {}} /></MemoryRouter>)
  expect(screen.getByText(/새로 만들 수 있는 칵테일/)).toHaveTextContent('+0종')
  fireEvent.change(screen.getByLabelText('가상 구매 재료'), { target: { value: 'coffee-liqueur' } })
  fireEvent.click(screen.getByRole('button', { name: '추가' }))
  expect(added).toEqual(['coffee-liqueur'])
  expect(useBarStore.getState().inventory).toEqual([])
  const { unmount } = render(<MemoryRouter><PurchaseSimulator picks={['vodka-plain', 'coffee-liqueur']} onAdd={() => {}} onRemove={() => {}} onReset={() => {}} /></MemoryRouter>)
  expect(screen.getAllByText(/새로 만들 수 있는 칵테일/)[1]).toHaveTextContent('+1종')
  expect(screen.getByRole('link', { name: /블랙 러시안/ })).toHaveAttribute('href', '/cocktail/black-russian')
  unmount()
  first.unmount()
  useBarStore.setState({ inventory: [{ id: 'owned', user_id: 'local-user', ingredient_id: 'coffee-liqueur', opened_at: null, amount_left: 'full', purchased_price_krw: null, note: '' }] })
  render(<MemoryRouter><PurchaseSimulator picks={['coffee-liqueur']} onAdd={() => {}} onRemove={() => {}} onReset={() => {}} /></MemoryRouter>)
  expect(screen.queryByText(/예상 구매가/)).not.toBeInTheDocument()
})
