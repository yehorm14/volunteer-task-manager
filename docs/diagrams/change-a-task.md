# Change a task

The screen changes first and the API is asked afterwards. Changes to one task wait for each other, so the last one wins on the server too. If the API refuses, only the fields of that change go back.

```mermaid
sequenceDiagram
  participant Person
  participant Page
  participant Actions
  participant List
  participant Client
  participant Rights
  participant Api
  Person->>Page: move a task to Done
  Page->>Actions: move
  Actions->>List: editTask
  List-->>Page: the task is already in Done
  List->>Client: updateTask, after earlier changes to this task
  Client->>Rights: PATCH /tasks/id with the token
  alt no valid token
    Rights-->>Client: 401, the session ends and the sign-in page opens
  else sample workspace
    Rights-->>List: 403, put the old status back
    Actions-->>Person: why it did not work
  else signed in
    Rights->>Api: update_task
    Api->>Rights: is it this person's task? 404 if not
    Api-->>List: the saved task
    List->>Client: ask for the new totals
  end
  %% Person = outside
  %% Page = frontend/src/pages/TasksPage.tsx#TasksPage
  %% Actions = frontend/src/hooks/useTaskActions.ts#useTaskActions
  %% List = frontend/src/context/TasksContext.tsx#TasksProvider
  %% Client = frontend/src/services/api.ts#updateTask
  %% Rights = backend/deps.py#writable_user
  %% Api = backend/routers/tasks.py#update_task
```
