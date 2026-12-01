// Проигрыватель YouTube без cookies (страница Галины Малютиной, 01.12.2026): грузится только по нажатию.
// В CSP разрешён frame-src youtube-nocookie.com и картинки-заставки i.ytimg.com (server/middleware/0.security.ts)
export const youtubeEmbed = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
export const youtubeWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const youtubePoster = (id: string) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
