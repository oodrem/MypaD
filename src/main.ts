import { mount } from 'svelte'
import './app.css'
import './theme/tokens.css'
import './theme/markdown.css'
import './theme/print.css'
import App from './App.svelte'

mount(App, {
  target: document.getElementById('app')!,
})
