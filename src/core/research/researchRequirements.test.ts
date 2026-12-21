import { describe, expect, it } from 'vitest'
import { buildResearchGraph, moduleNodeId, tankNodeId } from './researchGraph'
import {
  findRelevantResearchedStart,
  findResearchRequirements,
} from './researchRequirements'
import type { ResearchGraph, ResearchNode } from './types'

function tank(id: number): ResearchNode {
  return {
    id: tankNodeId(id),
    kind: 'tank',
    entityId: id,
    xpCost: 0,
    isOptional: false,
    isDefault: false,
    missing: false,
  }
}

function module(id: number, xpCost = 0): ResearchNode {
  return {
    id: moduleNodeId(id),
    kind: 'module',
    entityId: id,
    xpCost,
    isOptional: xpCost > 0,
    isDefault: xpCost === 0,
    missing: false,
  }
}

function graph(
  nodes: ResearchNode[],
  edges: ResearchGraph['tankUnlockEdges'],
  moduleLinks: ResearchGraph['moduleLinkEdges'] = [],
  moduleUnlocks: ResearchGraph['moduleUnlockEdges'] = [],
): ResearchGraph {
  return {
    nodes: new Map(nodes.map((node) => [node.id, node])),
    tankUnlockEdges: edges,
    moduleLinkEdges: moduleLinks,
    moduleUnlockEdges: moduleUnlocks,
    warnings: [],
  }
}

