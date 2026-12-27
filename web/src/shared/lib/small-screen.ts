export const SMALL_SCREEN = '(max-width: 767px)'

export const isSmallScreen = (): boolean => matchMedia(SMALL_SCREEN).matches
