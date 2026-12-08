<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import { getHotelQuotes, listHotelSuppliers } from '@/api/hotel'
import type { DailyQuote, HotelItem, HotelQuoteResult, HotelSupplierOption } from '@/api/hotel'
import MoneyText from '@/components/MoneyText.vue'
import { addDays, todayStr, toDateStr, validateStayDates } from '@/utils/date'
import { breakfastText } from '@/utils/dict'

const props = defineProps<{
  modelValue: boolean
  hotel: HotelItem | null
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const loading = ref(false)
const result = ref<HotelQuoteResult | null>(null)
const supplierOptions = ref<HotelSupplierOption[]>([])

const form = ref({
  check_in: '',
  check_out: '',
  supplier_ids: [] as number[],
  room_type_id: '',
  room_type_name: '',
})

/** 把"今天/明天"重置为默认值 */
function resetForm() {
  const today = todayStr()
  form.value = {
    check_in: today,
    check_out: addDays(today, 1),
    supplier_ids: [],
    room_type_id: '',
    room_type_name: '',
  }
}

/** 入住日期：不得早于今天（日历层面直接禁用过去日期） */
function disabledCheckIn(date: Date): boolean {
  return toDateStr(date) < todayStr()
}

/** 离店日期：必须晚于入住日期（未选入住时，至少晚于今天） */
function disabledCheckOut(date: Date): boolean {
  return toDateStr(date) <= (form.value.check_in || todayStr())
}

// 入住日期后移导致离店不再晚于入住时，自动顺延一天，避免表单停留在非法区间
watch(
  () => form.value.check_in,
  (checkIn) => {
    if (checkIn && (!form.value.check_out || form.value.check_out <= checkIn)) {
      form.value.check_out = addDays(checkIn, 1)
    }
  },
)

async function loadSuppliers() {
  if (!props.hotel) return
  try {
    const data = await listHotelSuppliers(props.hotel.id)
    supplierOptions.value = data.list
  } catch {
    supplierOptions.value = []
  }
}

async function search() {
  if (!props.hotel) return
  const dateError = validateStayDates(form.value.check_in, form.value.check_out)
  if (dateError) {
    ElMessage.warning(dateError)
    return
  }

  loading.value = true
  try {
    result.value = await getHotelQuotes(props.hotel.id, {
      check_in: form.value.check_in,
      check_out: form.value.check_out,
      supplier_ids: form.value.supplier_ids.length ? form.value.supplier_ids.join(',') : undefined,
      room_type_id: form.value.room_type_id.trim() || undefined,
      room_type_name: form.value.room_type_name.trim() || undefined,
    })
  } catch {
    result.value = null
  } finally {
    loading.value = false
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return
    resetForm()
    result.value = null
    await loadSuppliers()
    await search()
  },
)

function resetFilters() {
  resetForm()
  search()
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

function spanFor(row: QuoteRow) {
  return spanMap.value.get(row.key)?.rowspan ?? 1
}

const markupText = computed(() => {
  const node = result.value?.suppliers.find((s) => s.markup)
  return node?.markup?.display ?? '—'
})

const errorNodes = computed(() => (result.value?.suppliers ?? []).filter((s) => s.error))

const hasRooms = computed(() => rows.value.length > 0)
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="hotel ? `直连报价 · ${hotel.hotel_name_cn}` : '直连报价'"
    width="94%"
    top="4vh"
    destroy-on-close
    class="quote-dialog"
  >
    <div class="quote">
      <div class="quote__filters">
        <el-date-picker
          v-model="form.check_in"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="入住日期"
          :clearable="false"
          :editable="false"
          :disabled-date="disabledCheckIn"
          style="width: 148px"
        />
        <span class="quote__dash">至</span>
        <el-date-picker
          v-model="form.check_out"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="离店日期"
          :clearable="false"
          :editable="false"
          :disabled-date="disabledCheckOut"
          style="width: 148px"
        />
        <el-select
          v-model="form.supplier_ids"
          multiple
          collapse-tags
          collapse-tags-tooltip
          clearable
          filterable
          placeholder="供应商类型（全部）"
          style="width: 220px"
        >
          <el-option
            v-for="s in supplierOptions"
            :key="s.supplier_id"
            :label="`${s.supplier_name}${s.status === 0 ? '（已停用）' : ''}`"
            :value="s.supplier_id"
          />
        </el-select>
        <el-input
          v-model="form.room_type_id"
          placeholder="母房型 id（精准）"
          clearable
          style="width: 170px"
          @keyup.enter="search"
        />
        <el-input
          v-model="form.room_type_name"
          placeholder="母房型名称（模糊）"
          clearable
          style="width: 170px"
          @keyup.enter="search"
        />
        <el-button type="primary" :loading="loading" @click="search">查询</el-button>
        <el-button @click="resetFilters">重置</el-button>
      </div>

      <div class="quote__meta">
        <el-tag size="small" effect="plain">加价 {{ markupText }}</el-tag>
        <span class="quote__hint">
          加价后售价 = 成本价 × 1.03（四舍五入 2 位）。供应商协议仅返回一个价格，「供应商卖价」与成本价同值，故合并展示。
        </span>
      </div>

      <el-alert
        v-for="node in errorNodes"
        :key="node.supplier_id"
        :title="`${node.supplier_name}：${node.error}`"
        type="warning"
        :closable="false"
        show-icon
        class="quote__alert"
      />

      <el-table
        v-loading="loading"
        :data="rows"
        border
        size="small"
        :max-height="520"
        class="quote__table"
        empty-text="该日期区间没有可售房型"
      >
        <el-table-column label="母房型" width="160" fixed>
          <template #default="{ row }">
            <div class="cell-room">
              <div class="cell-room__name">{{ row.room_type_name || '-' }}</div>
              <div class="cell-room__id">{{ row.room_type_id }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="价格计划" width="230" fixed>
          <template #default="{ row }">
            <div class="cell-plan">
              <div class="cell-plan__name">{{ row.plan.rate_plan_name || '-' }}</div>
              <div class="cell-plan__id">{{ row.plan.rate_plan_id }}</div>
              <el-tooltip
                :content="`酒店 id：${row.supplier_hotel_id}`"
                placement="top"
              >
                <div class="cell-plan__policy">{{ row.plan.cancel_policy_text }}</div>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="供应类型" width="130">
          <template #default="{ row }">
            <div class="cell-supplier">{{ row.supplier_name }}</div>
          </template>
        </el-table-column>

        <el-table-column
          v-for="col in dateColumns"
          :key="col.date"
          :label="`${col.date}（${col.weekday}）`"
          width="118"
          align="center"
        >
          <template #default="{ row }">
            <template v-if="row.days[col.date]">
              <div v-if="row.days[col.date].sold_out" class="cell-day cell-day--out">
                <el-tag size="small" type="danger" effect="plain">无房</el-tag>
              </div>
              <div v-else class="cell-day">
                <div class="cell-day__cost">
                  成本 <MoneyText :value="row.days[col.date].cost_price" />
                </div>
                <div class="cell-day__sale">
                  售价 <MoneyText :value="row.days[col.date].marked_up_price" />
                </div>
                <div class="cell-day__meta">
                  {{ breakfastText(row.plan.breakfast) }} · 房{{ row.days[col.date].room_count }}
                </div>
              </div>
            </template>
            <span v-else class="cell-day__none">—</span>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="!hasRooms && !loading && !errorNodes.length" class="quote__empty">
        <el-empty description="该酒店在当前日期没有可售报价" :image-size="70" />
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.quote__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}

.quote__dash {
  color: var(--el-text-color-secondary);
  margin: 0 2px;
}

.quote__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.quote__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.quote__alert {
  margin-bottom: 8px;
}

.quote__empty {
  margin-top: 8px;
}

.cell-room__name,
.cell-plan__name {
  font-weight: 600;
  line-height: 1.3;
}

.cell-room__id,
.cell-plan__id {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  line-height: 1.3;
}

.cell-plan__policy {
  font-size: 11px;
  color: var(--el-color-warning-dark-2);
  line-height: 1.3;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-supplier {
  font-size: 12px;
}

.cell-day {
  font-size: 12px;
  line-height: 1.35;
}

.cell-day__cost {
  color: var(--el-text-color-secondary);
}

.cell-day__sale {
  color: #1f6fd0;
  font-weight: 600;
}

.cell-day__meta {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.cell-day__none {
  color: var(--el-text-color-placeholder);
}
</style>
