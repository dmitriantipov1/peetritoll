// Смена фото в открытом окне .lightbox (04.12.2026), как swapPhoto в js/main.js прототипа:
// старое фото гаснет, новое проявляется, когда загрузилось (класс is-swapping на окне,
// анимация — в style.css). Окно ещё закрыто или «уменьшить движение» — меняем сразу.
import type { Ref } from 'vue'

export function usePhotoSwap(dialog: Ref<HTMLDialogElement | null>) {
  const swapping = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function swap(change: () => void) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!dialog.value?.open || calm) {
      change()
      return
    }
    clearTimeout(timer)
    swapping.value = true
    timer = setTimeout(async () => {
      change()
      await nextTick()
      const img = dialog.value?.querySelector<HTMLImageElement>('.lightbox__img')
      const done = () => (swapping.value = false)
      if (img && !img.complete) {
        img.addEventListener('load', done, { once: true })
        img.addEventListener('error', done, { once: true })
      } else done()
    }, 160)
  }

  return { swapping, swap }
}
