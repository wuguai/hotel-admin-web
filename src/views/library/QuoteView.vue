<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

import { getHotelDetail, getHotelQuotes } from '@/api/hotel'
import type { DailyQuote, HotelQuoteResult } from '@/api/hotel'
import MoneyText from '@/components/MoneyText.vue'
import PageHeader from '@/components/PageHeader.vue'
import { addDays, todayStr, toDateStr, validateStayDates } from '@/utils/date'
import { breakfastText } from '@/utils/dict'

const route = useRoute()
const router = useRouter()

const hotelId = Number(route.params.hotelId)
const hotelName = ref('')
const loading = ref(false)
const result = ref<HotelQuoteResult | null>(null)

const form = reactive({
  check_in: todayStr(),
  check_out: addDays(todayStr(), 1),
  room_type_id: '',
})

/** 入住日期：不得早于今天 */
function disabledCheckIn(date: Date): boolean {
  return toDateStr(date) < todayStr()
}

/** 离店日期：必须晚于入住日期 */
function disabledCheckOut(date: Date): boolean {
  return toDateStr(date) <= (form.check_in || todayStr())
}

async function loadHotel() {
  try {
    const data = await getHotelDetail(hotelId)
    hotelName.value = data.hotel.hotel_name_cn
  } catch {
    // 拦截器已提示；标题降级为占位，不阻断报价查询
    hotelName.value = ''
  }
}

async function search() {
  const dateError = validateStayDates(form.check_in, form.check_out)
  if (dateError) {
    ElMessage.warning(dateError)
    return
  }

  loading.value = true
  try {
    result.value = await getHotelQuotes(hotelId, {
      check_in: form.check_in,
      check_out: form.check_out,
      room_type_id: form.room_type_id.trim() || undefined,
    })
  } catch {
    result.value = null
  } finally {
    loading.value = false
  }
}

/** 表格行：供应商 × 房型 × 价格计划 */
interface QuoteRow {
  key: string
  supplier_id: number
  supplier_name: string
  supplier_hotel_id: string
  room_type_id: string
  room_type_name: string | null
  plan: HotelQuoteResult['suppliers'][number]['rooms'][number]['rate_plans'][number]
  days: Record<string, DailyQuote>
}

const rows = computed<QuoteRow[]>(() => {
  const out: QuoteRow[] = []
  for (const supplier of result.value?.suppliers ?? []) {
    for (const room of supplier.rooms) {
      for (const plan of room.rate_plans) {
        out.push({
          key: `${supplier.supplier_id}-${room.room_type_id}-${plan.rate_plan_id}`,
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          supplier_hotel_id: supplier.supplier_hotel_id,
          room_type_id: room.room_type_id,
          room_type_name: room.room_type_name,
          plan,
          days: Object.fromEntries(plan.daily_prices.map((d) => [d.date, d])),
        })
      }
    }
  }
  return out
})

/** 日期列从实际返回的逐日价推导，避免前后端日期口径不一致 */
const dateColumns = computed(() => {
  const first = result.value?.suppliers.find((s) => s.rooms.length)?.rooms[0]?.rate_plans[0]
  if (!first) return []
  return first.daily_prices.map((d) => ({ date: d.date, weekday: d.weekday }))
})

/** 可报价房型数：供应商 × 房型（同一房型多价格计划只算 1 个） */
const roomTypeCount = computed(() => {
  const set = new Set<string>()
  for (const row of rows.value) set.add(`${row.supplier_id}::${row.room_type_id}`)
  return set.size
})

/** 同一供应商的同一房型纵向合并，避免每行重复房型名 */
const spanMap = computed(() => {
  const map = new Map<string, { rowspan: number; first: boolean }>()
  let i = 0
  while (i < rows.value.length) {
    const head = rows.value[i]
    let j = i
    while (
      j + 1 < rows.value.length &&
      rows.value[j + 1].supplier_id === head.supplier_id &&
      rows.value[j + 1].room_type_id === head.room_type_id
    ) {
      j += 1
    }
    const count = j - i + 1
    map.set(head.key, { rowspan: count, first: true })
    for (let k = i + 1; k <= j; k += 1) {
      map.set(rows.value[k].key, { rowspan: 0, first: false })
    }
    i = j + 1
  }
  return map
})

/** 仅「母房型」列按供应商 + 房型纵向合并，价格计划逐行展示 */
function spanMethod({
  row,
  columnIndex,
}: {
  row: QuoteRow
  columnIndex: number
}): { rowspan: number; colspan: number } {
  if (columnIndex !== 0) return { rowspan: 1, colspan: 1 }
  const span = spanMap.value.get(row.key)
  if (!span) return { rowspan: 1, colspan: 1 }
  return span.first
    ? { rowspan: span.rowspan, colspan: 1 }
    : { rowspan: 0, colspan: 0 }
}

const errorNodes = computed(() => (result.value?.suppliers ?? []).filter((s) => s.error))
const hasRows = computed(() => rows.value.length > 0)

function goBack() {
  router.push({ name: 'library' })
}

onMounted(async () => {
  if (!Number.isInteger(hotelId) || hotelId <= 0) {
    ElMessage.error('母酒店 id 不合法')
    goBack()
    return
  }
  await loadHotel()
  await search()
})
</script>

