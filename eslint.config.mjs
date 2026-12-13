// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  rules: {
    // Nutzereingaben werden nie als HTML gerendert.
    'vue/no-v-html': 'error'
  }
})
