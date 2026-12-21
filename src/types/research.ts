export interface ResearchDependency {
  sourceId: string
  targetId: string
  kind?: 'tank' | 'module'
  xpCost?: number
}

export type ResearchMode = 'minimum-research-path'

export type ResearchPath = readonly string[]

export interface ResearchNode {
  id: string
  kind: 'tank' | 'module'
  tankId?: number
  name?: string
  xpCost?: number
  isOptional?: boolean
  isDefault?: boolean
  missing?: boolean
}
