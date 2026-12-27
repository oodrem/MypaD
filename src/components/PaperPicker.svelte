<script lang="ts">
  import { t, type MessageKey } from '../i18n/index.svelte'
  import { currentContext } from '../stores/workspace.svelte'
  import { PAPER_PRESETS, paperState, setGlobalPaper, type PaperPresetId } from '../theme/paper.svelte'

  let { open = $bindable(false) }: { open: boolean } = $props()

  let scope = $state<'global' | 'tab'>('global')
  let cur = $derived(currentContext())

  let activeTheme = $derived(
    scope === 'tab' && cur?.tab.paperOverride ? cur.tab.paperOverride : paperState,
  )

  function pickPreset(id: PaperPresetId, customBg?: string) {
    if (scope === 'tab' && cur) {
      cur.tab.paperOverride = {
        preset: id,
        customBg: customBg ?? cur.tab.paperOverride?.customBg ?? paperState.customBg ?? '#FFFDF5',
      }
    } else {
      setGlobalPaper(id, customBg)
    }
  }

  function clearTabOverride() {
    if (cur) cur.tab.paperOverride = undefined
  }
</script>

{#if open}
  <div class="picker-popover" role="dialog" aria-label={t('paper.title')}>
    <div class="picker-head">
      <span class="picker-title">{t('paper.title')}</span>
      {#if cur}
        <div class="scope-tabs" role="tablist">
          <button
            class:active={scope === 'global'}
            onclick={() => (scope = 'global')}
            role="tab"
            aria-selected={scope === 'global'}
          >
            {t('paper.scopeGlobal')}
          </button>
          <button
            class:active={scope === 'tab'}
            onclick={() => (scope = 'tab')}
            role="tab"
            aria-selected={scope === 'tab'}
          >
            {t('paper.scopeTab')}
          </button>
        </div>
      {/if}
    </div>

    <div class="swatches">
      {#each PAPER_PRESETS as preset (preset.id)}
        {@const isSelected = activeTheme.preset === preset.id}
        <button
          class="swatch-item"
          class:selected={isSelected}
          onclick={() => pickPreset(preset.id)}
        >
          <span class="swatch-dot" style:background={preset.swatch}></span>
          <span class="swatch-label">{t(`paper.${preset.id}` as MessageKey)}</span>
        </button>
      {/each}
    </div>

    <div class="custom-row">
      <label class="custom-label">
        <span>{t('paper.custom')}</span>
        <span class="custom-input-wrap">
          <input
            type="color"
            value={activeTheme.customBg ?? '#FFFDF5'}
            oninput={(e) => pickPreset('custom', (e.currentTarget as HTMLInputElement).value)}
          />
          <code>{(activeTheme.customBg ?? '#FFFDF5').toUpperCase()}</code>
        </span>
      </label>
    </div>

    {#if scope === 'tab' && cur?.tab.paperOverride}
      <button class="reset-btn" onclick={clearTabOverride}>
        {t('paper.resetTab')}
      </button>
    {/if}
  </div>
{/if}

<style>
  .picker-popover {
    position: absolute;
    top: calc(100% + 7px);
    right: 0;
    width: 276px;
    padding: 12px;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 32px rgba(10, 20, 40, 0.26);
    z-index: 60;
    box-sizing: border-box;
    overflow: hidden;
  }

  .picker-head {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 10px;
  }

  .picker-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--paper-fg-muted);
    letter-spacing: 0.02em;
  }

  .scope-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 2px;
    border-radius: 5px;
    background: var(--paper-subtle);
  }

  .scope-tabs button {
    border: none;
    background: transparent;
    padding: 4px 6px;
    border-radius: 4px;
    font-size: 11px;
    cursor: pointer;
    color: var(--paper-fg-muted);
    transition: background-color 140ms ease, color 140ms ease;
  }

  .scope-tabs button.active {
    background: var(--paper-bg);
    color: var(--paper-fg);
    font-weight: 600;
    box-shadow: 0 1px 2px var(--paper-shadow);
  }

  .swatches {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .swatch-item {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    min-width: 0;
    padding: 7px 8px;
    border-radius: 5px;
    border: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    cursor: pointer;
    text-align: left;
    overflow: hidden;
    transition: border-color 140ms ease, transform 120ms ease;
  }

  .swatch-item:hover {
    border-color: var(--paper-accent);
  }

  .swatch-item.selected {
    border-color: var(--paper-accent);
    box-shadow: inset 0 0 0 1px var(--paper-accent);
    font-weight: 600;
  }

  .swatch-dot {
    width: 15px;
    height: 15px;
    border-radius: 4px;
    border: 1px solid rgba(0, 0, 0, 0.22);
    flex-shrink: 0;
  }

  .swatch-label {
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .custom-row {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--paper-border);
  }

  .custom-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    cursor: pointer;
  }

  .custom-input-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .custom-input-wrap input[type='color'] {
    width: 24px;
    height: 22px;
    padding: 0;
    border: 1px solid var(--paper-border);
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
  }

  .custom-input-wrap code {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--paper-fg-muted);
  }

  .reset-btn {
    margin-top: 8px;
    width: 100%;
    padding: 6px;
    border-radius: 5px;
    border: 1px solid var(--paper-border);
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 11px;
    cursor: pointer;
  }

  .reset-btn:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  @media (max-width: 440px) {
    .picker-popover {
      position: fixed;
      top: 74px;
      left: 8px;
      right: 8px;
      width: auto;
    }
  }
</style>
