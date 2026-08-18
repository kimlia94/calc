// 같은 와이파이에 있는 폰에서 APK 를 내려받게 해 주는 임시 서버.
// 사용: npm run serve:apk  → 폰 브라우저에서 안내된 주소를 열면 된다.
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const APK = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
const PORT = Number(process.env.PORT || 8080)
const FILENAME = 'gagyebu.apk'

if (!existsSync(APK)) {
  console.error('APK 가 없습니다. 먼저 `npm run apk` 를 실행하세요.')
  process.exit(1)
}

const sizeMb = (statSync(APK).size / 1024 / 1024).toFixed(1)

function lanAddresses() {
  const out = []
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal) out.push({ name, address: a.address })
    }
  }
  // 가상 어댑터보다 실제 무선/유선 랜을 먼저 보여준다
  return out.sort((a, b) => Number(/vEthernet|VirtualBox|VMware/i.test(a.name)) - Number(/vEthernet|VirtualBox|VMware/i.test(b.name)))
}

const page = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>나의 가계부 설치</title>
<style>
  :root { color-scheme: light dark }
  body { margin:0; padding:32px 20px; font-family: system-ui, -apple-system, sans-serif;
         background:#f9f9f7; color:#0b0b0b; line-height:1.6 }
  @media (prefers-color-scheme: dark) { body { background:#0d0d0d; color:#fff } }
  .wrap { max-width:420px; margin:0 auto }
  .icon { width:88px; height:88px; display:block; margin:0 auto 18px }
  h1 { font-size:22px; text-align:center; margin:0 0 4px }
  .sub { text-align:center; color:#898781; font-size:14px; margin:0 0 28px }
  a.dl { display:block; text-align:center; background:#2a78d6; color:#fff; text-decoration:none;
         padding:16px; border-radius:12px; font-size:17px; font-weight:600 }
  ol { padding-left:22px; margin-top:26px; font-size:14px; color:#52514e }
  @media (prefers-color-scheme: dark) { ol { color:#c3c2b7 } }
  li { margin-bottom:10px }
</style></head><body><div class="wrap">
<svg class="icon" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#2A78D6"/>
<path fill="#fff" d="M33 79V63.5Q33 60 36.5 60h4Q44 60 44 63.5V79Z"/>
<path fill="#fff" d="M48.5 79V49.5Q48.5 46 52 46h4q3.5 0 3.5 3.5V79Z"/>
<path fill="#fff" d="M64 79V35.5Q64 32 67.5 32h4q3.5 0 3.5 3.5V79Z"/>
<path fill="#fff" d="M28 83h52q2 0 2 2t-2 2H28q-2 0-2-2t2-2Z"/></svg>
<h1>나의 가계부</h1>
<p class="sub">설치 파일 ${sizeMb} MB</p>
<a class="dl" href="/${FILENAME}">앱 내려받기</a>
<ol>
  <li>내려받기를 누르면 "이 파일 형식은 기기에 유해할 수 있습니다" 같은 경고가 뜹니다. 직접 만든 앱이니 <b>계속</b>을 누르세요.</li>
  <li>알림이나 <b>다운로드</b> 폴더에서 받은 파일을 누릅니다.</li>
  <li>처음이라면 <b>출처를 알 수 없는 앱 설치</b>를 허용해 달라는 화면이 뜹니다. 허용하고 돌아와 다시 누르세요.</li>
  <li>설치가 끝나면 홈 화면에 <b>나의 가계부</b> 아이콘이 생깁니다.</li>
</ol>
</div></body></html>`

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  if (path === `/${FILENAME}`) {
    res.writeHead(200, {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': statSync(APK).size,
      'Content-Disposition': `attachment; filename="${FILENAME}"`,
    })
    createReadStream(APK).pipe(res)
    return
  }
  if (path === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(page)
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('없는 주소입니다')
})

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n폰 브라우저에서 아래 주소를 여세요 (PC 와 같은 와이파이여야 합니다):\n')
  for (const { name, address } of lanAddresses()) {
    console.log(`   http://${address}:${PORT}      (${name})`)
  }
  console.log('\n끝내려면 Ctrl+C\n')
})
