// Следующая порция рассылки (этап 5, слой 4): письма из очереди newsletter_sends.
// Запускается сама каждую минуту (nitro.scheduledTasks в nuxt.config.ts); очереди нет — ничего не делает.
// Вручную:
//   docker compose exec app npx nuxi task run newsletters:send
// или в разработке: curl -X POST localhost:3000/_nitro/tasks/newsletters:send
export default defineTask({
  meta: {
    name: 'newsletters:send',
    description: 'Отправить следующую порцию рассылки подписчикам',
  },
  async run() {
    const { sent, failed } = await processNewsletterQueue()
    return {
      result: sent || failed ? `Ушло: ${sent}, не ушло: ${failed}` : 'Очередь рассылки пуста',
    }
  },
})
