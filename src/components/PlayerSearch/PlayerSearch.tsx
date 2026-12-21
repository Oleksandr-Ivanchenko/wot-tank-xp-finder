import { useCallback, useEffect, useMemo, useState } from 'react'
import { createAccountApi } from '../../api/wargaming/account'
import { createWargamingApiClient } from '../../api/wargaming/client'
import type { WargamingAccountTank, WargamingPlayer } from '../../api/wargaming/account'
import { createVehiclesApi } from '../../api/wargaming/vehicles'
import type {
  WargamingModuleCollection,
  WargamingVehicleCollection,
} from '../../api/wargaming/vehicles'
import { mergeVehicleCatalog } from '../../api/wargaming/vehicles'
import { ResearchCalculator } from '../ResearchCalculator/ResearchCalculator'
import {
  buildTankTableRows,
  filterAndSortTankRows,
  type TankSort,
} from '../../core/filters/tankTable'
import { searchModules, searchTanks } from '../../core/filters/progressSearch'
import { usePlayerProgressStore } from '../../store/usePlayerProgressStore'

const applicationId = import.meta.env.VITE_WARGAMING_APPLICATION_ID ?? ''
const endpoint =
  import.meta.env.VITE_WARGAMING_API_ENDPOINT ?? 'https://api.worldoftanks.eu'

const diagnosticIds = [13089, 2593, 11297] as const

function summarizeCatalog(catalog: WargamingVehicleCollection) {
  return {
    count: Object.keys(catalog).length,
    recognizedTankIds: Object.values(catalog).filter(
      (vehicle) => Number.isFinite(vehicle.tank_id),
    ).length,
    [13089]: Boolean(
      catalog['13089'] ??
      Object.values(catalog).find((vehicle) => vehicle.tank_id === 13089),
    ),
    [2593]: Boolean(
      catalog['2593'] ??
      Object.values(catalog).find((vehicle) => vehicle.tank_id === 2593),
    ),
    [11297]: Boolean(
      catalog['11297'] ??
      Object.values(catalog).find((vehicle) => vehicle.tank_id === 11297),
    ),
  }
}

function diagnosticIdsPresent(catalog: WargamingVehicleCollection) {
  return diagnosticIds.map(
    (tankId) =>
      catalog[String(tankId)] ??
      Object.values(catalog).find((vehicle) => vehicle.tank_id === tankId),
  )
}

