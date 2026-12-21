import { moduleNodeId, tankNodeId } from './researchGraph'
import type {
  ResearchGraph,
  ResearchPlan,
  ResearchProgress,
  ResearchRequirementsResult,
  Requirement,
} from './types'

interface CandidatePlan {
  cost: number
  tankIds: Set<number>
  moduleIds: Set<number>
  alternatives: string[]
  warnings: string[]
  incomplete: boolean
}

export function findResearchRequirements(
  graph: ResearchGraph,
  targetTankId: number,
  progress: ResearchProgress = {},
): ResearchRequirementsResult {
  const warnings = [...graph.warnings]
  const researchedTanks = progress.researchedTankIds ?? new Set<number>()
  const researchedModules = progress.researchedModuleIds ?? new Set<number>()
  const unknownTanks = progress.unknownTankIds ?? new Set<number>()
  const unknownModules = progress.unknownModuleIds ?? new Set<number>()

  function solveTank(tankId: number, stack: readonly number[]): Requirement {
    if (researchedTanks.has(tankId)) {
      return {
        kind: 'node',
        nodeId: tankNodeId(tankId),
        cost: 0,
      }
    }
    if (stack.includes(tankId)) {
      warnings.push(`Cycle detected while resolving tank ${tankId}.`)
      return {
        kind: 'node',
        nodeId: tankNodeId(tankId),
        cost: 0,
      }
    }

    const incoming = graph.tankUnlockEdges.filter(
      (edge) => edge.targetTankId === tankId,
    )
    if (incoming.length === 0) {
      const tankNode = graph.nodes.get(tankNodeId(tankId))
      if (!tankNode || tankNode.missing) {
        warnings.push(`Tank ${tankId} is not present in the supplied graph.`)
        return {
          kind: 'node',
          nodeId: tankNodeId(tankId),
          cost: 0,
        }
      }
      if (
        tankId === targetTankId &&
        tankNode.tier !== undefined &&
        tankNode.tier > 1 &&
        graph.tankUnlockEdges.every((edge) => edge.targetTankId !== tankId)
      ) {
        warnings.push(
          `Missing dependency: no incoming unlock relationship was found for tier ${tankNode.tier} tank ${tankId}.`,
        )
      }
      return { kind: 'all', requirements: [] }
    }

    const alternatives = incoming.map((edge) => {
      const sourceRequirements = solveTank(
        edge.sourceTankId,
        [...stack, tankId],
      )
      const unlockModules = graph.moduleUnlockEdges
        .filter(
          (moduleEdge) =>
            moduleEdge.sourceTankId === edge.sourceTankId &&
            moduleEdge.targetTankId === tankId,
        )
        .map((moduleEdge) => moduleEdge.moduleId)

      const requirements: Requirement[] = [
        sourceRequirements,
        {
          kind: 'node',
          nodeId: tankNodeId(tankId),
          cost: edge.xpCost,
        },
      ]

      if (edge.sourceModuleIds.length > 0) {
        requirements.push({
          kind: 'all',
          requirements: edge.sourceModuleIds.map((moduleId) =>
            solveModule(moduleId, [...stack, tankId]),
          ),
        })
      } else if (unlockModules.length > 0) {
        if (unlockModules.length > 1) {
          warnings.push(
            `Tank ${tankId} has ${unlockModules.length} unlock modules from tank ${edge.sourceTankId}; API data does not identify whether they are AND or OR, so they are treated as alternatives.`,
          )
        }
        const moduleAlternatives = unlockModules.map((moduleId) =>
          solveModule(moduleId, [...stack, tankId]),
        )
        requirements.push(
          moduleAlternatives.length === 1
            ? moduleAlternatives[0]
            : { kind: 'alternatives' as const, requirements: moduleAlternatives },
        )
      }
      return { kind: 'all' as const, requirements }
    })

    return alternatives.length === 1
      ? alternatives[0]
      : { kind: 'alternatives' as const, requirements: alternatives }
  }

  function solveModule(moduleId: number, stack: readonly number[]): Requirement {
    if (researchedModules.has(moduleId)) {
      return {
        kind: 'node',
        nodeId: moduleNodeId(moduleId),
        cost: 0,
      }
    }
    if (stack.includes(moduleId)) {
      warnings.push(`Cycle detected while resolving module ${moduleId}.`)
      return {
        kind: 'node',
        nodeId: moduleNodeId(moduleId),
        cost: 0,
      }
    }

    const node = graph.nodes.get(moduleNodeId(moduleId))
    if (!node) {
      warnings.push(`Module ${moduleId} is missing from the supplied graph.`)
      return {
        kind: 'node',
        nodeId: moduleNodeId(moduleId),
        cost: 0,
      }
    }
    if (node.missing) {
      warnings.push(`Module ${moduleId} is referenced but missing from modules_tree.`)
    }

    const incoming = graph.moduleLinkEdges.filter(
      (edge) => edge.targetModuleId === moduleId,
    )
    if (incoming.length === 0) {
      return {
        kind: 'all',
        requirements: [
          { kind: 'node', nodeId: node.id, cost: node.xpCost },
        ],
      }
    }

    const predecessorRequirements: Requirement =
      incoming.length === 1
        ? solveModule(incoming[0].sourceModuleId, [...stack, moduleId])
        : {
            kind: 'alternatives' as const,
            requirements: incoming.map((edge) =>
              solveModule(edge.sourceModuleId, [...stack, moduleId]),
            ),
          }

    return {
      kind: 'all',
      requirements: [
        predecessorRequirements,
        { kind: 'node', nodeId: node.id, cost: node.xpCost },
      ],
    }
  }

  const requirements = solveTank(targetTankId, [])
  const plan = evaluateRequirement(
    requirements,
    graph,
    researchedTanks,
    researchedModules,
    unknownTanks,
    unknownModules,
    [...warnings],
  )

  return {
    targetTankId,
    requirements,
    plan,
  }
}

