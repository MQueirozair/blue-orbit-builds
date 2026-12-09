import { syncCloud } from './cloud'

export type OnlineSaveResult = { ok: boolean; message: string }

/**
 * O "banco online" desta versão é o Supabase conectado na conta Google.
 * O snapshot inteiro (inclusive dados pessoais) sobe pelo sync existente.
 */
export async function persistProfileOnline(): Promise<OnlineSaveResult> {
  const result = await syncCloud()
  if (result.status === 'synced') {
    return { ok: true, message: 'Perfil salvo neste dispositivo e enviado para o Supabase.' }
  }
  if (result.status === 'offline') {
    return { ok: false, message: 'Sem conexão: perfil salvo neste dispositivo. Ele sobe quando a conexão voltar.' }
  }
  if (result.status === 'signedout') {
    return { ok: false, message: 'Perfil salvo neste dispositivo. Conecte o Supabase para enviar à nuvem.' }
  }
  return { ok: false, message: result.message ?? 'Perfil salvo neste dispositivo. Não foi possível enviar para o Supabase.' }
}
