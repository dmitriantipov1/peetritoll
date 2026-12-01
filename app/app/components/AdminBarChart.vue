<script setup lang="ts">
// Столбцы для «Сводки» (8.10): значение и, если есть, прошлый год рядом — светлым столбцом.
// Наведение или фокус на столбец — подсказка с числами; под графиком — легенда и «Таблицей».
// Цвет несёт только «этот год / прошлый», и он же подписан в легенде и подсказке.
export interface BarPoint {
  label: string
  value: number
  prev?: number
  /** Ещё строка в подсказке: «18 гостей» */
  note?: string
}

const props = withDefaults(
  defineProps<{
    points: BarPoint[]
    /** Подписи значений: число, деньги */
    format?: (n: number) => string
    /** Подписи в легенде; prevLabel — только если есть прошлый год */
    valueLabel: string
    prevLabel?: string
    /** Подпись первой колонки таблицы */
    labelTitle?: string
    height?: number
    /** Шаг делений не мельче: у денег в центах — 100, целый евро */
    minStep?: number
  }>(),
  {
    format: (n: number) => String(n),
    prevLabel: undefined,
    labelTitle: '',
    height: 220,
    minStep: 1,
  },
)

const hasPrev = computed(() => !!props.prevLabel)

/** Верх шкалы — «круглое» число: 1, 2, 5 × 10ⁿ */
/** Шаг делений — «круглый» (1, 2, 2,5, 5 × 10ⁿ, не меньше minStep), делений не больше четырёх */
const step = computed(() => {
  const max = Math.max(
    1,
    ...props.points.flatMap((p) => [p.value, hasPrev.value ? (p.prev ?? 0) : 0]),
  )
  const raw = Math.max(max / 4, props.minStep)
  const mag = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= raw) ?? raw) as number
})
const top = computed(() => {
  const max = Math.max(1, ...props.points.flatMap((p) => [p.value, p.prev ?? 0]))
  return Math.ceil(max / step.value) * step.value
})
const ticks = computed(() =>
  Array.from(
    { length: Math.round(top.value / step.value) + 1 },
    (_, i) => top.value - i * step.value,
  ),
)
const pct = (v: number) => `${(v / top.value) * 100}%`

const active = ref<number | null>(null)
</script>

<template>
  <div class="adm-chart">
    <div class="adm-chart__plot" :style="{ height: `${height}px` }">
      <ul class="adm-chart__grid" aria-hidden="true">
        <li v-for="t in ticks" :key="t" :style="{ bottom: pct(t) }">
          <span>{{ format(t) }}</span>
        </li>
      </ul>
      <div
        class="adm-chart__cols"
        :style="{ gridTemplateColumns: `repeat(${points.length}, 1fr)` }"
      >
        <div
          v-for="(p, i) in points"
          :key="p.label"
          class="adm-chart__col"
          :class="{ 'is-active': active === i }"
          tabindex="0"
          :aria-label="`${p.label}: ${format(p.value)}${hasPrev ? `, ${prevLabel} — ${format(p.prev ?? 0)}` : ''}${p.note ? `, ${p.note}` : ''}`"
          @mouseenter="active = i"
          @mouseleave="active = null"
          @focus="active = i"
          @blur="active = null"
        >
          <div class="adm-chart__bars">
            <span
              v-if="hasPrev"
              class="adm-chart__bar adm-chart__bar--prev"
              :style="{ height: pct(p.prev ?? 0) }"
            />
            <span class="adm-chart__bar" :style="{ height: pct(p.value) }" />
          </div>
          <span class="adm-chart__label">{{ p.label }}</span>
          <div v-if="active === i" class="adm-chart__tip" role="presentation">
            <b>{{ p.label }}</b>
            <span><i class="adm-chart__key" />{{ valueLabel }}: {{ format(p.value) }}</span>
            <span v-if="hasPrev">
              <i class="adm-chart__key adm-chart__key--prev" />{{ prevLabel }}:
              {{ format(p.prev ?? 0) }}
            </span>
            <span v-if="p.note">{{ p.note }}</span>
          </div>
        </div>
      </div>
    </div>
    <div class="adm-chart__foot">
      <p v-if="hasPrev" class="adm-chart__legend">
        <span><i class="adm-chart__key" />{{ valueLabel }}</span>
        <span><i class="adm-chart__key adm-chart__key--prev" />{{ prevLabel }}</span>
      </p>
      <details class="adm-chart__table">
        <summary>Таблицей</summary>
        <table class="adm-table">
          <thead>
            <tr>
              <th scope="col">{{ labelTitle }}</th>
              <th scope="col" class="num">{{ valueLabel }}</th>
              <th v-if="hasPrev" scope="col" class="num">{{ prevLabel }}</th>
              <th v-if="points.some((p) => p.note)" scope="col" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in points" :key="p.label">
              <td>{{ p.label }}</td>
              <td class="num">{{ format(p.value) }}</td>
              <td v-if="hasPrev" class="num">{{ format(p.prev ?? 0) }}</td>
              <td v-if="points.some((x) => x.note)">{{ p.note }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>
  </div>
</template>
