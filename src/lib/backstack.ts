type Handler = () => void

/**
 * 안드로이드 뒤로가기가 앱을 곧장 끄지 않도록, 열려 있는 시트를 쌓아 둔다.
 * history 를 건드리는 방식은 StrictMode 의 이중 실행에서 시트가 곧바로
 * 닫혀 버려서, 명시적인 스택으로 다룬다.
 */
const stack: Handler[] = []

/** 시트가 열릴 때 닫기 함수를 등록하고, 해제 함수를 돌려준다 */
export function pushBackHandler(handler: Handler): () => void {
  stack.push(handler)
  return () => {
    const i = stack.lastIndexOf(handler)
    if (i >= 0) stack.splice(i, 1)
  }
}

/** 가장 위 시트를 닫는다. 닫을 것이 있었으면 true */
export function popBackHandler(): boolean {
  const handler = stack.pop()
  if (!handler) return false
  handler()
  return true
}
