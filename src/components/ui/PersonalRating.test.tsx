import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PersonalRating from './PersonalRating'
import { useRatingStore } from '../../stores/useRatingStore'

beforeEach(() => {
  localStorage.clear()
  useRatingStore.setState({ ratings: {}, error: null })
})

describe('PersonalRating', () => {
  it('saves, changes and removes a personal score for one beverage', () => {
    render(<PersonalRating kind="cocktail" id="negroni" />)

    fireEvent.click(screen.getByRole('button', { name: '5점 주기' }))
    expect(screen.getByText('5점 저장됨')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('barmate.ratings.v1') ?? '{}')).toEqual({ 'cocktail:negroni': 5 })

    fireEvent.click(screen.getByRole('button', { name: '3점 주기' }))
    expect(screen.getByRole('button', { name: '3점 주기' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: '별점 지우기' }))
    expect(screen.queryByText('3점 저장됨')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('barmate.ratings.v1') ?? '{}')).toEqual({})
  })
})
