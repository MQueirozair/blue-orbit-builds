import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const target = (process.argv[2] || '').toLowerCase()
const isWindows = process.platform === 'win32'
const gradlew = isWindows ? 'gradlew.bat' : './gradlew'

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: isWindows, ...options })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function note(message) {
  console.log(`\n→ ${message}\n`)
}

function build() {
  run('npm', ['run', 'build'])
}

if (target === 'win') {
  build()
  run('npx', ['electron-builder', '--win', '--publish', 'never'])
  note('Instalador em release/MRQ-Cifras-Setup-0.1.0.exe')
} else if (target === 'mac') {
  if (process.platform !== 'darwin') {
    note('AVISO: .dmg e .app só podem ser gerados em macOS. Abra este projeto em um Mac para continuar.')
    process.exit(2)
  }
  build()
  run('npx', ['electron-builder', '--mac', '--x64', '--arm64', '--publish', 'never'])
  note('Imagem em release/MRQ Cifras.dmg')
} else if (target === 'android') {
  build()
  run('npx', ['cap', 'sync', 'android'])
  if (!existsSync(resolve('android', gradlew))) throw new Error('Projeto Android não encontrado. Rode npx cap add android.')
  run(gradlew, ['assembleDebug'], { cwd: resolve('android') })
  note('APK em android/app/build/outputs/apk/debug/app-debug.apk')
} else if (target === 'ios') {
  build()
  run('npx', ['cap', 'sync', 'ios'])
  note('Abra ios/App/App.xcodeproj no Xcode: Archive → Distribute → TestFlight/App Store. O .ipa exige macOS, Xcode e perfil de assinatura.')
} else {
  console.log('Uso: node scripts/build-installer.mjs <win|mac|android|ios>')
  process.exit(1)
}
