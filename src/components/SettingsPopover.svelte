<script lang="ts">
  import { i18n, setLang, t } from '../i18n/index.svelte'
  import {
    saveSettings,
    setFontSize,
    settings,
    toggleCjkFriendlyEmphasis,
    toggleSingleEnterLineBreak,
    toggleWrapCodeBlocks,
  } from '../stores/settings.svelte'

  let {
    open = $bindable(false),
    onOpenDefaultApps,
  }: {
    open: boolean
    onOpenDefaultApps?: () => void
  } = $props()
</script>

{#if open}
  <div class="settings-popover" role="dialog" aria-label={t('settings.title')}>
    <div class="section-title">{t('settings.title')}</div>

    <div class="row">
      <div class="row-info">
        <span class="row-label">{t('settings.cjkEmphasis')}</span>
        <span class="row-desc">{t('settings.cjkEmphasisDesc')}</span>
      </div>
      <button
        class="switch"
        class:on={settings.cjkFriendlyEmphasis}
        role="switch"
        aria-checked={settings.cjkFriendlyEmphasis}
        aria-label={t('settings.cjkEmphasis')}
        onclick={toggleCjkFriendlyEmphasis}
      >
        <span class="thumb"></span>
      </button>
    </div>

    <div class="row">
      <div class="row-info">
        <span class="row-label">{t('settings.singleEnterBreak')}</span>
        <span class="row-desc">{t('settings.singleEnterBreakDesc')}</span>
      </div>
      <button
        class="switch"
        class:on={settings.singleEnterLineBreak}
        role="switch"
        aria-checked={settings.singleEnterLineBreak}
        aria-label={t('settings.singleEnterBreak')}
        onclick={toggleSingleEnterLineBreak}
      >
        <span class="thumb"></span>
      </button>
    </div>

    <div class="row">
      <div class="row-info">
        <span class="row-label">{t('settings.wrapCode')}</span>
        <span class="row-desc">{t('settings.wrapCodeDesc')}</span>
      </div>
      <button
        class="switch"
        class:on={settings.wrapCodeBlocks}
        role="switch"
        aria-checked={settings.wrapCodeBlocks}
        aria-label={t('settings.wrapCode')}
        onclick={toggleWrapCodeBlocks}
      >
        <span class="thumb"></span>
      </button>
    </div>

    <div class="row">
      <div class="row-info">
        <span class="row-label">{t('settings.smoothMotion')}</span>
      </div>
      <button
        class="switch"
        class:on={settings.smoothMotion}
        role="switch"
        aria-checked={settings.smoothMotion}
        aria-label={t('settings.smoothMotion')}
        onclick={() => {
          settings.smoothMotion = !settings.smoothMotion
          saveSettings()
        }}
      >
        <span class="thumb"></span>
      </button>
    </div>

    <div class="row">
      <span class="row-label">{t('settings.fontSize')}</span>
      <div class="stepper">
        <button onclick={() => setFontSize(settings.fontSize - 1)} aria-label="Decrease font size">−</button>
        <span>{settings.fontSize}px</span>
        <button onclick={() => setFontSize(settings.fontSize + 1)} aria-label="Increase font size">+</button>
      </div>
    </div>

    <div class="row">
      <span class="row-label">{t('settings.language')}</span>
      <div class="lang-seg">
        <button class:active={i18n.lang === 'ko'} onclick={() => setLang('ko')}>한국어</button>
        <button class:active={i18n.lang === 'en'} onclick={() => setLang('en')}>English</button>
      </div>
    </div>

    {#if onOpenDefaultApps}
      <button
        class="default-app-btn"
        onclick={() => {
          open = false
          onOpenDefaultApps()
        }}
      >
        {t('settings.defaultApps')}
      </button>
    {/if}
  </div>
{/if}

<style>
  .settings-popover {
    position: absolute;
    top: calc(100% + 7px);
    right: 0;
    width: 284px;
    padding: 12px 14px;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 32px rgba(10, 20, 40, 0.26);
    display: flex;
    flex-direction: column;
    gap: 11px;
    z-index: 60;
  }

  .section-title {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--paper-fg-muted);
    letter-spacing: 0.02em;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .row-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .row-label {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--paper-fg);
  }

  .row-desc {
    font-size: 11px;
    color: var(--paper-fg-muted);
    line-height: 1.35;
  }

  .switch {
    position: relative;
    width: 34px;
    height: 19px;
    padding: 0;
    border: none;
    border-radius: 10px;
    background: var(--paper-border);
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 150ms ease;
  }

  .switch.on {
    background: var(--paper-accent);
  }

  .thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    transition: transform 150ms ease;
  }

  .switch.on .thumb {
    transform: translateX(15px);
  }

  .stepper {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px;
    border-radius: 6px;
    background: var(--paper-subtle);
    border: 1px solid var(--paper-border);
  }

  .stepper button {
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg);
    cursor: pointer;
  }

  .stepper button:hover {
    background: var(--paper-hover);
  }

  .stepper span {
    font-family: var(--font-mono);
    font-size: 11.5px;
    min-width: 34px;
    text-align: center;
  }

  .lang-seg {
    display: inline-flex;
    padding: 2px;
    border-radius: 6px;
    background: var(--paper-subtle);
    border: 1px solid var(--paper-border);
  }

  .lang-seg button {
    border: none;
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 11.5px;
    background: transparent;
    color: var(--paper-fg-muted);
    cursor: pointer;
  }

  .lang-seg button.active {
    background: var(--paper-bg);
    color: var(--paper-fg);
    font-weight: 600;
    box-shadow: 0 1px 2px var(--paper-shadow);
  }

  .default-app-btn {
    width: 100%;
    padding: 6px 8px;
    border-radius: 5px;
    border: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    color: var(--paper-fg);
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .default-app-btn:hover {
    border-color: var(--legal-rule-blue);
    color: var(--paper-accent);
  }

  @media (max-width: 440px) {
    .settings-popover {
      position: fixed;
      top: 74px;
      left: 8px;
      right: 8px;
      width: auto;
    }
  }
</style>
