<script lang="ts">
  import { closeContextMenu, contextMenuState } from '../stores/contextMenu.svelte'

  let menuEl = $state<HTMLDivElement>()

  let pos = $derived.by(() => {
    const w = menuEl?.offsetWidth ?? 190
    const h = menuEl?.offsetHeight ?? 180
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1000
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    return {
      left: Math.max(6, Math.min(vw - w - 6, contextMenuState.x)),
      top: Math.max(6, Math.min(vh - h - 6, contextMenuState.y)),
    }
  })

  function onWindowPointer(e: PointerEvent) {
    if (contextMenuState.open && menuEl && !menuEl.contains(e.target as Node)) {
      closeContextMenu()
    }
  }
</script>

<svelte:window
  onpointerdowncapture={onWindowPointer}
  onkeydown={(e) => e.key === 'Escape' && closeContextMenu()}
/>

{#if contextMenuState.open}
  <div
    class="ctx-menu"
    bind:this={menuEl}
    style:left="{pos.left}px"
    style:top="{pos.top}px"
    role="menu"
  >
    {#each contextMenuState.items as item, idx (idx)}
      {#if item.separator}
        <div class="ctx-sep"></div>
      {/if}
      <button
        class="ctx-item"
        class:danger={item.danger}
        disabled={item.disabled}
        onclick={() => {
          closeContextMenu()
          item.action?.()
        }}
      >
        <span>{item.label}</span>
        {#if item.shortcut}
          <kbd>{item.shortcut}</kbd>
        {/if}
      </button>
    {/each}
  </div>
{/if}

<style>
  .ctx-menu {
    position: fixed;
    min-width: 184px;
    padding: 4px;
    border-radius: 7px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 30px rgba(10, 20, 40, 0.25);
    display: flex;
    flex-direction: column;
    gap: 1px;
    z-index: 150;
  }

  .ctx-sep {
    height: 1px;
    background: var(--paper-border);
    margin: 3px 4px;
  }

  .ctx-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    width: 100%;
    padding: 6px 9px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg);
    font-size: 12px;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;
  }

  .ctx-item:hover:not(:disabled) {
    background: var(--paper-hover);
  }

  .ctx-item.danger:hover:not(:disabled) {
    color: #cf222e;
  }

  .ctx-item:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .ctx-item kbd {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--paper-fg-muted);
  }
</style>
