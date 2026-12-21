import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the project title and preparation status', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Tank XP Finder' })).toBeInTheDocument()
    expect(screen.getByText('Project foundation is ready')).toBeInTheDocument()
  })
})
