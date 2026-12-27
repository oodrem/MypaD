<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity'
  import { t } from '../i18n/index.svelte'
  import type { FolderEntry } from '../platform'
  import { tip } from '../stores/tooltip.svelte'

  export type FolderSidebarMode = 'hidden' | 'docked' | 'floating'

  let {
    mode,
    folderName,
    entries,
    activePath = null,
    onOpenFile,
    onRefresh,
    onHide,
    onCloseFolder,
    onChangeFolder,
  }: {
    mode: Exclude<FolderSidebarMode, 'hidden'>
    folderName: string
    entries: FolderEntry[]
    activePath?: string | null
    onOpenFile: (path: string) => void
    onRefresh: () => void | Promise<void>
    onHide: () => void
    onCloseFolder: () => void
    onChangeFolder: () => void
  } = $props()

  let filter = $state('')
  let refreshing = $state(false)
  let collapsed = new SvelteSet<string>()

  async function handleRefreshClick() {
    if (refreshing) return
    refreshing = true
    try {
      await onRefresh()
    } finally {
      setTimeout(() => (refreshing = false), 260)
    }
  }

  function toggleDir(path: string) {
    if (collapsed.has(path)) collapsed.delete(path)
    else collapsed.add(path)
  }

  function filterTree(items: FolderEntry[], q: string): FolderEntry[] {
    if (!q) return items
    const out: FolderEntry[] = []
    for (const item of items) {
      if (item.isDir) {
        const sub = filterTree(item.children, q)
        if (sub.length) out.push({ ...item, children: sub })
      } else if (item.name.toLowerCase().includes(q)) {
        out.push(item)
      }
    }
    return out
  }

  let visibleEntries = $derived(filterTree(entries, filter.trim().toLowerCase()))
</script>

