<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

type LanInfo = {
  url: string
  wsUrl: string
  token: string
  sessionId: string
  startedAt: number
} | null

const status = ref('正在准备课堂环境…')
const lanInfo = ref<LanInfo>(null)
const networkState = ref<any>(null)

const bootMessage = computed(() => {
  if (lanInfo.value?.url) {
    return `局域网课堂已就绪：${lanInfo.value.url}`
  }
  return status.value
})

onMounted(async () => {
  try {
    networkState.value = await window.desktop?.getNetworkState?.()
    lanInfo.value = await window.desktop?.getLanClassroomInfo?.()
    status.value = '桌面壳已加载，正在打开课堂页面…'
  } catch (error) {
    status.value = '桌面壳已启动，但桌面能力初始化失败。'
  }
})
</script>

<template>
  <main class="shell">
    <section class="card">
      <p class="eyebrow">Keath Classroom Desktop</p>
      <h1>桌面课堂环境已启动</h1>
      <p class="summary">{{ bootMessage }}</p>
      <p class="hint">
        生产环境会直接加载内置 `uniapp` 课堂页面；这里保留一个轻量壳层用于诊断局域网、缓存和更新状态。
      </p>
      <dl class="meta">
        <div>
          <dt>链路状态</dt>
          <dd>{{ networkState?.transportMode || 'cloud-fallback' }}</dd>
        </div>
        <div>
          <dt>弱网策略</dt>
          <dd>{{ networkState?.message || '本地优先，LAN 次之，云端兜底' }}</dd>
        </div>
      </dl>
    </section>
  </main>
</template>
