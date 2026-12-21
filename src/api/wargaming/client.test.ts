import { describe, expect, it, vi } from 'vitest'
import {
  createWargamingApiClient,
  type FetchLike,
  type FetchResponse,
} from './client'
import { createVehiclesApi } from './vehicles'

const config = {
  applicationId: 'test-id',
  endpoint: 'https://api.worldoftanks.eu',
  timeoutMs: 100,
}

function response(body: unknown, status = 200): FetchResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Request Failed',
    json: vi.fn().mockResolvedValue(body),
  }
}

const vehicle = {
  tank_id: 1,
  name: 'Test Tank',
  nation: 'ussr',
  tier: 1,
  next_tanks: null,
  prices_xp: { '1': 0 },
  modules_tree: null,
}

describe('Wargaming API client', () => {
  it('returns a successful typed API response', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', meta: { count: 1 }, data: { '1': vehicle } }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).resolves.toEqual({ '1': vehicle })
  })

  it('handles HTTP errors', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(response({}, 503))
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).rejects.toThrow(
      'Wargaming API HTTP error 503',
    )
  })

  it('handles Wargaming API errors', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'error',
        error: { code: 407, message: 'APPLICATION_IS_NOT_SET' },
      }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).rejects.toMatchObject({
      name: 'WargamingApiError',
      code: 407,
    })
  })

  it('rejects missing required fields', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', data: { '1': { name: 'Missing tank_id' } } }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).rejects.toThrow(
      'response does not match',
    )
  })

  it('rejects a malformed API response', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok' }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).rejects.toThrow('invalid response')
  })

  it('caches static data requests', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', data: { '1': vehicle } }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await vehicles.getVehicles()
    await vehicles.getVehicles()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('accepts nullable vehicle price_credit fields', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'ok',
        data: {
          '2849': {
            tank_id: 2849,
            name: 'T34',
            nation: 'usa',
            tier: 8,
            type: 'heavyTank',
            price_credit: null,
          },
        },
      }),
    )
    const vehicles = createVehiclesApi(createWargamingApiClient(config, fetchMock))

    await expect(vehicles.getVehicles()).resolves.toMatchObject({
      '2849': { tank_id: 2849, price_credit: null },
    })
  })
})
