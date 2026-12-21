import { create } from 'zustand'
import type { Tank } from '../types/tank'

interface TankStore {
  tanks: Tank[]
  setTanks: (tanks: Tank[]) => void
}

export const useTankStore = create<TankStore>((set) => ({
  tanks: [],
  setTanks: (tanks) => set({ tanks }),
}))
