import type { ResearchGraph } from './types'
import type { ResearchDependency } from '../../types/research'

export function getDependencies(
  graph: ResearchGraph,
  nodeId: string,
): readonly ResearchDependency[] {
  const tankMatch = /^tank:(\d+)$/.exec(nodeId)
  if (tankMatch) {
    const tankId = Number(tankMatch[1])
    return graph.tankUnlockEdges
      .filter((edge) => edge.targetTankId === tankId)
      .map((edge) => ({
        sourceId: `tank:${edge.sourceTankId}`,
        targetId: nodeId,
        kind: 'tank',
        xpCost: edge.xpCost,
      }))
  }

  const moduleMatch = /^module:(\d+)$/.exec(nodeId)
  if (moduleMatch) {
    const moduleId = Number(moduleMatch[1])
    return graph.moduleLinkEdges
      .filter((edge) => edge.targetModuleId === moduleId)
      .map((edge) => ({
        sourceId: `module:${edge.sourceModuleId}`,
        targetId: nodeId,
        kind: 'module',
      }))
  }

  return []
}