export function PlayerSearch() {
  const [query, setQuery] = useState('')
  const [players, setPlayers] = useState<WargamingPlayer[]>([])
  const [selected, setSelected] = useState<WargamingPlayer | null>(null)
  const [accountTanks, setAccountTanks] = useState<WargamingAccountTank[]>([])
  const [privateDataAvailable, setPrivateDataAvailable] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [moduleQuery, setModuleQuery] = useState('')
  const [selectedModuleId, setSelectedModuleId] = useState<number>()
  const [moduleFeedback, setModuleFeedback] = useState('')
  const [tankProgressQuery, setTankProgressQuery] = useState('')
  const [selectedProgressTankId, setSelectedProgressTankId] = useState<number>()
  const [tankProgressFeedback, setTankProgressFeedback] = useState('')
  const [targetQuery, setTargetQuery] = useState('')
  const [selectedTargetTankId, setSelectedTargetTankId] = useState<number>()
  const [vehicles, setVehicles] = useState<WargamingVehicleCollection>({})
  const [tankSearch, setTankSearch] = useState('')
  const [nationFilter, setNationFilter] = useState('')
  const [tierFilter, setTierFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [tankSort, setTankSort] = useState<TankSort>('tier')
  const [sortDescending, setSortDescending] = useState(true)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [researchDataLoading, setResearchDataLoading] = useState(true)
  const [targetResearchLoading, setTargetResearchLoading] = useState(false)
  const [researchDataError, setResearchDataError] = useState('')
  const [modules, setModules] = useState<WargamingModuleCollection>({})
  const progress = usePlayerProgressStore()
  const moduleResults = searchModules(modules, vehicles, moduleQuery)
  const tankProgressResults = searchTanks(vehicles, tankProgressQuery)
  const targetResults = searchTanks(vehicles, targetQuery)

  const apiClient = useMemo(
    () =>
      createWargamingApiClient({
        applicationId,
        endpoint,
        timeoutMs: 10_000,
      }),
    [],
  )
  const accountApi = useMemo(
    () => createAccountApi(apiClient),
    [apiClient],
  )
  const vehiclesApi = useMemo(() => createVehiclesApi(apiClient), [apiClient])

  useEffect(() => {
    let active = true
    void vehiclesApi
      .getVehicles([
        'tank_id',
        'name',
        'short_name',
        'nation',
        'tier',
        'type',
        'images',
      ])
      .then(async (catalog) => {
        if (active) {
          console.debug('[ResearchCalculator] catalog-light', summarizeCatalog(catalog))
          setVehicles(catalog)
          setCatalogLoading(false)
          setResearchDataLoading(true)
          setResearchDataError('')
          try {
            const researchCatalog = await vehiclesApi.getVehicles(
              [
                'tank_id',
                'name',
                'short_name',
                'nation',
                'tier',
                'type',
                'images',
                'modules_tree',
                'next_tanks',
                'prices_xp',
                'price_credit',
              ],
              Object.values(catalog).map((vehicle) => vehicle.tank_id),
            )
            if (active) {
              console.debug('[ResearchCalculator] catalog-expanded', {
                ...summarizeCatalog(researchCatalog),
                t110NextTanks: researchCatalog['13089']?.next_tanks,
                t110PricesXp: researchCatalog['13089']?.prices_xp,
              })
              setVehicles((lightCatalog) =>
                mergeVehicleCatalog(lightCatalog, researchCatalog),
              )
              setResearchDataLoading(false)
            }
          } catch (requestError) {
            if (active) {
              setResearchDataLoading(false)
              setResearchDataError(
                requestError instanceof Error
                  ? requestError.message
                  : 'Expanded vehicle research data unavailable',
              )
            }
          }
        }
      })
      .catch((requestError) => {
        if (active) {
          setCatalogLoading(false)
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Unable to load vehicle catalog',
          )
        }
      })
    return () => {
      active = false
    }
  }, [vehiclesApi])

  useEffect(() => {
    const targetTankId = progress.targetTankId
    if (targetTankId === undefined) return

    let active = true
    const fields = [
      'tank_id',
      'name',
      'short_name',
      'nation',
      'tier',
      'type',
      'images',
      'modules_tree',
      'next_tanks',
      'prices_xp',
      'price_credit',
    ]

    async function loadTargetResearchClosure() {
      setTargetResearchLoading(true)
      setResearchDataError('')
      const pending = [targetTankId]
      const visited = new Set<number>()
      const loaded: WargamingVehicleCollection = {}

      while (pending.length > 0) {
        const tankId = pending.shift()
        if (tankId === undefined || visited.has(tankId)) continue
        visited.add(tankId)
        const result = await vehiclesApi.getVehicles(fields, [tankId])
        const vehicle = Object.values(result)[0] ??
          result[String(tankId)]
        if (vehicle) {
          loaded[String(tankId)] = vehicle
          for (const parentTankIdKey of Object.keys(vehicle.prices_xp ?? {})) {
            const parentTankId = Number(parentTankIdKey)
            if (Number.isFinite(parentTankId) && !visited.has(parentTankId)) {
              pending.push(parentTankId)
            }
          }
        }
      }

      if (active) {
        const [target, parent, grandparent] = diagnosticIdsPresent(loaded)
        console.debug('[ResearchCalculator] target-closure', {
          targetTankId,
          loadedCount: Object.keys(loaded).length,
          target: target ? { next_tanks: target.next_tanks, prices_xp: target.prices_xp } : null,
          parent: parent ? { next_tanks: parent.next_tanks, prices_xp: parent.prices_xp } : null,
          grandparent: grandparent ? { next_tanks: grandparent.next_tanks, prices_xp: grandparent.prices_xp } : null,
        })
        setVehicles((catalog) => mergeVehicleCatalog(catalog, loaded))
        setTargetResearchLoading(false)
      }
    }

    void loadTargetResearchClosure().catch((requestError) => {
      if (active) {
        setTargetResearchLoading(false)
        setResearchDataError(
          requestError instanceof Error
            ? requestError.message
            : 'Target research data unavailable',
        )
      }
    })

    return () => {
      active = false
    }
  }, [progress.targetTankId, vehiclesApi])

  useEffect(() => {
    let active = true
    void vehiclesApi
      .getModules(['module_id', 'name', 'type', 'nation', 'tier'])
      .then((catalog) => {
        if (active) setModules(catalog)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [vehiclesApi])

  const search = useCallback(
    async (nickname: string) => {
      const trimmed = nickname.trim()
      if (!trimmed) {
        setPlayers([])
        return
      }
      setLoading(true)
      setError('')
      try {
        setPlayers(await accountApi.searchPlayers(trimmed))
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Unable to search players',
        )
        setPlayers([])
      } finally {
        setLoading(false)
      }
    },
    [accountApi],
  )

  useEffect(() => {
    if (!query.trim()) {
      return
    }
    const timeout = window.setTimeout(() => {
      void search(query)
    }, 400)
    return () => window.clearTimeout(timeout)
  }, [query, search])

  async function selectPlayer(player: WargamingPlayer) {
    setSelected(player)
    setAccountTanks([])
    setError('')
    try {
      const [info, tanks] = await Promise.all([
        accountApi.getAccountInfo(player.account_id),
        accountApi.getAccountTanks(player.account_id),
      ])
      const accountInfo = info[String(player.account_id)]
      setPrivateDataAvailable(
        isRecord(accountInfo?.private) && accountInfo.private !== null,
      )
      const playerTanks = tanks[String(player.account_id)] ?? []
      setAccountTanks(playerTanks)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to load account data',
      )
    }
  }

  return (
    <section className="player-search" aria-labelledby="player-search-heading">
      <h2 id="player-search-heading">Find a player</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void search(query)
        }}
      >
        <label htmlFor="player-nickname">Player nickname</label>
        <div className="search-controls">
          <input
            id="player-nickname"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              if (!event.target.value.trim()) setPlayers([])
            }}
            autoComplete="off"
          />
          <button type="submit" disabled={!query.trim() || loading}>
            Search
          </button>
        </div>
      </form>

      {loading && <p>Loading players...</p>}
      {error && <p role="alert">{error}</p>}
      {query.trim() && !loading && players.length === 0 && !error && (
        <p>No matching players found.</p>
      )}

      {players.length > 0 && (
        <ul className="player-results" aria-label="Player matches">
          {players.map((player) => (
            <li key={player.account_id}>
              <button type="button" onClick={() => void selectPlayer(player)}>
                {player.nickname} ({player.account_id})
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="target-tank-selector" aria-labelledby="target-tank-selector-heading">
        <h2 id="target-tank-selector-heading">Выбери танк, который хочешь исследовать</h2>
        <label htmlFor="target-tank-search">Поиск целевого танка</label>
        <input
          id="target-tank-search"
          value={targetQuery}
          onChange={(event) => {
            setTargetQuery(event.target.value)
            setSelectedTargetTankId(undefined)
          }}
          placeholder="Название, часть названия или tank_id"
        />
        {targetQuery.trim() && targetResults.length === 0 && (
          <p role="status">Tank not found</p>
        )}
        {targetResults.length > 0 && (
          <select
            aria-label="Найденные целевые танки"
            value={selectedTargetTankId ?? ''}
            onChange={(event) =>
              setSelectedTargetTankId(
                event.target.value ? Number(event.target.value) : undefined,
              )
            }
          >
            <option value="">Выберите танк</option>
            {targetResults.map((tank) => (
              <option key={tank.tankId} value={tank.tankId}>
                {tank.name} · {tank.shortName ?? tank.name} · {tank.tankId}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          disabled={selectedTargetTankId === undefined}
          onClick={() => {
            if (selectedTargetTankId !== undefined) {
              progress.setTargetTankId(selectedTargetTankId)
            }
          }}
        >
          Set as target
        </button>
        {progress.targetTankId !== undefined &&
          (() => {
            const target = Object.values(vehicles).find(
              (vehicle) => vehicle.tank_id === progress.targetTankId,
            )
            return target ? (
              <div className="selected-target-summary" role="status">
                <strong>Target: {target.name ?? `Tank ${target.tank_id}`}</strong>
                <span>Tier: {target.tier ?? 'Unknown'}</span>
                <span>Nation: {target.nation ?? 'Unknown'}</span>
                <span>Type: {target.type ?? 'Unknown'}</span>
              </div>
            ) : (
              <p role="alert">Target tank is missing from the catalog.</p>
            )
          })()}
      </section>

      {selected && (
        <div className="player-profile">
          <h3>{selected.nickname}</h3>
          <p>Account ID: {selected.account_id}</p>
          <p>
            Private account data:{' '}
            {privateDataAvailable ? 'available' : 'not available'}
          </p>
          <section
            className="vehicle-catalog-and-statistics"
            aria-label="Vehicle catalog and player statistics"
          >
            <h4>Vehicle catalog and player statistics</h4>
            {catalogLoading && <p>Loading vehicle catalog...</p>}
            {researchDataLoading && !catalogLoading && (
              <p role="status">Loading vehicle research dependencies...</p>
            )}
            {researchDataError && (
              <p role="alert">Expanded research data unavailable: {researchDataError}</p>
            )}
            {accountTanks.length === 0 && (
              <p>No public tank statistics returned. Catalog tanks remain available.</p>
            )}
            <TankTable
              accountTanks={accountTanks}
              vehicles={vehicles}
              tankSearch={tankSearch}
              setTankSearch={setTankSearch}
              nationFilter={nationFilter}
              setNationFilter={setNationFilter}
              tierFilter={tierFilter}
              setTierFilter={setTierFilter}
              typeFilter={typeFilter}
              setTypeFilter={setTypeFilter}
              tankSort={tankSort}
              setTankSort={setTankSort}
              sortDescending={sortDescending}
              setSortDescending={setSortDescending}
            />
          </section>
          <div className="manual-progress-controls">
            <div className="manual-module-progress">
              <h3>Управление исследованными модулями</h3>
              <label htmlFor="module-search">Поиск модуля</label>
              <input
                id="module-search"
                value={moduleQuery}
                onChange={(event) => {
                  setModuleQuery(event.target.value)
                  setSelectedModuleId(undefined)
                  setModuleFeedback('')
                }}
                placeholder="Название или module_id"
              />
              {moduleQuery.trim() && moduleResults.length === 0 && (
                <p role="status">Module not found</p>
              )}
              {moduleResults.length > 0 && (
                <select
                  aria-label="Найденные модули"
                  value={selectedModuleId ?? ''}
                  onChange={(event) =>
                    setSelectedModuleId(
                      event.target.value ? Number(event.target.value) : undefined,
                    )
                  }
                >
                  <option value="">Выберите модуль</option>
                  {moduleResults.map((module) => (
                    <option key={module.moduleId} value={module.moduleId}>
                      {module.name} · {module.moduleId}
                      {module.tankIds.length > 0
                        ? ` · tank ${module.tankIds.map((id) => vehicles[String(id)]?.name ?? id).join(', ')}`
                        : ''}
                    </option>
                  ))}
                </select>
              )}
              {selectedModuleId !== undefined &&
                progress.researchedModuleIds.includes(selectedModuleId) && (
                  <p role="status">Already researched</p>
                )}
              {selectedModuleId !== undefined && (
                <label>
                  <input
                    type="checkbox"
                    checked={progress.purchasedModuleIds.includes(selectedModuleId)}
                    onChange={(event) =>
                      progress.setPurchasedModule(
                        selectedModuleId,
                        event.target.checked,
                      )
                    }
                  />
                  Purchased module
                </label>
              )}
              <button
                type="button"
                disabled={selectedModuleId === undefined}
                onClick={() => {
                  if (selectedModuleId === undefined) {
                    setModuleFeedback('Select a module first')
                    return
                  }
                  const already = progress.researchedModuleIds.includes(selectedModuleId)
                  progress.setResearchedModule(selectedModuleId, !already)
                  setModuleFeedback(already ? 'Отметка снята' : 'Module researched')
                }}
              >
                {selectedModuleId !== undefined &&
                progress.researchedModuleIds.includes(selectedModuleId)
                  ? 'Снять отметку'
                  : 'Mark researched'}
              </button>
              {moduleFeedback && <p role="status">{moduleFeedback}</p>}
            </div>

            <div className="manual-tank-progress">
              <h3>Управление исследованными танками</h3>
              <label htmlFor="tank-progress-search">Поиск танка</label>
              <input
                id="tank-progress-search"
                value={tankProgressQuery}
                onChange={(event) => {
                  setTankProgressQuery(event.target.value)
                  setSelectedProgressTankId(undefined)
                  setTankProgressFeedback('')
                }}
                placeholder="Название, short name или tank_id"
              />
              {tankProgressQuery.trim() && tankProgressResults.length === 0 && (
                <p role="status">Tank not found</p>
              )}
              {tankProgressResults.length > 0 && (
                <select
                  aria-label="Найденные танки"
                  value={selectedProgressTankId ?? ''}
                  onChange={(event) =>
                    setSelectedProgressTankId(
                      event.target.value ? Number(event.target.value) : undefined,
                    )
                  }
                >
                  <option value="">Выберите танк</option>
                  {tankProgressResults.map((tank) => (
                    <option key={tank.tankId} value={tank.tankId}>
                      {tank.name} · {tank.shortName ?? tank.name} · {tank.tankId}
                    </option>
                  ))}
                </select>
              )}
              {selectedProgressTankId !== undefined &&
                progress.researchedTankIds.includes(selectedProgressTankId) && (
                  <p role="status">Already researched</p>
                )}
              <button
                type="button"
                disabled={selectedProgressTankId === undefined}
                onClick={() => {
                  if (selectedProgressTankId === undefined) {
                    setTankProgressFeedback('Select a tank first')
                    return
                  }
                  const already = progress.researchedTankIds.includes(
                    selectedProgressTankId,
                  )
                  progress.setResearchedTank(selectedProgressTankId, !already)
                  setTankProgressFeedback(already ? 'Отметка снята' : 'Tank researched')
                }}
              >
                {selectedProgressTankId !== undefined &&
                progress.researchedTankIds.includes(selectedProgressTankId)
                  ? 'Снять отметку'
                  : 'Mark researched'}
              </button>
              {tankProgressFeedback && <p role="status">{tankProgressFeedback}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              document.querySelector('.placeholder-panel')?.scrollIntoView()
            }
          >
            Continue to target tank
          </button>
        </div>
      )}
      <ResearchCalculator
        targetTankId={progress.targetTankId}
        vehicles={vehicles}
        modules={modules}
        progress={{
          researchedTankIds: new Set(progress.researchedTankIds),
          researchedModuleIds: new Set(progress.researchedModuleIds),
        }}
        purchasedTankIds={progress.purchasedTankIds}
        purchasedModuleIds={progress.purchasedModuleIds}
        isResearchDataLoading={researchDataLoading || targetResearchLoading}
        researchDataError={researchDataError}
      />
    </section>
  )
}

interface TankTableProps {
  accountTanks: readonly WargamingAccountTank[]
  vehicles: WargamingVehicleCollection
  tankSearch: string
  setTankSearch: (value: string) => void
  nationFilter: string
  setNationFilter: (value: string) => void
  tierFilter: string
  setTierFilter: (value: string) => void
  typeFilter: string
  setTypeFilter: (value: string) => void
  tankSort: TankSort
  setTankSort: (value: TankSort) => void
  sortDescending: boolean
  setSortDescending: (value: boolean) => void
}

function TankTable(props: TankTableProps) {
  const progress = usePlayerProgressStore()
  const rows = filterAndSortTankRows(
    buildTankTableRows(props.accountTanks, props.vehicles),
    {
      search: props.tankSearch,
      nation: props.nationFilter,
      tier: props.tierFilter,
      type: props.typeFilter,
      sort: props.tankSort,
      descending: props.sortDescending,
    },
  )
  const nations = [...new Set(Object.values(props.vehicles).map((vehicle) => vehicle.nation).filter((value): value is string => Boolean(value)))].sort()
  const tiers = [...new Set(Object.values(props.vehicles).map((vehicle) => vehicle.tier).filter((value): value is number => value !== undefined))].sort((a, b) => a - b)
  const types = [...new Set(Object.values(props.vehicles).map((vehicle) => vehicle.type).filter((value): value is string => Boolean(value)))].sort()

  return (
    <div className="tank-table-tools">
      <input
        aria-label="Search tanks"
        placeholder="Search tank name"
        value={props.tankSearch}
        onChange={(event) => props.setTankSearch(event.target.value)}
      />
      <select aria-label="Nation" value={props.nationFilter} onChange={(event) => props.setNationFilter(event.target.value)}>
        <option value="">All nations</option>
        {nations.map((nation) => <option key={nation} value={nation}>{nation}</option>)}
      </select>
      <select aria-label="Tier" value={props.tierFilter} onChange={(event) => props.setTierFilter(event.target.value)}>
        <option value="">All tiers</option>
        {tiers.map((tier) => <option key={tier} value={tier}>{tier}</option>)}
      </select>
      <select aria-label="Type" value={props.typeFilter} onChange={(event) => props.setTypeFilter(event.target.value)}>
        <option value="">All types</option>
        {types.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>
      <select aria-label="Sort" value={props.tankSort} onChange={(event) => props.setTankSort(event.target.value as TankSort)}>
        <option value="tier">Tier</option>
        <option value="battles">Battles</option>
      </select>
      <button type="button" onClick={() => props.setSortDescending(!props.sortDescending)}>
        {props.sortDescending ? 'Descending' : 'Ascending'}
      </button>

      <div className="tank-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tank</th><th>Tier</th><th>Nation</th><th>Type</th>
              <th>Battles</th><th>Wins</th><th>Purchased</th><th>Researched</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const vehicle = row.vehicle
              const battles = row.accountTank?.statistics?.battles
              const wins = row.accountTank?.statistics?.wins
              const winRate =
                battles !== undefined && battles > 0 && wins !== undefined
                  ? `${((wins / battles) * 100).toFixed(1)}%`
                  : '—'
              const purchased = progress.purchasedTankStates[row.tankId]
              const researched = progress.researchedTankStates[row.tankId]
              const isTarget = progress.targetTankId === row.tankId
              return (
                <tr key={row.tankId} className={isTarget ? 'target-tank-row' : undefined}>
                  <td>
                    {vehicle?.images?.small_icon && <img src={vehicle.images.small_icon} alt="" />}
                    {vehicle?.name ?? `Unknown tank (${row.tankId})`}
                  </td>
                  <td>{vehicle?.tier ?? 'Unknown'}</td>
                  <td>{vehicle?.nation ?? 'Unknown'}</td>
                  <td>{vehicle?.type ?? 'Unknown'}</td>
                  <td>{battles === undefined ? 'Нет данных' : `${battles} (${winRate})`}</td>
                  <td>{wins === undefined ? 'Нет данных' : wins}</td>
                  <td>
                    <TriStateSelect
                      name={`purchased-${row.tankId}`}
                      value={purchased}
                      onChange={(value) => progress.setPurchasedTankState(row.tankId, value)}
                    />
                  </td>
                  <td>
                    <TriStateSelect
                      name={`researched-${row.tankId}`}
                      value={researched}
                      onChange={(value) => progress.setResearchedTankState(row.tankId, value)}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => progress.setTargetTankId(row.tankId)}
                    >
                      {isTarget ? 'Target selected' : 'Set as target'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function TriStateSelect({
  name,
  value,
  onChange,
}: {
  name: string
  value: boolean | undefined
  onChange: (value: boolean | undefined) => void
}) {
  return (
    <fieldset className="tri-state-control">
      <legend className="sr-only">{name}</legend>
      {[
        { label: 'Неизвестно', state: undefined },
        { label: 'Да', state: true },
        { label: 'Нет', state: false },
      ].map((option) => (
        <label key={option.label}>
          <input
            type="radio"
            name={name}
            checked={value === option.state}
            onChange={() => onChange(option.state)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
