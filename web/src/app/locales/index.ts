import { defineLocale } from '@/shared/i18n'

import { en } from './en'
import { fr } from './fr'

export const useAppCopy = defineLocale('app', { en, fr })
