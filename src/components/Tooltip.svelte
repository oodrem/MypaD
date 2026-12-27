<script lang="ts">
  import { tooltipState } from '../stores/tooltip.svelte'

  let tipWidth = $state(120)
  let clampedLeft = $derived.by(() => {
    if (!tooltipState.visible) return tooltipState.x
    const half = (tipWidth || 120) / 2
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1000
    return Math.min(vw - half - 8, Math.max(half + 8, tooltipState.x))
  })
</script>

{#if tooltipState.visible}
  <div
    class="floating-tip"
    class:top={tooltipState.placement === 'top'}
    bind:offsetWidth={tipWidth}
    style:left="{clampedLeft}px"
    style:top="{tooltipState.y}px"
    role="tooltip"
  >
    <span class="tip-label">{tooltipState.label}</span>
    {#if tooltipState.shortcut}
      <kbd class="tip-kbd">{tooltipState.shortcut}</kbd>
    {/if}
  </div>
{/if}

<style>
  .floating-tip {
    position: fixed;
    transform: translateX(-50%);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: calc(100vw - 16px);
    padding: 5px 9px;
    border-radius: 6px;
    background: #10192b;
    color: #f3f6fc;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 8px 22px rgba(8, 14, 28, 0.34);
    font-size: 11.5px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
    z-index: 999;
    animation: tipIn 110ms ease-out;
  }

  .floating-tip.top {
    transform: translate(-50%, -100%);
    animation: tipInTop 110ms ease-out;
  }

  .tip-kbd {
    font-family: var(--font-mono);
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.12);
    color: #c9d6ec;
    flex-shrink: 0;
  }

  @keyframes tipIn {
    from {
      opacity: 0;
      transform: translate(-50%, -3px);
    }
    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  @keyframes tipInTop {
    from {
      opacity: 0;
      transform: translate(-50%, calc(-100% + 3px));
    }
    to {
      opacity: 1;
      transform: translate(-50%, -100%);
    }
  }
</style>
