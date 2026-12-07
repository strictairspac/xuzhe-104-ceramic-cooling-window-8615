<script setup lang="ts">
import { computed } from 'vue'
import { readingLabel } from '../core/readings'
import type { ReadingBasis } from '../core/types'
import { numberLabel } from '../core/workspace'

const props = defineProps<{ basis: ReadingBasis; title?: string }>()
const corrections = computed(() => props.basis.corrections)
const supplementReadings = computed(() => props.basis.readings.filter(reading => reading.origin === 'supplement'))
</script>

<template>
  <section class="panel basis-panel" data-testid="basis-panel">
    <div class="actions basis-head">
      <h2>{{ title ?? '采用读数依据' }}</h2>
      <StatusPill :tone="corrections.length ? 'warn' : 'good'">
        {{ corrections.length ? corrections.length + ' 处后到更正' : '无后到更正' }}
      </StatusPill>
    </div>
    <p class="basis-summary">
      选中 {{ basis.raw }} 条读数，按分钟采用 {{ basis.effective }} 条。后到补录与已有读数落在同一分钟时，以到达时间较晚的读数作为该分钟的更正；补录原值仍保留在读数记录中。
    </p>
    <table v-if="corrections.length" class="basis-table" data-testid="corrections">
      <thead><tr><th scope="col">分钟</th><th scope="col">采用的读数</th><th scope="col">保留的读数</th></tr></thead>
      <tbody>
        <tr v-for="row in corrections" :key="row.minute" data-testid="correction-row">
          <th scope="row">{{ numberLabel(row.minute) }} min</th>
          <td class="used">{{ readingLabel(row.used) }}<small v-if="row.used.batchName">{{ row.used.batchName }}</small></td>
          <td class="kept">{{ row.replaced.map(readingLabel).join('；') }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted">同一分钟没有不同温度的后到读数。</p>
    <div class="basis-supplements">
      <h3>采用的补录读数</h3>
      <p v-if="!supplementReadings.length" class="muted">本次没有采用补录读数。</p>
      <ul v-else>
        <li v-for="reading in supplementReadings" :key="reading.itemId">
          <span>{{ numberLabel(reading.minute) }} min · {{ numberLabel(reading.temperature) }} °C</span>
          <small>{{ readingLabel(reading) }}</small>
        </li>
      </ul>
    </div>
  </section>
</template>
