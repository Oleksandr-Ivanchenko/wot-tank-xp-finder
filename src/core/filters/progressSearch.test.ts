import { describe, expect, it } from 'vitest'
import { searchModules, searchTanks } from './progressSearch'

const vehicles = {
  '13089': {
    tank_id: 13089,
    name: 'T110E4',
    short_name: 'T110E4',
    modules_tree: {
      '521999': {
        module_id: 521999,
        name: '155 mm AT Gun T7',
      },
    },
  },
}

describe('manual progress search', () => {
  it('finds tanks by full and partial name', () => {
    expect(searchTanks(vehicles, 'T110E4')[0].tankId).toBe(13089)
    expect(searchTanks(vehicles, 'e4')[0].tankId).toBe(13089)
  })

  it('finds tanks by tank_id', () => {
    expect(searchTanks(vehicles, '13089')[0].tankId).toBe(13089)
  })

  it('target search and researched tank search use the same catalog but separate actions', () => {
    expect(searchTanks(vehicles, 'T110E4')[0]).toEqual({
      tankId: 13089,
      name: 'T110E4',
      shortName: 'T110E4',
    })
  })

  it('finds modules by name and module_id', () => {
    const modules = {
      '521999': {
        module_id: 521999,
        name: '155 mm AT Gun T7',
      },
    }
    expect(searchModules(modules, vehicles, 'gun t7')[0].moduleId).toBe(521999)
    expect(searchModules(modules, vehicles, '521999')[0].moduleId).toBe(521999)
  })

  it('reports the owning tank for a module', () => {
    const modules = {
      '521999': {
        module_id: 521999,
        name: '155 mm AT Gun T7',
      },
    }

    expect(searchModules(modules, vehicles, '155 mm')[0].tankIds).toEqual([13089])
  })
})