{#snippet renderNodes(list: FolderEntry[], depth: number)}
  {#each list as item (item.path)}
    {#if item.isDir}
      {@const isClosed = collapsed.has(item.path) && !filter.trim()}
      <button
        class="tree-row dir"
        style:padding-left="{depth * 12 + 8}px"
        onclick={() => toggleDir(item.path)}
      >
        <span class="chev">{isClosed ? '▸' : '▾'}</span>
        <span class="label">{item.name}</span>
      </button>
      {#if !isClosed}
        {@render renderNodes(item.children, depth + 1)}
      {/if}
    {:else}
      <button
        class="tree-row file"
        class:active={activePath?.toLowerCase() === item.path.toLowerCase()}
        style:padding-left="{depth * 12 + 20}px"
        title={item.path}
        onclick={() => onOpenFile(item.path)}
      >
        <span class="label">{item.name}</span>
      </button>
    {/if}
  {/each}
{/snippet}

{#snippet sidebarContent()}
  <header class="side-head">
    <span class="folder-title" title={folderName}>{folderName}</span>
    <div class="head-btns">
      <button
        class="sbtn"
        class:spinning={refreshing}
        aria-label={t('folder.refresh')}
        use:tip={t('folder.refresh')}
        onclick={handleRefreshClick}
      >
        <svg viewBox="0 0 16 16" width="13" height="13">
          <path d="M13.2 8a5.2 5.2 0 1 1-1.4-3.5M13.2 2.8v2.6h-2.6" />
        </svg>
      </button>
      <button
        class="sbtn"
        aria-label={t('folder.change')}
        use:tip={t('folder.change')}
        onclick={onChangeFolder}
      >
        <svg viewBox="0 0 16 16" width="13" height="13">
          <path d="M2 4.2a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
        </svg>
      </button>
      <button
        class="sbtn"
        aria-label={t('folder.hide')}
        use:tip={t('folder.hide')}
        onclick={onHide}
      >
        <svg viewBox="0 0 16 16" width="13" height="13">
          <path d="M10.5 3.5 6 8l4.5 4.5M3.5 3.5v9" />
        </svg>
      </button>
      <button
        class="sbtn close"
        aria-label={t('folder.closeFolder')}
        use:tip={t('folder.closeFolder')}
        onclick={onCloseFolder}
      >
        <svg viewBox="0 0 12 12" width="10" height="10"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg>
      </button>
    </div>
  </header>

  <div class="filter-box">
    <input type="text" bind:value={filter} placeholder={t('folder.filter')} />
  </div>

  <div class="tree-scroll">
    {#if visibleEntries.length}
      {@render renderNodes(visibleEntries, 0)}
    {:else}
      <div class="empty">{t('folder.empty')}</div>
    {/if}
  </div>
{/snippet}

{#if mode === 'docked'}
  <aside class="folder-sidebar" aria-label={t('folder.title')}>
    {@render sidebarContent()}
  </aside>
{:else}
  <aside class="folder-floating" aria-label={t('folder.title')}>
    <div class="float-handle" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="13" height="13">
        <path d="M2 4.2a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
      </svg>
      <span class="bar"></span>
      <span class="bar short"></span>
    </div>
    <div class="float-card">
      {@render sidebarContent()}
    </div>
  </aside>
{/if}

<style>
  .folder-sidebar {
    width: 224px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: var(--paper-subtle);
    border-right: 1px solid var(--paper-border);
    color: var(--paper-fg);
    min-height: 0;
  }

  /* ── 플로팅 미니멀 모드 (목차 플로팅과 대칭) ── */
  .folder-floating {
    position: absolute;
    top: 16px;
    left: 10px;
    z-index: 25;
  }

  .float-handle {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 6px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--paper-subtle) 82%, transparent);
    border: 1px solid color-mix(in srgb, var(--paper-border) 75%, transparent);
    color: var(--paper-fg-muted);
    cursor: pointer;
    box-shadow: 0 2px 8px var(--paper-shadow);
  }

  .float-handle svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .float-handle .bar {
    width: 12px;
    height: 2px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.45;
  }

  .float-handle .bar.short {
    width: 8px;
  }

  .float-card {
    position: absolute;
    top: 0;
    left: 0;
    width: 236px;
    max-height: min(460px, calc(100vh - 140px));
    display: flex;
    flex-direction: column;
    border-radius: 7px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 32px rgba(15, 25, 45, 0.22);
    overflow: hidden;
    opacity: 0;
    pointer-events: none;
    transform: translateX(-6px);
    transition: opacity 150ms ease, transform 150ms ease;
  }

  .folder-floating:hover .float-card,
  .folder-floating:focus-within .float-card {
    opacity: 1;
    pointer-events: auto;
    transform: translateX(0);
  }

  .side-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 8px 8px 6px 11px;
    border-bottom: 1px solid var(--paper-border);
    background: var(--paper-subtle);
  }

  .folder-title {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--paper-fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .head-btns {
    display: inline-flex;
    gap: 2px;
    flex-shrink: 0;
  }

  .sbtn {
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .sbtn svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .sbtn:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .sbtn.close:hover {
    color: #cf222e;
  }

  .sbtn.spinning svg {
    animation: folderSpin 360ms linear infinite;
  }

  @keyframes folderSpin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  .filter-box {
    padding: 6px 8px;
  }

  .filter-box input {
    width: 100%;
    padding: 4px 8px;
    border-radius: 5px;
    border: 1px solid var(--paper-border);
    background: var(--paper-bg);
    color: var(--paper-fg);
    font: inherit;
    font-size: 11.5px;
    outline: none;
  }

  .filter-box input:focus {
    border-color: var(--legal-rule-blue);
  }

  .tree-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 2px 4px 12px;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .tree-row {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 100%;
    padding: 4px 8px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 12px;
    cursor: pointer;
    text-align: left;
  }

  .tree-row:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .tree-row.dir {
    font-weight: 600;
    color: var(--paper-fg);
  }

  .tree-row.file.active {
    background: color-mix(in srgb, var(--legal-rule-blue) 14%, transparent);
    color: var(--paper-accent);
    font-weight: 600;
  }

  .chev {
    font-size: 10px;
    width: 10px;
    flex-shrink: 0;
  }

  .label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .empty {
    padding: 12px 10px;
    font-size: 11.5px;
    color: var(--paper-fg-muted);
  }
</style>
