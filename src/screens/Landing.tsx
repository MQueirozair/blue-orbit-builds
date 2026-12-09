import { Link } from 'react-router-dom'
import { ArrowRight, Check, Music2, ShieldCheck, WifiOff } from 'lucide-react'

const steps = [
  {
    n: '1',
    title: 'Crie ou cole sua cifra',
    text: 'Editor com seções, acordes, recuo e preview enquanto você escreve.',
  },
  {
    n: '2',
    title: 'Ajuste o tom e toque',
    text: 'Transposição em 36 tons, zoom, acordes ocultáveis e pedal por seção com ← → ou Espaço.',
  },
  {
    n: '3',
    title: 'Monte o repertório e leve',
    text: 'Setlists, modo apresentação, PDF e backup JSON no seu dispositivo.',
  },
]

const features = [
  ['Sem anúncios', 'Nenhum SDK de publicidade no bundle. A cifra abre pronta para tocar.'],
  ['Sem login obrigatório', 'O acervo local funciona sem cadastro. Conta e sincronização são opcionais.'],
  ['Edição e impressão sem paywall', 'O plano Local cobre criar, editar, transpor e imprimir.'],
  ['Dados no seu dispositivo', 'Backup e restauração em JSON, portáteis e legíveis por você.'],
  ['Pedal por seção', 'Ande pela cifra com as setas ou Espaço, sem usar a mão no celular.'],
  ['Repertórios que circulam', 'Setlists com apresentação e transposição por música. Link somente leitura chega com o backend.'],
]

const plans = [
  {
    name: 'Local',
    price: 'R$ 0',
    cadence: 'para sempre',
    forWhom: 'quem quer abrir, editar e tocar no próprio dispositivo',
    items: ['1 dispositivo', 'Criar e editar cifras', 'Transposição e pedal', 'PDF e backup JSON', 'Sem anúncio, sem login'],
    cta: 'Começar agora',
    featured: true,
  },
  {
    name: 'Banda',
    price: 'R$ 14,90',
    cadence: '/mês · R$ 149/ano',
    forWhom: 'quem precisa sincronizar e compartilhar repertório',
    items: ['Tudo do Local', 'Sincronização entre dispositivos', 'Link somente leitura com revogação', 'Backup automático'],
    cta: 'Avisar quando chegar',
    featured: false,
  },
  {
    name: 'Estúdio',
    price: 'R$ 39,90',
    cadence: '/mês · R$ 399/ano',
    forWhom: 'quem precisa de papéis de grupo e exportação em lote',
    items: ['Tudo da Banda', 'Papéis de grupo', 'Histórico de alterações', 'Exportação em lote'],
    cta: 'Avisar quando chegar',
    featured: false,
  },
]

