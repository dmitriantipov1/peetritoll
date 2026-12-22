<script setup lang="ts">
// Оформление заказа (checkout.html прототипа) одной страницей: контакты, получение, оплата.
// Способы получения зависят от корзины (shared/orders.ts): только цифровое — получать нечего,
// антиквариат — весь заказ самовывозом. Цены доставки — из настроек магазина.
// Телефон обязателен. Оплата — SumUp (5.3, 28.11.2026): заказ сохраняется «ждёт оплаты», и браузер уходит на страницу
// оплаты SumUp; оттуда покупатель возвращается на «Заказ принят». Без онлайн-оплаты (ключей SumUp
// нет) — сразу «Заказ принят»: оплату пришлём на почту.
import { gaItem } from '#shared/analytics'
import {
  carriers,
  deliveryChoices,
  euCountries,
  orderTotals,
  type DeliveryMethod,
  type OrderProblem,
} from '#shared/orders'
import type { ShopSettings } from '#shared/shop'
import { formatPrice } from '#shared/money'

const { t, locale } = useI18n()
const attribution = useAttribution()
const localePath = useLocalePath()
const cart = useCart()

useSeo(() => ({ title: t('checkout.title'), noindex: true }))

const { data: settings } = await useFetch<ShopSettings & { onlinePayment: boolean }>(
  '/api/site/shop/settings',
  {
    query: { locale },
  },
)

const { $track } = useNuxtApp()
onMounted(() => {
  cart.load()
  if (!cart.items.value.length) {
    navigateTo(localePath('/cart'), { replace: true })
    return
  }
  // GA (8.9): начали оформление
  $track('begin_checkout', {
    currency: 'EUR',
    value: cart.items.value.reduce((sum, i) => sum + i.priceCents * i.qty, 0) / 100,
    items: cart.items.value.map((i) => gaItem(i)),
  })
})

const lines = computed(() => cart.items.value)
const choices = computed(() => deliveryChoices(lines.value))
const hasPhysical = computed(() => !choices.value.includes('none'))
const hasDigital = computed(() => lines.value.some((i) => i.kind === 'digital'))
const pickupOnly = computed(() => hasPhysical.value && choices.value.length === 1)

const form = reactive({
  name: '',
  phone: '',
  email: '',
  comment: '',
  delivery: 'pickup' as DeliveryMethod,
  carrier: carriers[0] as (typeof carriers)[number],
  parcelPoint: '',
  country: 'FI' as (typeof euCountries)[number],
  postcode: '',
  address: '',
  terms: false,
  digitalWaiver: false,
  marketingOptIn: false,
  website: '',
})
const method = computed<DeliveryMethod>(() => (hasPhysical.value ? form.delivery : 'none'))
watch(choices, (c) => {
  if (!c.includes(form.delivery)) form.delivery = c[0]!
})

const shipPrice = (m: DeliveryMethod) =>
  settings.value ? orderTotals([], m, settings.value).deliveryCents : 0
const totals = computed(() =>
  settings.value
    ? orderTotals(lines.value, method.value, settings.value)
    : { goodsCents: 0, deliveryCents: 0, totalCents: 0 },
)
const deliveryText = computed(() =>
  !hasPhysical.value
    ? t('checkout.noDelivery')
    : totals.value.deliveryCents
      ? formatPrice(totals.value.deliveryCents)
      : t('checkout.free'),
)

const countryNames = computed(() => {
  const names = new Intl.DisplayNames(locale.value, { type: 'region' })
  return euCountries
    .map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name, locale.value))
})

const sending = ref(false)
const error = ref('')
const issues = ref<Record<string, string>>({})
const formEl = ref<HTMLFormElement | null>(null)
const fc = useFormCheck(formEl, issues)

// Корзина устарела: поправить её по ответу сервера и показать, что изменилось
function applyProblems(problems: OrderProblem[]) {
  for (const p of problems) {
    if (p.reason === 'gone') cart.remove(p.variantId)
    const item = cart.find(p.variantId)
    if (!item) continue
    if (p.reason === 'price' && p.priceCents !== undefined) item.priceCents = p.priceCents
    if (p.reason === 'stock' && p.stock !== undefined) {
      if (p.stock === 0) cart.remove(p.variantId)
      else {
        item.maxQty = p.stock
        cart.setQty(p.variantId, Math.min(item.qty, p.stock))
      }
    }
  }
  cart.save()
}

