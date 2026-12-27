<script lang="ts">
  import { tabDrag } from '../stores/tabDrag.svelte'
</script>

{#if tabDrag.active}
  <div
    class="drag-ghost"
    style:left="{tabDrag.x + 12}px"
    style:top="{tabDrag.y + 12}px"
    aria-hidden="true"
  >
    <span class="ghost-dot"></span>
    <span class="ghost-title">{tabDrag.title}</span>
  </div>
{/if}

<style>
  .drag-ghost {
    position: fixed;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    max-width: 210px;
    padding: 6px 12px;
    border-radius: 6px;
    background: var(--header-bg);
    color: var(--header-fg);
    border: 1px solid var(--legal-rule-blue);
    box-shadow: 0 10px 26px rgba(10, 18, 36, 0.34);
    font-size: 12px;
    font-weight: 600;
    pointer-events: none;
    z-index: 999;
    white-space: nowrap;
  }

  .ghost-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--legal-rule-blue);
    flex-shrink: 0;
  }

  .ghost-title {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
