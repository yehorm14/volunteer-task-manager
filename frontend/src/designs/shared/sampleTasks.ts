import type { TaskStatus } from '../../types'

export interface SampleTask {
  id: number
  title: string
  description: string | null
  status: TaskStatus
}

/** The same eight made-up tasks the backend seeds (SAMPLE_TASKS in backend/seed_demo.py). */
export const SAMPLE_TASKS: SampleTask[] = [
  { id: 1, title: "Call the food bank about Saturday's collection", description: 'Confirm volunteer numbers and the drop-off time.', status: 'pending' },
  { id: 2, title: 'Print sign-in sheets for the community garden', description: 'Twenty copies, one per table.', status: 'in_progress' },
  { id: 3, title: "Send thank-you emails to last month's volunteers", description: null, status: 'completed' },
  { id: 4, title: 'Book the church hall for the winter coat drive', description: 'Ask for the first two Saturdays in January, 9am to 1pm, and check there are enough tables.', status: 'pending' },
  { id: 5, title: 'Find two drivers for the Tuesday meals-on-wheels round', description: 'Both need a clean licence and their own car. Routes cover the east side, about two hours each.', status: 'pending' },
  { id: 6, title: 'Update the volunteer rota for the December shifts', description: 'Swap Priya to mornings and cover the gaps left by the school holidays.', status: 'in_progress' },
  { id: 7, title: 'Order hi-vis vests for the park clean-up team', description: 'Fifteen vests in mixed sizes. Get quotes from two suppliers before ordering.', status: 'in_progress' },
  { id: 8, title: 'Collect DBS check forms from new youth club helpers', description: 'All four forms are in and filed with the coordinator.', status: 'completed' },
]
