const DATABASE_NAME = 'maestro'
const DATABASE_VERSION = 1
const STORE_NAME = 'values'
const SETTING_PREFIX = 'maestro.'

export const SETTINGS = {
  composer: 'composer',
  boolPedal: 'boolPedal',
  scoreMessage: 'scoreMessage',
  playerPosition: 'playerPosition',
} as const

export const STORED_VALUES = {
  score: 'score',
  performance: 'performance',
} as const

export type Setting = (typeof SETTINGS)[keyof typeof SETTINGS]
export type StoredValue = (typeof STORED_VALUES)[keyof typeof STORED_VALUES]

let database: Promise<IDBDatabase | null> | null = null

function openDatabase(): Promise<IDBDatabase | null> {
  database ??= new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }

    try {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)

      request.addEventListener('upgradeneeded', () => request.result.createObjectStore(STORE_NAME))
      request.addEventListener('success', () => resolve(request.result))
      request.addEventListener('error', () => {
        console.warn('IndexedDB could not be opened', request.error)
        resolve(null)
      })
    } catch (error) {
      console.warn('IndexedDB could not be opened', error)
      resolve(null)
    }
  })

  return database
}

async function runRequest<T>(
  mode: IDBTransactionMode,
  operate: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  const opened = await openDatabase()

  if (!opened) {
    return undefined
  }

  return new Promise((resolve) => {
    try {
      const transaction = opened.transaction(STORE_NAME, mode)
      const request = operate(transaction.objectStore(STORE_NAME))

      transaction.addEventListener('complete', () => resolve(request.result))
      transaction.addEventListener('abort', () => {
        console.warn('IndexedDB transaction failed', transaction.error)
        resolve(undefined)
      })
    } catch (error) {
      console.warn('IndexedDB transaction failed', error)
      resolve(undefined)
    }
  })
}

export function readStoredValue(key: StoredValue): Promise<unknown> {
  return runRequest('readonly', (store) => store.get(key))
}

export async function writeStoredValue(key: StoredValue, value: unknown): Promise<void> {
  await runRequest('readwrite', (store) => store.put(value, key))
}

export async function removeStoredValue(key: StoredValue): Promise<void> {
  await runRequest('readwrite', (store) => store.delete(key))
}

export function readSetting(key: Setting): unknown {
  try {
    const stored = localStorage.getItem(SETTING_PREFIX + key)
    return stored === null ? undefined : JSON.parse(stored)
  } catch (error) {
    console.warn(`Setting ${key} could not be read`, error)
    return undefined
  }
}

export function writeSetting(key: Setting, value: unknown) {
  try {
    localStorage.setItem(SETTING_PREFIX + key, JSON.stringify(value))
  } catch (error) {
    console.warn(`Setting ${key} could not be written`, error)
  }
}

export function removeSetting(key: Setting) {
  try {
    localStorage.removeItem(SETTING_PREFIX + key)
  } catch (error) {
    console.warn(`Setting ${key} could not be removed`, error)
  }
}
