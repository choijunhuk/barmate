import { create } from 'zustand'

export type Theme = 'light' | 'dark'
const KEY = 'winemate.theme'

function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore */
  }
  return systemTheme()
}

function apply(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

interface ThemeState {
  theme: Theme
  toggle: () => void
  set: (t: Theme) => void
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const theme = initialTheme()
  apply(theme)
  return {
    theme,
    toggle: () => get().set(get().theme === 'dark' ? 'light' : 'dark'),
    set: (t) => {
      apply(t)
      try {
        localStorage.setItem(KEY, t)
      } catch {
        /* ignore */
      }
      set({ theme: t })
    },
  }
})
