# 나의 가계부

안드로이드 폰에서 쓰는 개인 가계부. 수입·지출 기록, 월별 통계, 대출 상환과 저축 목표 관리까지
한 앱에서 다룬다. **모든 데이터는 폰 안에만 저장되고 서버로 나가지 않는다.**

## 무엇이 들어 있나

| 화면 | 하는 일 |
|---|---|
| 홈 | 이번 달 남은 돈(수입−지출), 수입·지출 요약, 카테고리별 지출, 대출·저축 진행률, 최근 기록 |
| 내역 | 그 달의 거래를 날짜별로 모아 보기. 눌러서 수정·삭제 |
| 통계 | 최근 6개월 수입/지출 막대, 카테고리별 지출·수입, 돈의 흐름 표 |
| 자산 | 대출 회차별 상환 내역(납입 체크·미납 표시·자동이체), 저축 목표 진행률과 만기 예상액 |
| 설정 | 카테고리 관리, 백업·복원, 전체 삭제 |

### 대출 계산

**원금·연이율·기간(개월)·첫 상환일·상환 방식**을 넣으면 회차별 상환 스케줄을 만든다.
연이율은 소수점 세 자리까지 받는다 (예: 3.475%).

| 상환 방식 | 계산 |
|---|---|
| 원리금균등 | 매달 같은 금액. `M = P·r / (1 − (1+r)^−n)`, 이자 = 잔액 × r, 원금 = M − 이자 |
| 원금균등 | 매달 원금 `P/n` 고정, 이자 = 잔액 × r 이라 상환액이 점점 줄어든다 |
| 만기일시 | 매달 이자 `P·r` 만 내고 마지막 회차에 원금 전액 |

원 단위 정수로 떨어지게 만들고, 반올림 잔차는 마지막 회차가 흡수해 원금 합계가 정확히 맞는다.

#### 회차별 납입 기록

진행률과 남은 원금은 **회차를 눌러 표시한 납입 기록**을 따른다. 예정일이 지났는데 기록이 없는
회차는 "미납"으로 표시되고, 자동이체 대출은 `예정된 N회차까지 완료로 표시` 버튼으로 한 번에
채울 수 있다. 중간 회차만 비어 있어도 남은 원금이 정확히 계산된다 (납입한 회차의 원금만 합산).

만기일시 대출은 마지막 회차까지 원금이 줄지 않아 원금 기준 진행률이 늘 0% 이므로, 진행률을
**이자 납입 회차 기준**으로 바꿔 보여준다.

자동이체 여부는 대출마다 따로 기록해 표식으로 보여주고, 미납 안내 문구도 그에 맞춰 달라진다.

### 저축 계산

- 현재 잔액 = 시작 잔액 + 그 저축에 연결한 거래 합계
- 만기 예상액은 **세전 단리**(적금 방식): 기존 잔액은 기간 전체에, 매월 납입액은 예치 개월 수에
  비례해 이자가 붙는다
- 목표일을 정하면 그 날까지, 비우면 월 납입액으로 목표에 닿는 시점까지를 계산 기간으로 쓴다
- 목표일까지 모자라면 얼마를 더 넣어야 하는지 함께 알려준다

### 저축·대출 상환의 회계 처리

저축 납입과 대출 상환도 지갑에서 나간 돈이므로 **지출에 함께 넣는다.** 대신 홈과 통계에서
"순수 소비"를 따로 뽑아 보여주므로, 실제 생활비가 얼마인지도 바로 읽힌다.

## 데이터

- 안드로이드에서는 네이티브 저장소(SharedPreferences)가 정본이고, localStorage 를 예비 사본으로 함께 쓴다
- 서버·계정·네트워크 통신이 전혀 없다
- **기기를 바꾸거나 앱을 지우기 전에는 설정 → 백업에서 내용을 복사해 두어야 한다.**
  복원은 설정 → 복원에 그대로 붙여 넣으면 된다

## 개발

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 브라우저에서 개발 서버 |
| `npm run build` | 웹 빌드 (`dist/`) |
| `npm run lint` | oxlint |
| `npm run sync` | 웹 빌드 + `cap sync android` |
| `npm run apk` | 디버그 APK (개인 설치용) |
| `npm run apk:release` | 릴리스 키로 서명한 APK |
| `npm run aab` | 플레이 콘솔에 올릴 AAB |
| `npm run serve:apk` | 같은 와이파이의 폰에서 APK 를 내려받을 임시 서버 |

### APK 만들기

필요한 것:

