import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TriStateSelect } from './PlayerSearch'

afterEach(cleanup)

describe('Tank progress tri-state controls', () => {
  it('renders Purchased as three separate options', () => {
    render(
      <TriStateSelect name="purchased-2849" value={undefined} onChange={vi.fn()} />,
    )

    expect(screen.getByRole('radio', { name: 'Неизвестно' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Да' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Нет' })).toBeInTheDocument()
  })

  it('renders Researched as three separate options', () => {
    render(
      <TriStateSelect name="researched-2849" value={true} onChange={vi.fn()} />,
    )

    expect(screen.getByRole('radio', { name: 'Неизвестно' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Да' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Нет' })).toBeInTheDocument()
  })
})
