<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import BasisPanel from '../components/BasisPanel.vue'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const signedBasis = computed(() => signed.value?.basis ?? run.value?.result.basis)
const lateSupplements = computed(() => {
  if (!signed.value) return 0
  const signedTime = Date.parse(signed.value.at)
  const merged = new Map(app.state.batches.map(batch => [batch.id, Date.parse(batch.mergedAt ?? '')]))
  return app.state.items.filter(item =>
    item.origin === 'supplement' && item.batch &&
    (merged.get(item.batch) ?? 0) > signedTime,
  ).length
})
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查输入快照和演算结论，签发并导出交接凭证。签发后到的补录不会改写已签发结论的依据。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入</small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
          <p v-if="signed && lateSupplements" class="muted" data-testid="signed-late-supplements">
            签发后又有 {{ lateSupplements }} 条补录读数到达，未计入本凭证。如需要以补录后的结论复核，请<RouterLink class="app-link" to="/workbench">重新演算</RouterLink>后再签发新凭证。
          </p>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.state.role !== 'reviewer'" @click="error = workspace.sign(run.id, note)">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
      </div>
      <div class="result-stack">
        <BasisPanel v-if="signedBasis" :basis="signedBasis" :title="signed ? '签发时的读数依据' : '本份结论的读数依据'" />
        <ResultPanel :result="run.result" :show-basis="false" />
      </div>
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
