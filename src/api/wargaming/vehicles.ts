import type { WargamingApiClient } from './client'

export interface WargamingVehicle {
  tank_id: number
  name?: string
  short_name?: string
  nation?: string
  tier?: number
  type?: string
  is_premium?: boolean
  price_credit?: number | null
  images?: {
    small_icon?: string
    contour_icon?: string
    big_icon?: string
  }
  next_tanks?: Record<string, number> | null
  prices_xp?: Record<string, number> | null
  modules_tree?: Record<string, WargamingModuleTreeNode> | null
}

export interface WargamingModuleTreeNode {
  module_id: number
  name?: string
  type?: string
  nation?: string
  tier?: number
  is_default?: boolean
  price_xp?: number
  next_modules?: number[] | null
  next_tanks?: number[] | null
  price_credit?: number | null
}

export interface WargamingModule {
  module_id: number
  name?: string
  type?: string
  nation?: string
  tier?: number
  is_default?: boolean
  weight?: number
  tank_id?: string
}

export interface WargamingVehicleProfile {
  [key: string]: unknown
}

export type WargamingVehicleCollection = Record<string, WargamingVehicle>
export type WargamingModuleCollection = Record<string, WargamingModule>

export function mergeVehicleCatalog(
  base: WargamingVehicleCollection,
  expanded: WargamingVehicleCollection,
): WargamingVehicleCollection {
  const merged: WargamingVehicleCollection = { ...base }
  for (const [key, vehicle] of Object.entries(expanded)) {
    const tankId =
      Number.isFinite(vehicle.tank_id) ? vehicle.tank_id : Number(key)
    if (!Number.isFinite(tankId)) continue
    merged[String(tankId)] = {
      ...(merged[String(tankId)] ?? {}),
      ...vehicle,
      tank_id: tankId,
    }
  }
  return merged
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOptionalNullableNumberRecord(value: unknown): boolean {
  return value === null || value === undefined || (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === 'number')
  )
}

function isOptionalNullableNumberArray(value: unknown): boolean {
  return value === null || value === undefined ||
    (Array.isArray(value) && value.every((item) => typeof item === 'number'))
}

function isModuleTreeNode(value: unknown): value is WargamingModuleTreeNode {
  return isRecord(value) &&
    typeof value.module_id === 'number' &&
    (value.name === undefined || typeof value.name === 'string') &&
    (value.type === undefined || typeof value.type === 'string') &&
    (value.nation === undefined || typeof value.nation === 'string') &&
    (value.tier === undefined || typeof value.tier === 'number') &&
    (value.is_default === undefined || typeof value.is_default === 'boolean') &&
    (value.price_xp === undefined || typeof value.price_xp === 'number') &&
    isOptionalNullableNumberArray(value.next_modules) &&
    (value.next_tanks === undefined ||
      isOptionalNullableNumberArray(value.next_tanks)) &&
    (value.price_credit === undefined ||
      value.price_credit === null ||
      typeof value.price_credit === 'number')
}

function isVehicle(value: unknown): value is WargamingVehicle {
  if (!isRecord(value) || typeof value.tank_id !== 'number') return false
  if (value.name !== undefined && typeof value.name !== 'string') return false
  if (value.short_name !== undefined && typeof value.short_name !== 'string') return false
  if (value.nation !== undefined && typeof value.nation !== 'string') return false
  if (value.tier !== undefined && typeof value.tier !== 'number') return false
  if (value.type !== undefined && typeof value.type !== 'string') return false
  if (value.is_premium !== undefined && typeof value.is_premium !== 'boolean') return false
  if (
    value.price_credit !== undefined &&
    value.price_credit !== null &&
    typeof value.price_credit !== 'number'
  ) return false
  if (value.images !== undefined) {
    if (!isRecord(value.images)) return false
    for (const key of ['small_icon', 'contour_icon', 'big_icon']) {
      if (value.images[key] !== undefined && typeof value.images[key] !== 'string') return false
    }
  }
  if (!isOptionalNullableNumberRecord(value.next_tanks)) return false
  if (!isOptionalNullableNumberRecord(value.prices_xp)) return false
  if (value.modules_tree !== null && value.modules_tree !== undefined) {
    if (!isRecord(value.modules_tree)) return false
    if (!Object.values(value.modules_tree).every(isModuleTreeNode)) return false
  }
  return true
}

function isCollection<T>(
  value: unknown,
  itemValidator: (item: unknown) => item is T,
): value is Record<string, T> {
  return isRecord(value) && Object.values(value).every(itemValidator)
}

function isModule(value: unknown): value is WargamingModule {
  if (!isRecord(value) || typeof value.module_id !== 'number') return false
  if (value.name !== undefined && typeof value.name !== 'string') return false
  if (value.type !== undefined && typeof value.type !== 'string') return false
  if (value.nation !== undefined && typeof value.nation !== 'string') return false
  if (value.tier !== undefined && typeof value.tier !== 'number') return false
  if (value.is_default !== undefined && typeof value.is_default !== 'boolean') return false
  if (value.weight !== undefined && typeof value.weight !== 'number') return false
  if (value.tank_id !== undefined && typeof value.tank_id !== 'string') return false
  return true
}

export function createVehiclesApi(client: WargamingApiClient) {
  return {
    async getVehicles(fields?: readonly string[], tankIds?: readonly number[]) {
      if (!tankIds || tankIds.length === 0) {
        return client.request<WargamingVehicleCollection>(
          'wot/encyclopedia/vehicles/',
          { fields: fields?.join(',') },
          (value): value is WargamingVehicleCollection =>
            isCollection(value, isVehicle),
          true,
        )
      }

      const chunkSize = 100
      const vehicles: WargamingVehicleCollection = {}
      for (let start = 0; start < tankIds.length; start += chunkSize) {
        const chunk = tankIds.slice(start, start + chunkSize)
        const result = await client.request<WargamingVehicleCollection>(
          'wot/encyclopedia/vehicles/',
          {
            fields: fields?.join(','),
            tank_id: chunk.join(','),
          },
          (value): value is WargamingVehicleCollection =>
            isCollection(value, isVehicle),
          true,
        )
        Object.assign(vehicles, result)
      }
      return vehicles
    },

    getModules(fields?: readonly string[], moduleIds?: readonly number[]) {
      return client.request<WargamingModuleCollection>(
        'wot/encyclopedia/modules/',
        {
          fields: fields?.join(','),
          module_id: moduleIds?.join(','),
        },
        (value): value is WargamingModuleCollection =>
          isCollection(value, isModule),
        true,
      )
    },

    getVehicleProfiles(tankIds: readonly number[], fields?: readonly string[]) {
      return client.request<Record<string, readonly WargamingVehicleProfile[]>>(
        'wot/encyclopedia/vehicleprofiles/',
        {
          tank_id: tankIds.join(','),
          fields: fields?.join(','),
        },
        (value): value is Record<string, readonly WargamingVehicleProfile[]> =>
          isRecord(value) &&
          Object.values(value).every(
            (profiles) =>
              Array.isArray(profiles) &&
              profiles.every((profile) => isRecord(profile)),
          ),
        true,
      )
    },
  }
}
