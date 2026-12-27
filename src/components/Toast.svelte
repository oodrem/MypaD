<script lang="ts">
  import { toastState } from '../stores/toast.svelte'
</script>

{#if toastState.visible}
  <div class="toast-wrap" role="status" aria-live="polite">
    <div class="toast">{toastState.message}</div>
  </div>
{/if}

<style>
  .toast-wrap {
    position: fixed;
    right: 16px;
    bottom: 34px;
    z-index: 220;
    pointer-events: none;
  }

  .toast {
    padding: 8px 14px;
    border-radius: 7px;
    background: #16223b;
    color: #f1f5fb;
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 10px 26px rgba(8, 14, 28, 0.32);
    font-size: 12px;
    font-weight: 500;
  }
</style>