const faqs = [
  {
    q: 'Preciso criar conta?',
    a: 'Não para usar o acervo local. Conta e sincronização entram se você conectar um backend próprio.',
  },
  {
    q: 'Tem anúncio?',
    a: 'Não. Não há SDK de publicidade no bundle.',
  },
  {
    q: 'Onde ficam minhas cifras?',
    a: 'Neste dispositivo. O backup JSON é portátil e pode ser restaurado em outro dispositivo.',
  },
  {
    q: 'Posso trazer cifras de outras ferramentas?',
    a: 'Você pode colar a sua própria cifra. A tela de importação mostra onde plugar um provider próprio; nada é copiado de terceiros.',
  },
  {
    q: 'E se eu não gostar do plano pago?',
    a: 'O plano Local continua gratuito. Quando houver cobrança, o cancelamento fica em um clique e a confirmação chega por e-mail.',
  },
  {
    q: 'Tem catálogo pronto de músicas?',
    a: 'Não há cifras licenciadas copiadas. O acervo começa com exemplos próprios e cresce com o que você cria.',
  },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/home" className="flex items-center gap-2 text-xl font-bold text-accent">
            <Music2 size={24} aria-hidden="true" />
            MRQ Cifras
          </Link>
          <Link to="/home" className="link inline-flex items-center gap-1 text-sm">
            Entrar no acervo <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-12 pt-16 md:pb-20 md:pt-24">
          <p className="mb-4 text-sm font-medium uppercase tracking-widest text-accent">Cifras para tocar</p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            Abra a cifra e toque. <span className="text-accent">Sem anúncio no meio.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted md:text-xl">
            Cifras, repertórios e ensaios que ficam no seu dispositivo. Sem login obrigatório para começar.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/home" className="btn-primary inline-flex items-center gap-2">
              Entrar no acervo <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a href="#preco" className="link text-sm">Ver preços</a>
            <Link to="/download" className="link inline-flex items-center gap-1 text-sm">Baixar aplicativo <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          <figure className="mt-12 overflow-hidden rounded-lg border border-border bg-surface shadow-lg">
            <img
              src="/landing-hero.png"
              alt="Visualizador de cifras da MRQ Cifras com acordes, seções e pedal por seção"
              className="block w-full"
              width={1280}
              height={800}
            />
            <figcaption className="border-t border-border px-4 py-3 text-sm text-muted">
              A cifra abre pronta para tocar.
            </figcaption>
          </figure>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-2xl font-bold md:text-3xl">O problema é simples.</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <p className="text-muted">
                Você abre a música e aparece um anúncio. Fecha. Abre de novo e vem outro. Às vezes a música que já tocava no fone para junto.
              </p>
              <p className="text-muted">
                Depois ainda tem o susto: recurso básico de edição ou impressão atrás de assinatura, e cancelamento que não é um clique.
              </p>
            </div>
            <p className="mt-8 max-w-2xl font-medium text-text">
              A gente tirou essas duas etapas do caminho. A cifra abre pronta. O que é essencial não fica trancado.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-2xl font-bold md:text-3xl">Como funciona</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className="rounded-lg border border-border bg-surface p-6">
                <span className="text-sm font-bold text-accent">{step.n}</span>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-2xl font-bold md:text-3xl">Feito para o momento de tocar</h2>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(([title, text]) => (
                <li key={title} className="flex gap-3">
                  <Check size={18} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-6 text-sm text-muted">
              <span className="inline-flex items-center gap-2"><ShieldCheck size={18} className="text-accent" /> Sem rastreador de publicidade</span>
              <span className="inline-flex items-center gap-2"><WifiOff size={18} className="text-accent" /> Funciona offline</span>
            </div>
          </div>
        </section>

        <section id="preco" className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-2xl font-bold md:text-3xl">Preço claro</h2>
          <p className="mt-3 max-w-2xl text-muted">
            Grátis para criar, editar, imprimir e tocar. Planos pagos entram quando o backend e o Stripe estiverem conectados; hoje o plano Local funciona sem cadastro.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`rounded-lg border p-6 ${plan.featured ? 'border-accent bg-surface' : 'border-border bg-surface'}`}
              >
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <p className="mt-4 text-3xl font-bold text-accent">{plan.price}</p>
                <p className="text-sm text-muted">{plan.cadence}</p>
                <p className="mt-4 text-sm text-muted">{plan.forWhom}</p>
                <ul className="mt-5 space-y-2 text-sm">
                  {plan.items.map((item) => (
                    <li key={item} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> {item}</li>
                  ))}
                </ul>
                <Link
                  to="/home"
                  className={`mt-6 w-full text-center ${plan.featured ? 'btn-primary' : 'btn-secondary'} inline-block`}
                >
                  {plan.cta}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-border bg-surface">
          <div className="mx-auto max-w-4xl px-5 py-16">
            <h2 className="text-2xl font-bold md:text-3xl">Perguntas frequentes</h2>
            <dl className="mt-8 space-y-6">
              {faqs.map((faq) => (
                <div key={faq.q}>
                  <dt className="font-semibold">{faq.q}</dt>
                  <dd className="mt-1 text-sm text-muted">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 text-center">
          <h2 className="text-3xl font-bold md:text-4xl">Sua próxima música começa sem um anúncio.</h2>
          <Link to="/home" className="btn-primary mt-8 inline-flex items-center gap-2">
            Entrar no acervo <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <p className="mt-4 text-sm text-muted">Grátis para criar, editar, imprimir e tocar. Sem cadastro obrigatório.</p>
        </section>
      </main>

      <footer className="border-t border-border px-5 py-6 text-center text-xs text-muted">
        MRQ Cifras · a música continua · <Link className="link" to="/home">Abrir o acervo</Link> · <Link className="link" to="/privacidade">Privacidade</Link> · <Link className="link" to="/termos">Termos</Link>
      </footer>
    </div>
  )
}
