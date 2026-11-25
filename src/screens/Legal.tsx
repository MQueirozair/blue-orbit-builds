import { Link } from 'react-router-dom'
import { Card, PageTitle } from '../components/ui'

const processors = [
  ['Nenhum, nesta versão local', 'Cifras, repertórios e notas ficam apenas no armazenamento do seu dispositivo. Não enviamos dados a servidores.'],
  ['Vercel', 'Hospedagem do site quando publicado. Pode registrar IP e dados técnicos de acesso.'],
  ['Supabase', 'Banco e autenticação, somente se você conectar um projeto próprio.'],
  ['Google', 'Login OAuth, somente se você conectar um cliente OAuth próprio.'],
  ['Stripe', 'Pagamentos e recibos, somente se você conectar chaves próprias. Não guardamos número de cartão.'],
  ['Resend', 'E-mails transacionais (confirmação, renovação, cancelamento), somente se você conectar domínio verificado.'],
  ['Sentry', 'Erros de aplicação, somente se você conectar um DSN. Sem conteúdo de cifras nem e-mail.'],
  ['Plausible ou Vercel Analytics', 'Contagem de uso sem publicidade, somente se você ativar. Sem cookie de rastreamento publicitário.'],
]

export function Privacy() {
  return <div className="mx-auto max-w-3xl">
    <PageTitle title="Política de privacidade" subtitle="O que acontece com os seus dados." />
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Regra simples</h2>
        <p className="text-sm text-muted">O plano Local funciona sem cadastro. Suas cifras, repertórios e notas ficam no seu dispositivo e saem daqui só quando você exporta o backup JSON, gera um link de repertório ou apaga os dados em Minha conta → Segurança.</p>
        <p className="text-sm text-muted">Não vendemos dados, não exibimos anúncios e não usamos rastreadores de publicidade.</p>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Links de repertório</h2>
        <p className="text-sm text-muted">Ao ativar “Compartilhamento público” em um repertório, uma cópia somente leitura dele — nome, data, local, líder, músicas, cifras e observações — é codificada dentro da URL gerada. Quem receber o link poderá ler esse conteúdo sem cadastro; nada é gravado no dispositivo de quem visita.</p>
        <p className="text-sm text-muted">O link não pode ser revogado nem atualizado: para mudar o conteúdo, gere um novo link. Não coloque no repertório informações que você não queira compartilhar com quem receber a URL. As cifras fora do repertório e os dados do seu perfil não entram no link.</p>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Quem pode processar dados</h2>
        <p className="text-sm text-muted">Hoje, ninguém. Depois da publicação, os serviços abaixo entram apenas se forem conectados pelo dono do app:</p>
        <ul className="space-y-3 text-sm">
          {processors.map(([name, text]) => (
            <li key={name}><span className="font-medium">{name}:</span> <span className="text-muted">{text}</span></li>
          ))}
        </ul>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Seus direitos</h2>
        <p className="text-sm text-muted">Você pode acessar e exportar tudo em Offline → Salvar backup. Pode apagar tudo em Minha conta → Segurança → Apagar dados locais. Quando houver conta hospedada, a exclusão também remove os registros do servidor e confirma por e-mail.</p>
        <p className="text-sm text-muted">Dúvidas: use o canal de suporte definido pelo dono do app. Nenhum e-mail é coletado nesta versão local.</p>
      </Card>
      <p className="text-sm text-muted">Ver também: <Link className="link" to="/termos">Termos de uso</Link>.</p>
    </div>
  </div>
}

export function Terms() {
  return <div className="mx-auto max-w-3xl">
    <PageTitle title="Termos de uso" subtitle="O que é e o que não é o Nota Franca." />
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Uso permitido</h2>
        <p className="text-sm text-muted">Use o app para criar, organizar e tocar as suas próprias cifras. Você é responsável pelo conteúdo que insere e pelos direitos sobre ele.</p>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Limites honestos</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
          <li>Não incluímos cifras, letras ou tablaturas licenciadas de terceiros.</li>
          <li>Não copiamos marca, código, assets nem dados de outro aplicativo.</li>
          <li>O plano Local é gratuito e não cria conta. Sincronização e cobrança dependem de serviços conectados pelo dono do app.</li>
          <li>O acervo local pode ser apagado se você limpar os dados do navegador; exporte um backup.</li>
        </ul>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Conta e cancelamento</h2>
        <p className="text-sm text-muted">Quando houver planos pagos, o valor e a data de renovação aparecem antes do pagamento. O cancelamento fica em um clique em Minha conta → Assinatura, sem e-mail para suporte. O plano Local continua disponível mesmo se você cancelar.</p>
      </Card>
      <p className="text-sm text-muted">Ver também: <Link className="link" to="/privacidade">Política de privacidade</Link>.</p>
    </div>
  </div>
}
