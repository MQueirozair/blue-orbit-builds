import type { DB } from '../types'
import {
  BACKUP_FOLDER,
  MASTER_FILENAME,
  parseMaster,
  type MasterFile,
} from './master'
import type { DriveSession } from './oauth'

const API = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'

type MasterSnapshot = { db: DB; revisionId: string }

export class DriveConflictError extends Error {
  constructor(public remote: DB, public revisionId: string) {
    super('o mestre no Drive mudou')
    this.name = 'DriveConflictError'
  }
}

function headers(session: DriveSession): HeadersInit {
  return { Authorization: `Bearer ${session.accessToken}` }
}

async function findMaster(session: DriveSession): Promise<{ id: string; revision: string } | null> {
  const query = encodeURIComponent(`name='${MASTER_FILENAME}' and trashed=false`)
  const response = await fetch(
    `${API}?q=${query}&fields=files(id,revision)&pageSize=2&spaces=drive`,
    { headers: headers(session) },
  )
  if (!response.ok) throw new Error(`falha ao consultar o Drive: ${response.status}`)
  const body = (await response.json()) as { files?: Array<{ id: string; revision: string }> }
  const file = body.files?.[0]
  return file ? { id: file.id, revision: file.revision || '1' } : null
}

export async function downloadMaster(session: DriveSession): Promise<MasterSnapshot | null> {
  const file = await findMaster(session)
  if (!file) return null
  const response = await fetch(`${API}/${file.id}?alt=media`, { headers: headers(session) })
  if (!response.ok) throw new Error(`falha ao baixar o mestre: ${response.status}`)
  const db = parseMaster(await response.text())
  return { db, revisionId: file.revision }
}

function multipart(metadata: Record<string, unknown>, body: string): { body: string; contentType: string } {
  const boundary = `mrq-${Date.now()}-${Math.random().toString(36).slice(2)}`
  const part = JSON.stringify(metadata)
  return {
    body: `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${part}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`,
    contentType: `multipart/related; boundary=${boundary}`,
  }
}

async function writeFile(
  session: DriveSession,
  name: string,
  body: string,
  parents: string[] | undefined,
  revisionId?: string,
): Promise<string> {
  const metadata: Record<string, unknown> = { name, mimeType: 'application/json' }
  if (parents?.length) metadata.parents = parents
  const payload = multipart(metadata, body)
  const requestHeaders: Record<string, string> = {
    Authorization: `Bearer ${session.accessToken}`,
    'Content-Type': payload.contentType,
  }
  if (revisionId) requestHeaders['If-Match'] = revisionId
  const response = await fetch(`${UPLOAD}?uploadType=multipart&fields=id,revision`, {
    method: 'POST',
    headers: requestHeaders,
    body: payload.body,
  })
  if (response.status === 409) return 'conflict'
  if (!response.ok) throw new Error(`falha ao enviar ao Drive: ${response.status}`)
  const uploaded = (await response.json()) as { revision?: string }
  return uploaded.revision || revisionId || '1'
}

export async function uploadMaster(
  session: DriveSession,
  master: MasterFile,
  revisionId?: string,
): Promise<string> {
  const body = JSON.stringify(master)
  const parents = (master as MasterFile & { parents?: string[] }).parents
  const result = await writeFile(session, MASTER_FILENAME, body, parents, revisionId)
  if (result !== 'conflict') return result
  const remote = await downloadMaster(session)
  if (!remote) throw new Error('mestre removido durante a sincronização')
  throw new DriveConflictError(remote.db, remote.revisionId)
}

export async function createBackupCopy(
  session: DriveSession,
  master: MasterFile,
  at: string,
): Promise<void> {
  const stamp = at.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, '')
  const name = `mrq-cifras-${stamp.slice(0, 8)}-${stamp.slice(9, 15)}.json`
  await writeFile(session, name, JSON.stringify(master), [BACKUP_FOLDER])
}