let leaving = false

async function submit() {
  if (!fc.check()) return
  error.value = ''
  issues.value = {}
  sending.value = true
  try {
    const res = await $fetch<{ id: number; publicId: string; payUrl: string | null }>(
      '/api/site/orders',
      {
        method: 'POST',
        body: {
          locale: locale.value,
          attribution: attribution.value,
          name: form.name,
          email: form.email,
          phone: form.phone,
          comment: form.comment,
          lines: lines.value.map((i) => ({
            variantId: i.variantId,
            qty: i.qty,
            priceCents: i.priceCents,
          })),
          delivery: method.value,
          ...(method.value === 'parcel'
            ? { carrier: form.carrier, parcelPoint: form.parcelPoint }
            : {}),
          ...(method.value === 'eu'
            ? { country: form.country, postcode: form.postcode, address: form.address }
            : {}),
          marketingOptIn: form.marketingOptIn,
          digitalWaiver: hasDigital.value && form.digitalWaiver,
          consent: form.terms,
          website: form.website,
        },
      },
    )
    cart.clear()
    // Не удалось открыть оплату — заказ сохранён, на «Заказ принят» есть «Оплатить»
    if (res.payUrl) {
      // Уходим на SumUp: кнопка остаётся «Переходим к оплате…», пока грузится их страница
      leaving = true
      await navigateTo(res.payUrl, { external: true })
    } else await navigateTo({ path: localePath('/order-done'), query: { id: res.publicId } })
  } catch (e) {
    const problems = (e as { data?: { data?: { problems?: OrderProblem[] } } }).data?.data?.problems
    if (problems?.length) {
      applyProblems(problems)
      error.value = t('checkout.changed')
      if (!cart.items.value.length) navigateTo(localePath('/cart'))
    } else {
      error.value = apiErrorMessage(e, t('checkout.failed'))
      issues.value = apiErrorIssues(e)
    }
  } finally {
    if (!leaving) sending.value = false
  }
}
</script>

