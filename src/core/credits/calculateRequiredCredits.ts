import type { ResearchGraph } from '../research/types'
import type { ResearchPlan } from '../research/types'

export interface CreditsProgress {
  purchasedTankIds?: ReadonlySet<number>
  purchasedModuleIds?: ReadonlySet<number>
}

export interface CreditsResult {
  tankCredits: number
  moduleCredits: number
  fullCredits: number
  alreadyPurchasedCredits: number
  remainingCredits: number
  missingPrices: string[]
}

export function calculateRequiredCredits(
  graph: ResearchGraph,
  plan: ResearchPlan,
  progress: CreditsProgress = {},
): CreditsResult {
  const purchasedTanks = progress.purchasedTankIds ?? new Set<number>()
  const purchasedModules = progress.purchasedModuleIds ?? new Set<number>()
  const missingPrices: string[] = []
  let tankCredits = 0
  let moduleCredits = 0
  let alreadyPurchasedCredits = 0

  for (const tankId of plan.tankIds) {
    const node = graph.nodes.get(`tank:${tankId}`)
    if (node?.creditCost === undefined) {
      missingPrices.push(`Tank ${tankId} purchase credit price`)
      continue
    }
    tankCredits += node.creditCost
    if (purchasedTanks.has(tankId)) {
      alreadyPurchasedCredits += node.creditCost
    }
  }

  for (const moduleId of plan.moduleIds) {
    const node = graph.nodes.get(`module:${moduleId}`)
    if (node?.isDefault) continue
    if (node?.creditCost === undefined) {
      missingPrices.push(`Module ${moduleId} purchase credit price`)
      continue
    }
    moduleCredits += node.creditCost
    if (purchasedModules.has(moduleId)) {
      alreadyPurchasedCredits += node.creditCost
    }
  }

  const fullCredits = tankCredits + moduleCredits
  return {
    tankCredits,
    moduleCredits,
    fullCredits,
    alreadyPurchasedCredits,
    remainingCredits: Math.max(fullCredits - alreadyPurchasedCredits, 0),
    missingPrices,
  }
}
