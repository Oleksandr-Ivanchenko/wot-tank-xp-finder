import { findMinimumResearchRequirements } from './researchPath'
import type { ResearchGraph } from './types'

export function findShortestResearchPath(
  graph: ResearchGraph,
  _sourceId: string,
  targetId: string,
): readonly string[] {
  const match = /^tank:(\d+)$/.exec(targetId)
  if (!match) return []
  const result = findMinimumResearchRequirements(graph, Number(match[1]))
  return [
    ...result.plan.tankIds.map((id) => `tank:${id}`),
    ...result.plan.moduleIds.map((id) => `module:${id}`),
  ]
}
