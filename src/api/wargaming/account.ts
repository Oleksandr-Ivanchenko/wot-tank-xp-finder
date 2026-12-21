import type { WargamingApiClient } from './client'

export interface WargamingPlayer {
  account_id: number
  nickname: string
}

export interface WargamingAccountInfo {
  account_id: number
  nickname: string
  private?: unknown
}

export interface WargamingAccountTank {
  tank_id: number
  mark_of_mastery?: number
  statistics?: {
    battles?: number
    wins?: number
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPlayer(value: unknown): value is WargamingPlayer {
  return isRecord(value) &&
    typeof value.account_id === 'number' &&
    typeof value.nickname === 'string'
}

export function createAccountApi(client: WargamingApiClient) {
  return {
    searchPlayers(search: string, limit = 10) {
      return client.request<WargamingPlayer[]>(
        'wot/account/list/',
        { search, limit, type: 'startswith' },
        (value): value is WargamingPlayer[] =>
          Array.isArray(value) && value.every(isPlayer),
      )
    },

    getAccountInfo(accountId: number) {
      return client.request<Record<string, WargamingAccountInfo>>(
        'wot/account/info/',
        { account_id: accountId, fields: 'account_id,nickname,private' },
        (value): value is Record<string, WargamingAccountInfo> =>
          isRecord(value) &&
          Object.values(value).every(
            (info) =>
              isRecord(info) &&
              typeof info.account_id === 'number' &&
              typeof info.nickname === 'string',
          ),
      )
    },

    getAccountTanks(accountId: number) {
      return client.request<Record<string, WargamingAccountTank[]>>(
        'wot/account/tanks/',
        { account_id: accountId },
        (value): value is Record<string, WargamingAccountTank[]> =>
          isRecord(value) &&
          Object.values(value).every(
            (tanks) =>
              Array.isArray(tanks) &&
              tanks.every(
                (tank) =>
                  isRecord(tank) &&
                  typeof tank.tank_id === 'number',
              ),
          ),
      )
    },
  }
}
