import { describe, expect, it } from 'vitest'
import { calculateRequiredCredits } from './calculateRequiredCredits'
import { buildResearchGraph } from '../research/researchGraph'

describe('calculateRequiredCredits', () => {
  it('calculates tank and module purchase credits separately', () => {
    const graph = buildResearchGraph({
      '2593': {
        tank_id: 2593,
        name: 'T30',
        price_credit: 3550000,
        next_tanks: { '13089': 211000 },
        modules_tree: {
          '79396': {
            module_id: 79396,
            name: '155 mm AT Gun T7/30',
            price_xp: 66500,
            price_credit: 335000,
            next_modules: null,
            next_tanks: [13089],
          },
        },
      },
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        price_credit: 6100000,
        modules_tree: null,
      },
    })

    const result = calculateRequiredCredits(graph, {
      tankIds: [13089],
      moduleIds: [79396],
      alternatives: [],
      xpCost: 277500,
      remainingXpCost: 277500,
      alreadyResearchedXpCost: 0,
      warnings: [],
      incomplete: false,
    })

    expect(result.tankCredits).toBe(6100000)
    expect(result.moduleCredits).toBe(335000)
    expect(result.fullCredits).toBe(6435000)
  })

  it('subtracts purchased tanks and modules', () => {
    const graph = buildResearchGraph({
      '13089': {
        tank_id: 13089,
        price_credit: 6100000,
        modules_tree: {
          '1': {
            module_id: 1,
            price_credit: 100,
            next_modules: null,
            next_tanks: null,
          },
        },
      },
    })
    const result = calculateRequiredCredits(
      graph,
      {
        tankIds: [13089],
        moduleIds: [1],
        alternatives: [],
        xpCost: 1,
        remainingXpCost: 1,
        alreadyResearchedXpCost: 0,
        warnings: [],
        incomplete: false,
      },
      {
        purchasedTankIds: new Set([13089]),
        purchasedModuleIds: new Set([1]),
      },
    )

    expect(result.remainingCredits).toBe(0)
  })

  it('does not charge separately for default modules', () => {
    const graph = buildResearchGraph({
      '1': {
        tank_id: 1,
        modules_tree: {
          '2': {
            module_id: 2,
            is_default: true,
            price_credit: 250000,
            next_modules: null,
            next_tanks: null,
          },
        },
      },
    })
    const result = calculateRequiredCredits(graph, {
      tankIds: [],
      moduleIds: [2],
      alternatives: [],
      xpCost: 0,
      remainingXpCost: 0,
      alreadyResearchedXpCost: 0,
      warnings: [],
      incomplete: false,
    })

    expect(result.moduleCredits).toBe(0)
  })
})
