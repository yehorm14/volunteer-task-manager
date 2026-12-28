# Sign in

Every attempt counts against the limit for that address, right or wrong. An unknown email costs the same time as a known one, so the answer does not show who has an account. The browser keeps the token, and any later 401 ends the session.

```mermaid
sequenceDiagram
  participant Person
  participant Form
  participant Session
  participant Client
  participant Limit
  participant Accounts
  participant Tokens
  Person->>Form: email and password
  Form->>Session: login
  Session->>Client: login
  Client->>Limit: POST /auth/login
  alt too many attempts from this address
    Limit-->>Form: 429, how many seconds to wait
  else allowed
    Limit->>Accounts: look up the lower-case email
    Accounts->>Tokens: check the password
    alt wrong, unknown or switched off
      Accounts-->>Form: 401, the same text for all three
    else right
      Accounts->>Tokens: make a token
      Accounts-->>Session: token, kept in the browser
      Form-->>Person: the task list
    end
  end
  %% Person = outside
  %% Form = frontend/src/hooks/useAuthForm.ts#useAuthForm
  %% Session = frontend/src/context/AuthContext.tsx#AuthProvider
  %% Client = frontend/src/services/api.ts#login
  %% Limit = backend/rate_limit.py#limit_auth_attempts
  %% Accounts = backend/routers/auth.py#login_for_access_token
  %% Tokens = backend/auth.py#create_access_token
```
