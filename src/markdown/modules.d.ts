declare module 'markdown-it-task-lists' {
  import type { PluginWithOptions } from 'markdown-it'
  const plugin: PluginWithOptions<{ enabled?: boolean; label?: boolean; labelAfter?: boolean }>
  export default plugin
}

declare module '@vscode/markdown-it-katex' {
  import type { PluginWithOptions } from 'markdown-it'
  const plugin: PluginWithOptions<{
    katex?: unknown
    throwOnError?: boolean
    enableFencedBlocks?: boolean
  }>
  export default plugin
}