describe('Research requirements engine', () => {
  it('finds a simple tank route', () => {
    const result = findResearchRequirements(
      graph([tank(1), tank(2)], [
        { sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] },
      ]),
      2,
    )

    expect(result.plan.tankIds).toEqual([2])
    expect(result.plan.xpCost).toBe(100)
  })

  it('finds several sequential tanks', () => {
    const result = findResearchRequirements(
      graph([tank(1), tank(2), tank(3)], [
        { sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] },
        { sourceTankId: 2, targetTankId: 3, xpCost: 200, sourceModuleIds: [] },
      ]),
      3,
    )

    expect(result.plan.tankIds).toEqual([2, 3])
    expect(result.plan.xpCost).toBe(300)
  })

  it('includes a module that unlocks the next tank', () => {
    const result = findResearchRequirements(
      graph(
        [tank(1), tank(2), module(10, 50)],
        [{ sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] }],
        [],
        [{ moduleId: 10, sourceTankId: 1, targetTankId: 2 }],
      ),
      2,
    )

    expect(result.plan.moduleIds).toEqual([10])
    expect(result.plan.xpCost).toBe(150)
  })

  it('does not include an optional module outside the unlock path', () => {
    const optional = { ...module(11, 500), isOptional: true }
    const result = findResearchRequirements(
      graph([tank(1), tank(2), optional], [
        { sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] },
      ]),
      2,
    )

    expect(result.plan.moduleIds).toEqual([])
  })

  it('chooses the cheapest tank alternative', () => {
    const result = findResearchRequirements(
      graph([tank(1), tank(2), tank(3)], [
        { sourceTankId: 1, targetTankId: 3, xpCost: 200, sourceModuleIds: [] },
        { sourceTankId: 2, targetTankId: 3, xpCost: 100, sourceModuleIds: [] },
      ]),
      3,
    )

    expect(result.plan.tankIds).toEqual([3])
    expect(result.plan.xpCost).toBe(100)
  })

  it('accounts for an already researched module', () => {
    const result = findResearchRequirements(
      graph(
        [tank(1), tank(2), module(10, 50)],
        [{ sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] }],
        [],
        [{ moduleId: 10, sourceTankId: 1, targetTankId: 2 }],
      ),
      2,
      { researchedModuleIds: new Set([10]) },
    )

    expect(result.plan.moduleIds).toEqual([10])
    expect(result.plan.xpCost).toBe(100)
  })

  it('accounts for an already researched tank', () => {
    const result = findResearchRequirements(
      graph([tank(1), tank(2)], [
        { sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] },
      ]),
      2,
      { researchedTankIds: new Set([2]) },
    )

    expect(result.plan.xpCost).toBe(0)
  })

  it('returns zero when all required elements are already researched', () => {
    const result = findResearchRequirements(
      graph(
        [tank(1), tank(2), module(10, 50)],
        [{ sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] }],
        [],
        [{ moduleId: 10, sourceTankId: 1, targetTankId: 2 }],
      ),
      2,
      {
        researchedTankIds: new Set([2]),
        researchedModuleIds: new Set([10]),
      },
    )

    expect(result.plan.xpCost).toBe(0)
  })

  it('handles missing dependencies', () => {
    const result = findResearchRequirements(
      graph([tank(1)], [
        { sourceTankId: 1, targetTankId: 99, xpCost: 100, sourceModuleIds: [] },
      ]),
      99,
    )

    expect(result.plan.incomplete).toBe(true)
  })

  it('detects cycles', () => {
    const result = findResearchRequirements(
      graph([tank(1), tank(2)], [
        { sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [] },
        { sourceTankId: 2, targetTankId: 1, xpCost: 100, sourceModuleIds: [] },
      ]),
      2,
    )

    expect(result.plan.incomplete).toBe(true)
  })

  it('supports several confirmed modules as AND dependencies', () => {
    const result = findResearchRequirements(
      graph(
        [tank(1), tank(2), module(10, 30), module(11, 40)],
        [{ sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [10, 11] }],
      ),
      2,
    )

    expect(result.plan.moduleIds).toEqual([10, 11])
    expect(result.plan.xpCost).toBe(170)
  })

  it('supports alternatives inside a module AND dependency', () => {
    const result = findResearchRequirements(
      graph(
        [tank(1), tank(2), module(10, 200), module(11, 50), module(12, 70)],
        [{ sourceTankId: 1, targetTankId: 2, xpCost: 100, sourceModuleIds: [10] }],
        [
          { sourceModuleId: 11, targetModuleId: 10, tankId: 1 },
          { sourceModuleId: 12, targetModuleId: 10, tankId: 1 },
        ],
      ),
      2,
    )

    expect(result.plan.moduleIds).toEqual([10, 11])
    expect(result.plan.xpCost).toBe(350)
  })

  it('builds from a real T-34 API modules_tree fragment', () => {
    const graphData = buildResearchGraph({
      '1': {
        tank_id: 1,
        name: 'T-34',
        nation: 'ussr',
        tier: 5,
        next_tanks: { '2561': 27825 },
        modules_tree: {
          '521988': {
            module_id: 521988,
            name: '76 mm S-54',
            type: 'vehicleGun',
            is_default: false,
            price_xp: 4300,
            next_modules: null,
            next_tanks: [2561],
          },
        },
      },
    })
    const result = findResearchRequirements(graphData, 2561)

    expect(result.plan.moduleIds).toContain(521988)
    expect(result.plan.xpCost).toBe(32125)
  })

  it('connects T30 to T110E4 from real confirmed API fields', () => {
    const graphData = buildResearchGraph({
      '2593': {
        tank_id: 2593,
        name: 'T30',
        next_tanks: { '13089': 211000 },
        modules_tree: {
          '79396': {
            module_id: 79396,
            name: '155 mm AT Gun T7/30',
            price_xp: 66500,
            price_credit: 335000,
            next_modules: null,
            next_tanks: [13089],
          },
        },
      },
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        tier: 10,
        modules_tree: null,
        prices_xp: { '2593': 211000 },
      },
    })

    expect(
      graphData.tankUnlockEdges,
    ).toContainEqual({
      sourceTankId: 2593,
      targetTankId: 13089,
      xpCost: 211000,
      sourceModuleIds: [],
    })
    expect(
      graphData.moduleUnlockEdges,
    ).toContainEqual({
      moduleId: 79396,
      targetTankId: 13089,
      sourceTankId: 2593,
    })
  })

  it('uses target prices_xp as incoming fallback when source next_tanks is missing', () => {
    const graphData = buildResearchGraph({
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        tier: 10,
        prices_xp: { '2593': 211000 },
        modules_tree: null,
      },
    })

    expect(graphData.tankUnlockEdges).toContainEqual({
      sourceTankId: 2593,
      targetTankId: 13089,
      xpCost: 211000,
      sourceModuleIds: [],
    })
  })

  it('accepts a target tank from the full vehicle catalog independently of account data', () => {
    const graphData = buildResearchGraph({
      '13089': {
        tank_id: 13089,
        name: 'T110E4',
        nation: 'usa',
        tier: 10,
        type: 'AT-SPG',
        next_tanks: null,
        modules_tree: null,
      },
    })

    expect(graphData.nodes.has(tankNodeId(13089))).toBe(true)
  })

  it('reports invalid API tank records without inventing dependencies', () => {
    const graphData = buildResearchGraph({
      invalid: {
        tank_id: Number.NaN,
        name: 'Invalid',
      },
    })

    expect(graphData.warnings.join(' ')).toContain('tank_id')
  })

  it('returns a calculated broad upstream path with an ambiguity warning', () => {
    const nodes = Array.from({ length: 21 }, (_, index) => tank(index + 1))
    const edges = Array.from({ length: 20 }, (_, index) => ({
      sourceTankId: index + 1,
      targetTankId: index + 2,
      xpCost: 100,
      sourceModuleIds: [],
    }))

    const result = findResearchRequirements(graph(nodes, edges), 21)

    expect(result.plan.incomplete).toBe(false)
    expect(result.plan.warnings.join(' ')).toMatch(/Broad upstream path/)
  })

  it('excludes unrelated nation and vehicle class incoming edges', () => {
    const usTdTarget = {
      ...tank(13089),
      nation: 'usa',
      type: 'AT-SPG',
      tier: 10,
    }
    const usTdSource = {
      ...tank(2593),
      nation: 'usa',
      type: 'AT-SPG',
      tier: 9,
    }
    const usMedium = {
      ...tank(1),
      nation: 'usa',
      type: 'mediumTank',
      tier: 9,
    }
    const result = findResearchRequirements(
      graph(
        [usTdTarget, usTdSource, usMedium],
        [
          { sourceTankId: 2593, targetTankId: 13089, xpCost: 211000, sourceModuleIds: [] },
          { sourceTankId: 1, targetTankId: 13089, xpCost: 999000, sourceModuleIds: [] },
        ],
      ),
      13089,
    )

    expect(result.plan.tankIds).not.toContain(1)
  })

  it('finds the highest-tier researched tank in the relevant branch', () => {
    const target = { ...tank(13089), nation: 'usa', type: 'AT-SPG', tier: 10 }
    const source1 = { ...tank(2593), nation: 'usa', type: 'AT-SPG', tier: 9 }
    const source2 = { ...tank(11297), nation: 'usa', type: 'AT-SPG', tier: 8 }
    const unrelated = { ...tank(1), nation: 'usa', type: 'mediumTank', tier: 9 }
    const graphData = graph(
      [target, source1, source2, unrelated],
      [
        { sourceTankId: 11297, targetTankId: 2593, xpCost: 145000, sourceModuleIds: [] },
        { sourceTankId: 2593, targetTankId: 13089, xpCost: 211000, sourceModuleIds: [] },
        { sourceTankId: 1, targetTankId: 13089, xpCost: 999000, sourceModuleIds: [] },
      ],
    )

    expect(
      findRelevantResearchedStart(
        graphData,
        13089,
        new Set([11297, 2593]),
      ),
    ).toBe(2593)
  })
})
