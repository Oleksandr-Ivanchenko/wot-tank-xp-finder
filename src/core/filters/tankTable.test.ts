import { describe, expect, it } from 'vitest'
import {
  buildTankTableRows,
  filterAndSortTankRows,
  findVehicleByTankId,
} from './tankTable'

const vehicles = {
  '1': { tank_id: 1, name: 'T-34', nation: 'ussr', tier: 5, type: 'mediumTank' },
  '2': { tank_id: 2, name: 'Tiger', nation: 'germany', tier: 7, type: 'heavyTank' },
}

describe('tank table helpers', () => {
  it('matches live catalog tank 2849 to an account statistic', () => {
    const rows = buildTankTableRows(
      [{ tank_id: 2849, statistics: { battles: 1413, wins: 716 } }],
      {
        '2849': {
          tank_id: 2849,
          name: 'T34',
          short_name: 'T34',
          nation: 'usa',
          tier: 8,
          type: 'heavyTank',
        },
      },
    )

    expect(rows).toEqual([
      expect.objectContaining({
        tankId: 2849,
        vehicle: expect.objectContaining({
          name: 'T34',
          nation: 'usa',
          tier: 8,
          type: 'heavyTank',
        }),
        accountTank: expect.objectContaining({
          tank_id: 2849,
        }),
      }),
    ])
  })

  it('includes catalog tanks missing from account statistics', () => {
    const rows = buildTankTableRows([], {
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        short_name: 'T110E4',
        nation: 'usa',
        tier: 10,
        type: 'AT-SPG',
      },
    })

    expect(rows).toEqual([
      expect.objectContaining({
        tankId: 13089,
        vehicle: expect.objectContaining({ name: 'T110E4' }),
        accountTank: undefined,
      }),
    ])
  })

  it('searches catalog tanks by partial name and tank id', () => {
    const rows = buildTankTableRows([], {
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        short_name: 'T110E4',
        nation: 'usa',
        tier: 10,
        type: 'AT-SPG',
      },
    })

    expect(filterAndSortTankRows(rows, {
      search: 'E4',
      nation: '',
      tier: '',
      type: '',
      sort: 'tier',
      descending: false,
    }).map((row) => row.tankId)).toEqual([13089])

    expect(filterAndSortTankRows(rows, {
      search: '13089',
      nation: '',
      tier: '',
      type: '',
      sort: 'tier',
      descending: false,
    }).map((row) => row.tankId)).toEqual([13089])
  })

  it('matches a numeric tank_id to the encyclopedia response', () => {
    expect(findVehicleByTankId(
      {
        '2849': {
          tank_id: 2849,
          name: 'T34',
          nation: 'usa',
          tier: 8,
          type: 'heavyTank',
        },
      },
      2849,
    )).toMatchObject({
      name: 'T34',
      nation: 'usa',
      tier: 8,
      type: 'heavyTank',
    })
  })

  it('matches account tank ids to encyclopedia vehicles', () => {
    const rows = buildTankTableRows(
      [{ tank_id: 1, statistics: { battles: 10, wins: 5 } }],
      vehicles,
    )

    expect(rows[0].vehicle?.name).toBe('T-34')
    expect(rows[0].vehicle).toMatchObject({
      nation: 'ussr',
      tier: 5,
      type: 'mediumTank',
    })
  })

  it('keeps account records missing from the encyclopedia', () => {
    const rows = buildTankTableRows([{ tank_id: 999 }], vehicles)

    expect(rows.find((row) => row.tankId === 999)?.vehicle).toBeUndefined()
  })

  it('filters and sorts by battles', () => {
    const rows = buildTankTableRows(
      [
        { tank_id: 1, statistics: { battles: 3, wins: 1 } },
        { tank_id: 2, statistics: { battles: 20, wins: 12 } },
      ],
      vehicles,
    )
    const result = filterAndSortTankRows(rows, {
      search: '',
      nation: '',
      tier: '',
      type: '',
      sort: 'battles',
      descending: true,
    })

    expect(result.map((row) => row.tankId)).toEqual([2, 1])
  })

  it('filters by name and nation', () => {
    const rows = buildTankTableRows(
      [{ tank_id: 1 }, { tank_id: 2 }],
      vehicles,
    )
    const result = filterAndSortTankRows(rows, {
      search: 'tig',
      nation: 'germany',
      tier: '',
      type: '',
      sort: 'tier',
      descending: false,
    })

    expect(result.map((row) => row.tankId)).toEqual([2])
  })
})