<template>
  <div class="page quote-page">
    <el-button class="quote-page__back" plain @click="goBack">返回</el-button>

    <PageHeader title="直连报价" :subtitle="`母酒店：${hotelName || '—'}`" />

    <section class="page-card quote-filter">
      <div class="card-head">
        <h3 class="card-head__title">筛选报价</h3>
        <span class="card-head__hint">默认今天入住、明天离店</span>
      </div>

      <div class="quote-filter__form">
        <div class="field">
          <label class="field__label" for="check-in">入住日期</label>
          <el-date-picker
            id="check-in"
            v-model="form.check_in"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="入住日期"
            :clearable="false"
            :editable="false"
            :disabled-date="disabledCheckIn"
            style="width: 200px"
          />
        </div>

        <div class="field">
          <label class="field__label" for="check-out">离店日期</label>
          <el-date-picker
            id="check-out"
            v-model="form.check_out"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="离店日期"
            :clearable="false"
            :editable="false"
            :disabled-date="disabledCheckOut"
            style="width: 200px"
          />
        </div>

        <div class="field">
          <label class="field__label" for="room-type-id">母房型 ID</label>
          <el-input
            id="room-type-id"
            v-model="form.room_type_id"
            placeholder="精准输入母房型 ID"
            clearable
            style="width: 300px"
            @keyup.enter="search"
          />
        </div>

        <el-button type="primary" class="quote-filter__submit" :loading="loading" @click="search">
          查询
        </el-button>
      </div>
    </section>

    <section class="page-card quote-list">
      <div class="card-head">
        <h3 class="card-head__title">报价列表</h3>
        <span v-if="hasRows" class="card-head__hint">
          共 {{ roomTypeCount }} 个可报价房型，{{ dateColumns.length }} 个入住日期
        </span>
      </div>

      <el-alert
        v-for="node in errorNodes"
        :key="node.supplier_id"
        :title="`${node.supplier_name}：${node.error}`"
        type="warning"
        :closable="false"
        show-icon
        class="quote-alert"
      />

      <el-table
        v-loading="loading"
        :data="rows"
        border
        size="small"
        :max-height="560"
        :span-method="spanMethod"
        empty-text="该日期区间没有可售房型"
      >
        <el-table-column label="母房型" width="210">
          <template #default="{ row }">
            <div class="cell-room">
              <div class="cell-room__id">{{ row.room_type_id }}</div>
              <div class="cell-room__name">{{ row.room_type_name || '—' }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="价格计划" width="330">
          <template #default="{ row }">
            <div class="cell-plan">
              <div class="cell-plan__line">
                <span class="cell-plan__label">计划 ID：</span>{{ row.plan.rate_plan_id }}
              </div>
              <div class="cell-plan__line">
                <span class="cell-plan__label">计划名称：</span>{{ row.plan.rate_plan_name || '—' }}
              </div>
              <div class="cell-plan__line">
                <span class="cell-plan__label">供应商酒店 ID：</span>{{ row.supplier_hotel_id }}
              </div>
              <div class="cell-plan__line cell-plan__line--policy">
                <span class="cell-plan__label">取消政策：</span>
                {{ row.plan.cancel_policy_text || '—' }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="供应类型" width="150">
          <template #default="{ row }">
            <span class="cell-supplier">{{ row.supplier_name }}</span>
          </template>
        </el-table-column>

        <el-table-column
          v-for="col in dateColumns"
          :key="col.date"
          :label="`${col.date}（${col.weekday}）`"
          min-width="200"
        >
          <template #default="{ row }">
            <template v-if="row.days[col.date]">
              <div v-if="row.days[col.date].sold_out" class="cell-day cell-day--out">
                <el-tag size="small" type="danger" effect="plain">无房</el-tag>
              </div>
              <div v-else class="cell-day">
                <div class="cell-day__line">
                  <span class="cell-day__label">成本</span>
                  <span class="cell-day__amount">¥<MoneyText :value="row.days[col.date].cost_price" /></span>
                </div>
                <div class="cell-day__line">
                  <span class="cell-day__label">供应商卖价</span>
                  <span class="cell-day__amount">
                    ¥<MoneyText :value="row.days[col.date].supplier_price" />
                  </span>
                </div>
                <div class="cell-day__line">
                  <span class="cell-day__label">早餐：</span>{{ breakfastText(row.plan.breakfast) }}
                </div>
                <div class="cell-day__line">
                  <span class="cell-day__label">房量：</span>{{ row.days[col.date].room_count }}
                </div>
              </div>
            </template>
            <span v-else class="cell-day__none">—</span>
          </template>
        </el-table-column>
      </el-table>

    </section>
  </div>
</template>

<style scoped>
.quote-page__back {
  margin-bottom: 12px;
}

.card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.card-head__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.card-head__hint {
  font-size: 12px;
  color: var(--adm-text-sub);
}

.quote-filter {
  margin-bottom: 16px;
}

.quote-filter__form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 20px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  font-size: 12px;
  color: var(--adm-text-sub);
}

.quote-filter__submit {
  margin-bottom: 1px;
}

.quote-alert {
  margin-bottom: 10px;
}

.cell-room__id {
  font-weight: 500;
  line-height: 1.4;
}

.cell-room__name {
  font-size: 12px;
  color: var(--adm-text-sub);
  line-height: 1.4;
}

.cell-plan__line {
  font-size: 12px;
  line-height: 1.6;
}

.cell-plan__label {
  color: var(--adm-text-sub);
}

.cell-plan__line--policy {
  color: var(--el-color-warning-dark-2);
}

.cell-supplier {
  font-size: 12px;
}

.cell-day__line {
  font-size: 12px;
  line-height: 1.6;
}

.cell-day__label {
  color: var(--adm-text-sub);
  margin-right: 6px;
}

.cell-day__amount {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.cell-day--out {
  text-align: center;
}

.cell-day__none {
  color: var(--el-text-color-placeholder);
}
</style>
