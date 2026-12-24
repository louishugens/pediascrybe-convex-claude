"use client"

/**
 * Drafts buffer: the device copy of the doctor's unfinished forms.
 *
 * Not the Dexie offline cache: unfinished clinical text never sits in the
 * shared offline stores in clear. Drafts live in their own IndexedDB
 * database `ps-drafts`:
 *  - AES-GCM 256 with a NON-extractable CryptoKey kept as an object in the
 *    database, a fresh random 96-bit IV per write;
 *  - in clear: ids, form type and timestamps only (the list and the sync need
 *    them); the payload and the patient's name are inside the ciphertext;
 *  - the rows belong to one account (the `owner` entry next to the key):
 *    nothing is readable until that account claims the device in this tab
 *    (`claimDraftDevice`, lib/drafts/store.ts); another account signing in
 *    wipes them unsent;
 *  - `purgeDraftDevice()` deletes the database, the key and the owner on
 *    sign-out (hooks/use-sign-out.tsx).
 * Without IndexedDB or WebCrypto nothing is kept on the device and the
 * server copy carries the draft alone.
 */
import type { DraftFormType } from "@/convex/draftsSchema"

export const DRAFTS_DB = "ps-drafts"
const KEY_STORE = "keys"
const ROW_STORE = "rows"
const KEY_ID = "drafts-key"
const OWNER_ID = "owner"
const CHANGE_EVENT = "ps-drafts-changed"

/** A device draft, decrypted. */
export interface LocalDraft {
  key: string // `${patientId}|${formType}|${targetId}`, see lib/drafts/core.ts
  patientId: string
  patientName?: string
  formType: DraftFormType
  targetId?: string
  payload: string // JSON envelope { v: values, b?: server values it started from }
  createdAt: number
  updatedAt: number
  /** 1 once the server holds this version; 0 while it still has to be pushed */
  synced: 0 | 1
  /** 1 when the server refused it as too large: kept on this device only */
  deviceOnly?: 0 | 1
  /** Tombstone: deleted here, the server delete is still pending */
  deletedAt?: number
  deleteReason?: "saved" | "discarded"
}

type StoredRow = Omit<LocalDraft, "payload" | "patientName"> & {
  iv?: Uint8Array
  ciphertext?: ArrayBuffer
}

// The account that claimed the device in this tab; null until then
let claimedOwner: string | null = null

export function getClaimedOwner(): string | null {
  return claimedOwner
}

export function setClaimedOwner(owner: string | null): void {
  claimedOwner = owner
  notify()
}

/** IndexedDB and WebCrypto exist (the owner aside). */
export function deviceStorageAvailable(): boolean {
  return typeof indexedDB !== "undefined" && typeof crypto !== "undefined" && !!crypto.subtle
}

/** The UI may read and write the device copy: storage, claimed. */
export function deviceDraftsAvailable(): boolean {
  return claimedOwner !== null && deviceStorageAvailable()
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DRAFTS_DB, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(KEY_STORE)) db.createObjectStore(KEY_STORE)
      if (!db.objectStoreNames.contains(ROW_STORE)) db.createObjectStore(ROW_STORE, { keyPath: "key" })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(name: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  const db = await openDb()
  try {
    const tx = db.transaction(name, mode)
    const result = await fn(tx.objectStore(name))
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    return result
  } finally {
    db.close()
  }
}

let keyPromise: Promise<CryptoKey> | null = null

async function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const existing = await withStore(KEY_STORE, "readonly", (s) => request(s.get(KEY_ID) as IDBRequest<CryptoKey | undefined>))
      if (existing) return existing
      const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, /* extractable */ false, [
        "encrypt",
        "decrypt",
      ])
      await withStore(KEY_STORE, "readwrite", (s) => request(s.put(key, KEY_ID)))
      return key
    })().catch((error) => {
      keyPromise = null
      throw error
    })
  }
  return keyPromise
}

async function encrypt(plain: { payload: string; patientName?: string }) {
  const key = await getKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(plain)))
  return { iv, ciphertext }
}

async function decrypt(row: StoredRow): Promise<LocalDraft | null> {
  const { iv, ciphertext, ...meta } = row
  if (!iv || !ciphertext) return { ...meta, payload: "" }
  try {
    const key = await getKey()
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, ciphertext)
    const parsed = JSON.parse(new TextDecoder().decode(plain)) as { payload: string; patientName?: string }
    return { ...meta, payload: parsed.payload, ...(parsed.patientName ? { patientName: parsed.patientName } : {}) }
  } catch {
    // A key from a purged session cannot open it: the row is unreadable, drop it
    return null
  }
}

