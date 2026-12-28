# Features

## Run the app

- Start: `SECRET_KEY=local-only-not-a-real-key DEMO_PUBLIC=1 DEMO_USER_EMAIL=demo@example.com DATABASE_URL=sqlite:////tmp/volunteer-check.db .venv/bin/uvicorn backend.main:app --port 8000`, and in a second terminal `cd frontend && VITE_DEMO_ENABLED=true npm run dev`
- Ready when: `curl http://localhost:8000/` answers with a welcome message, and http://localhost:5173 shows the start page
- Stop: Ctrl-C in both terminals, then delete `/tmp/volunteer-check.db`
- Test data: the sample workspace has eight tasks. Register for an account that can change things. Sign-in and registration allow 5 tries a minute.

## What it does

### Register and sign in

- Open: http://localhost:5173/register
- Do: register with a new email and a password of at least 8 characters, sign out, then sign in again with the email in capitals
- Expect: an empty task list both times, with the email in the side menu
- Also try: a wrong password, six tries within a minute, an address such as `/tasks/1` while signed out, a password over 72 bytes
- Code: `backend/routers/auth.py#login_for_access_token`, `frontend/src/hooks/useAuthForm.ts#useAuthForm`
- Diagram: [Sign in](diagrams/sign-in.md)

### Look around the sample workspace

- Open: http://localhost:5173
- Do: press "Try the sample workspace" and open a task
- Expect: eight tasks in three groups, a note that it is read-only, and no way to add or change anything
- Also try: `PATCH /tasks/1` with the sample's token, which must answer 403
- Code: `backend/routers/auth.py#login_to_sample_workspace`, `backend/deps.py#writable_user`
- Diagram: none, because it is the sign-in without a password, and the refusal is in [Change a task](diagrams/change-a-task.md)

### Add and change tasks

- Open: http://localhost:5173/dashboard, signed in with your own account
- Do: add a task, move it to Done, press Undo, open it, change the title and save
- Expect: each change shows at once and is still there after a reload. The counts in the side menu follow
- Also try: stop the API and move a task, which must go back with a reason; two quick moves of the same task; another person's task id in the address
- Code: `frontend/src/context/TasksContext.tsx#TasksProvider`, `backend/routers/tasks.py#update_task`
- Diagram: [Change a task](diagrams/change-a-task.md)

### Delete a task

- Open: http://localhost:5173/dashboard with at least one task
- Do: delete it from its menu and confirm
- Expect: it is gone, also after a reload, and "Task deleted" shows
- Also try: closing the question without confirming, deleting from the open task
- Code: `frontend/src/components/tasks/DeleteDialog.tsx#DeleteDialog`, `backend/routers/tasks.py#delete_task`
- Diagram: none, because it takes the same way as [Change a task](diagrams/change-a-task.md)

### Find tasks

- Open: http://localhost:5173/dashboard with tasks in all three statuses
- Do: search for a word, choose a status in the side menu, switch between List and Board
- Expect: only matching tasks. The chosen status is in the address, so Back works
- Also try: more than 100 tasks, where "Load more tasks" appears and the search says it only looked through the loaded ones; a phone-sized window, which has no board
- Code: `frontend/src/pages/TasksPage.tsx#TasksPage`, `backend/routers/tasks.py#read_tasks`
- Diagram: none, because the page filters what it has already loaded, or asks one question with one answer

### Turn notes into a task

- Open: http://localhost:5173/dashboard, signed in with your own account, with `OPENAI_API_KEY` set for the API
- Do: press "Add from notes", paste a few sentences and send them
- Expect: one new task, opened, with a title and description from the notes
- Also try: no key, which must say that AI is off and keep the notes; 21 calls in a day; more than 10,000 characters
- Code: `frontend/src/hooks/useAiTools.ts#useNotesToTask`, `backend/routers/ai.py#extract_task_from_notes`
- Diagram: [Notes to a task](diagrams/notes-to-task.md)

### Suggest a category

- Open: one of your own tasks, with `OPENAI_API_KEY` set for the API
- Do: ask for a category
- Expect: one word and a short reason. Nothing is saved on the task
- Also try: no key, the sample workspace
- Code: `frontend/src/hooks/useAiTools.ts#useCategorise`, `backend/routers/ai.py#categorize_task_with_ai`
- Diagram: none, because it counts and refunds like [Notes to a task](diagrams/notes-to-task.md), without saving
