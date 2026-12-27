<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { openContextMenu } from '../stores/contextMenu.svelte'
  import { beginTabPointerDrag, shouldSuppressTabClick, tabDrag } from '../stores/tabDrag.svelte'
  import { tip } from '../stores/tooltip.svelte'
  import {
    closeOtherTabs,
    closePane,
    closeTab,
    closeTabsToRight,
    docById,
    isDirty,
    newTab,
    selectTab,
    splitRight,
    type PaneModel,
    type TabModel,
  } from '../stores/workspace.svelte'

  let { pane, focused }: { pane: PaneModel; focused: boolean } = $props()

  let stripDropActive = $derived(
    tabDrag.active && tabDrag.target?.kind === 'strip' && tabDrag.target.paneId === pane.id,
  )

  function isTabDropTarget(idx: number): boolean {
    return (
      tabDrag.active &&
      tabDrag.target?.kind === 'tab' &&
      tabDrag.target.paneId === pane.id &&
      tabDrag.target.index === idx
    )
  }

  function showTabMenu(e: MouseEvent, tab: TabModel) {
    e.preventDefault()
    selectTab(pane.id, tab.key)
    const doc = docById(tab.docId)
    openContextMenu(e.clientX, e.clientY, [
      {
        label: t('tab.splitRight'),
        shortcut: 'Ctrl+\\',
        action: () => splitRight(),
      },
      {
        label: t('tab.copyPath'),
        disabled: !doc?.path,
        action: () => {
          if (doc?.path) void navigator.clipboard?.writeText(doc.path)
        },
      },
      {
        label: t('tab.closeOthers'),
        separator: true,
        disabled: pane.tabs.length <= 1,
        action: () => void closeOtherTabs(pane.id, tab.key),
      },
      {
        label: t('tab.closeRight'),
        disabled: pane.tabs[pane.tabs.length - 1]?.key === tab.key,
        action: () => void closeTabsToRight(pane.id, tab.key),
      },
      {
        label: t('tab.close'),
        shortcut: 'Ctrl+W',
        danger: true,
        action: () => void closeTab(pane.id, tab.key),
      },
    ])
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="pane-tabs"
  class:focused
  class:strip-drop={stripDropActive}
  role="tablist"
  tabindex="-1"
  data-tabstrip-drop=""
  data-pane-id={pane.id}
>
  <div class="tabs-scroll">
    {#each pane.tabs as tab, idx (tab.key)}
      {@const doc = docById(tab.docId)}
      {@const active = tab.key === pane.activeTabKey}
      {#if doc}
        <div
          class="ptab"
          class:active
          class:dragging={tabDrag.active && tabDrag.tabKey === tab.key}
          class:drag-over={isTabDropTarget(idx)}
          role="tab"
          aria-selected={active}
          tabindex={active ? 0 : -1}
          data-tab-drop=""
          data-pane-id={pane.id}
          data-tab-index={idx}
          use:tip={doc.name}
          onpointerdown={(e) => beginTabPointerDrag(e, pane.id, tab.key, doc.name)}
          onclick={() => !shouldSuppressTabClick() && selectTab(pane.id, tab.key)}
          oncontextmenu={(e) => showTabMenu(e, tab)}
          onauxclick={(e) => e.button === 1 && void closeTab(pane.id, tab.key)}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && selectTab(pane.id, tab.key)}
        >
          {#if isDirty(doc)}
            <span class="dirty-dot"></span>
          {/if}
          <span class="title">{doc.name}</span>
          <button
            class="close-x"
            aria-label={t('tab.close')}
            use:tip={t('tab.close')}
            onclick={(e) => {
              e.stopPropagation()
              void closeTab(pane.id, tab.key)
            }}
          >
            ×
          </button>
        </div>
      {/if}
    {/each}
  </div>

  <button
    class="add-btn"
    aria-label={t('tab.new')}
    use:tip={t('tab.new')}
    onclick={() => newTab(pane.id)}
  >
    +
  </button>

  <span class="tabs-spacer"></span>

  <button
    class="pane-close-btn"
    aria-label={t('pane.close')}
    use:tip={t('pane.close')}
    onclick={(e) => {
      e.stopPropagation()
      closePane(pane.id)
    }}
  >
    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
      <path d="M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8" />
    </svg>
  </button>
</div>

<style>
  .pane-tabs {
    height: 30px;
    padding: 0 4px 0 6px;
    display: flex;
    align-items: stretch;
    gap: 4px;
    background: var(--paper-subtle);
    border-bottom: 1px solid var(--paper-border);
    flex-shrink: 0;
    transition: box-shadow 120ms ease;
  }

  .pane-tabs.focused {
    background: color-mix(in srgb, var(--header-bg) 11%, var(--paper-subtle));
  }

  .pane-tabs.strip-drop {
    box-shadow: inset 0 -2px 0 var(--legal-rule-blue);
  }

  .tabs-scroll {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: flex-end;
    gap: 3px;
    padding-top: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .tabs-scroll::-webkit-scrollbar {
    display: none;
  }

  .tabs-spacer {
    flex: 1;
    min-width: 0;
  }

  .ptab {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 25px;
    flex: 0 1 auto;
    max-width: 170px;
    min-width: 48px;
    padding: 0 5px 0 8px;
    border-radius: 5px 5px 0 0;
    border: 1px solid transparent;
    border-bottom: none;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 11.5px;
    cursor: grab;
    overflow: hidden;
    transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
  }

  .ptab:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .ptab.active {
    background: var(--paper-bg);
    color: var(--paper-fg);
    border-color: var(--paper-border);
    font-weight: 600;
  }

  .ptab.dragging {
    opacity: 0.45;
  }

  .ptab.drag-over {
    box-shadow: inset 2.5px 0 0 var(--legal-rule-blue);
  }

  .dirty-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #e05a4f;
    flex-shrink: 0;
  }

  .title {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .close-x {
    width: 16px;
    height: 16px;
    border: none;
    border-radius: 3px;
    background: transparent;
    color: inherit;
    opacity: 0.55;
    cursor: pointer;
    padding: 0;
    line-height: 1;
    flex-shrink: 0;
  }

  .close-x:hover {
    opacity: 1;
    background: var(--paper-hover);
  }

  .add-btn {
    width: 22px;
    height: 22px;
    align-self: center;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 14px;
    cursor: pointer;
    flex-shrink: 0;
  }

  .add-btn:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .pane-close-btn {
    align-self: center;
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
    flex-shrink: 0;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .pane-close-btn svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
  }

  .pane-close-btn:hover {
    background: color-mix(in srgb, #d84343 16%, transparent);
    color: #c83333;
  }
</style>
