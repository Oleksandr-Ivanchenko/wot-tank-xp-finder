export type ResearchNodeKind = 'tank' | 'module'

export interface ResearchNode {
  readonly id: string
  readonly kind: ResearchNodeKind
  readonly entityId: number
  readonly tankId?: number
  readonly name?: string
  readonly tier?: number
  readonly nation?: string
  readonly type?: string
  readonly xpCost: number
  readonly creditCost?: number
  readonly isOptional: boolean
  readonly isDefault: boolean
  readonly missing: boolean
}

export interface TankUnlockEdge {
  readonly sourceTankId: number
  readonly targetTankId: number
  readonly xpCost: number
  readonly sourceModuleIds: readonly number[]
}

export interface ModuleLinkEdge {
  readonly sourceModuleId: number
  readonly targetModuleId: number
  readonly tankId: number
}

export interface ModuleUnlockEdge {
  readonly moduleId: number
  readonly targetTankId: number
  readonly sourceTankId: number
}

export interface ResearchGraph {
  readonly nodes: ReadonlyMap<string, ResearchNode>
  readonly tankUnlockEdges: readonly TankUnlockEdge[]
  readonly moduleLinkEdges: readonly ModuleLinkEdge[]
  readonly moduleUnlockEdges: readonly ModuleUnlockEdge[]
  readonly warnings: readonly string[]
}

export type Requirement =
  | { readonly kind: 'node'; readonly nodeId: string; readonly cost?: number }
  | { readonly kind: 'all'; readonly requirements: readonly Requirement[] }
  | { readonly kind: 'alternatives'; readonly requirements: readonly Requirement[] }

export interface ResearchProgress {
  readonly researchedTankIds?: ReadonlySet<number>
  readonly researchedModuleIds?: ReadonlySet<number>
  readonly unknownTankIds?: ReadonlySet<number>
  readonly unknownModuleIds?: ReadonlySet<number>
}

export interface ResearchPlan {
  readonly tankIds: readonly number[]
  readonly moduleIds: readonly number[]
  readonly alternatives: readonly string[]
  readonly xpCost: number
  readonly remainingXpCost: number
  readonly alreadyResearchedXpCost: number
  readonly warnings: readonly string[]
  readonly incomplete: boolean
}

export interface ResearchRequirementsResult {
  readonly targetTankId: number
  readonly requirements: Requirement
  readonly plan: ResearchPlan
}
