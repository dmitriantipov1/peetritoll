// Откуда пришёл гость (8.10): метки UTM, домен, с которого пришли, и страница входа —
// один раз при открытии сайта во вкладке. Дальше переходы внутри сайта его не меняют.
import { readAttribution } from '#shared/attribution'

export default defineNuxtPlugin(() => {
  const attribution = useAttribution()
  if (attribution.value) return
  attribution.value = readAttribution(location.href, document.referrer, location.hostname)
})