- **JDK 21 이상** — Capacitor 8 이 요구한다. JDK 17 로는 `invalid source release: 21` 로 실패한다
  ([Temurin](https://adoptium.net) 을 받으면 된다)
- **Android SDK** — platform 36, build-tools 36, platform-tools

```bash
npm run apk          # 웹 빌드 + cap sync + assembleDebug
```

`scripts/build-apk.mjs` 가 JDK 21 과 Android SDK 를 알아서 찾고 `android/local.properties` 도 만들어 준다.
자동으로 못 찾으면 `CAP_JAVA_HOME` 과 `ANDROID_HOME` 환경변수로 알려주면 된다.
기기마다 다른 경로는 저장소에 넣지 않는다.

`android/gradle.properties` 의 `android.overridePathCheck=true` 는 프로젝트 경로에 한글이 있을 때
AGP 의 경로 검사를 넘기기 위한 것이다. 경로가 ASCII 뿐이면 지워도 된다.

결과물: `android/app/build/outputs/apk/debug/app-debug.apk`

폰에 넣는 법 — 셋 중 편한 것으로:

- 클라우드(구글 드라이브·OneDrive)나 카카오톡 "나에게 보내기" 로 파일을 옮겨 폰에서 누른다
- USB 로 연결하고 `adb install -r <apk 경로>`
- `npm run serve:apk` 로 PC 에 임시 서버를 띄우고, 같은 와이파이의 폰 브라우저에서 안내된 주소를 연다
  (윈도우 방화벽이 Node 인바운드를 막고 있으면 폰에서 접속되지 않는다)

어느 쪽이든 폰에서 "출처를 알 수 없는 앱" 설치를 한 번 허용해야 한다.

> 디버그 APK 는 디버그 키로 서명돼 있어 개인용으로는 문제없지만 플레이스토어에는 올릴 수 없다.

### 플레이스토어에 올리기

`npm run aab` 로 만든 `android/app/build/outputs/bundle/release/app-release.aab` 를 올린다.
스토어 등록에 쓸 이미지와 문구는 [`store/`](store/) 에 정리해 두었다 — 등록 순서는
[`store/README.md`](store/README.md) 참고.

`targetSdk` 는 **36**(Android 16)이다. 2026년 8월 31일부터 새 앱과 업데이트는 API 36 이상을
타깃해야 플레이스토어에 올라간다.

#### 릴리스 서명

서명 정보는 저장소에 넣지 않는다. `android/keystore.properties` 가 있으면 그것으로 서명하고,
없으면 서명 설정을 건너뛴다(디버그 빌드는 그대로 된다). 처음 받아서 쓸 때는
`android/keystore.properties.example` 을 복사해 값을 채운다.

```
android/keystore/gagyebu-release.jks   서명 키 (RSA 4096, 2056년까지 유효)
android/keystore.properties            비밀번호와 별칭
```

**두 파일을 잃어버리면 스토어에 업데이트를 올릴 수 없다.** 다른 키로는 같은 앱을 갱신할 수 없으니
반드시 따로 백업해 둘 것. 둘 다 `.gitignore` 로 막아 두었다.

#### 개인정보처리방침

플레이 콘솔이 요구하는 개인정보처리방침 페이지는 [`docs/`](docs/) 에 있다. 저장소
Settings → Pages → Source 를 `main` 브랜치의 `/docs` 폴더로 지정하면
`https://kimlia94.github.io/calc/privacy.html` 로 열린다.

## 구조

```
src/
  types.ts              데이터 모양 (Tx, Category, Loan, Saving)
  lib/
    money.ts            원 단위 표기와 파싱
    date.ts             YYYY-MM-DD / YYYY-MM 다루기, 월말 보정 포함
    finance.ts          대출 상환·저축 이자 계산
    stats.ts            월별·카테고리별 집계
    storage.ts          네이티브 저장소 + localStorage 예비 사본
    store.tsx           앱 상태와 저장 (지연 저장, 백그라운드 진입 시 즉시 저장)
    defaults.ts         기본 카테고리
    backstack.ts        안드로이드 뒤로가기 처리
  components/           Sheet, Meter, 차트, 입력 필드, 편집 시트
  screens/              Home, Transactions, Stats, Assets, Settings
scripts/
  build-apk.mjs         JDK·SDK 를 찾아 Gradle 실행 (APK / AAB)
  serve-apk.mjs         같은 와이파이의 폰에 APK 를 내려주는 임시 서버
store/                  플레이스토어 등록용 이미지와 문구
docs/                   개인정보처리방침과 소개 페이지 (GitHub Pages)
android/                Capacitor 가 만든 안드로이드 프로젝트
```

### 안전 영역 (edge-to-edge)

API 35+ 는 웹뷰가 상태바·제스처바 뒤까지 꽉 차게 그려진다. Capacitor 의 SystemBars 플러그인이
`viewport-fit=cover` 인 페이지에 `--safe-area-inset-*` 를 주입하므로, CSS 는 그 변수를 먼저 보고
없으면 표준 `env(safe-area-inset-*)` 로 떨어진다. 상태바 뒤로 비치는 바탕색은
`AppTheme.NoActionBar` 의 `android:windowBackground` 로 맞춰 두었다 (라이트/다크 각각).

### 색

차트 색은 색각 이상 대비까지 검증된 팔레트를 그대로 쓴다.

- 수입 = 파랑, 지출 = 주황 (두 계열뿐이라 카테고리형 슬롯 1·2)
- 카테고리별 막대는 순서가 없는 이름값이라 **한 가지 파랑**으로만 칠한다
- 진행률 미터는 같은 파랑 램프의 밝은 단계를 트랙으로 쓴다
- 금액 글자에는 계열 색을 쓰지 않는다. 색은 옆에 놓인 점이 담당한다
- 라이트/다크 모드 각각 별도로 검증된 색 단계를 쓴다