export function findRelevantResearchedStart(
  graph: ResearchGraph,
  targetTankId: number,
  researchedTankIds: ReadonlySet<number>,
): number | undefined {
  const targetNode = graph.nodes.get(tankNodeId(targetTankId))
  if (!targetNode) return undefined

  const ancestors = new Set<number>()
  const stack = [targetTankId]
  const visited = new Set<number>()
  while (stack.length > 0) {
    const current = stack.pop()
    if (current === undefined || visited.has(current)) continue
    visited.add(current)
    for (const edge of graph.tankUnlockEdges) {
      if (edge.targetTankId !== current) continue
      const source = graph.nodes.get(tankNodeId(edge.sourceTankId))
      if (
        targetNode.nation &&
        source?.nation &&
        targetNode.nation !== source.nation
      ) {
        continue
      }
      if (
        targetNode.type &&
        source?.type &&
        targetNode.type !== source.type
      ) {
        continue
      }
      ancestors.add(edge.sourceTankId)
      stack.push(edge.sourceTankId)
    }
  }

  const candidates = [...researchedTankIds].filter(
    (tankId) => ancestors.has(tankId),
  )
  if (candidates.length === 0) return undefined

  return candidates
    .map((tankId) => ({
      tankId,
      node: graph.nodes.get(tankNodeId(tankId)),
    }))
    .sort((a, b) => (b.node?.tier ?? -1) - (a.node?.tier ?? -1))[0]?.tankId
}

