<script lang="ts">
  import { exportDocumentToPdf } from '../app/pdfExport'
  import { t } from '../i18n/index.svelte'
  import type { PdfExportOptions, Platform } from '../platform'
  import { showToast } from '../stores/toast.svelte'
  import type { DocumentModel } from '../stores/workspace.svelte'
  import type { PaperTheme } from '../theme/paper.svelte'

  let {
    open = $bindable(false),
    doc,
    paperTheme,
    platform,
  }: {
    open: boolean
    doc: DocumentModel
    paperTheme: PaperTheme
    platform: Platform
  } = $props()

  let paperSize = $state<'a4' | 'letter'>('a4')
  let landscape = $state(false)
  let margin = $state<'narrow' | 'normal' | 'wide'>('normal')
  let keepPaperColor = $state(false)
  let headerFooter = $state(false)
  let exporting = $state(false)

  async function handleExport() {
    if (exporting) return
    exporting = true
    const pdfOptions: PdfExportOptions = {
      paperSize,
      landscape,
      margin,
      keepPaperColor,
      headerFooter,
    }
    try {
      const savedPath = await exportDocumentToPdf({ doc, paperTheme, pdfOptions, platform })
      if (savedPath) {
        open = false
        showToast(t('pdf.saved'))
      }
    } catch (err) {
      showToast(`${t('pdf.failed')}: ${(err as Error).message ?? err}`)
    } finally {
      exporting = false
    }
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="backdrop"
    onclick={(e) => e.target === e.currentTarget && !exporting && (open = false)}
  >
    <div class="pdf-modal" role="dialog" aria-modal="true" aria-label={t('pdf.title')}>
      <header class="head">
        <h3>{t('pdf.title')}</h3>
        <span class="doc-name">{doc.name}</span>
      </header>

      <div class="body">
        <!-- 용지 색상 옵션 (MypaD 시그니처) -->
        <div class="field">
          <span class="label">{t('pdf.paperStyle')}</span>
          <div class="seg two">
            <button class:on={!keepPaperColor} onclick={() => (keepPaperColor = false)}>
              {t('pdf.paperWhite')}
            </button>
            <button class:on={keepPaperColor} onclick={() => (keepPaperColor = true)}>
              {t('pdf.paperKeep')}
            </button>
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <span class="label">{t('pdf.size')}</span>
            <div class="seg two">
              <button class:on={paperSize === 'a4'} onclick={() => (paperSize = 'a4')}>A4</button>
              <button class:on={paperSize === 'letter'} onclick={() => (paperSize = 'letter')}>Letter</button>
            </div>
          </div>

          <div class="field">
            <span class="label">{t('pdf.orientation')}</span>
            <div class="seg two">
              <button class:on={!landscape} onclick={() => (landscape = false)}>{t('pdf.portrait')}</button>
              <button class:on={landscape} onclick={() => (landscape = true)}>{t('pdf.landscape')}</button>
            </div>
          </div>
        </div>

        <div class="field">
          <span class="label">{t('pdf.margin')}</span>
          <div class="seg three">
            <button class:on={margin === 'narrow'} onclick={() => (margin = 'narrow')}>
              {t('pdf.marginNarrow')}
            </button>
            <button class:on={margin === 'normal'} onclick={() => (margin = 'normal')}>
              {t('pdf.marginNormal')}
            </button>
            <button class:on={margin === 'wide'} onclick={() => (margin = 'wide')}>
              {t('pdf.marginWide')}
            </button>
          </div>
        </div>

        <label class="check-row">
          <input type="checkbox" bind:checked={headerFooter} />
          <span>{t('pdf.headerFooter')}</span>
        </label>
      </div>

      <footer class="foot">
        <button class="ghost" disabled={exporting} onclick={() => (open = false)}>
          {t('table.cancel')}
        </button>
        <button class="primary" disabled={exporting} onclick={handleExport}>
          {exporting ? t('pdf.exporting') : t('pdf.saveBtn')}
        </button>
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
    z-index: 140;
    padding: 16px;
  }

  .pdf-modal {
    width: min(400px, 100%);
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 20px 48px rgba(10, 20, 40, 0.34);
    overflow: hidden;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 16px;
    background: var(--paper-subtle);
    border-bottom: 1px solid var(--paper-border);
  }

  .head h3 {
    margin: 0;
    font-size: 13.5px;
    font-weight: 700;
  }

  .doc-name {
    font-size: 11.5px;
    color: var(--paper-fg-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .body {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--paper-fg-muted);
  }

  .seg {
    display: grid;
    gap: 3px;
    padding: 2px;
    border-radius: 6px;
    background: var(--paper-subtle);
    border: 1px solid var(--paper-border);
  }

  .seg.two {
    grid-template-columns: 1fr 1fr;
  }

  .seg.three {
    grid-template-columns: 1fr 1fr 1fr;
  }

  .seg button {
    border: none;
    border-radius: 4px;
    padding: 5px 6px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }

  .seg button.on {
    background: var(--paper-bg);
    color: var(--paper-fg);
    font-weight: 600;
    box-shadow: 0 1px 2px var(--paper-shadow);
  }

  .check-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    cursor: pointer;
  }

  .check-row input {
    accent-color: var(--paper-accent);
  }

  .foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 10px 16px;
    background: var(--paper-subtle);
    border-top: 1px solid var(--paper-border);
  }

  .ghost,
  .primary {
    padding: 6px 13px;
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

  .primary {
    border: none;
    background: var(--header-bg);
    color: #ffffff;
  }

  .primary:disabled,
  .ghost:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
