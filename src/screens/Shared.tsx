import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Eye, Minus, Plus } from 'lucide-react'
import { decodeShare } from '../lib/share'
import { parseSheet, renderChordLine, transposeSheet, keyName } from '../lib/chords'
import { fmtDate } from '../lib/store'
import { Button, Card, EmptyState, PageTitle } from '../components/ui'

/** Visão somente leitura de um repertório recebido por link. Não grava nada no dispositivo. */
export default function Shared() {
  const [params] = useSearchParams()
  const data = useMemo(() => decodeShare(params.get('d')), [params])
  const [transpose, setTranspose] = useState(0)
  const [open, setOpen] = useState<number | null>(null)

  if (!data) return <EmptyState
    title="Link de repertório inválido"
    body="O link pode estar incompleto ou ter sido cortado ao ser enviado. Peça um novo link a quem compartilhou."
    action={<Link to="/" className="btn-primary">Ir para o início</Link>} />

  return <div>
    <PageTitle title={data.n} subtitle={`${fmtDate(data.e)} · ${data.l || 'Sem local'} · ${data.s.length} música(s) · ${data.r ? `Líder: ${data.r}` : 'Sem líder'}`} />
    <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
      <Eye size={16} className="text-accent" />
      <span className="text-sm font-medium">Visualização somente leitura · sem cadastro</span>
      <div className="ml-auto flex items-center gap-2">
        <span className="text-xs text-muted">Transpor todas</span>
        <Button size="sm" aria-label="Diminuir tom" onClick={() => setTranspose((n) => n - 1)}><Minus size={14} /></Button>
        <span className="w-8 text-center font-mono text-sm text-accent">{transpose > 0 ? `+${transpose}` : transpose}</span>
        <Button size="sm" aria-label="Aumentar tom" onClick={() => setTranspose((n) => n + 1)}><Plus size={14} /></Button>
      </div>
    </Card>
    {data.d && <p className="mb-4 text-sm text-muted">{data.d}</p>}
    <Card className="scrollbar overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse">
        <thead className="border-b border-border bg-surface-2"><tr>
          <th className="th">#</th><th className="th">Música</th><th className="th">Artista</th>
          <th className="th">Tom que soa</th><th className="th">BPM</th><th className="th">Cifra</th>
        </tr></thead>
        <tbody className="divide-y divide-border">
          {data.s.map((song, i) => <tr key={i} className="hover:bg-surface-2/50">
            <td className="td text-muted">{i + 1}</td>
            <td className="td font-medium">{song.t}</td>
            <td className="td text-muted">{song.a || '—'}</td>
            <td className="td font-mono text-accent">{keyName(song.y || song.k, song.p + transpose)}</td>
            <td className="td text-muted">{song.b || '—'}</td>
            <td className="td">
              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" aria-label={`Ver cifra de ${song.t}`} aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? null : i)}>
                  {open === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {open === i ? 'Ocultar' : 'Abrir'}
                </Button>
                {song.u && <a className="link" href={song.u} target="_blank" rel="noreferrer" aria-label={`Vídeo de ${song.t}`}>▶</a>}
              </div>
            </td>
          </tr>)}
        </tbody>
      </table>
    </Card>
    {open !== null && data.s[open] && <Card className="mt-4 p-4">
      <h2 className="mb-3 text-lg font-semibold">{data.s[open].t}</h2>
      {data.s[open].n && <p className="mb-3 text-sm text-muted">{data.s[open].n}</p>}
      <div className="chord-sheet scrollbar overflow-auto" aria-label={`Cifra de ${data.s[open].t}`}>
        {parseSheet(transposeSheet(data.s[open].c, data.s[open].p + transpose, data.s[open].y || data.s[open].k)).map((line, i) => {
          if (line.kind === 'chord') return <div key={i} className="text-accent">{renderChordLine(line.text)}</div>
          if (line.kind === 'section') return <div key={i} className="mb-2 mt-4 font-sans font-semibold text-info">{line.text}</div>
          return <div key={i}>{line.text || '\u00a0'}</div>
        })}
      </div>
    </Card>}
    <p className="mt-4 text-xs text-muted">Este link contém uma cópia somente leitura deste repertório. Quem tiver o link poderá lê-lo; ele não dá acesso ao restante do seu acervo e não pode ser revogado. Para atualizar, envie um link novo.</p>
  </div>
}
