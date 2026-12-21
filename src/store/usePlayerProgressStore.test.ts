import { beforeEach, describe, expect, it } from 'vitest'
import { usePlayerProgressStore } from './usePlayerProgressStore'

describe('player progress store', () => {
  beforeEach(() => {
    localStorage.clear()
    usePlayerProgressStore.getState().reset()
  })

  it('changes manual tank and module progress', () => {
    const store = usePlayerProgressStore.getState()
    store.setPurchasedTank(1, true)
    store.setResearchedTank(2, true)
    store.setResearchedModule(3, true)

    expect(usePlayerProgressStore.getState()).toMatchObject({
      purchasedTankIds: [1],
      researchedTankIds: [2],
      researchedModuleIds: [3],
    })
  })

  it('persists manual progress', () => {
    usePlayerProgressStore.getState().setResearchedTank(123, true)

    expect(localStorage.getItem('tank-xp-finder-player-progress')).toContain(
      '123',
    )
  })

  it('restores persisted progress', () => {
    localStorage.setItem(
      'tank-xp-finder-player-progress',
      JSON.stringify({
        state: {
          researchedTankIds: [456],
          purchasedTankIds: [1],
          researchedModuleIds: [2],
        },
        version: 0,
      }),
    )

    usePlayerProgressStore.persist.rehydrate()

    expect(usePlayerProgressStore.getState().researchedTankIds).toContain(456)
  })

  it('does not infer purchase or research from account tank records', () => {
    expect(usePlayerProgressStore.getState().purchasedTankStates[33]).toBeUndefined()
    expect(usePlayerProgressStore.getState().researchedTankStates[33]).toBeUndefined()
  })

  it('persists selected target tank', () => {
    usePlayerProgressStore.getState().setTargetTankId(13089)

    expect(usePlayerProgressStore.getState().targetTankId).toBe(13089)
    expect(localStorage.getItem('tank-xp-finder-player-progress')).toContain(
      '13089',
    )
  })

  it('target selection does not change researched tanks', () => {
    const store = usePlayerProgressStore.getState()
    store.setTargetTankId(13089)

    expect(usePlayerProgressStore.getState().targetTankId).toBe(13089)
    expect(usePlayerProgressStore.getState().researchedTankIds).not.toContain(13089)
  })

  it('researched tank management does not change target', () => {
    const store = usePlayerProgressStore.getState()
    store.setTargetTankId(13089)
    store.setResearchedTank(13089, true)

    expect(usePlayerProgressStore.getState().targetTankId).toBe(13089)
    expect(usePlayerProgressStore.getState().researchedTankIds).toContain(13089)
  })

  it('removing a researched mark preserves target', () => {
    const store = usePlayerProgressStore.getState()
    store.setTargetTankId(13089)
    store.setResearchedTank(13089, true)
    store.setResearchedTank(13089, false)

    expect(usePlayerProgressStore.getState().targetTankId).toBe(13089)
    expect(usePlayerProgressStore.getState().researchedTankIds).not.toContain(13089)
  })

  it('restores target independently of researched marks', () => {
    localStorage.setItem(
      'tank-xp-finder-player-progress',
      JSON.stringify({
        state: {
          targetTankId: 13089,
          researchedTankIds: [2593],
          researchedModuleIds: [],
          purchasedTankIds: [],
          purchasedModuleIds: [],
        },
        version: 0,
      }),
    )

    usePlayerProgressStore.persist.rehydrate()

    expect(usePlayerProgressStore.getState().targetTankId).toBe(13089)
    expect(usePlayerProgressStore.getState().researchedTankIds).toEqual([2593])
  })

  it('does not duplicate researched tank and module ids', () => {
    const store = usePlayerProgressStore.getState()
    store.setResearchedTank(13089, true)
    store.setResearchedTank(13089, true)
    store.setResearchedModule(521999, true)
    store.setResearchedModule(521999, true)

    expect(usePlayerProgressStore.getState().researchedTankIds).toEqual([13089])
    expect(usePlayerProgressStore.getState().researchedModuleIds).toEqual([521999])
  })

  it('removes researched tank and module marks', () => {
    const store = usePlayerProgressStore.getState()
    store.setResearchedTank(13089, true)
    store.setResearchedModule(521999, true)
    usePlayerProgressStore.getState().setResearchedTank(13089, false)
    usePlayerProgressStore.getState().setResearchedModule(521999, false)

    expect(usePlayerProgressStore.getState().researchedTankIds).toEqual([])
    expect(usePlayerProgressStore.getState().researchedModuleIds).toEqual([])
  })
})
