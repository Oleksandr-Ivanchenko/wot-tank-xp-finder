import type { WargamingModuleCollection, WargamingVehicleCollection } from '../../api/wargaming/vehicles'

export interface ModuleSearchResult {
  moduleId: number
  name: string
  tankIds: number[]
}

export function searchTanks(
  vehicles: WargamingVehicleCollection,
  query: string,
): Array<{ tankId: number; name: string; shortName?: string }> {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return []

  return Object.values(vehicles)
    .filter((vehicle) =>
      String(vehicle.tank_id).includes(normalized) ||
      vehicle.name?.toLocaleLowerCase().includes(normalized) ||
      vehicle.short_name?.toLocaleLowerCase().includes(normalized),
    )
    .map((vehicle) => ({
      tankId: vehicle.tank_id,
      name: vehicle.name ?? `Tank ${vehicle.tank_id}`,
      shortName: vehicle.short_name,
    }))
    .slice(0, 30)
}

export function getModuleOwnerTankIds(
  vehicles: WargamingVehicleCollection,
  moduleId: number,
): number[] {
  return Object.values(vehicles)
    .filter((vehicle) =>
      Object.values(vehicle.modules_tree ?? {}).some(
        (module) => module.module_id === moduleId,
      ),
    )
    .map((vehicle) => vehicle.tank_id)
}

export function searchModules(
  modules: WargamingModuleCollection,
  vehicles: WargamingVehicleCollection,
  query: string,
): ModuleSearchResult[] {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return []

  return Object.values(modules)
    .filter((module) =>
      String(module.module_id).includes(normalized) ||
      module.name?.toLocaleLowerCase().includes(normalized),
    )
    .map((module) => ({
      moduleId: module.module_id,
      name: module.name ?? `Module ${module.module_id}`,
      tankIds: getModuleOwnerTankIds(vehicles, module.module_id),
    }))
    .slice(0, 30)
}
