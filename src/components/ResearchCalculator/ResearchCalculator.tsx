import { calculateRequiredXp } from '../../core/calculator/calculateRequiredXp'
import { buildResearchGraph } from '../../core/research/researchGraph'
import type {
  WargamingModuleCollection,
  WargamingVehicleCollection,
  WargamingVehicle,
} from '../../api/wargaming/vehicles'
import type { ResearchProgress } from '../../core/research/types'
import { calculateRequiredCredits } from '../../core/credits/calculateRequiredCredits'
import { usePlayerProgressStore } from '../../store/usePlayerProgressStore'
import { useEffect } from 'react'

interface ResearchCalculatorProps {
  targetTankId: number | undefined
  vehicles: WargamingVehicleCollection
  modules: WargamingModuleCollection
  progress: ResearchProgress
  purchasedTankIds?: readonly number[]
  purchasedModuleIds?: readonly number[]
  isResearchDataLoading?: boolean
  researchDataError?: string
}

export function ResearchCalculator({
  targetTankId,
  vehicles,
  modules,
  purchasedTankIds = [],
  purchasedModuleIds = [],
  isResearchDataLoading = false,
  researchDataError = '',
}: ResearchCalculatorProps) {
  const progressStore = usePlayerProgressStore()
  const effectiveProgress: ResearchProgress = {
    researchedTankIds: new Set(progressStore.researchedTankIds),
    researchedModuleIds: new Set(progressStore.researchedModuleIds),
  }
  useEffect(() => {
    if (targetTankId === undefined) {
      console.debug('[ResearchCalculator] catalog', {
        catalogTankCount: Object.keys(vehicles).length,
        targetTankId: null,
      })
      return
    }
    const graph = buildResearchGraph(vehicles, modules)
    console.debug('[ResearchCalculator] runtime', {
      targetTankId,
      catalogTankCount: Object.keys(vehicles).length,
      targetPresent: Object.values(vehicles).some(
        (vehicle) => vehicle.tank_id === targetTankId,
      ),
      graphNodes: graph.nodes.size,
      tankEdges: graph.tankUnlockEdges.length,
      incomingEdges: graph.tankUnlockEdges.filter(
        (edge) => edge.targetTankId === targetTankId,
      ).length,
      loading: isResearchDataLoading,
      error: researchDataError || null,
    })
  }, [targetTankId, vehicles, modules, isResearchDataLoading, researchDataError])

  if (targetTankId === undefined) {
    return (
      <section className="research-calculator">
        <h2>Research Calculator</h2>
        <p>Select a target tank to calculate its minimum research path.</p>
      </section>
    )
  }
  if (isResearchDataLoading) {
    return (
      <section className="research-calculator">
        <h2>Research Calculator</h2>
        <p>Loading vehicle research data...</p>
      </section>
    )
  }
  if (researchDataError) {
    return (
      <section className="research-calculator">
        <h2>Research Calculator</h2>
        <p role="alert">API data unavailable: {researchDataError}</p>
      </section>
    )
  }

  const target = findVehicle(vehicles, targetTankId)
  if (!target) {
    return (
      <section className="research-calculator">
        <h2>Research Calculator</h2>
        <p>Target tank {targetTankId} is missing from the vehicle catalog.</p>
      </section>
    )
  }

  const result = calculateRequiredXp({
    targetTankId,
    vehicles,
    modules,
    progress: effectiveProgress,
  })
  const graph = buildResearchGraph(vehicles, modules)
  const credits = calculateRequiredCredits(
    graph,
    result.plan,
    {
      purchasedTankIds: new Set(purchasedTankIds),
      purchasedModuleIds: new Set(purchasedModuleIds),
    },
  )
  const fullCost = result.plan.xpCost + result.plan.alreadyResearchedXpCost
  const percent =
    fullCost > 0
      ? Math.min(100, Math.round((result.plan.alreadyResearchedXpCost / fullCost) * 100))
      : 0
  const researchedTanks = effectiveProgress.researchedTankIds ?? new Set<number>()
  const researchedModules = effectiveProgress.researchedModuleIds ?? new Set<number>()
  const targetAlreadyResearched = researchedTanks.has(targetTankId)
  const graphWarnings = [
    ...result.plan.warnings,
    ...(!graph.nodes.has(`tank:${targetTankId}`)
      ? [`Target tank ${targetTankId} is absent from the research graph.`]
      : []),
  ]
  const incompleteReasons = [...new Set(graphWarnings)].filter(Boolean)
  const broadPath =
    graphWarnings.some((warning) => /Broad upstream path/i.test(warning))
  const dependencyEntries = [
    ...result.plan.tankIds.map((tankId) => {
      const tank = findVehicle(vehicles, tankId)
      const incoming = graph.tankUnlockEdges.filter(
        (edge) => edge.targetTankId === tankId,
      )
      const xpCost = incoming.length > 0
        ? Math.min(...incoming.map((edge) => edge.xpCost))
        : undefined
      return {
        id: tankId,
        name: tank?.name ?? `Tank ${tankId}`,
        kind: 'tank',
        xpCost,
        source: incoming.map((edge) => `tank:${edge.sourceTankId}`).join(', ') || 'No incoming edge',
        status: broadPath ? 'unknown' : incoming.length > 1 ? 'alternative' : 'required',
        reason: incoming.length === 0
          ? 'No incoming unlock relationship was found'
          : broadPath
            ? 'Public API fields do not prove this dependency is mandatory'
            : xpCost === undefined
              ? 'XP cost unavailable'
              : '',
      }
    }),
    ...result.plan.moduleIds.map((moduleId) => {
      const node = graph.nodes.get(`module:${moduleId}`)
      const links = graph.moduleLinkEdges.filter(
        (edge) => edge.targetModuleId === moduleId,
      )
      const unlocks = graph.moduleUnlockEdges.filter(
        (edge) => edge.moduleId === moduleId,
      )
      const source = [
        ...links.map((edge) => `module:${edge.sourceModuleId}`),
        ...unlocks.map((edge) => `tank:${edge.sourceTankId}->tank:${edge.targetTankId}`),
      ].join(', ') || 'No confirmed source'
      return {
        id: moduleId,
        name: node?.name ?? `Module ${moduleId}`,
        kind: 'module',
        xpCost: node?.xpCost,
        source,
        status: broadPath ? 'unknown' : 'required',
        reason: broadPath
          ? 'Public API fields do not prove this dependency is mandatory'
          : node === undefined || node.missing
            ? 'Module node is missing'
            : node.xpCost === undefined
              ? 'XP cost unavailable'
              : '',
      }
    }),
  ]

  return (
    <section className="research-calculator" aria-labelledby="research-calculator-heading">
      <h2 id="research-calculator-heading">Research Calculator</h2>
      <div className="target-summary">
        {target.images?.small_icon && <img src={target.images.small_icon} alt="" />}
        <div>
          <h3>{target.name ?? `Tank ${targetTankId}`}</h3>
          <p>
            Tier {target.tier ?? 'Unknown'} · {target.nation ?? 'Unknown'} ·{' '}
            {target.type ?? 'Unknown'}
          </p>
        </div>
      </div>
      <section className="research-diagnostics" aria-labelledby="research-diagnostics-heading">
        <h3 id="research-diagnostics-heading">Research Diagnostics</h3>
        <div className="diagnostics-grid">
          <div>
            <strong>Catalog</strong>
            <span>Loaded tanks: {Object.keys(vehicles).length}</span>
            <span>Loaded modules: {Object.keys(modules).length}</span>
            <span>Target present: {findVehicle(vehicles, targetTankId) ? 'Yes' : 'No'}</span>
          </div>
          <div>
            <strong>Target</strong>
            <span>Target ID: {targetTankId}</span>
            <span>Name: {target.name ?? 'Unknown'}</span>
            <span>modules_tree: {target.modules_tree ? 'Present' : 'Missing'}</span>
            <span>prices_xp: {target.prices_xp ? 'Present' : 'Missing'}</span>
          </div>
          <div>
            <strong>Graph</strong>
            <span>Tank nodes: {[...graph.nodes.values()].filter((node) => node.kind === 'tank').length}</span>
            <span>Module nodes: {[...graph.nodes.values()].filter((node) => node.kind === 'module').length}</span>
            <span>Tank edges: {graph.tankUnlockEdges.length}</span>
            <span>Module-module edges: {graph.moduleLinkEdges.length}</span>
            <span>Module-tank edges: {graph.moduleUnlockEdges.length}</span>
            <span>Missing nodes: {[...graph.nodes.values()].filter((node) => node.missing).length}</span>
          </div>
          <div>
            <strong>Research path</strong>
            <span>Found upstream: {result.plan.tankIds.length + result.plan.moduleIds.length}</span>
            <span>Required dependencies: {dependencyEntries.filter((entry) => entry.status === 'required').length}</span>
            <span>Unconfirmed dependencies: {dependencyEntries.filter((entry) => entry.status === 'unknown' || entry.status === 'alternative').length}</span>
            <span>Alternatives: {result.plan.alternatives.length}</span>
            <span>Status: {result.plan.incomplete ? 'Incomplete' : 'Calculated'}</span>
          </div>
        </div>
        {isResearchDataLoading || researchDataError ? (
          <p>
            Loading: {isResearchDataLoading ? 'Yes' : 'No'} ·
            API error: {researchDataError || 'None'}
          </p>
        ) : null}
      </section>
      <section className="research-dependencies" aria-labelledby="research-dependencies-heading">
        <h3 id="research-dependencies-heading">Research Dependencies</h3>
        {dependencyEntries.length === 0 ? (
          <p>No dependencies were found.</p>
        ) : (
          <ul>
            {dependencyEntries.map((entry) => (
              <li key={`${entry.kind}-${entry.id}`}>
                <strong>{entry.name}</strong>
                <span>{entry.kind} · ID {entry.id}</span>
                <span>XP: {entry.xpCost === undefined ? 'Unavailable' : entry.xpCost.toLocaleString()}</span>
                <span>Source: {entry.source}</span>
                <span>Status: {entry.status}</span>
                {entry.reason && <span>Reason: {entry.reason}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {targetAlreadyResearched ? (
        <div className="calculation-warning" role="alert">
          <strong>Target already researched</strong>
          <p>
            Целевой танк отмечен как исследованный. Снимите отметку, если хотите
            рассчитать стоимость его исследования.
          </p>
        </div>
      ) : result.plan.incomplete ? (
        <div className="calculation-warning" role="alert">
          <strong>
            {graphWarnings.some((warning) => /missing|absent|invalid/i.test(warning))
              ? 'Missing dependency'
              : 'Incomplete research data'}
          </strong>
          <p>{incompleteReasons.join(' ') || 'Required API research data is missing.'}</p>
        </div>
      ) : (
        <>
          <div className="remaining-xp-hero">
            <p>До исследования {target.name ?? `танка ${targetTankId}`} осталось:</p>
            <strong data-testid="remaining-xp">{result.plan.remainingXpCost.toLocaleString()} XP</strong>
          </div>
          <div className="remaining-credits-hero">
            <p>Remaining credits</p>
            <strong>{credits.remainingCredits.toLocaleString()} credits</strong>
            <small>
              Full {credits.fullCredits.toLocaleString()} · purchased{' '}
              {credits.alreadyPurchasedCredits.toLocaleString()}
            </small>
            {credits.missingPrices.length > 0 && (
              <small>Missing prices: {credits.missingPrices.join(', ')}</small>
            )}
          </div>
          <div className="xp-summary">
            <div><span>Full required XP</span><strong>{fullCost.toLocaleString()}</strong></div>
            <div><span>Already researched XP</span><strong>{result.plan.alreadyResearchedXpCost.toLocaleString()}</strong></div>
            <div><span>Progress</span><strong>{percent}%</strong></div>
            <div><span>Remaining research items</span><strong>{result.plan.tankIds.length + result.plan.moduleIds.length}</strong></div>
            <div><span>Tank purchases</span><strong>{credits.tankCredits.toLocaleString()}</strong></div>
            <div><span>Module purchases</span><strong>{credits.moduleCredits.toLocaleString()}</strong></div>
          </div>
          <div className="progress-track" aria-label={`${percent}% researched`}>
            <span style={{ width: `${percent}%` }} />
          </div>

          <h3>Required research ({result.plan.tankIds.length + result.plan.moduleIds.length})</h3>
          {result.plan.tankIds.length === 0 && result.plan.moduleIds.length === 0 ? (
            <p>No further required research was found.</p>
          ) : (
            <ul className="research-chain">
              {result.plan.tankIds.map((tankId) => {
                const tank = findVehicle(vehicles, tankId)
                const cost = minimumUnlockCost(graph, tankId)
                const researched = researchedTanks.has(tankId)
                return (
                  <li key={`tank-${tankId}`} className={researched ? 'researched-item' : undefined}>
                    <input
                      type="checkbox"
                      checked={researched}
                      aria-label={`Mark ${tank?.name ?? tankId} researched`}
                      onChange={(event) =>
                        progressStore.setResearchedTank(tankId, event.target.checked)
                      }
                    />
                    <span>Tank · {tank?.name ?? tankId}</span>
                    <strong>{cost === undefined ? 'Unknown XP' : `${cost.toLocaleString()} XP`}</strong>
                    <em>{researched ? 'Researched' : 'Not researched'}</em>
                  </li>
                )
              })}
              {result.plan.moduleIds.map((moduleId) => {
                const node = graph.nodes.get(`module:${moduleId}`)
                const cost = node?.xpCost ?? 0
                const researched = researchedModules.has(moduleId)
                return (
                  <li key={`module-${moduleId}`} className={researched ? 'researched-item' : undefined}>
                    <input
                      type="checkbox"
                      checked={researched}
                      aria-label={`Mark module ${node?.name ?? moduleId} researched`}
                      onChange={(event) =>
                        progressStore.setResearchedModule(moduleId, event.target.checked)
                      }
                    />
                    <span>Module · {node?.name ?? moduleId}</span>
                    <strong>{`${cost.toLocaleString()} XP`}</strong>
                    <em>{researched ? 'Researched' : 'Not researched'}</em>
                  </li>
                )
              })}
            </ul>
          )}
          {result.plan.warnings.length > 0 && (
            <details className="research-warnings">
              <summary>Warnings</summary>
              <ul>{result.plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}

function findVehicle(
  vehicles: WargamingVehicleCollection,
  tankId: number,
): WargamingVehicle | undefined {
  return vehicles[String(tankId)] ??
    Object.values(vehicles).find((vehicle) => vehicle.tank_id === tankId)
}

function minimumUnlockCost(
  graph: ReturnType<typeof buildResearchGraph>,
  tankId: number,
): number | undefined {
  const costs = graph.tankUnlockEdges
    .filter((edge) => edge.targetTankId === tankId)
    .map((edge) => edge.xpCost)
  return costs.length > 0 ? Math.min(...costs) : undefined
}
