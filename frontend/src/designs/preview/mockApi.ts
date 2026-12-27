// In-memory stand-in for the API, used only by the clickable design previews. Import it before
// services/api: axios.create copies the default adapter, so nothing here ever reaches a network.
import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import type { Task } from '../../types'
import { SAMPLE_TASKS } from '../shared/sampleTasks'

let tasks: Task[] = SAMPLE_TASKS.map((task) => ({ ...task, owner_id: 1 }))
let nextId = tasks.length + 1

const token = (email: string) => `preview.${btoa(JSON.stringify({ sub: email }))}.preview`

/** Placeholder for the real model: first clause becomes the title, the rest the description. */
function taskFromNotes(notes: string): Pick<Task, 'title' | 'description'> {
  const text = notes.trim().replace(/\s+/g, ' ').replace(/^(we |i )?(need|have|remember) to /i, '')
  const cut = text.search(/[,.;]|\balso\b/)
  const title = (cut > 0 ? text.slice(0, cut) : text).trim().slice(0, 90)
  const rest = cut > 0 ? text.slice(cut).replace(/^[,.;\s]+/, '') : ''
  const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  return { title: upper(title), description: rest ? upper(rest) : null }
}

const CATEGORIES: [RegExp, string][] = [
  [/driver|van|route|collection|drop-off/i, 'Transport: this is about moving people or supplies.'],
  [/print|sheet|rota|form|book|hall/i, 'Admin: this is paperwork or booking that keeps shifts running.'],
  [/call|email|thank/i, 'Communication: someone needs to be contacted.'],
  [/order|vest|quote|supplier/i, 'Supplies: something has to be bought or collected.'],
]

function answer(config: InternalAxiosRequestConfig): [number, unknown] {
  const url = config.url ?? ''
  const method = (config.method ?? 'get').toLowerCase()
  const body = typeof config.data === 'string' && config.data.startsWith('{') ? JSON.parse(config.data) : {}

  if (url === '/auth/demo') return [200, { access_token: token('sample@example.com'), token_type: 'bearer' }]
  if (url === '/auth/login') {
    const email = new URLSearchParams(config.data as string).get('username') ?? ''
    return [200, { access_token: token(email), token_type: 'bearer' }]
  }
  if (url === '/auth/register') return [201, { id: 1, email: body.email, is_active: true, tasks: [] }]

  if (url === '/tasks/totals') {
    const by_status: Record<string, number> = { pending: 0, in_progress: 0, completed: 0 }
    for (const task of tasks) by_status[task.status] += 1
    return [200, { total: tasks.length, by_status }]
  }
  if (url === '/tasks/extract') {
    const task: Task = { id: nextId++, ...taskFromNotes(body.notes), status: 'pending', owner_id: 1 }
    tasks = [...tasks, task]
    return [201, task]
  }
  if (url === '/tasks' && method === 'post') {
    const task: Task = { id: nextId++, title: body.title, description: body.description ?? null, status: body.status ?? 'pending', owner_id: 1 }
    tasks = [...tasks, task]
    return [201, task]
  }
  if (url === '/tasks') {
    const { status, offset = 0, limit = 100 } = config.params ?? {}
    return [200, tasks.filter((task) => !status || task.status === status).slice(offset, offset + limit)]
  }

  const match = url.match(/^\/tasks\/(\d+)(\/ai-categorize)?$/)
  const task = match && tasks.find((candidate) => candidate.id === Number(match[1]))
  if (!match || !task) return [404, { detail: 'Task not found' }]
  if (match[2]) {
    const found = CATEGORIES.find(([pattern]) => pattern.test(task.title))
    return [200, { task_id: task.id, ai_suggestion: found?.[1] ?? 'General: this does not fit a more specific group.' }]
  }
  if (method === 'delete') {
    tasks = tasks.filter((candidate) => candidate !== task)
    return [204, '']
  }
  if (method === 'patch') {
    const updated = { ...task, ...body }
    tasks = tasks.map((candidate) => (candidate === task ? updated : candidate))
    return [200, updated]
  }
  return [200, task]
}

axios.defaults.adapter = async (config) => {
  const isAi = /extract|categorize/.test(config.url ?? '')
  await new Promise((resolve) => setTimeout(resolve, isAi ? 900 : 120))
  const [status, data] = answer(config)
  const response: AxiosResponse = { status, data, statusText: '', headers: {}, config }
  if (status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response)
  return response
}
