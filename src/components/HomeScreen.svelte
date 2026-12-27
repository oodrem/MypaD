<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { clearRecentFiles, recentState } from '../stores/recent.svelte'

  let {
    onOpenFile,
    onNewFile,
    onOpenFolder,
    onOpenRecent,
  }: {
    onOpenFile: () => void
    onNewFile: () => void
    onOpenFolder: () => void
    onOpenRecent: (path: string) => void
  } = $props()
</script>

<div class="home-wrap">
  <div class="home-card">
    <div class="home-brand">
      <span class="pad-emblem" aria-hidden="true">
        <span class="pad-top"></span>
        <span class="pad-line"></span>
      </span>
      <div class="brand-text">
        <h1>MypaD</h1>
        <p>{t('home.tagline')}</p>
      </div>
    </div>

    <div class="action-grid">
      <button class="action-btn primary" onclick={onOpenFile}>
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d="M4 2.2h5.2L12.5 5.5v8.3a.7.7 0 0 1-.7.7H4a.7.7 0 0 1-.7-.7V2.9a.7.7 0 0 1 .7-.7z" />
          <path d="M9 2.2v3.5h3.5M5.5 8.6h5M5.5 11.1h3.4" />
        </svg>
        <span class="act-title">{t('file.open')}</span>
        <kbd>Ctrl+O</kbd>
      </button>

      <button class="action-btn" onclick={onNewFile}>
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d="M4 2.2h5.2L12.5 5.5v8.3a.7.7 0 0 1-.7.7H4a.7.7 0 0 1-.7-.7V2.9a.7.7 0 0 1 .7-.7z" />
          <path d="M9 2.2v3.5h3.5M8 8v3.6M6.2 9.8h3.6" />
        </svg>
        <span class="act-title">{t('file.new')}</span>
        <kbd>Ctrl+N</kbd>
      </button>

      <button class="action-btn" onclick={onOpenFolder}>
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d="M2 4.2a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
        </svg>
        <span class="act-title">{t('folder.open')}</span>
        <kbd>Ctrl+Shift+O</kbd>
      </button>
    </div>

    <div class="drop-hint">{t('home.dropHint')}</div>

    {#if recentState.items.length}
      <section class="recent-section">
        <div class="recent-head">
          <span>{t('recent.title')}</span>
          <button class="clear-link" onclick={clearRecentFiles}>{t('recent.clear')}</button>
        </div>
        <div class="recent-list">
          {#each recentState.items.slice(0, 6) as item (item.path)}
            <button class="recent-row" onclick={() => onOpenRecent(item.path)} title={item.path}>
              <span class="r-name">{item.name}</span>
              <span class="r-path">{item.path}</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    <div class="quick-tips">
      <span class="tip-item"><kbd>Ctrl+Shift+P</kbd><span>{t('palette.title')}</span></span>
      <span class="tip-sep">·</span>
      <span class="tip-item"><kbd>F1</kbd><span>{t('help.title')}</span></span>
    </div>
  </div>
</div>

<style>
  .home-wrap {
    container-type: inline-size;
    flex: 1;
    width: 100%;
    min-width: 0;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    padding: 24px 18px;
  }

  .home-card {
    width: min(500px, 100%);
    max-width: 100%;
    min-width: 0;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .home-brand {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }

  .pad-emblem {
    width: 36px;
    height: 42px;
    border-radius: 6px;
    background: #fdf5ce;
    border: 1px solid rgba(27, 42, 74, 0.22);
    position: relative;
    overflow: hidden;
    flex-shrink: 0;
    box-shadow: 0 3px 10px var(--paper-shadow);
  }

  .pad-top {
    position: absolute;
    inset: 0 0 auto 0;
    height: 11px;
    background: #1b2a4a;
  }

  .pad-line {
    position: absolute;
    top: 11px;
    bottom: 0;
    left: 10px;
    width: 2px;
    background: #d84c4c;
  }

  .brand-text {
    min-width: 0;
    word-break: keep-all;
  }

  .brand-text h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--paper-fg);
  }

  .brand-text p {
    margin: 2px 0 0;
    font-size: 12.5px;
    color: var(--paper-fg-muted);
  }

  .action-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    min-width: 0;
  }

  .action-btn {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    padding: 13px 12px;
    border-radius: 7px;
    border: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    color: var(--paper-fg);
    cursor: pointer;
    text-align: left;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      transform 120ms ease;
  }

  .action-btn:hover {
    border-color: var(--legal-rule-blue);
    background: var(--paper-hover);
    transform: translateY(-1px);
  }

  .action-btn.primary {
    border-color: color-mix(in srgb, var(--legal-rule-blue) 65%, var(--paper-border));
    background: color-mix(in srgb, var(--legal-rule-blue) 10%, var(--paper-subtle));
  }

  .action-btn svg {
    fill: none;
    stroke: var(--paper-accent);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    flex-shrink: 0;
  }

  .act-title {
    font-size: 12.5px;
    font-weight: 600;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .action-btn kbd {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--paper-fg-muted);
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .drop-hint {
    padding: 10px 12px;
    border-radius: 6px;
    border: 1px dashed var(--paper-border);
    text-align: center;
    font-size: 12px;
    color: var(--paper-fg-muted);
    word-break: keep-all;
    overflow-wrap: break-word;
  }

  .recent-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .recent-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--paper-fg-muted);
    word-break: keep-all;
  }

  .clear-link {
    border: none;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 11px;
    padding: 0;
    cursor: pointer;
    white-space: nowrap;
  }

  .clear-link:hover {
    color: var(--paper-fg);
    text-decoration: underline;
  }

  .recent-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .recent-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    padding: 6px 9px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--paper-fg);
    cursor: pointer;
    text-align: left;
  }

  .recent-row:hover {
    background: var(--paper-subtle);
  }

  .r-name {
    font-size: 12.5px;
    font-weight: 600;
    min-width: 0;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 0 1 auto;
  }

  .r-path {
    font-size: 11px;
    color: var(--paper-fg-muted);
    min-width: 0;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1 1 0;
    text-align: right;
  }

  .quick-tips {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    row-gap: 6px;
    column-gap: 8px;
    font-size: 11px;
    color: var(--paper-fg-muted);
    padding-top: 4px;
    word-break: keep-all;
  }

  .tip-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }

  .quick-tips kbd {
    font-family: var(--font-mono);
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--paper-subtle);
    border: 1px solid var(--paper-border);
  }

  /* 창 폭뿐 아니라 분할 화면의 좁은 Pane 폭에도 즉시 대응 */
  @container (max-width: 440px) {
    .home-wrap {
      padding: 18px 14px;
    }

    .action-grid {
      grid-template-columns: 1fr;
      gap: 7px;
    }

    .action-btn {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
    }

    .act-title {
      flex: 1;
      min-width: 0;
    }

    .action-btn kbd {
      margin-left: auto;
      flex-shrink: 0;
    }

    .recent-row {
      flex-direction: column;
      align-items: stretch;
      gap: 2px;
      padding: 6px 8px;
    }

    .r-path {
      text-align: left;
      flex: none;
    }
  }

  @container (max-width: 340px) {
    .tip-sep {
      display: none;
    }
  }

  @container (max-width: 260px) {
    .action-btn kbd {
      display: none;
    }
  }
</style>
