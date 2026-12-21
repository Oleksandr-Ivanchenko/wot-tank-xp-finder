import { buildResearchGraph } from '../research/researchGraph'
import { findResearchRequirements } from '../research/researchRequirements'
import type {
  WargamingModuleCollection,
  WargamingVehicleCollection,
} from '../../api/wargaming/vehicles'
import type { ResearchProgress } from '../research/types'

export interface RequiredXpInput {
  targetTankId: number
  vehicles: WargamingVehicleCollection
  modules?: WargamingModuleCollection
  progress?: ResearchProgress
}

export function calculateRequiredXp(input: RequiredXpInput) {
  const graph = buildResearchGraph(input.vehicles, input.modules)
  return findResearchRequirements(
    graph,
    input.targetTankId,
    input.progress,
  )
}
