import type {
  WargamingModuleCollection,
  WargamingVehicleCollection,
} from '../../api/wargaming/vehicles'
import type {
  ModuleLinkEdge,
  ModuleUnlockEdge,
  ResearchGraph,
  ResearchNode,
  TankUnlockEdge,
} from './types'

export function tankNodeId(tankId: number): string {
  return `tank:${tankId}`
}

export function moduleNodeId(moduleId: number): string {
  return `module:${moduleId}`
}

export function buildResearchGraph(
  vehicles: WargamingVehicleCollection,
  modules: WargamingModuleCollection = {},
): ResearchGraph {
  const nodes = new Map<string, ResearchNode>()
  const tankUnlockEdges: TankUnlockEdge[] = []
  const moduleLinkEdges: ModuleLinkEdge[] = []
  const moduleUnlockEdges: ModuleUnlockEdge[] = []
  const warnings: string[] = []

  for (const vehicle of Object.values(vehicles)) {
    if (!vehicle || !Number.isFinite(vehicle.tank_id)) {
      warnings.push('A vehicle record has no usable numeric tank_id.')
      continue
    }
    nodes.set(tankNodeId(vehicle.tank_id), {
      id: tankNodeId(vehicle.tank_id),
      kind: 'tank',
      entityId: vehicle.tank_id,
      name: vehicle.name,
      tier: vehicle.tier,
      nation: vehicle.nation,
      type: vehicle.type,
      xpCost: 0,
      creditCost: vehicle.price_credit ?? undefined,
      isOptional: false,
      isDefault: false,
      missing: false,
    })

    for (const [key, treeModule] of Object.entries(vehicle.modules_tree ?? {})) {
      const numericKey = Number(key)
      const moduleId =
        Number.isFinite(numericKey) && numericKey > 0
          ? numericKey
          : treeModule.module_id
      if (!Number.isFinite(moduleId)) {
        warnings.push(`Tank ${vehicle.tank_id} contains a module without a usable module_id.`)
        continue
      }
      const catalogModule = modules[String(moduleId)]
      nodes.set(moduleNodeId(moduleId), {
        id: moduleNodeId(moduleId),
        kind: 'module',
        entityId: moduleId,
        tankId: vehicle.tank_id,
        name: treeModule.name ?? catalogModule?.name,
        xpCost: treeModule.price_xp ?? 0,
        creditCost: treeModule.price_credit ?? undefined,
        isOptional: treeModule.is_default === false,
        isDefault: treeModule.is_default === true,
        missing: false,
      })

      for (const nextModuleId of treeModule.next_modules ?? []) {
        moduleLinkEdges.push({
          sourceModuleId: moduleId,
          targetModuleId: nextModuleId,
          tankId: vehicle.tank_id,
        })
      }
      for (const targetTankId of treeModule.next_tanks ?? []) {
        moduleUnlockEdges.push({
          moduleId,
          targetTankId,
          sourceTankId: vehicle.tank_id,
        })
      }
    }

    for (const [targetKey, xpCost] of Object.entries(vehicle.next_tanks ?? {})) {
      const targetTankId = Number(targetKey)
      if (!Number.isFinite(targetTankId) || !Number.isFinite(xpCost)) {
        warnings.push(`Tank ${vehicle.tank_id} contains an invalid next_tank link.`)
        continue
      }
      tankUnlockEdges.push({
        sourceTankId: vehicle.tank_id,
        targetTankId,
        xpCost,
        sourceModuleIds: [],
      })
      if (!nodes.has(tankNodeId(targetTankId))) {
        nodes.set(tankNodeId(targetTankId), {
          id: tankNodeId(targetTankId),
          kind: 'tank',
          entityId: targetTankId,
          tier: undefined,
          xpCost: 0,
          creditCost: undefined,
          isOptional: false,
          isDefault: false,
          missing: true,
        })
      }
    }

    // Some partial catalog responses retain a target vehicle's confirmed
    // predecessor XP in prices_xp even if the source vehicle's next_tanks
    // was unavailable. Use this target-side relationship as an incoming-edge
    // fallback without inventing module dependencies.
    for (const [sourceTankKey, xpCost] of Object.entries(vehicle.prices_xp ?? {})) {
      const sourceTankId = Number(sourceTankKey)
      if (!Number.isFinite(sourceTankId) || !Number.isFinite(xpCost)) continue
      const alreadyExists = tankUnlockEdges.some(
        (edge) =>
          edge.sourceTankId === sourceTankId &&
          edge.targetTankId === vehicle.tank_id,
      )
      if (!alreadyExists) {
        tankUnlockEdges.push({
          sourceTankId,
          targetTankId: vehicle.tank_id,
          xpCost,
          sourceModuleIds: [],
        })
      }
    }
  }

  for (const unlock of moduleUnlockEdges) {
    if (!nodes.has(tankNodeId(unlock.targetTankId))) {
      nodes.set(tankNodeId(unlock.targetTankId), {
        id: tankNodeId(unlock.targetTankId),
        kind: 'tank',
        entityId: unlock.targetTankId,
        tier: undefined,
        xpCost: 0,
        creditCost: undefined,
        isOptional: false,
        isDefault: false,
        missing: true,
      })
    }
  }

  for (const edge of moduleLinkEdges) {
    if (!nodes.has(moduleNodeId(edge.targetModuleId))) {
      nodes.set(moduleNodeId(edge.targetModuleId), {
        id: moduleNodeId(edge.targetModuleId),
        kind: 'module',
        entityId: edge.targetModuleId,
        tankId: edge.tankId,
        xpCost: 0,
        creditCost: undefined,
        isOptional: true,
        isDefault: false,
        missing: true,
      })
      warnings.push(`Module ${edge.targetModuleId} is referenced but missing from modules_tree.`)
    }
  }

  if (import.meta.env.DEV) {
    console.debug('[research-graph]', {
      nodeCount: nodes.size,
      tankEdgeCount: tankUnlockEdges.length,
      moduleLinkEdgeCount: moduleLinkEdges.length,
      moduleUnlockEdgeCount: moduleUnlockEdges.length,
    })
  }

  return { nodes, tankUnlockEdges, moduleLinkEdges, moduleUnlockEdges, warnings }
}
