<script lang="ts">
  import { getActiveEditor } from '../editor/adapter.svelte'
  import { i18n, t } from '../i18n/index.svelte'

  let { open = $bindable(false) }: { open: boolean } = $props()

  interface GuideItem {
    ko: string
    en: string
    syntax: string
    insert: string
  }

  const GUIDE_ITEMS: GuideItem[] = [
    { ko: '제목 1 / 2', en: 'Heading 1 / 2', syntax: '# 제목 1\n## 제목 2', insert: '# ' },
    { ko: '굵게 / 기울임', en: 'Bold / Italic', syntax: '**굵게**  *기울임*  ~~취소선~~', insert: '**텍스트**' },
    { ko: '인라인 코드', en: 'Inline Code', syntax: '`code`', insert: '`code`' },
    { ko: '링크 / 이미지', en: 'Link / Image', syntax: '[제목](https://)\n![설명](image.png)', insert: '[링크](https://)' },
    { ko: '목록 / 체크리스트', en: 'List / Checklist', syntax: '- 항목\n- [ ] 할 일', insert: '- [ ] ' },
    { ko: '인용 / 콜아웃', en: 'Quote / Callout', syntax: '> [!TIP]\n> 강조 메모', insert: '> [!TIP]\n> ' },
    {
      ko: '표 (Tab 자동 정렬)',
      en: 'Table (Tab auto-align)',
      syntax: '| 항목 | 내용 |\n| --- | --- |\n| A | B |',
      insert: '| 항목1 | 항목2 |\n| ----- | ----- |\n|       |       |\n',
    },
    { ko: '코드 블록', en: 'Code Block', syntax: '```ts\nconsole.log("MypaD")\n```', insert: '```ts\n\n```\n' },
    { ko: '쪽 나누기 (PDF)', en: 'Page Break (PDF)', syntax: '<!-- pagebreak -->', insert: '\n<!-- pagebreak -->\n' },
    { ko: '슬래시 명령', en: 'Slash Command', syntax: '/table  /code  /callout  /todo', insert: '/' },
  ]

  function handleInsert(snippetText: string) {
    getActiveEditor()?.insertSnippet(snippetText)
  }
</script>

{#if open}
  <aside class="help-drawer" aria-label={t('help.title')}>
    <header class="help-head">
      <div>
        <h3>{t('help.title')}</h3>
        <p>{t('help.subtitle')}</p>
      </div>
      <button class="close-btn" aria-label={t('help.close')} onclick={() => (open = false)}>×</button>
    </header>

    <div class="help-list">
      {#each GUIDE_ITEMS as item (item.ko)}
        <button class="guide-card" onclick={() => handleInsert(item.insert)}>
          <div class="card-title">{i18n.lang === 'ko' ? item.ko : item.en}</div>
          <pre class="card-code">{item.syntax}</pre>
        </button>
      {/each}
    </div>
  </aside>
{/if}

<style>
  .help-drawer {
    position: fixed;
    top: 72px;
    right: 12px;
    bottom: 34px;
    width: min(280px, calc(100vw - 24px));
    display: flex;
    flex-direction: column;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 14px 36px rgba(10, 20, 40, 0.24);
    z-index: 95;
    overflow: hidden;
  }

  .help-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 14px;
    background: var(--paper-subtle);
    border-bottom: 1px solid var(--paper-border);
  }

  .help-head h3 {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
  }

  .help-head p {
    margin: 3px 0 0;
    font-size: 11px;
    color: var(--paper-fg-muted);
  }

  .close-btn {
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 16px;
    cursor: pointer;
  }

  .close-btn:hover {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .help-list {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .guide-card {
    text-align: left;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    cursor: pointer;
    transition: border-color 120ms ease, background-color 120ms ease;
  }

  .guide-card:hover {
    border-color: var(--legal-rule-blue);
    background: var(--paper-hover);
  }

  .card-title {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--paper-fg);
    margin-bottom: 4px;
  }

  .card-code {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.45;
    color: var(--paper-fg-muted);
    white-space: pre-wrap;
  }
</style>
