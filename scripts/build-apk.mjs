// android/ 에서 Gradle 을 돌려 디버그 APK 를 만든다.
//
// 이 스크립트가 대신 처리해 주는 것:
//  - JDK 21 찾기 (Capacitor 8 이 요구한다. JDK 17 로는 invalid source release: 21 로 깨진다)
//  - android/local.properties 에 Android SDK 경로 써 두기
//  - 공백·한글이 섞인 경로에서도 Gradle 래퍼를 제대로 실행하기
//
// 기기마다 다른 경로가 저장소에 박히지 않도록, 위 두 가지는 커밋되는 파일이 아니라
// 실행할 때마다 찾아낸다.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const androidDir = join(root, 'android')
const isWindows = process.platform === 'win32'
const gradlew = join(androidDir, isWindows ? 'gradlew.bat' : 'gradlew')

/* ------------------------------- JDK 찾기 ------------------------------- */

/** JDK 홈 경로에서 메이저 버전을 읽는다. 못 읽으면 0 */
function javaMajor(home) {
  try {
    const release = join(home, 'release')
    if (existsSync(release)) {
      const m = /JAVA_VERSION="?(\d+)/.exec(readFileSync(release, 'utf8'))
      if (m) return Number(m[1])
    }
  } catch {
    /* 아래 이름 추정으로 넘어간다 */
  }
  // release 파일이 없으면 폴더 이름에서 짐작한다 (jdk-21.0.12+8 등)
  const m = /(?:^|[-_])(\d{2})(?:[.\-+]|$)/.exec(home.replace(/[\\/]$/, '').split(/[\\/]/).pop() ?? '')
  return m ? Number(m[1]) : 0
}

/** macOS 의 *.jdk 번들이면 실제 홈으로 내려간다 */
function normalizeJdk(dir) {
  const inner = join(dir, 'Contents', 'Home')
  return existsSync(inner) ? inner : dir
}

function findJdk21() {
  const wanted = 21
  // 1) 사용자가 지정한 것을 가장 먼저 믿는다
  for (const env of [process.env.CAP_JAVA_HOME, process.env.JAVA_HOME]) {
    if (env && existsSync(env) && javaMajor(env) >= wanted) return env
  }
  // 2) 흔히 깔리는 자리를 훑는다
  const roots = [
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Java'),
    'C:/Program Files/Java',
    'C:/Program Files/Eclipse Adoptium',
    'C:/Program Files/Microsoft',
    'C:/Program Files/Android/Android Studio/jbr',
    '/usr/lib/jvm',
    '/Library/Java/JavaVirtualMachines',
    join(homedir(), '.sdkman', 'candidates', 'java'),
  ].filter(Boolean)

  const found = []
  for (const base of roots) {
    if (!existsSync(base)) continue
    if (javaMajor(base) >= wanted) {
      found.push(base)
      continue
    }
    let entries = []
    try {
      entries = readdirSync(base)
    } catch {
      continue
    }
    for (const name of entries) {
      const dir = normalizeJdk(join(base, name))
      try {
        if (!statSync(dir).isDirectory()) continue
      } catch {
        continue
      }
      if (javaMajor(dir) >= wanted) found.push(dir)
    }
  }
  // 여러 개면 버전이 높은 쪽을 쓴다
  found.sort((a, b) => javaMajor(b) - javaMajor(a))
  return found[0]
}

/* ---------------------------- Android SDK 찾기 ---------------------------- */

function findAndroidSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ].filter(Boolean)
  return candidates.find((dir) => existsSync(join(dir, 'platform-tools')) || existsSync(join(dir, 'platforms')))
}

/** local.properties 는 기기마다 다르므로 커밋하지 않고 여기서 만들어 준다 */
function ensureLocalProperties(sdk) {
  const file = join(androidDir, 'local.properties')
  const line = `sdk.dir=${sdk.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:')}`
  if (existsSync(file) && readFileSync(file, 'utf8').includes(line)) return
  writeFileSync(file, `# 이 파일은 npm run apk 가 자동으로 만든다 (기기마다 달라 커밋하지 않는다)\n${line}\n`)
}

/* --------------------------------- 실행 --------------------------------- */

if (!existsSync(gradlew)) {
  console.error(`Gradle 래퍼를 찾지 못했습니다: ${gradlew}`)
  console.error('android 폴더가 없다면 `npx cap add android` 를 먼저 실행하세요.')
  process.exit(1)
}

const jdk = findJdk21()
if (!jdk) {
  console.error('JDK 21 이상을 찾지 못했습니다. Capacitor 8 은 JDK 21 이 필요합니다.')
  console.error('https://adoptium.net 에서 Temurin 21 을 받아 설치한 뒤,')
  console.error('JAVA_HOME 을 그 경로로 잡거나 CAP_JAVA_HOME 환경변수로 알려주세요.')
  process.exit(1)
}

const sdk = findAndroidSdk()
if (!sdk) {
  console.error('Android SDK 를 찾지 못했습니다.')
  console.error('Android Studio 를 설치하거나, ANDROID_HOME 환경변수로 SDK 경로를 알려주세요.')
  process.exit(1)
}
ensureLocalProperties(sdk)

const task = process.argv[2] ?? 'assembleDebug'
console.log(`JDK: ${jdk}`)
console.log(`Android SDK: ${sdk}`)
console.log(`Gradle ${task} 실행 중… (첫 빌드는 몇 분 걸립니다)`)

const gradleArgs = [task, `-Dorg.gradle.java.home=${jdk}`]

// 윈도우 cmd 는 현재 폴더에서 실행 파일을 찾지 않도록 잠겨 있을 수 있고(NoDefaultCurrentDirectoryInExePath),
// 프로젝트 경로에 공백이나 한글이 섞이는 경우도 있다. 따옴표를 직접 붙여 cmd 에 그대로 넘긴다.
// /s 는 문자열의 바깥 따옴표 한 쌍을 벗겨내므로, 경로용 따옴표와 별개로 한 겹 더 감싼다.
const quoted = gradleArgs.map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')
const result = isWindows
  ? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `""${gradlew}" ${quoted}"`], {
      cwd: androidDir,
      stdio: 'inherit',
      windowsVerbatimArguments: true,
    })
  : spawnSync(gradlew, gradleArgs, { cwd: androidDir, stdio: 'inherit' })

if (result.status !== 0) process.exit(result.status ?? 1)

const outputs = {
  assembleDebug: ['apk', 'debug', 'app-debug.apk', '폰으로 옮긴 뒤 파일을 눌러 설치하세요.'],
  assembleRelease: ['apk', 'release', 'app-release.apk', '릴리스 키로 서명된 APK 입니다. 직접 설치용.'],
  bundleRelease: ['bundle', 'release', 'app-release.aab', '플레이 콘솔에 업로드할 파일입니다.'],
}
const out = outputs[task]
if (out) {
  const [kind, variant, name, hint] = out
  const file = join(androidDir, 'app', 'build', 'outputs', kind, variant, name)
  if (existsSync(file)) {
    const mb = (statSync(file).size / 1024 / 1024).toFixed(1)
    console.log(`\n완료: ${file} (${mb} MB)`)
    console.log(hint)
  }
}
