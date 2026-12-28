import { useState } from 'react'
import { useTasks } from './useTasks'
import * as api from '../services/api'
import type { Task } from '../types'
import { describeError } from '../utils/errors'

// Matches ExtractRequest.notes max_length in backend/schemas.py.
export const MAX_NOTES_LENGTH = 10_000

/** Paste notes, get one saved task back. */
export function useNotesToTask() {
  const { insertTask } = useTasks()
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tooLong = notes.length > MAX_NOTES_LENGTH
  const canExtract = notes.trim() !== '' && !tooLong && !loading

  async function extract(): Promise<Task | null> {
    if (!canExtract) return null
    setLoading(true)
    setError(null)
    try {
      const task = await api.extractTaskFromNotes(notes)
      insertTask(task)
      setNotes('')
      return task
    } catch (err) {
      setError(describeError(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  return { notes, setNotes, tooLong, canExtract, extract, loading, error }
}

/** Ask for a one-word category and a short reason. Nothing is saved on the task. */
export function useCategorise(taskId: number) {
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function categorise() {
    setLoading(true)
    setError(null)
    setSuggestion(null)
    try {
      setSuggestion((await api.categorizeTask(taskId)).ai_suggestion)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setLoading(false)
    }
  }

  return { suggestion, categorise, loading, error }
}
