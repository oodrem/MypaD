<script lang="ts">
  import { t } from '../i18n/index.svelte'

  export interface PaletteCommand {
    id: string
    label: string
    shortcut?: string
    action: () => void
  }

  let {
    open = $bindable(false),
    commands,
  }: {
    open: boolean
    commands: PaletteCommand[]
  } = $props()

  let query = $state('')
  let selected = $state(0)
  let inputEl = $state<HTMLInputElement>()

  let filtered = $derived.by(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => c.label.toLowerCase().includes(q))
  })

  $effect(() => {
    if (open) {
      query = ''
      selected = 0
      requestAnimationFrame(() => inputEl?.focus())
    }
  })

  $effect(() => {
    void query
    selected = 0
  })

  function runCommand(cmd: PaletteCommand | undefined) {
    if (!cmd) return
    open = false
    cmd.action()
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={(e) => e.target === e.currentTarget && (open = false)}>
    <div class="palette" role="dialog" aria-modal="true" aria-label={t('palette.title')}>
      <input
        bind:this={inputEl}
        bind:value={query}
        placeholder={t('palette.placeholder')}
        onkeydown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            open = false
          } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (filtered.length) selected = (selected + 1) % filtered.length
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (filtered.length) selected = (selected - 1 + filtered.length) % filtered.length
          } else if (e.key === 'Enter') {
            e.preventDefault()
            runCommand(filtered[selected])
          }
        }}
      />
      <div class="list">
        {#each filtered as cmd, idx (cmd.id)}
          <button
            class="item"
            class:selected={idx === selected}
            onmouseenter={() => (selected = idx)}
            onclick={() => runCommand(cmd)}
          >
            <span>{cmd.label}</span>
            {#if cmd.shortcut}
              <kbd>{cmd.shortcut}</kbd>
            {/if}
          </button>
        {:else}
          <div class="empty">{t('palette.empty')}</div>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(14, 22, 38, 0.36);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 76px;
    z-index: 160;
  }

  .palette {
    width: min(460px, 92vw);
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 20px 48px rgba(10, 20, 40, 0.32);
    overflow: hidden;
  }

  .palette input {
    width: 100%;
    padding: 11px 14px;
    border: none;
    border-bottom: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    color: var(--paper-fg);
    font: inherit;
    font-size: 13px;
    outline: none;
  }

  .list {
    max-height: 320px;
    overflow-y: auto;
    padding: 5px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 7px 10px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--paper-fg);
    font-size: 12.5px;
    cursor: pointer;
    text-align: left;
  }

  .item.selected {
    background: color-mix(in srgb, var(--legal-rule-blue) 15%, var(--paper-subtle));
    color: var(--paper-accent);
    font-weight: 600;
  }

  .item kbd {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--paper-fg-muted);
  }

  .empty {
    padding: 14px 10px;
    text-align: center;
    font-size: 12px;
    color: var(--paper-fg-muted);
  }
</style>
