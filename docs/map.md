# Map

| Part | What it does | Code | Tests |
|---|---|---|---|
| App start | Builds the API: allowed origins, migrations, demo account, routes, health check | `backend/main.py#create_app` | `backend/tests/test_health.py`, `backend/tests/test_config.py` |
| Accounts | Register, sign in, open the sample workspace | `backend/routers/auth.py#login_for_access_token` | `backend/tests/test_auth.py`, `backend/tests/test_public_demo.py` |
| Tokens and passwords | Hashes passwords, makes and reads tokens | `backend/auth.py#create_access_token` | `backend/tests/test_auth.py` |
| Who may do what | The signed-in user, no writes in the sample, only your own tasks | `backend/deps.py#writable_user`, `backend/deps.py#get_owned_task` | `backend/tests/test_tasks.py`, `backend/tests/test_public_demo.py` |
| Attempt limit | Limits sign-in and registration per address, in memory | `backend/rate_limit.py#limit_auth_attempts` | `backend/tests/test_rate_limits.py` |
| Tasks API | Create, list, change, delete and count tasks | `backend/routers/tasks.py#read_tasks` | `backend/tests/test_tasks.py` |
| AI API | Suggests a category, turns notes into a task | `backend/routers/ai.py#extract_task_from_notes` | `backend/tests/test_ai.py` |
| AI client | The one place that makes OpenAI clients and names the model | `backend/ai_client.py#get_openai_client` | `backend/tests/test_ai.py` |
| AI limit | Counts AI calls per person and for the whole site, and gives failed ones back | `backend/ai_quota.py#consume` | `backend/tests/test_ai.py` |
| Statuses | The one list of task statuses | `backend/task_status.py#TASK_STATUSES` | `backend/tests/test_status_contract.py` |
| Request and answer shapes | Checks what comes in, shapes what goes out | `backend/schemas.py#TaskCreate` | `backend/tests/test_tasks.py` |
| Database | Tables, connection and sessions | `backend/models.py#Task`, `backend/database.py#get_db` | `backend/tests/test_migrations.py`, `backend/tests/test_config.py` |
| Migrations | Brings the database to the newest shape | `backend/migrate.py#upgrade_to_head`, `backend/migrations` | `backend/tests/test_migrations.py` |
| Sample workspace | The read-only demo account and its tasks | `backend/demo.py#is_demo_user`, `backend/seed_demo.py#seed_demo` | `backend/tests/test_seed_demo.py`, `backend/tests/test_public_demo.py` |
| Backend tests | A fresh in-memory database and a fake clock for each test | `backend/tests` | `backend/tests/conftest.py` |
| Pages and addresses | Which page an address opens | `frontend/src/App.tsx#App`, `frontend/src/main.tsx`, `frontend/src/pages` | `frontend/src/test/pages.test.tsx`, `frontend/src/test/dashboard.test.tsx` |
| Calls to the API | Sends the token, ends the session on a 401, pages through tasks | `frontend/src/services/api.ts#getTaskPage` | `frontend/src/test/paging.test.tsx`, `frontend/src/test/authFailures.test.tsx` |
| Session in the browser | Keeps the token and knows if this is the sample | `frontend/src/context/AuthContext.tsx#AuthProvider` | `frontend/src/test/authFailures.test.tsx` |
| Tasks in the browser | The loaded list, changes shown at once and undone on failure | `frontend/src/context/TasksContext.tsx#TasksProvider` | `frontend/src/test/tasksContext.test.tsx` |
| Hooks | One task, moving and deleting, AI helpers, the sign-in form | `frontend/src/hooks` | `frontend/src/test/notesToTask.test.tsx`, `frontend/src/test/rateLimit.test.tsx` |
| Screen parts | List, board, dialogs, menu, message at the bottom, icons | `frontend/src/components` | `frontend/src/test/dashboard.test.tsx` |
| Helpers | Error texts, length limits, status names, sample tasks for the landing page | `frontend/src/utils` | `frontend/src/test/rateLimit.test.tsx` |
| Types and look | Shapes shared by the front end, the one stylesheet, the font | `frontend/src/types/index.ts`, `frontend/src/index.css`, `frontend/src/vite-env.d.ts` | `backend/tests/test_status_contract.py` |
| Front end tests | The app with a mocked API | `frontend/src/test` | `frontend/e2e/tasks.e2e.ts` |

Colours, spacing and behaviour of the screens are in [design.md](design.md).
