import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PlayerProgress } from '../types/account'

interface PlayerProgressState extends PlayerProgress {
  setResearchedTank: (tankId: number, researched: boolean) => void
  setPurchasedTank: (tankId: number, purchased: boolean) => void
  setPurchasedTankState: (tankId: number, state: boolean | undefined) => void
  setResearchedTankState: (tankId: number, state: boolean | undefined) => void
  setResearchedModule: (moduleId: number, researched: boolean) => void
  setPurchasedModule: (moduleId: number, purchased: boolean) => void
  setTargetTankId: (tankId: number | undefined) => void
  reset: () => void
  purchasedTankStates: Record<number, boolean>
  researchedTankStates: Record<number, boolean>
  purchasedModuleIds: number[]
  purchasedModuleStates: Record<number, boolean>
  targetTankId: number | undefined
}

const initialProgress: PlayerProgress = {
  researchedTankIds: [],
  purchasedTankIds: [],
  researchedModuleIds: [],
  purchasedModuleIds: [],
}

function toggleId(ids: number[], id: number, enabled: boolean): number[] {
  return enabled
    ? [...new Set([...ids, id])]
    : ids.filter((currentId) => currentId !== id)
}

export const usePlayerProgressStore = create<PlayerProgressState>()(
  persist(
    (set) => ({
      ...initialProgress,
      setResearchedTank: (tankId, researched) =>
        set((state) => ({
          researchedTankIds: toggleId(state.researchedTankIds, tankId, researched),
          researchedTankStates: {
            ...state.researchedTankStates,
            [tankId]: researched,
          },
        })),
      setPurchasedTank: (tankId, purchased) =>
        set((state) => ({
          purchasedTankIds: toggleId(state.purchasedTankIds, tankId, purchased),
          purchasedTankStates: {
            ...state.purchasedTankStates,
            [tankId]: purchased,
          },
        })),
      purchasedTankStates: {},
      researchedTankStates: {},
      purchasedModuleIds: [],
      purchasedModuleStates: {},
      targetTankId: undefined,
      setTargetTankId: (tankId) => set({ targetTankId: tankId }),
      setPurchasedTankState: (tankId, stateValue) =>
        set((state) => {
          const states = { ...state.purchasedTankStates }
          if (stateValue === undefined) delete states[tankId]
          else states[tankId] = stateValue
          return {
            purchasedTankStates: states,
            purchasedTankIds:
              stateValue === true
                ? toggleId(state.purchasedTankIds, tankId, true)
                : toggleId(state.purchasedTankIds, tankId, false),
          }
        }),
      setResearchedTankState: (tankId, stateValue) =>
        set((state) => {
          const states = { ...state.researchedTankStates }
          if (stateValue === undefined) delete states[tankId]
          else states[tankId] = stateValue
          return {
            researchedTankStates: states,
            researchedTankIds:
              stateValue === true
                ? toggleId(state.researchedTankIds, tankId, true)
                : toggleId(state.researchedTankIds, tankId, false),
          }
        }),
      setResearchedModule: (moduleId, researched) =>
        set((state) => ({
          researchedModuleIds: toggleId(
            state.researchedModuleIds,
            moduleId,
            researched,
          ),
        })),
      setPurchasedModule: (moduleId, purchased) =>
        set((state) => ({
          purchasedModuleIds: toggleId(
            state.purchasedModuleIds,
            moduleId,
            purchased,
          ),
          purchasedModuleStates: {
            ...state.purchasedModuleStates,
            [moduleId]: purchased,
          },
        })),
      reset: () =>
        set((state) => ({
          ...initialProgress,
          purchasedTankStates: {},
          researchedTankStates: {},
          purchasedModuleIds: [],
          purchasedModuleStates: {},
          targetTankId: state.targetTankId,
        })),
    }),
    {
      name: 'tank-xp-finder-player-progress',
      merge: (persisted, current) => {
        const state = isRecord(persisted) ? persisted : {}
        return {
          ...current,
          ...state,
          purchasedTankStates: isRecord(state.purchasedTankStates)
            ? state.purchasedTankStates as Record<number, boolean>
            : {},
          researchedTankStates: isRecord(state.researchedTankStates)
            ? state.researchedTankStates as Record<number, boolean>
            : {},
          purchasedModuleIds: Array.isArray(state.purchasedModuleIds)
            ? state.purchasedModuleIds as number[]
            : [],
          purchasedModuleStates: isRecord(state.purchasedModuleStates)
            ? state.purchasedModuleStates as Record<number, boolean>
            : {},
        } as PlayerProgressState
      },
    },
  ),
)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
