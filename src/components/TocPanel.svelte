<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { TocHeading } from '../markdown/render'
  import type { TocMode } from '../stores/workspace.svelte'

  let {
    mode,
    headings,
    activeId = '',
    onJump,
  }: {
    mode: TocMode
    headings: TocHeading[]
    activeId?: string
    onJump: (id: string) => void
  } = $props()

  let minLevel = $derived(headings.length ? Math.min(...headings.map((h) => h.level)) : 1)
</script>

{#if mode === 'docked'}
  <aside class="toc-docked" aria-label={t('toc.title')}>
    <div class="toc-header">{t('toc.title')}</div>
    {#if headings.length}
      <ul class="toc-list">
        {#each headings as h (h.id)}
          <li>
            <button
              class="toc-item"
              class:active={activeId === h.id}
              style:padding-left="{(h.level - minLevel) * 12 + 10}px"
              onclick={() => onJump(h.id)}
              title={h.text}
            >
              {h.text}
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <div class="toc-empty">{t('toc.empty')}</div>
    {/if}
  </aside>
{:else if mode === 'floating'}
  <aside class="toc-floating" aria-label={t('toc.title')}>
    <div class="toc-bars" aria-hidden="true">
      {#each headings.length ? headings.slice(0, 14) : [{ id: '_', level: 1, text: '', line: 0 }] as h (h.id)}
        <span
          class="bar"
          class:active={activeId === h.id}
          style:width="{Math.max(8, 20 - (h.level - minLevel) * 3)}px"
        ></span>
      {/each}
    </div>
    <div class="toc-card">
      <div class="toc-header">{t('toc.title')}</div>
      {#if headings.length}
        <ul class="toc-list">
          {#each headings as h (h.id)}
            <li>
              <button
                class="toc-item"
                class:active={activeId === h.id}
                style:padding-left="{(h.level - minLevel) * 10 + 8}px"
                onclick={() => onJump(h.id)}
                title={h.text}
              >
                {h.text}
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <div class="toc-empty">{t('toc.empty')}</div>
      {/if}
    </div>
  </aside>
{/if}

<style>
  .toc-docked {
    width: 204px;
    flex-shrink: 0;
    border-left: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    padding: 14px 8px;
    overflow-y: auto;
  }

  .toc-header {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--paper-fg-muted);
    padding: 0 8px 8px;
  }

  .toc-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toc-item {
    display: block;
    width: 100%;
    text-align: left;
    border: none;
    border-left: 2px solid transparent;
    border-radius: 0 5px 5px 0;
    padding: 5px 8px;
    background: transparent;
    font-size: 12px;
    color: var(--paper-fg-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
    transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
  }

  .toc-item:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .toc-item.active {
    color: var(--paper-accent);
    border-left-color: var(--paper-accent);
    background: color-mix(in srgb, var(--paper-accent) 8%, transparent);
    font-weight: 600;
  }

  .toc-empty {
    padding: 4px 8px;
    font-size: 12px;
    color: var(--paper-fg-muted);
  }

  /* ── 플로팅 미니멀 목차 ── */
  .toc-floating {
    position: absolute;
    top: 16px;
    right: 12px;
    z-index: 15;
  }

  .toc-bars {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 5px;
    padding: 8px 6px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--paper-bg) 72%, transparent);
    cursor: pointer;
  }

  .toc-bars .bar {
    height: 2.5px;
    border-radius: 2px;
    background: var(--paper-fg-muted);
    opacity: 0.42;
    transition: opacity 140ms ease, background-color 140ms ease;
  }

  .toc-bars .bar.active {
    background: var(--paper-accent);
    opacity: 0.95;
  }

  .toc-card {
    position: absolute;
    top: 0;
    right: 0;
    width: 220px;
    max-height: 360px;
    overflow-y: auto;
    padding: 10px 8px;
    border-radius: 7px;
    background: var(--paper-bg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 10px 28px rgba(15, 25, 45, 0.2);
    opacity: 0;
    pointer-events: none;
    transform: translateX(6px);
    transition: opacity 150ms ease, transform 150ms ease;
  }

  .toc-floating:hover .toc-card,
  .toc-floating:focus-within .toc-card {
    opacity: 1;
    pointer-events: auto;
    transform: translateX(0);
  }
</style>
