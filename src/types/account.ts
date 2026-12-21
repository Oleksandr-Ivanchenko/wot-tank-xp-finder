export interface Player {
  accountId: number
  nickname: string
}

export interface PlayerAccountInfo {
  accountId: number
  nickname: string
  privateDataAvailable: boolean
}

export interface AccountTank {
  tankId: number
  markOfMastery?: number
  battles?: number
  wins?: number
}

export type ProgressSource = 'api' | 'manual' | 'unknown'

export interface PlayerProgress {
  researchedTankIds: number[]
  purchasedTankIds: number[]
  researchedModuleIds: number[]
  purchasedModuleIds: number[]
}
