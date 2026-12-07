<script setup lang="ts">
import { computed, ref } from 'vue'
import { useWorkspace, workspace } from '../store'
import type { SupplementReadingInput } from '../core/types'
import { rowTime } from '../core/workspace'
import FieldInput from './FieldInput.vue'

const app = useWorkspace()
const open = ref(false)
const error = ref('')
const name = ref('')
const recorder = ref('二号记录仪')
const arrivedAt = ref(toLocal(new Date()))
const note = ref('')
const rows = ref<SupplementReadingInput[]>([])

function toLocal(date: Date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
function start() {
  name.value = '补录批次 ' + (app.state.batches.length + 1)
  recorder.value = '二号记录仪'
  arrivedAt.value = toLocal(new Date())
  note.value = ''
  rows.value = [{ name: '', minute: '', temperature: '', note: '' }]
  error.value = ''
  open.value = true
}
function add() { rows.value.push({ name: '', minute: '', temperature: '', note: '' }) }
function removeRow(index: number) { rows.value.splice(index, 1); if (!rows.value.length) add() }
const readable = computed(() => rows.value.filter(row => String(row.minute).trim() !== '' && String(row.temperature).trim() !== ''))
function submit() {
  error.value = workspace.mergeSupplement({
    name: name.value,
    recorder: recorder.value,
    arrivedAt: arrivedAt.value,
    note: note.value,
    readings: readable.value,
  })
  if (!error.value) open.value = false
}
</script>

<template>
  <section class="panel supplement-panel" data-testid="supplement-merge">
    <div class="actions basis-head">
      <h2>补录并入</h2>
      <AppButton v-if="!open" primary :disabled="app.state.role !== 'operator'" @click="start">录入补录批次</AppButton>
    </div>
    <p class="muted">同一分钟的补录读数会按到达时间来更正该分钟的读数；并入时保留补录原值，重复并入同一批次不会新增读数。</p>
    <div v-if="open" class="supplement-form">
      <div class="form-grid compact">
        <label class="field"><span>批次名称</span><input v-model="name" data-testid="supplement-name" /></label>
        <label class="field"><span>补录记录仪</span><input v-model="recorder" data-testid="supplement-recorder" /></label>
        <label class="field"><span>到达时间</span><input v-model="arrivedAt" type="datetime-local" data-testid="supplement-arrived" /></label>
        <label class="field"><span>批次备注</span><input v-model="note" /></label>
      </div>
      <div class="supplement-readings">
        <div v-for="(row, index) in rows" :key="index" class="supplement-row">
          <label class="field"><span>读数名称</span><input v-model="row.name" placeholder="可留空自动命名" /></label>
          <FieldInput :field="{ key: 'minute', label: '经过时间', type: 'number', unit: 'min', min: 0, max: 1440, step: 0.1 }"
            :value="row.minute" @change="row.minute = $event" />
          <FieldInput :field="{ key: 'temperature', label: '模拟温度', type: 'number', unit: '°C', min: 0, max: 400, step: 0.1 }"
            :value="row.temperature" @change="row.temperature = $event" />
          <label class="field"><span>记录仪（可选）</span><input v-model="row.recorder" :placeholder="recorder" /></label>
          <label class="field"><span>备注</span><input v-model="row.note" /></label>
          <AppButton class="small-button" :disabled="rows.length === 1" @click="removeRow(index)">移除</AppButton>
        </div>
      </div>
      <div class="actions action-row">
        <AppButton @click="add">再加一条</AppButton>
        <AppButton primary @click="submit">并入补录</AppButton>
        <AppButton @click="open = false">取消</AppButton>
        <small>{{ readable.length }} 条有效读数</small>
      </div>
      <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    </div>
    <ul v-if="app.state.batches.length" class="batch-list">
      <li v-for="batch in app.state.batches" :key="batch.id" data-testid="batch-row">
        <strong>{{ batch.name }}</strong>
        <span>{{ batch.readings.length }} 条 · {{ batch.recorder }} · 到达 {{ rowTime(batch.arrivedAt) }}</span>
      </li>
    </ul>
    <p v-else class="muted">还没有并入任何补录批次。</p>
  </section>
</template>
