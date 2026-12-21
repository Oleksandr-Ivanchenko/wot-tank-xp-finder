import type { WargamingAccountTank } from '../../api/wargaming/account'
import type { WargamingVehicle } from '../../api/wargaming/vehicles'

export interface TankTableRow {
  tankId: number
  vehicle?: WargamingVehicle
  accountTank?: WargamingAccountTank
}

export type TankSort = 'tier' | 'battles'

export interface TankTableFilters {
  search: string
  nation: string
  tier: string
  type: string
  sort: TankSort
  descending: boolean
}

export function buildTankTableRows(
  accountTanks: readonly WargamingAccountTank[],
  vehicles: Readonly<Record<string, WargamingVehicle>>,
): TankTableRow[] {
  const statsByTankId = new Map(
    accountTanks.map((accountTank) => [accountTank.tank_id, accountTank]),
  )
  const vehicleRows: TankTableRow[] = Object.values(vehicles).map((vehicle) => ({
    tankId: vehicle.tank_id,
    vehicle,
    accountTank: statsByTankId.get(vehicle.tank_id),
  }))
  const catalogTankIds = new Set(vehicleRows.map((row) => row.tankId))

  for (const accountTank of accountTanks) {
    if (catalogTankIds.has(accountTank.tank_id)) continue
    vehicleRows.push({
      tankId: accountTank.tank_id,
      vehicle: findVehicleByTankId(vehicles, accountTank.tank_id),
      accountTank,
    })
  }
  return vehicleRows
}

export function findVehicleByTankId(
  vehicles: Readonly<Record<string, WargamingVehicle>>,
  tankId: number,
): WargamingVehicle | undefined {
  const direct = vehicles[String(tankId)]
  if (direct) return direct

  return Object.entries(vehicles).find(([key, vehicle]) =>
    Number(key) === tankId || vehicle.tank_id === tankId,
  )?.[1]
}

export function filterAndSortTankRows(
  rows: readonly TankTableRow[],
  filters: TankTableFilters,
): TankTableRow[] {
  const search = filters.search.trim().toLowerCase()
  const filtered = rows.filter((row) => {
    const vehicle = row.vehicle
    return (!search ||
        vehicle?.name?.toLowerCase().includes(search) ||
        vehicle?.short_name?.toLowerCase().includes(search) ||
        String(row.tankId).includes(search)) &&
      (!filters.nation || vehicle?.nation === filters.nation) &&
      (!filters.tier || String(vehicle?.tier ?? '') === filters.tier) &&
      (!filters.type || vehicle?.type === filters.type)
  })

  return [...filtered].sort((left, right) => {
    const result = filters.sort === 'tier'
      ? (left.vehicle?.tier ?? -1) - (right.vehicle?.tier ?? -1)
      : (left.accountTank?.statistics?.battles ?? 0) -
        (right.accountTank?.statistics?.battles ?? 0)
    return filters.descending ? -result : result
  })
}
