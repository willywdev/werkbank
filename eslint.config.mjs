// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  rules: {
    // User input is never rendered as HTML.
    'vue/no-v-html': 'error'
  }
})
