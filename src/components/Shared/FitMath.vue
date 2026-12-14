<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MathTex from './MathTex.vue'

/** Fórmula em destaque que reduz a fonte para caber na largura disponível. */
const props = defineProps<{ tex: string; minScale?: number }>()

const box = ref<HTMLElement>()
let lastWidth = -1
let observer: ResizeObserver | undefined

function fit(force = false) {
  const el = box.value
  if (!el) return
  const width = el.clientWidth
  if (!force && width === lastWidth) return
  lastWidth = width
  el.style.removeProperty('--fit')
  const need = el.scrollWidth
  if (need > width && width > 0) {
    el.style.setProperty('--fit', String(Math.max(props.minScale ?? 0.55, (width / need) * 0.98)))
  }
}

onMounted(() => {
  fit(true)
  observer = new ResizeObserver(() => fit())
  if (box.value) observer.observe(box.value)
  // As fontes do KaTeX podem terminar de carregar depois da primeira medição.
  document.fonts?.ready.then(() => fit(true))
})
onBeforeUnmount(() => observer?.disconnect())
watch(
  () => props.tex,
  () => nextTick(() => fit(true)),
)
</script>

<template>
  <div ref="box" class="overflow-x-auto overflow-y-hidden py-1">
    <MathTex :tex="tex" display />
  </div>
</template>
