import { describe, expect, it } from 'vitest'
import { calculateRequiredXp } from './calculateRequiredXp'

describe('calculateRequiredXp', () => {
  it('returns a real minimum research plan from vehicle data', () => {
    const result = calculateRequiredXp({
      targetTankId: 2,
      vehicles: {
        '1': {
          tank_id: 1,
          name: 'Source',
          next_tanks: { '2': 100 },
          modules_tree: null,
        },
      },
      progress: {},
    })

    expect(result.plan.remainingXpCost).toBe(100)
  })

  it('subtracts explicitly researched modules', () => {
    const result = calculateRequiredXp({
      targetTankId: 2,
      vehicles: {
        '1': {
          tank_id: 1,
          name: 'Source',
          next_tanks: { '2': 100 },
          modules_tree: {
            '10': {
              module_id: 10,
              name: 'Unlock gun',
              is_default: false,
              price_xp: 50,
              next_tanks: [2],
              next_modules: null,
            },
          },
        },
      },
      progress: {
        researchedModuleIds: new Set([10]),
      },
    })

    expect(result.plan.remainingXpCost).toBe(100)
  })

  it('calculates a live T110E4/T30 API fragment', () => {
    const result = calculateRequiredXp({
      targetTankId: 13089,
      vehicles: {
        '2593': {
          tank_id: 2593,
          name: 'T30',
          next_tanks: { '13089': 211000 },
          modules_tree: {
            '79396': {
              module_id: 79396,
              name: '155 mm AT Gun T7/30',
              is_default: false,
              price_xp: 66500,
              next_modules: null,
              next_tanks: [13089],
            },
          },
        },
        '13089': {
          tank_id: 13089,
          name: 'T110E4',
          nation: 'usa',
          tier: 10,
          type: 'AT-SPG',
          modules_tree: null,
        },
      },
      progress: {},
    })

    expect(result.plan.incomplete).toBe(false)
    expect(result.plan.remainingXpCost).toBe(277500)
    expect(result.plan.moduleIds).toEqual([79396])
  })

  it('does not remove target cost merely by marking target researched', () => {
    const result = calculateRequiredXp({
      targetTankId: 13089,
      vehicles: {
        '2593': {
          tank_id: 2593,
          next_tanks: { '13089': 211000 },
          modules_tree: null,
        },
        '13089': {
          tank_id: 13089,
          name: 'T110E4',
        },
      },
      progress: {
        researchedTankIds: new Set([13089]),
      },
    })

    expect(result.plan.remainingXpCost).toBe(0)
  })

  it('calculates the T28/T30/T110E4 branch from researched T28', () => {
    const vehicles = {
      '11297': {
        tank_id: 11297,
        name: 'T28 Prototype',
        next_tanks: { '2593': 145000 },
        modules_tree: {
          '79652': {
            module_id: 79652,
            name: '120 mm AT Gun T53/28P',
            price_xp: 51000,
            next_modules: null,
            next_tanks: [2593],
          },
        },
      },
      '2593': {
        tank_id: 2593,
        name: 'T30',
        next_tanks: { '13089': 211000 },
        modules_tree: {
          '79396': {
            module_id: 79396,
            name: '155 mm AT Gun T7/30',
            price_xp: 66500,
            next_modules: null,
            next_tanks: [13089],
          },
        },
      },
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        modules_tree: null,
      },
    }

    const gunMissing = calculateRequiredXp({
      targetTankId: 13089,
      vehicles,
      progress: { researchedTankIds: new Set([11297]) },
    })
    expect(gunMissing.plan.remainingXpCost).toBe(473500)

    const gunResearched = calculateRequiredXp({
      targetTankId: 13089,
      vehicles,
      progress: {
        researchedTankIds: new Set([11297]),
        researchedModuleIds: new Set([79652]),
      },
    })
    expect(gunResearched.plan.remainingXpCost).toBe(422500)

    const t30Researched = calculateRequiredXp({
      targetTankId: 13089,
      vehicles,
      progress: { researchedTankIds: new Set([11297, 2593]) },
    })
    expect(t30Researched.plan.remainingXpCost).toBe(277500)
  })
})
