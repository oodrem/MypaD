export const lightboxState = $state<{ src: string; alt: string } | null>({
  src: '',
  alt: '',
})

export function openLightbox(src: string, alt = '') {
  if (!lightboxState) return
  lightboxState.src = src
  lightboxState.alt = alt
}

export function closeLightbox() {
  if (!lightboxState) return
  lightboxState.src = ''
  lightboxState.alt = ''
}
