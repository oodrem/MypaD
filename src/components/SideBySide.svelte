<script lang="ts">
  import type { TocHeading } from '../markdown/render'
  import type { Platform } from '../platform'
  import { ws, type DocumentModel, type TabModel } from '../stores/workspace.svelte'
  import Preview from './Preview.svelte'

  let {
    doc,
    tab,
    platform,
    isDarkPaper = false,
    focused = true,
    loadRawEditor,
    loadWysiwygEditor,
    onHeadings,
    onActiveHeading,
    jumpRequest,
  }: {
    doc: DocumentModel
    tab: TabModel
    platform: Platform
    isDarkPaper?: boolean
    focused?: boolean
    loadRawEditor: () => Promise<typeof import('./RawEditor.svelte')>
    loadWysiwygEditor: () => Promise<typeof import('./WysiwygEditor.svelte')>
    onHeadings?: (headings: TocHeading[]) => void
    onActiveHeading?: (id: string) => void
    jumpRequest?: { id: string; seq: number } | null
  } = $props()

  let box = $state<HTMLDivElement>()
  let dragging = $state(false)
  const clamp = (v: number) => Math.min(0.82, Math.max(0.18, v))

  // 줄 기반 양방향 스크롤 동기화 신호
  let rawToPreview = $state<{ line: number; seq: number } | null>(null)
  let previewToRaw = $state<{ line: number; seq: number } | null>(null)
  let seqA = 0
  let seqB = 0

  function startDrag(e: PointerEvent) {
    e.preventDefault()
    if (!box) return
    dragging = true
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    const rect = box.getBoundingClientRect()
    const move = (ev: PointerEvent) => {
      ws.sizes.inner = clamp((ev.clientX - rect.left) / rect.width)
    }
    const up = () => {
      dragging = false
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
  }
</script>

<div
  class="sbs"
  bind:this={box}
  style:grid-template-columns="{ws.sizes.inner}fr 1.5px {1 - ws.sizes.inner}fr"
>
  <section class="side raw-side" style:grid-column={ws.sideBySideSwapped ? 3 : 1}>
    {#await loadRawEditor() then mod}
      <mod.default
        {doc}
        {tab}
        {platform}
        {focused}
        syncLine={previewToRaw}
        onScrollLine={(line) => (rawToPreview = { line, seq: ++seqA })}
      />
    {/await}
  </section>

  <!-- 모던 단일 빨간 세로 구분선 -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="red-margin-divider"
    class:dragging
    style:grid-column="2"
    role="separator"
    aria-orientation="vertical"
    aria-label="Resize side-by-side panes"
    onpointerdown={startDrag}
    ondblclick={() => (ws.sizes.inner = 0.5)}
  ></div>

  <section class="side preview-side" style:grid-column={ws.sideBySideSwapped ? 1 : 3}>
    {#if tab.mode === 'edit'}
      {#await loadWysiwygEditor() then mod}
        <mod.default
          {doc}
          {tab}
          {platform}
          {focused}
          compact={true}
          autoRegister={false}
          {jumpRequest}
        />
      {/await}
    {:else}
      <Preview
        {doc}
        {tab}
        {platform}
        {isDarkPaper}
        compact={true}
        syncLine={rawToPreview}
        onScrollLine={(line) => (previewToRaw = { line, seq: ++seqB })}
        {onHeadings}
        {onActiveHeading}
        {jumpRequest}
      />
    {/if}
  </section>
</div>

<style>
  .sbs {
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  .side {
    grid-row: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  /* 모던 단일 빨간 세로선 (1.5px 시각 선 + 10px 투명 드래그 영역) */
  .red-margin-divider {
    grid-row: 1;
    position: relative;
    width: 1.5px;
    background: var(--margin-line);
    cursor: col-resize;
    touch-action: none;
    transition: background-color 140ms ease, box-shadow 140ms ease;
  }

  .red-margin-divider::before {
    content: '';
    position: absolute;
    inset: 0 -5px;
  }

  .red-margin-divider:hover,
  .red-margin-divider.dragging {
    background: var(--margin-line-active);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--margin-line-active) 28%, transparent);
  }
</style>
