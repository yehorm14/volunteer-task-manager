# Data

A task belongs to one person. AI calls are counted in one row per person and UTC day.

```mermaid
erDiagram
  User ||--o{ Task : owns
  User ||--o{ AiUsage : "is counted in"
  User {
    int id
    string email "unique, whatever the case"
    string hashed_password
    bool is_active
    bool is_demo
  }
  Task {
    int id
    string title
    string description
    string status "pending, in_progress or completed"
    int owner_id
  }
  AiUsage {
    int user_id
    date day
    int count
  }
  %% User = backend/models.py#User
  %% Task = backend/models.py#Task
  %% AiUsage = backend/models.py#AiUsage
```
