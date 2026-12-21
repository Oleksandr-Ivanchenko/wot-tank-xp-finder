import { describe, expect, it } from 'vitest'
import { mergeVehicleCatalog } from './vehicles'

describe('vehicle catalog merge', () => {
  it('accepts nullable vehicle price_credit from the EU response', () => {
    const vehicles = {
      '2849': {
        tank_id: 2849,
        name: 'T34',
        nation: 'usa',
        tier: 8,
        type: 'heavyTank',
        price_credit: null,
      },
    }
    expect(mergeVehicleCatalog({}, vehicles)['2849'].price_credit).toBeNull()
  })

  it('preserves research relationships while merging numeric string keys', () => {
    const merged = mergeVehicleCatalog(
      {
        '13089': {
          tank_id: 13089,
          name: 'T110E4',
          nation: 'usa',
        },
      },
      {
        '2593': {
          tank_id: 2593,
          name: 'T30',
          next_tanks: { '13089': 211000 },
          modules_tree: {
            '79396': {
              module_id: 79396,
              name: '155 mm AT Gun T7/30',
              price_xp: 66500,
              next_tanks: [13089],
              next_modules: null,
            },
          },
        },
        '13089': {
          tank_id: 13089,
          name: 'T110E4',
          modules_tree: null,
          prices_xp: { '2593': 211000 },
        },
      },
    )

    expect(merged['2593'].next_tanks?.['13089']).toBe(211000)
    expect(merged['2593'].modules_tree?.['79396'].next_tanks).toEqual([13089])
    expect(merged['13089'].tank_id).toBe(13089)
  })

  it('normalizes an expanded numeric tank_id under a string key', () => {
    const merged = mergeVehicleCatalog({}, {
      '2593': { tank_id: 2593, name: 'T30' },
    })

    expect(Object.keys(merged)).toEqual(['2593'])
  })
})
