<script setup lang="ts">
import type { Field, Item } from '../core/types'
import { rowTime } from '../core/workspace'

defineProps<{ items: Item[]; fields: Field[]; editable: boolean }>()
defineEmits<{ edit: [item: Item] }>()

function sourceLabel(item: Item) {
  if (item.origin !== 'supplement') return '原始 · ' + (item.recorder ?? '课堂记录仪')
  const batch = item.batchName ? '补录 ' + item.batchName : '补录'
  return batch + ' · ' + (item.recorder ?? '补录记录仪')
}
function arrival(item: Item) {
  return item.origin === 'supplement' && item.arrivedAt ? rowTime(item.arrivedAt) : ''
}
</script>

<template>
  <div v-if="!items.length" class="empty">没有符合条件的记录。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="业务记录">
    <thead><tr><th scope="col">记录名称</th><th scope="col">分组</th>
      <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }} <small v-if="field.unit">{{ field.unit }}</small></th>
      <th scope="col">来源</th><th scope="col">备注</th><th v-if="editable" scope="col">操作</th>
    </tr></thead>
    <tbody><tr v-for="item in items" :key="item.id" :data-origin="item.origin ?? 'base'"><th scope="row">{{ item.name }}</th><td>{{ item.group }}</td>
      <td v-for="field in fields" :key="field.key">{{ item.values[field.key] }}</td>
      <td class="source-cell"><StatusPill v-if="item.origin === 'supplement'" tone="neutral">补录</StatusPill>
        <span>{{ sourceLabel(item) }}</span><small v-if="arrival(item)">到达 {{ arrival(item) }}</small></td>
      <td>{{ item.note || '—' }}</td>
      <td v-if="editable"><AppButton class="small-button" :aria-label="'编辑 ' + item.name" @click="$emit('edit', item)">编辑</AppButton></td>
    </tr></tbody>
  </table></div>
</template>
