<script lang="ts">
  import { closeLightbox, lightboxState } from '../stores/lightbox.svelte'

  let zoom = $state(1)

  $effect(() => {
    if (lightboxState?.src) zoom = 1
  })

  function onWheel(e: WheelEvent) {
    e.preventDefault()
    zoom = Math.min(4, Math.max(0.5, zoom + (e.deltaY < 0 ? 0.18 : -0.18)))
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && lightboxState?.src && closeLightbox()} />

{#if lightboxState?.src}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="lb-backdrop"
    onclick={(e) => e.target === e.currentTarget && closeLightbox()}
    onwheel={onWheel}
  >
    <div class="lb-toolbar">
      <button onclick={() => (zoom = Math.max(0.5, zoom - 0.25))}>−</button>
      <span>{Math.round(zoom * 100)}%</span>
      <button onclick={() => (zoom = Math.min(4, zoom + 0.25))}>+</button>
      <button onclick={() => (zoom = 1)}>1:1</button>
      <button class="close" onclick={closeLightbox}>×</button>
    </div>
    <img
      class="lb-img"
      src={lightboxState.src}
      alt={lightboxState.alt}
      style:transform="scale({zoom})"
    />
    {#if lightboxState.alt}
      <div class="lb-caption">{lightboxState.alt}</div>
    {/if}
  </div>
{/if}

<style>
  .lb-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(12, 18, 32, 0.82);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
    padding: 36px;
  }

  .lb-toolbar {
    position: fixed;
    top: 16px;
    right: 18px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border-radius: 7px;
    background: rgba(20, 30, 52, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #f0f4fa;
    font-size: 12px;
  }

  .lb-toolbar button {
    border: none;
    border-radius: 4px;
    padding: 3px 8px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .lb-toolbar button:hover {
    background: rgba(255, 255, 255, 0.14);
  }

  .lb-toolbar button.close:hover {
    background: #d84343;
  }

  .lb-toolbar span {
    font-family: var(--font-mono);
    min-width: 42px;
    text-align: center;
  }

  .lb-img {
    max-width: 90vw;
    max-height: 82vh;
    border-radius: 6px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
    transition: transform 120ms ease-out;
  }

  .lb-caption {
    position: fixed;
    bottom: 18px;
    padding: 6px 14px;
    border-radius: 6px;
    background: rgba(20, 30, 52, 0.85);
    color: #e4ebf5;
    font-size: 12px;
  }
</style>
