# Notes to a task

An AI call is counted before OpenAI is asked and given back when anything fails, so an outage costs nobody their daily calls. Without a key nothing is counted.

```mermaid
sequenceDiagram
  participant Person
  participant Dialog
  participant Api
  participant Key
  participant Quota
  participant OpenAI
  participant Database
  Person->>Dialog: paste notes
  Dialog->>Api: POST /tasks/extract
  Api->>Key: get a client
  alt no key is set
    Key-->>Dialog: 503, AI is off
  else a key is set
    Api->>Quota: consume
    alt the person or the site is over the daily limit
      Quota-->>Dialog: 429
    else
      Api->>OpenAI: notes, asking for a title and a description
      alt an answer that fits
        OpenAI-->>Api: title and description
        Api->>Database: save the task
        Api-->>Dialog: the task opens
      else refused, unusable or not reachable after two tries
        Api->>Quota: refund
        Api-->>Dialog: what went wrong, the notes stay
      end
    end
  end
  %% Person = outside
  %% OpenAI = outside
  %% Dialog = frontend/src/hooks/useAiTools.ts#useNotesToTask
  %% Api = backend/routers/ai.py#extract_task_from_notes
  %% Key = backend/ai_client.py#get_async_openai_client
  %% Quota = backend/ai_quota.py#consume
  %% Database = backend/models.py#Task
```
