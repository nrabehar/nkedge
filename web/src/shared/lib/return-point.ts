import { createContext, useContext } from 'react'

export type ReturnPoint = { title: string; go: () => void }

export const ReturnPointContext = createContext<ReturnPoint | undefined>(undefined)

export const useReturnPoint = () => useContext(ReturnPointContext)
