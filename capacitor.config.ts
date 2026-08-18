import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.mygagyebu.app',
  appName: '나의 가계부',
  webDir: 'dist',
  android: {
    // 웹뷰에서 링크를 길게 눌러 텍스트가 선택되는 것을 막아 앱처럼 동작하게 한다
    allowMixedContent: false,
  },
}

export default config
