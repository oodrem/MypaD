<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import {
    settings,
    toggleCjkFriendlyEmphasis,
    toggleSingleEnterLineBreak,
  } from '../stores/settings.svelte'
  import { tip } from '../stores/tooltip.svelte'
  import { currentContext } from '../stores/workspace.svelte'

  let cur = $derived(currentContext())
  let stats = $derived.by(() => {
    const text = cur?.doc.text ?? ''
    const chars = text.length
    const lines = text ? text.split('\n').length : 0
    const mins = Math.max(1, Math.round(chars / 450))
    return { chars, lines, mins }
  })
</script>

<footer class="status-bar">
  {#if cur}
    <span class="item">{cur.doc.encoding.toUpperCase()}{cur.doc.bom ? ' BOM' : ''}</span>
    <span class="dot">·</span>
    <span class="item">{cur.doc.eol === '\r\n' ? 'CRLF' : 'LF'}</span>
    <span class="dot">·</span>
    <span class="item">{t('status.chars', { n: stats.chars.toLocaleString() })}</span>
    <span class="dot secondary">·</span>
    <span class="item secondary">{t('status.lines', { n: stats.lines.toLocaleString() })}</span>
    <span class="dot secondary">·</span>
    <span class="item secondary">{t('status.readMin', { n: stats.mins })}</span>
  {/if}
  <span class="spacer"></span>
  <button
    class="pill-btn"
    class:active={settings.singleEnterLineBreak}
    use:tip={t('settings.singleEnterBreakDesc')}
    onclick={toggleSingleEnterLineBreak}
  >
    {t('settings.singleEnterBreak')}
  </button>
  <button
    class="pill-btn"
    class:active={settings.cjkFriendlyEmphasis}
    use:tip={t('settings.cjkEmphasisDesc')}
    onclick={toggleCjkFriendlyEmphasis}
  >
    {t('settings.cjkEmphasis')}
  </button>
</footer>

<style>
  .status-bar {
    height: 24px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--paper-fg-muted);
    background: var(--paper-subtle);
    border-top: 1px solid var(--paper-border);
    flex-shrink: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .item,
  .dot {
    white-space: nowrap;
    flex-shrink: 0;
  }

  .dot {
    opacity: 0.4;
  }

  .spacer {
    flex: 1;
    min-width: 8px;
  }

  .pill-btn {
    border: none;
    border-radius: 4px;
    padding: 1px 6px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 10.5px;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    opacity: 0.65;
    transition: background-color 120ms ease, opacity 120ms ease, color 120ms ease;
  }

  .pill-btn:hover {
    background: var(--paper-hover);
    opacity: 1;
  }

  .pill-btn.active {
    color: var(--paper-accent);
    opacity: 0.92;
  }

  @media (max-width: 480px) {
    .secondary {
      display: none;
    }
  }
</style>
