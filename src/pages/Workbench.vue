<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { resolveReadings } from '../core/readings'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const lastRun = app.state.runs[0]
const scenarioIndex = ref(Math.max(0, scenarios.findIndex(item => item.name === lastRun?.scenario)))
const values = ref({ ...(lastRun?.parameters ?? scenarios[scenarioIndex.value].values) })
const excluded = ref<string[]>([])
const error = ref('')
const run = computed(() => app.state.runs[0])
const selectedItems = computed(() => app.state.items.filter(item => !excluded.value.includes(item.id)))
const preview = computed(() => resolveReadings(selectedItems.value))
const supplements = computed(() => app.state.items.filter(item => item.origin === 'supplement'))
const stale = computed(() => {
  if (!run.value?.inputIds) return false
  return app.state.items.some(item => item.origin === 'supplement' && !run.value!.inputIds!.includes(item.id))
})
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selectedItems.value.map(item => item.id))
}
function rerun() {
  if (run.value) {
    scenarioIndex.value = Math.max(0, scenarios.findIndex(item => item.name === run.value!.scenario))
    values.value = { ...run.value.parameters }
  }
  submit()
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，生成可以复核的结果。后到补录会作为同一分钟的更正。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist"><legend>输入记录</legend>
          <label v-for="item in app.state.items" :key="item.id"><input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
            <StatusPill v-if="item.origin === 'supplement'" tone="neutral">补录</StatusPill>{{ item.name }}</label>
        </fieldset>
        <div class="actions"><AppButton primary type="submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p class="muted selection-note" data-testid="selection-summary">
          已选 {{ selectedItems.length }} 条读数，按分钟采用 {{ preview.effective }} 条<template v-if="preview.corrections.length">，含 {{ preview.corrections.length }} 处后到更正</template>。
        </p>
        <p v-if="supplements.length" class="muted" data-testid="supplement-count">已并入 {{ app.state.batches.length }} 个补录批次，共 {{ supplements.length }} 条补录读数。</p>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <div>
        <p v-if="stale" class="feedback stale-note" data-testid="stale-basis" role="alert">
          签发或最近一次演算后又有补录并入。当前结论仍保留原依据；<button class="inline-link" type="button" @click="rerun">重新演算</button>即可形成补录后的冷却阶段结论。
        </p>
        <ResultPanel v-if="run" :result="run.result" />
        <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
      </div>
    </div>
  </main>
</template>
