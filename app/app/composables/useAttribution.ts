// Откуда пришёл гость (8.10): запоминается при первом заходе (plugins/attribution.client.ts)
// в памяти вкладки и уходит с заявкой и заказом — без cookies и localStorage.
import type { Attribution } from '#shared/attribution'

export const useAttribution = () => useState<Attribution | null>('attribution', () => null)
