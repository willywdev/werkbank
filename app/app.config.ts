export default defineAppConfig({
  ui: {
    // Palettes are defined in assets/css/main.css. One accent, ink neutrals.
    colors: {
      primary: 'signal',
      info: 'signal',
      success: 'emerald',
      warning: 'amber',
      error: 'red',
      neutral: 'ink'
    },
    // Selected tab: a raised surface instead of a full accent fill.
    tabs: {
      compoundVariants: [{
        color: 'primary',
        variant: 'pill',
        class: {
          indicator: 'bg-elevated ring ring-accented shadow-hard-sm',
          trigger: 'data-[state=active]:text-highlighted'
        }
      }]
    },
    card: {
      slots: {
        root: 'rounded-lg shadow-hard'
      }
    }
  }
})
