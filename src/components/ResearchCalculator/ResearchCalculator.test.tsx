import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ResearchCalculator } from './ResearchCalculator'
import { usePlayerProgressStore } from '../../store/usePlayerProgressStore'

afterEach(() => {
  cleanup()
  usePlayerProgressStore.getState().reset()
})

describe('ResearchCalculator', () => {
  it('shows research diagnostics and target catalog details', () => {
    render(
      <ResearchCalculator
        targetTankId={2}
        vehicles={{
          '1': { tank_id: 1, name: 'Source', next_tanks: { '2': 100 }, modules_tree: null },
          '2': { tank_id: 2, name: 'Target', nation: 'usa', tier: 2, type: 'mediumTank', modules_tree: null, prices_xp: { '1': 100 } },
        }}
        modules={{}}
        progress={{}}
      />,
    )

    expect(screen.getByText('Research Diagnostics')).toBeInTheDocument()
    expect(screen.getByText('Research Dependencies')).toBeInTheDocument()
    expect(screen.getByText(/Target ID: 2/)).toBeInTheDocument()
  })

  it('shows remaining XP prominently', () => {
    render(
      <ResearchCalculator
        targetTankId={2}
        vehicles={{
          '1': {
            tank_id: 1,
            name: 'Source',
            next_tanks: { '2': 100 },
            modules_tree: null,
          },
          '2': {
            tank_id: 2,
            name: 'Target',
            nation: 'usa',
            tier: 2,
            type: 'mediumTank',
            modules_tree: null,
          },
        }}
        modules={{}}
        progress={{
          researchedTankIds: new Set(),
          researchedModuleIds: new Set(),
        }}
        purchasedTankIds={[]}
        purchasedModuleIds={[]}
      />,
    )

    expect(
      screen.getByText(/До исследования Target осталось:/),
    ).toBeInTheDocument()
    expect(screen.getByTestId('remaining-xp')).toHaveTextContent('100 XP')
  })

  it('does not show fake zero XP for incomplete calculation', () => {
    render(
      <ResearchCalculator
        targetTankId={2}
        vehicles={{
          '2': {
            tank_id: 2,
            name: 'Incomplete target',
            modules_tree: {
              '10': {
                module_id: 10,
                name: 'Incomplete module',
                price_xp: 50,
                next_modules: [11],
                next_tanks: [2],
              },
            },
          },
        }}
        modules={{}}
        progress={{}}
      />,
    )

    expect(screen.getByText(/Incomplete research data|Missing dependency/i)).toBeInTheDocument()
    expect(screen.queryByText('0 XP')).not.toBeInTheDocument()
  })

  it('warns when target tank is marked researched', () => {
    usePlayerProgressStore.setState({
      researchedTankIds: [13089],
      researchedModuleIds: [],
      targetTankId: 13089,
    })
    render(
      <ResearchCalculator
        targetTankId={13089}
        vehicles={{
          '13089': {
            tank_id: 13089,
            name: 'T110E4',
          },
        }}
        modules={{}}
        progress={{
          researchedTankIds: new Set([13089]),
          researchedModuleIds: new Set(),
        }}
      />,
    )

    expect(screen.getByText('Target already researched')).toBeInTheDocument()
    expect(screen.getByText(/Снимите отметку/)).toBeInTheDocument()
  })

  it('marks a required tank through calculator checkbox', () => {
    usePlayerProgressStore.setState({
      researchedTankIds: [],
      researchedModuleIds: [],
      targetTankId: 2,
    })
    render(
      <ResearchCalculator
        targetTankId={2}
        vehicles={{
          '1': { tank_id: 1, name: 'Source', next_tanks: { '2': 100 }, modules_tree: null },
          '2': { tank_id: 2, name: 'Target', modules_tree: null },
        }}
        modules={{}}
        progress={{}}
      />,
    )

    const checkbox = screen.getByRole('checkbox', { name: 'Mark Target researched' })
    checkbox.click()

    expect(usePlayerProgressStore.getState().researchedTankIds).toContain(2)
  })
})