function notify() {
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT))
  } catch {
    // No window (tests)
  }
}

/** Subscribe to device-side changes (the drafts list). Returns the unsubscribe. */
export function onDeviceDraftsChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

/**
 * Resolves once the signed-in account claimed the device, or after `ms`: a
 * form opened by a reload must not look for its device copy too early.
 */
export function waitForDraftDevice(ms: number): Promise<void> {
  if (deviceDraftsAvailable() || !deviceStorageAvailable()) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      off()
      resolve()
    }
    const timer = setTimeout(done, ms)
    const off = onDeviceDraftsChange(() => {
      if (deviceDraftsAvailable()) done()
    })
  })
}

export async function readDeviceDraft(key: string): Promise<LocalDraft | null> {
  if (!deviceDraftsAvailable()) return null
  const row = await withStore(ROW_STORE, "readonly", (s) => request(s.get(key) as IDBRequest<StoredRow | undefined>))
  return row ? await decrypt(row) : null
}

export async function readAllDeviceDrafts(): Promise<LocalDraft[]> {
  if (!deviceDraftsAvailable()) return []
  return rawReadAllDeviceDrafts()
}

// ---- Raw access: the owner logic in lib/drafts/store.ts only. Never call
// these from the UI: they ignore the claim.

export async function rawReadAllDeviceDrafts(): Promise<LocalDraft[]> {
  if (!deviceStorageAvailable()) return []
  const rows = await withStore(ROW_STORE, "readonly", (s) => request(s.getAll() as IDBRequest<StoredRow[]>))
  const out: LocalDraft[] = []
  for (const row of rows) {
    const draft = await decrypt(row)
    if (draft) out.push(draft)
  }
  return out
}

export async function rawDeleteDeviceDraft(key: string): Promise<void> {
  if (!deviceStorageAvailable()) return
  await withStore(ROW_STORE, "readwrite", (s) => request(s.delete(key)))
  notify()
}

/** The account the rows belong to, or null (none written yet). */
export async function readDeviceOwner(): Promise<string | null> {
  if (!deviceStorageAvailable()) return null
  const owner = await withStore(KEY_STORE, "readonly", (s) => request(s.get(OWNER_ID) as IDBRequest<string | undefined>))
  return typeof owner === "string" ? owner : null
}

export async function writeDeviceOwner(owner: string): Promise<void> {
  if (!deviceStorageAvailable()) return
  await withStore(KEY_STORE, "readwrite", (s) => request(s.put(owner, OWNER_ID)))
}

export async function writeDeviceDraft(draft: LocalDraft): Promise<void> {
  if (!deviceDraftsAvailable()) throw new Error("DRAFTS_DEVICE_UNAVAILABLE")
  const { payload, patientName, ...meta } = draft
  const sealed = payload || patientName ? await encrypt({ payload, ...(patientName ? { patientName } : {}) }) : {}
  const row: StoredRow = { ...meta, ...sealed }
  await withStore(ROW_STORE, "readwrite", (s) => request(s.put(row)))
  notify()
}

/** Patch the clear metadata (synced, deviceOnly) without touching the ciphertext. */
export async function patchDeviceDraftMeta(key: string, patch: Partial<Pick<LocalDraft, "synced" | "deviceOnly">>): Promise<void> {
  if (!deviceDraftsAvailable()) return
  await withStore(ROW_STORE, "readwrite", async (s) => {
    const row = await request(s.get(key) as IDBRequest<StoredRow | undefined>)
    if (row) await request(s.put({ ...row, ...patch }))
  })
  notify()
}

export async function deleteDeviceDraft(key: string): Promise<void> {
  if (!deviceDraftsAvailable()) return
  await withStore(ROW_STORE, "readwrite", (s) => request(s.delete(key)))
  notify()
}

/** Keys of the rows the server has not seen yet (clear metadata only, no decrypt). */
export async function unsyncedDeviceKeys(): Promise<string[]> {
  if (!deviceDraftsAvailable()) return []
  const rows = await withStore(ROW_STORE, "readonly", (s) => request(s.getAll() as IDBRequest<StoredRow[]>))
  return rows.filter((r) => r.synced === 0).map((r) => r.key)
}

/** Delete the drafts database and its key. Never throws. */
export async function purgeDraftDevice(): Promise<void> {
  keyPromise = null
  claimedOwner = null
  if (typeof indexedDB === "undefined") return
  await new Promise<void>((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(DRAFTS_DB)
      req.onsuccess = () => resolve()
      req.onerror = () => resolve()
      req.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
  notify()
}
