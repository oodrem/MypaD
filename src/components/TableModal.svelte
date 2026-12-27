<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import {
    deleteCol,
    deleteRow,
    insertCol,
    insertRow,
    setAlign,
    type Align,
    type TableModel,
  } from '../markdown/table'
  import { tableModalState } from '../stores/tableModal.svelte'

  let req = $derived(tableModalState.current)
  let draft = $state<TableModel>({ rows: [], aligns: [] })

  $effect(() => {
    if (req) {
      draft = {
        rows: req.table.rows.map((r) => [...r]),
        aligns: [...req.table.aligns],
      }
    }
  })

  const ALIGN_ORDER: Align[] = ['none', 'left', 'center', 'right']
  const ALIGN_LABEL: Record<Align, string> = {
    none: '—',
    left: '⇤',
    center: '⇔',
    right: '⇥',
  }

  function cycleAlign(c: number) {
    const cur = draft.aligns[c] ?? 'none'
    const next = ALIGN_ORDER[(ALIGN_ORDER.indexOf(cur) + 1) % ALIGN_ORDER.length]
    draft = setAlign(draft, c, next)
  }

  function cancel() {
    req?.resolve(null)
  }

  function apply() {
    req?.resolve(draft)
  }
</script>

{#if req}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="backdrop"
    onkeydown={(e) => e.key === 'Escape' && cancel()}
    onclick={(e) => e.target === e.currentTarget && cancel()}
  >
    <div class="modal" role="dialog" aria-modal="true" aria-label={t('table.modalTitle')}>
      <header class="modal-head">
        <h3>{t('table.modalTitle')}</h3>
        <div class="head-actions">
          <button class="ghost" onclick={() => (draft = insertRow(draft, draft.rows.length))}>
            + {t('table.addRow')}
          </button>
          <button class="ghost" onclick={() => (draft = insertCol(draft, draft.aligns.length))}>
            + {t('table.addCol')}
          </button>
        </div>
      </header>

      <div class="sheet-wrap">
        <table class="sheet">
          <thead>
            <tr>
              <th class="idx-col"></th>
              {#each draft.aligns as align, c (c)}
                <th>
                  <div class="col-ctrl">
                    <button
                      class="mini-btn"
                      title={t('table.align')}
                      onclick={() => cycleAlign(c)}
                    >
                      {ALIGN_LABEL[align]}
                    </button>
                    {#if draft.aligns.length > 1}
                      <button
                        class="mini-btn danger"
                        aria-label="Delete column"
                        onclick={() => (draft = deleteCol(draft, c))}
                      >
                        ×
                      </button>
                    {/if}
                  </div>
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each draft.rows as row, r (r)}
              <tr class:header-row={r === 0}>
                <td class="idx-col">
                  {#if r === 0}
                    <span class="badge">H</span>
                  {:else if draft.rows.length > 2}
                    <button
                      class="mini-btn danger"
                      aria-label="Delete row"
                      onclick={() => (draft = deleteRow(draft, r))}
                    >
                      ×
                    </button>
                  {:else}
                    <span class="row-num">{r}</span>
                  {/if}
                </td>
                {#each row as _, c (c)}
                  <td>
                    <input
                      type="text"
                      bind:value={draft.rows[r][c]}
                      style:text-align={draft.aligns[c] === 'none' ? 'left' : draft.aligns[c]}
                    />
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <footer class="modal-foot">
        <button class="ghost" onclick={cancel}>{t('table.cancel')}</button>
        <button class="primary" onclick={apply}>{t('table.apply')}</button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(14, 22, 38, 0.45);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 120;
    padding: 20px;
  }

  .modal {
    width: min(760px, 100%);
    max-height: 82vh;
    display: flex;
    flex-direction: column;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 20px 48px rgba(10, 20, 40, 0.34);
    overflow: hidden;
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    background: var(--paper-subtle);
    border-bottom: 1px solid var(--paper-border);
  }

  .modal-head h3 {
    margin: 0;
    font-size: 13.5px;
    font-weight: 700;
  }

  .head-actions {
    display: inline-flex;
    gap: 6px;
  }

  .sheet-wrap {
    flex: 1;
    overflow: auto;
    padding: 14px 16px;
  }

  .sheet {
    width: 100%;
    border-collapse: collapse;
  }

  .sheet th,
  .sheet td {
    border: 1px solid var(--paper-border);
    padding: 3px;
  }

  .idx-col {
    width: 30px;
    text-align: center;
    background: var(--paper-subtle);
  }

  .col-ctrl {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1px 4px;
    background: var(--paper-subtle);
  }

  .header-row td {
    background: color-mix(in srgb, var(--legal-rule-blue) 10%, var(--paper-bg));
  }

  .header-row input {
    font-weight: 600;
  }

  .sheet input {
    width: 100%;
    min-width: 90px;
    border: none;
    outline: none;
    background: transparent;
    color: var(--paper-fg);
    font: inherit;
    font-size: 12.5px;
    padding: 5px 7px;
  }

  .sheet input:focus {
    background: var(--paper-subtle);
    border-radius: 3px;
  }

  .badge,
  .row-num {
    font-size: 11px;
    font-weight: 600;
    color: var(--paper-fg-muted);
  }

  .mini-btn {
    border: none;
    border-radius: 4px;
    padding: 1px 6px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 12px;
    cursor: pointer;
  }

  .mini-btn:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .mini-btn.danger:hover {
    color: #cf222e;
  }

  .modal-foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 10px 16px;
    background: var(--paper-subtle);
    border-top: 1px solid var(--paper-border);
  }

  .ghost,
  .primary {
    padding: 5px 12px;
    border-radius: 5px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .ghost {
    border: 1px solid var(--paper-border);
    background: var(--paper-bg);
    color: var(--paper-fg);
  }

  .ghost:hover {
    background: var(--paper-hover);
  }

  .primary {
    border: none;
    background: var(--header-bg);
    color: #ffffff;
  }

  .primary:hover {
    filter: brightness(1.15);
  }
</style>
