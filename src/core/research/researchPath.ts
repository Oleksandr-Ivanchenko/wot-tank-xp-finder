import type { ResearchGraph, ResearchProgress } from './types'
import { findResearchRequirements } from './researchRequirements'

export function findMinimumResearchRequirements(
  graph: ResearchGraph,
  targetTankId: number,
  progress: ResearchProgress = {},
) {
  return findResearchRequirements(graph, targetTankId, progress)
}
