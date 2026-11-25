// Detecção de BPM por áudio, sem serviço externo: envoltório de energia + autocorrelação de ataques.
type AudioContextCtor = new () => AudioContext

function context(): AudioContext {
  const Ctor: AudioContextCtor | undefined =
    window.AudioContext || (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  if (!Ctor) throw new Error('Este navegador não suporta análise de áudio.')
  return new Ctor()
}

/**
 * Estima o tempo de um arquivo de áudio carregado pelo próprio usuário.
 * O arquivo nunca sai do dispositivo.
 */
export async function detectBpmFromFile(file: File): Promise<number> {
  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)) {
    throw new Error('Escolha um arquivo de áudio.')
  }
  if (file.size > 25 * 1024 * 1024) throw new Error('Arquivo maior que 25 MB.')
  const ctx = context()
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer())
    const channel = audio.getChannelData(0)
    const sampleRate = audio.sampleRate
    const hop = Math.max(1, Math.floor(sampleRate / 100)) // quadros de 10 ms
    const frames = Math.floor(channel.length / hop)
    if (frames < 100) throw new Error('Áudio muito curto para detectar o tempo.')

    const energy = new Float32Array(frames)
    for (let i = 0; i < frames; i++) {
      let sum = 0
      let n = 0
      for (let j = i * hop; j < (i + 1) * hop && j < channel.length; j += 4) {
        sum += channel[j] * channel[j]
        n++
      }
      energy[i] = n ? sum / n : 0
    }
    const onset = new Float32Array(frames)
    for (let i = 1; i < frames; i++) onset[i] = Math.max(0, energy[i] - energy[i - 1])

    // 60–200 BPM => atraso de 300–1000 ms entre batidas.
    const minLag = 30
    const maxLag = 100
    let bestLag = 0
    let bestScore = -Infinity
    for (let lag = minLag; lag <= maxLag && lag < frames; lag++) {
      let sum = 0
      for (let i = lag; i < frames; i++) sum += onset[i] * onset[i - lag]
      const score = sum / (frames - lag)
      if (score > bestScore) { bestScore = score; bestLag = lag }
    }
    if (!bestLag || bestScore <= 0) throw new Error('Não foi possível detectar um tempo estável.')
    const bpm = Math.round(60 / (bestLag / 100))
    return Math.max(20, Math.min(400, bpm))
  } finally {
    await ctx.close().catch(() => undefined)
  }
}
