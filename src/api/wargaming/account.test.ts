import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountApi } from './account'
import { createWargamingApiClient, type FetchLike, type FetchResponse } from './client'

const config = {
  applicationId: 'test-id',
  endpoint: 'https://api.worldoftanks.eu',
}

function response(body: unknown, status = 200): FetchResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Request Failed',
    json: vi.fn().mockResolvedValue(body),
  }
}

describe('Wargaming account API', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('searches an existing player', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'ok',
        data: [{ account_id: 1, nickname: 'T34' }],
      }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.searchPlayers('T34')).resolves.toEqual([
      { account_id: 1, nickname: 'T34' },
    ])
  })

  it('returns no player for an empty result', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', data: [] }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.searchPlayers('missing')).resolves.toEqual([])
  })

  it('handles multiple matches', async () => {
    const players = [
      { account_id: 1, nickname: 'QuickyBaby' },
      { account_id: 2, nickname: 'QuickyBaby01' },
    ]
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', data: players }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.searchPlayers('Quicky')).resolves.toEqual(players)
  })

  it('handles API errors', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'error',
        error: { code: 407, message: 'APPLICATION_IS_NOT_SET' },
      }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.searchPlayers('T34')).rejects.toThrow(
      'APPLICATION_IS_NOT_SET',
    )
  })

  it('rejects missing fields', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({ status: 'ok', data: [{ account_id: 1 }] }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.searchPlayers('T34')).rejects.toThrow(
      'does not match',
    )
  })

  it('loads public account tanks', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'ok',
        data: { '1': [{ tank_id: 33, statistics: { battles: 10, wins: 5 } }] },
      }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.getAccountTanks(1)).resolves.toEqual({
      '1': [{ tank_id: 33, statistics: { battles: 10, wins: 5 } }],
    })
  })

  it('represents unavailable private account data', async () => {
    const fetchMock: FetchLike = vi.fn().mockResolvedValue(
      response({
        status: 'ok',
        data: { '1': { account_id: 1, nickname: 'T34', private: null } },
      }),
    )
    const api = createAccountApi(createWargamingApiClient(config, fetchMock))

    await expect(api.getAccountInfo(1)).resolves.toEqual({
      '1': { account_id: 1, nickname: 'T34', private: null },
    })
  })
})
