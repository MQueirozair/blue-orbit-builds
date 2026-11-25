import { useState } from 'react'
import { Check, CircleAlert, Info, Music2 } from 'lucide-react'
import { Button, Card, EmptyState, Field, Modal, PageTitle, SearchBox, Select, Switch, Tabs, useToast } from '../components/ui'

export default function Design() {
  const [open, setOpen] = useState(false)
  const [switchOn, setSwitchOn] = useState(false)
  const [tab, setTab] = useState('one')
  const [q, setQ] = useState('')
  const toast = useToast()
  return <div>
    <PageTitle title="Design system" subtitle="Primitivos e estados usados em todas as telas." />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3 p-4"><h2 className="font-semibold">Botões</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primário</Button><Button>Secundário</Button><Button variant="ghost">Ghost</Button><Button variant="danger">Perigo</Button>
          <Button size="sm">Pequeno</Button><Button size="lg">Grande</Button><Button disabled>Desabilitado</Button>
        </div>
      </Card>
      <Card className="space-y-3 p-4"><h2 className="font-semibold">Campos</h2>
        <Field label="Nome" placeholder="Digite algo" hint="Texto de ajuda" />
        <Select label="Tom" defaultValue="C"><option>C</option><option>G</option></Select>
        <SearchBox value={q} onChange={setQ} placeholder="Buscar..." />
      </Card>
      <Card className="space-y-3 p-4"><h2 className="font-semibold">Estados</h2>
        <EmptyState icon={<Music2 size={32} />} title="Estado vazio" body="Illustração e chamada para ação." action={<Button variant="primary" size="sm">Criar</Button>} />
        <EmptyState icon={<CircleAlert size={32} />} title="Estado de erro" body="Mensagem de erro com ação de repetir." action={<Button size="sm">Tentar novamente</Button>} />
      </Card>
      <Card className="space-y-3 p-4"><h2 className="font-semibold">Navegação e switches</h2>
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'one', label: 'Aba um' }, { id: 'two', label: 'Aba dois' }]} />
        <div className="flex items-center gap-3"><Switch checked={switchOn} onChange={setSwitchOn} label="Exemplo" /><span className="text-sm">{switchOn ? 'Ligado' : 'Desligado'}</span></div>
        <div className="flex flex-wrap gap-2"><span className="chip">Tag</span><span className="chip section-active !border-accent !text-accent">Selecionado</span></div>
      </Card>
      <Card className="space-y-3 p-4"><h2 className="font-semibold">Modal e notificações</h2>
        <div className="flex flex-wrap gap-2"><Button onClick={() => setOpen(true)}>Abrir modal</Button>
          <Button onClick={() => toast('success', 'Operação concluída.')}><Check size={14} /> Sucesso</Button>
          <Button onClick={() => toast('error', 'Algo deu errado.')}><CircleAlert size={14} /> Erro</Button>
          <Button onClick={() => toast('info', 'Informação útil.')}><Info size={14} /> Info</Button>
        </div>
      </Card>
      <Card className="p-4"><h2 className="mb-2 font-semibold">Cores (papéis)</h2>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {['bg', 'surface', 'surface-2', 'border', 'text', 'muted', 'accent', 'danger', 'success', 'warning', 'info'].map((c) => <div key={c} className={`rounded-sm border border-border p-2 bg-${c}`}><span className="rounded-sm bg-bg/80 px-1">{c}</span></div>)}
        </div>
      </Card>
    </div>
    <Modal open={open} onClose={() => setOpen(false)} title="Modal de exemplo"><p className="text-sm text-muted">Foco preso, Escape fecha e o fundo não recebe cliques.</p>
      <div className="mt-4 flex justify-end"><Button variant="primary" onClick={() => setOpen(false)}>Fechar</Button></div></Modal>
  </div>
}
