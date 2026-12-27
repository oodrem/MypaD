export const toastState = $state<{ message: string; visible: boolean }>({
  message: '',
  visible: false,
})

let timer: ReturnType<typeof setTimeout> | undefined

export function showToast(message: string, durationMs = 2400) {
  clearTimeout(timer)
  toastState.message = message
  toastState.visible = true
  timer = setTimeout(() => {
    toastState.visible = false
  }, durationMs)
}