<template>
  <div>
    <section class="page-hero page-hero--short">
      <img class="hero__bg" src="/images/weapons-1.jpg" alt="" />
      <div class="container page-hero__content">
        <p class="page-hero__crumb">
          <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink> /
          <NuxtLink :to="localePath('/shop')">{{ t('nav.shop') }}</NuxtLink> /
          {{ t('checkout.title') }}
        </p>
        <h1 class="page-hero__title">{{ t('checkout.title') }}</h1>
        <p class="page-hero__lead">{{ t('checkout.lead') }}</p>
      </div>
    </section>

    <section class="section section--shop">
      <div class="container">
        <form
          v-if="cart.loaded.value && lines.length"
          ref="formEl"
          class="cart-wrap checkout"
          novalidate
          @submit.prevent="submit"
        >
          <div class="checkout__steps">
            <h2 class="bq-step">
              <span class="bq-step__num">1</span> {{ t('checkout.contacts') }}
            </h2>
            <div class="form">
              <div class="field">
                <label for="o-name">{{ t('checkout.name') }}</label>
                <input
                  id="o-name"
                  v-model="form.name"
                  type="text"
                  autocomplete="name"
                  required
                  name="name"
                  maxlength="100"
                />
                <FieldError id="o-name-err" :msg="fc.error('name')" />
              </div>
              <div class="field">
                <label for="o-phone">{{ t('checkout.phone') }}</label>
                <input
                  id="o-phone"
                  v-model="form.phone"
                  type="tel"
                  autocomplete="tel"
                  name="phone"
                  maxlength="40"
                  required
                  data-check="phone"
                />
                <FieldError id="o-phone-err" :msg="fc.error('phone')" />
              </div>
              <div class="field form__full">
                <label for="o-mail">E-mail</label>
                <input
                  id="o-mail"
                  v-model="form.email"
                  type="email"
                  autocomplete="email"
                  required
                  name="email"
                  maxlength="200"
                />
                <span class="form__note">{{ t('checkout.emailNote') }}</span>
                <FieldError id="o-mail-err" :msg="fc.error('email')" />
              </div>
            </div>

            <template v-if="hasPhysical">
              <h2 class="bq-step">
                <span class="bq-step__num">2</span> {{ t('checkout.delivery') }}
              </h2>
              <p v-if="pickupOnly" class="note checkout__note">{{ t('checkout.pickupOnly') }}</p>
              <div class="ship-opts" role="radiogroup" :aria-label="t('checkout.delivery')">
                <label
                  v-for="m in ['pickup', 'parcel', 'eu'] as const"
                  :key="m"
                  class="ship-opt"
                  :class="{ 'is-off': !choices.includes(m) }"
                >
                  <input
                    v-model="form.delivery"
                    type="radio"
                    name="ship"
                    :value="m"
                    :disabled="!choices.includes(m)"
                  />
                  <span class="ship-opt__head"
                    ><b>{{ t(`checkout.ship.${m}.title`) }}</b
                    ><span>{{
                      shipPrice(m) ? formatPrice(shipPrice(m)) : t('checkout.free')
                    }}</span></span
                  >
                  <span class="ship-opt__text">{{ t(`checkout.ship.${m}.text`) }}</span>
                </label>
              </div>

              <!-- Поля почтомата и адреса раскрываются плавно (28.11.2026): высота и прозрачность, ship-* в style.css -->
              <Transition name="ship">
                <div v-if="method === 'parcel'" class="ship-fields">
                  <div class="form checkout__fields">
                    <div class="field">
                      <label for="o-carrier">{{ t('checkout.carrier') }}</label>
                      <select id="o-carrier" v-model="form.carrier" name="carrier" required>
                        <option v-for="c in carriers" :key="c" :value="c">{{ c }}</option>
                      </select>
                      <FieldError id="o-carrier-err" :msg="fc.error('carrier')" />
                    </div>
                    <div class="field">
                      <label for="o-point">{{ t('checkout.point') }}</label>
                      <input
                        id="o-point"
                        v-model="form.parcelPoint"
                        type="text"
                        :placeholder="t('checkout.pointHint')"
                        name="parcelPoint"
                        maxlength="200"
                        required
                      />
                      <FieldError id="o-point-err" :msg="fc.error('parcelPoint')" />
                    </div>
                  </div>
                </div>
              </Transition>
              <Transition name="ship">
                <div v-if="method === 'eu'" class="ship-fields">
                  <div class="form checkout__fields">
                    <div class="field">
                      <label for="o-country">{{ t('checkout.country') }}</label>
                      <select id="o-country" v-model="form.country" name="country" required>
                        <option v-for="c in countryNames" :key="c.code" :value="c.code">
                          {{ c.name }}
                        </option>
                      </select>
                      <FieldError id="o-country-err" :msg="fc.error('country')" />
                    </div>
                    <div class="field">
                      <label for="o-zip">{{ t('checkout.postcode') }}</label>
                      <input
                        id="o-zip"
                        v-model="form.postcode"
                        type="text"
                        autocomplete="postal-code"
                        name="postcode"
                        maxlength="20"
                        required
                      />
                      <FieldError id="o-zip-err" :msg="fc.error('postcode')" />
                    </div>
                    <div class="field form__full">
                      <label for="o-addr">{{ t('checkout.address') }}</label>
                      <input
                        id="o-addr"
                        v-model="form.address"
                        type="text"
                        autocomplete="street-address"
                        :placeholder="t('checkout.addressHint')"
                        name="address"
                        maxlength="300"
                        required
                      />
                      <FieldError id="o-addr-err" :msg="fc.error('address')" />
                    </div>
                  </div>
                </div>
              </Transition>
              <p v-if="hasDigital" class="form__note">{{ t('checkout.mixed') }}</p>
            </template>
            <p v-else class="note checkout__note">{{ t('checkout.digitalOnly') }}</p>

            <!-- С онлайн-оплатой шага «Оплата» нет (28.11.2026): способы оплаты покупатель увидит
                 на странице SumUp, здесь с ними ничего не делает. Без неё — как пришлём оплату -->
            <template v-if="!settings?.onlinePayment">
              <h2 class="bq-step">
                <span class="bq-step__num">{{ hasPhysical ? 3 : 2 }}</span> {{ t('checkout.pay') }}
              </h2>
              <div class="pay-box">
                <p class="form__note">{{ t('checkout.payLater') }}</p>
              </div>
            </template>
            <div class="form checkout__extra">
              <div class="field form__full">
                <label for="o-comment">{{ t('checkout.comment') }}</label>
                <textarea
                  id="o-comment"
                  v-model="form.comment"
                  rows="2"
                  maxlength="2000"
                  name="comment"
                />
                <FieldError id="o-comment-err" :msg="fc.error('comment')" />
              </div>
            </div>
            <!-- Ловушка для роботов: людям не видна, заполненная — заказ не заводим -->
            <div class="visually-hidden" aria-hidden="true">
              <label for="o-website">Website</label>
              <input
                id="o-website"
                v-model="form.website"
                type="text"
                tabindex="-1"
                autocomplete="off"
              />
            </div>
            <label class="form__check">
              <input id="o-terms" v-model="form.terms" name="consent" type="checkbox" required />
              <span
                >{{ t('checkout.terms') }}
                <NuxtLink :to="localePath('/terms')" target="_blank">{{
                  t('checkout.termsLink')
                }}</NuxtLink>
                {{ t('checkout.and') }}
                <NuxtLink :to="localePath('/privacy')" target="_blank">{{
                  t('checkout.policy')
                }}</NuxtLink></span
              >
            </label>
            <FieldError id="o-terms-err" :msg="fc.error('consent')" />
            <template v-if="hasDigital">
              <label class="form__check">
                <input
                  id="o-digital"
                  v-model="form.digitalWaiver"
                  name="digitalWaiver"
                  type="checkbox"
                  required
                />
                <span>{{ t('checkout.digitalWaiver') }}</span>
              </label>
              <FieldError id="o-digital-err" :msg="fc.error('digitalWaiver')" />
            </template>
            <label class="form__check">
              <input v-model="form.marketingOptIn" type="checkbox" />
              <span>{{ t('checkout.news') }}</span>
            </label>
          </div>

          <aside class="cart-side" :aria-label="t('checkout.yourOrder')">
            <p class="calc-side__title">{{ t('checkout.yourOrder') }}</p>
            <ul class="cart-lines cart-lines--mini">
              <li v-for="i in lines" :key="i.variantId" class="cart-line">
                <div
                  class="cart-line__img"
                  :class="{ 'is-missing': !i.photo }"
                  :data-ph="i.photo ? undefined : i.slug.slice(0, 24)"
                >
                  <img v-if="i.photo" :src="i.photo" alt="" loading="lazy" />
                </div>
                <div class="cart-line__body">
                  <p class="cart-line__name">
                    {{ i.name }}<template v-if="i.label"> · {{ i.label }}</template>
                  </p>
                </div>
                <div class="cart-line__qty">{{ i.qty }} {{ t('checkout.pcs') }}</div>
                <p class="cart-line__sum">{{ formatPrice(i.qty * i.priceCents) }}</p>
              </li>
            </ul>
            <dl class="cart-sum">
              <div>
                <dt>{{ t('checkout.goods') }}</dt>
                <dd>{{ formatPrice(totals.goodsCents) }}</dd>
              </div>
              <div>
                <dt>{{ t('checkout.deliveryCost') }}</dt>
                <dd v-bump="deliveryText">{{ deliveryText }}</dd>
              </div>
              <div class="cart-sum__total">
                <dt>{{ t('checkout.total') }}</dt>
                <dd><TweenNumber :value="totals.totalCents" :format="formatPrice" /></dd>
              </div>
            </dl>
            <button class="btn btn--red cart-side__go" type="submit" :disabled="sending">
              <template v-if="settings?.onlinePayment">
                {{ sending ? t('checkout.sendingPay') : t('checkout.sendPay') }}
              </template>
              <template v-else>{{ sending ? t('checkout.sending') : t('checkout.send') }}</template>
            </button>
            <p v-if="error && !Object.keys(issues).length" class="form__error" role="alert">
              {{ error }}
            </p>
            <NuxtLink class="link-more" :to="localePath('/cart')">{{
              t('checkout.back')
            }}</NuxtLink>
          </aside>
        </form>
      </div>
    </section>
  </div>
</template>