function evaluateRequirement(
  requirement: Requirement,
  graph: ResearchGraph,
  researchedTanks: ReadonlySet<number>,
  researchedModules: ReadonlySet<number>,
  unknownTanks: ReadonlySet<number>,
  unknownModules: ReadonlySet<number>,
  warnings: readonly string[],
  calculateFullCost = true,
): ResearchPlan {
  const candidate = evaluate(requirement)
  const broadPath =
    candidate.tankIds.size + candidate.moduleIds.size >= 20
  const candidateWarnings = broadPath
    ? [
        ...candidate.warnings,
        `Broad upstream path (${candidate.tankIds.size + candidate.moduleIds.size} items) is not considered validated; public API fields do not explicitly prove all listed dependencies are mandatory.`,
      ]
    : candidate.warnings
  const fullCost = calculateFullCost
    ? evaluateRequirement(
        requirement,
        graph,
        new Set<number>(),
        new Set<number>(),
        new Set<number>(),
        new Set<number>(),
        [],
        false,
      )
    : undefined
  const warningsForPlan = [...warnings, ...candidateWarnings]

  const incomplete =
    candidate.incomplete ||
    warningsForPlan.some((warning) =>
      /missing|Cycle detected|not present|invalid|referenced/i.test(warning),
    )
  return {
    tankIds: [...candidate.tankIds].sort((a, b) => a - b),
    moduleIds: [...candidate.moduleIds].sort((a, b) => a - b),
    alternatives: candidate.alternatives,
    xpCost: candidate.cost,
    remainingXpCost: candidate.cost,
    alreadyResearchedXpCost: fullCost
      ? Math.max(fullCost.xpCost - candidate.cost, 0)
      : 0,
    warnings: [...new Set(warningsForPlan)],
    incomplete,
  }

  function evaluate(current: Requirement): CandidatePlan {
    if (current.kind === 'node') {
      const node = graph.nodes.get(current.nodeId)
      if (!node) {
        return {
          cost: 0,
          tankIds: new Set(),
          moduleIds: new Set(),
          alternatives: [],
          warnings: [`Missing graph node ${current.nodeId}.`],
          incomplete: true,
        }
      }

      if (
        (node.kind === 'tank' && researchedTanks.has(node.entityId)) ||
        (node.kind === 'module' && researchedModules.has(node.entityId))
      ) {
        return {
          cost: 0,
          tankIds: node.kind === 'tank' ? new Set([node.entityId]) : new Set(),
          moduleIds: node.kind === 'module' ? new Set([node.entityId]) : new Set(),
          alternatives: [],
          warnings: [],
          incomplete: false,
        }
      }

      const unknown =
        (node.kind === 'tank' && unknownTanks.has(node.entityId)) ||
        (node.kind === 'module' && unknownModules.has(node.entityId))
      const missing = node.missing
      const warningsForNode = unknown
        ? [`Progress for ${node.kind} ${node.entityId} is unknown; it is included conservatively in cost.`]
        : missing
          ? [`${node.kind === 'tank' ? 'Tank' : 'Module'} ${node.entityId} is missing from supplied API data.`]
          : []
      return {
        cost: current.cost ?? node.xpCost,
        tankIds: node.kind === 'tank' ? new Set([node.entityId]) : new Set(),
        moduleIds: node.kind === 'module' ? new Set([node.entityId]) : new Set(),
        alternatives: [],
        warnings: warningsForNode,
        incomplete: unknown || missing,
      }
    }

    if (current.kind === 'alternatives') {
      if (current.requirements.length === 0) {
        return {
          cost: 0,
          tankIds: new Set(),
          moduleIds: new Set(),
          alternatives: [],
          warnings: [],
          incomplete: false,
        }
      }
      const candidates = current.requirements.map(evaluate)
      const chosen = candidates.reduce((best, candidatePlan) =>
        candidatePlan.cost < best.cost ? candidatePlan : best,
      )
      return {
        ...chosen,
        alternatives: [
          ...chosen.alternatives,
          `alternative:${chosen.tankIds.size}:${chosen.moduleIds.size}:${chosen.cost}`,
        ],
      }
    }

    const children = current.requirements.map(evaluate)
    return {
      cost: children.reduce((sum, child) => sum + child.cost, 0),
      tankIds: new Set(children.flatMap((child) => [...child.tankIds])),
      moduleIds: new Set(children.flatMap((child) => [...child.moduleIds])),
      alternatives: children.flatMap((child) => child.alternatives),
      warnings: children.flatMap((child) => child.warnings),
      incomplete: children.some((child) => child.incomplete),
    }
  }
}
