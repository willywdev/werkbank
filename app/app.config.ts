export default defineAppConfig({
  ui: {
    // Pixelarticons (MIT, github.com/halfmage/pixelarticons) also for the
    // icons Nuxt UI draws itself, so no Lucide icon is left.
    icons: {
      arrowDown: 'i-pixelarticons-arrow-down',
      arrowLeft: 'i-pixelarticons-arrow-left',
      arrowRight: 'i-pixelarticons-arrow-right',
      arrowUp: 'i-pixelarticons-arrow-up',
      caution: 'i-pixelarticons-alert',
      check: 'i-pixelarticons-check',
      chevronDoubleLeft: 'i-pixelarticons-chevron-left-2',
      chevronDoubleRight: 'i-pixelarticons-chevron-right-2',
      chevronDown: 'i-pixelarticons-chevron-down',
      chevronLeft: 'i-pixelarticons-chevron-left',
      chevronRight: 'i-pixelarticons-chevron-right',
      chevronUp: 'i-pixelarticons-chevron-up',
      close: 'i-pixelarticons-close',
      copy: 'i-pixelarticons-copy',
      copyCheck: 'i-pixelarticons-check-double',
      dark: 'i-pixelarticons-moon',
      drag: 'i-pixelarticons-drag-and-drop',
      edit: 'i-pixelarticons-edit',
      ellipsis: 'i-pixelarticons-more-horizontal',
      error: 'i-pixelarticons-close-box',
      external: 'i-pixelarticons-external-link',
      eye: 'i-pixelarticons-eye',
      eyeOff: 'i-pixelarticons-eye-off',
      file: 'i-pixelarticons-file',
      folder: 'i-pixelarticons-folder',
      folderOpen: 'i-pixelarticons-folder',
      hash: 'i-pixelarticons-hash',
      info: 'i-pixelarticons-info-box',
      light: 'i-pixelarticons-sun',
      loading: 'i-pixelarticons-loader',
      menu: 'i-pixelarticons-menu',
      minus: 'i-pixelarticons-minus',
      panelClose: 'i-pixelarticons-layout-sidebar-left',
      panelOpen: 'i-pixelarticons-layout-sidebar-left',
      plus: 'i-pixelarticons-plus',
      reload: 'i-pixelarticons-reload',
      search: 'i-pixelarticons-search',
      star: 'i-pixelarticons-star',
      stop: 'i-pixelarticons-stop',
      success: 'i-pixelarticons-checkbox-on',
      system: 'i-pixelarticons-monitor',
      tip: 'i-pixelarticons-lightbulb',
      trash: 'i-pixelarticons-trash',
      upload: 'i-pixelarticons-upload',
      warning: 'i-pixelarticons-warning-box'
    },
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
