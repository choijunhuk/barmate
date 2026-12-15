import { create } from 'zustand'
import type { BeverageRef } from '../types'

export const photoKey = ({ kind, id }: BeverageRef) => kind + ':' + id
export const usePersonalPhotos = create<Record<string, string | undefined>>(() => ({}))

let database: Promise<IDBDatabase> | undefined

export function loadPersonalPhotos() {
  if (!database) {
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('barmate-photos', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('photos')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('photos')
        const cursor = tx.objectStore('photos').openCursor()
        const photos: Record<string, string> = {}
        cursor.onsuccess = () => {
          const row = cursor.result
          if (!row) return
          photos[String(row.key)] = URL.createObjectURL(new Blob([row.value], { type: 'image/jpeg' }))
          row.continue()
        }
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => {
          usePersonalPhotos.setState(photos)
          resolve(db)
        }
      }
    }).catch((error) => {
      database = undefined
      throw error
    })
  }
  return database
}

export async function setPersonalPhoto(key: string, photo: Blob | null) {
  const db = await loadPersonalPhotos()
  // WebKit private contexts can reject Blob values in IndexedDB.
  const bytes = await photo?.arrayBuffer()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    const store = tx.objectStore('photos')
    if (bytes) store.put(bytes, key)
    else store.delete(key)
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = () => resolve()
  })
  const old = usePersonalPhotos.getState()[key]
  usePersonalPhotos.setState({ [key]: photo ? URL.createObjectURL(photo) : undefined })
  if (old) URL.revokeObjectURL(old)
}
