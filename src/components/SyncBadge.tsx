import { useEffect, useState } from 'react'
import { Cloud, CloudOff, CloudUpload, RefreshCw, TriangleAlert } from 'lucide-react'
import { onSyncStatus, syncNow, type SyncStatus } from '../lib/sync/controller'
import { Button } from './ui'

const labels: Record<SyncStatus, string> = {
  idle: 'Offline',
  offline: 'Offline',
  syncing: 'Sincronizando…',
  synced: 'Sincronizado',
  error: 'Erro',
}

const icons = {
  idle: CloudOff,
  offline: CloudOff,
  syncing: RefreshCw,
  synced: Cloud,
  error: TriangleAlert,
}

export default function SyncBadge() {
  const [status, setStatus] = useState<SyncStatus>('idle')

  useEffect(() => onSyncStatus(setStatus), [])

  const Icon = icons[status]

  return <span className="flex items-center gap-1" aria-label={`Sincronização: ${labels[status]}`}>
    <Icon size={14} className={status === 'synced' ? 'text-success' : status === 'error' ? 'text-danger' : 'text-muted'} />
    <span className="text-xs text-muted">{labels[status]}</span>
    <Button
      size="sm"
      variant="ghost"
      disabled={status === 'syncing'}
      onClick={() => { void syncNow() }}
      title="Enviar mudanças para o Google Drive"
    >
      <CloudUpload size={14} /> Sincronizar agora
    </Button>
  </span>
}
