// Attachment bytes, one file per SHA-256. A checked hash is the only name used on disk.
import { randomUUID } from 'node:crypto'
import { createReadStream, mkdirSync } from 'node:fs'
import { open, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { sha256 } from './auth.ts'
import { bad, HttpError } from './errors.ts'
import { HASH } from './validate.ts'

export function openBlobs(dataDir: string) {
  const dir = join(dataDir, 'blobs')
  mkdirSync(dir, { recursive: true, mode: 0o700 })

  const pathFor = (hash: string) => {
    if (!HASH.test(hash)) throw bad('The hash must be a lower-case SHA-256.')
    return join(dir, hash)
  }

  /** The size in bytes, or undefined when there is no such blob. */
  async function size(hash: string): Promise<number | undefined> {
    try {
      return (await stat(pathFor(hash))).size
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
      throw error
    }
  }

  return {
    size,

    async put(hash: string, bytes: Buffer): Promise<void> {
      const path = pathFor(hash)
      if (sha256(bytes) !== hash) throw bad('The bytes do not match the hash.')
      if ((await size(hash)) !== undefined) return
      const temp = `${path}.${randomUUID()}.tmp`
      try {
        const file = await open(temp, 'wx', 0o600)
        try {
          await file.writeFile(bytes)
          await file.sync()
        } finally {
          await file.close()
        }
        await rename(temp, path)
      } catch (error) {
        // Windows refuses to replace a file that is open: someone else stored it first.
        if ((await size(hash)) === undefined) throw error
      } finally {
        await rm(temp, { force: true })
      }
    },

    async read(hash: string) {
      const length = await size(hash)
      if (length === undefined) throw new HttpError(404, 'No such file.')
      return { length, stream: () => createReadStream(pathFor(hash)) }
    },
  }
}
