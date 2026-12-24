# Noteform

![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![React 19](https://img.shields.io/badge/React-19-087EA4)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)
![Node.js 22](https://img.shields.io/badge/Node.js-22-43853D)
![Zod](https://img.shields.io/badge/Zod-3E67B1)
![Docker](https://img.shields.io/badge/Docker-2496ED)

Noteform turns meeting notes, project handoffs, and personal reminders into a list of tasks with priorities and deadlines. It helps readers pick out commitments buried in discussion and review them alongside the original notes.

**Try it without an API key.** The default provider runs locally. An optional OpenAI provider handles free-form notes through the same extraction API.

[Quick start](#quick-start) · [Architecture](#architecture) · [Docker](#docker) · [API](#api) · [Verification](#verification)

![Noteform showing sample notes alongside three tasks with high, medium, and low priorities](docs/images/noteform-demo.png)

*In mock mode, Noteform extracts three tasks from the sample notes and converts “tomorrow” and “in 3 days” into calendar dates.*

## Architecture

```mermaid
flowchart TD
    UI["React frontend"] -->|Notes and time zone| API["Next.js REST API<br/>POST /api/tasks/extract"]
    API -->|Validated request| Service["Extraction service"]
    Service --> Provider{"LLMProvider interface"}
    Provider -->|mock| Mock["Local English rules"]
    Provider -->|openai| OpenAI["OpenAI Chat Completions<br/>Strict JSON Schema"]
    Mock --> Validate["Zod validation of task candidates"]
    OpenAI --> Validate
    Validate --> Resolve["Check quoted evidence and resolve dates"]
    Resolve --> Output["Validated task list<br/>ID, name, priority, deadline"]
    Output -->|JSON response| UI
```

### Engineering decisions

- **One provider interface.** The [provider factory](src/providers/provider-factory.ts) selects a local mock or OpenAI at runtime. Both return candidate tasks through the same contract, so tests can inject responses without a network call.
- **Structured output with independent validation.** The [OpenAI adapter](src/providers/openai.provider.ts) requests a strict JSON schema derived from Zod. A valid JSON object can still contain an invented date or a deadline assigned to the wrong task. The [service](src/services/task-extraction.service.ts) treats both providers as untrusted, validates the entire list, assigns UUIDs, and checks the [public response schema](src/domain/task.schema.ts).
- **Deterministic calendar arithmetic.** The provider quotes a date expression in `deadlineText`. The [resolver](src/domain/deadline.ts) checks the source notes and surrounding language before calculating a date. Given a local date of December 30, 2026, “in 3 days” resolves to January 2, 2027. If the provider returns only “3 days”, the task survives with a `null` deadline.
- **Explicit failures.** Malformed task lists fail the request. [Error handling](src/lib/errors.ts) maps configuration failures, rate limits, timeouts, and invalid output to stable codes and user-facing messages. The UI preserves notes for retry. Provider failures never silently switch to mock mode.

## Quick start

Use Node.js 22.13+ and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000), choose **Try example**, then **Extract tasks**. In mock mode, the sample yields three tasks and skips the observation. Editing the input clears earlier results. Refreshing clears the workspace.

For predictable mock results, start each line with an action such as “Send”, “Review”, or “Call”. Put the date at the end and use “Urgent:” or “Optional:” to set priority.

### Optional OpenAI configuration

Copy [`.env.example`](.env.example) to `.env.local` if you do not already have one. Configure the following server variables and restart the app.

| Variable | Purpose |
| --- | --- |
| `LLM_PROVIDER` | Defaults to `mock`. Set to `openai` for live extraction. |
| `OPENAI_API_KEY` | Server-side key required in OpenAI mode. |
| `OPENAI_MODEL` | Model available to your account that supports Chat Completions with strict JSON Schema. |
| `LLM_TIMEOUT_MS` | Optional provider timeout in milliseconds. Defaults to `30000`. |

**Live extraction sends notes to OpenAI and may incur charges.** Never commit local environment files or prefix credentials with `NEXT_PUBLIC_`. Set `LLM_PROVIDER=mock` and restart to return to local extraction.

## Docker

Build from the repository root with Docker Desktop or Docker Engine running.
Keep `package-lock.json` in Git alongside `package.json`. The build uses
`npm ci` and copies the Next.js standalone server and static assets into
a Node.js 22 slim image. The server runs as the unprivileged `node` user.

```sh
docker build -t noteform:local .
docker run --rm --name noteform -p 127.0.0.1:3000:3000 -e LLM_PROVIDER=mock noteform:local
```

Open [localhost:3000](http://localhost:3000) or run the API example below
in another terminal. Check that `meta.provider` is `mock`, the default.
Stop the container with Ctrl+C before switching modes.

For OpenAI mode, set `OPENAI_API_KEY` and `OPENAI_MODEL` in your shell
through your secret manager. Pass them by name at runtime.

```sh
docker run --rm --name noteform -p 127.0.0.1:3000:3000 \
  -e LLM_PROVIDER=openai -e OPENAI_API_KEY -e OPENAI_MODEL noteform:local
```

Optionally add `-e LLM_TIMEOUT_MS=30000` before the image name.
OpenAI extractions can incur charges. Never pass credentials as build
arguments. Docker administrators can inspect container environment variables.
The build context excludes local environment files. If you add new asset
directories, update both `.dockerignore` and the Dockerfile to include them.

## API

### `POST /api/tasks/extract`

Send JSON with a nonblank `notes` string of up to 10,000 characters and an optional IANA `timezone`. The browser supplies its local time zone. Direct requests default to UTC.

```sh
curl -X POST http://localhost:3000/api/tasks/extract \
  -H 'Content-Type: application/json' \
  -d '{"notes":"Call Mia by 2027-01-03. Optional: Buy milk.","timezone":"Asia/Shanghai"}'
```

Example mock response with illustrative UUIDs

```json
{
  "success": true,
  "meta": { "provider": "mock" },
  "data": {
    "tasks": [
      {
        "id": "78f2db3a-04b9-4da0-92ed-10274639e7c9",
        "name": "Call Mia",
        "priority": "medium",
        "deadline": "2027-01-03"
      },
      {
        "id": "a1e9b875-9f48-4c54-a3a6-64378c61d49a",
        "name": "Buy milk",
        "priority": "low",
        "deadline": null
      }
    ]
  }
}
```

A successful response contains up to 50 tasks. An empty array means no actions were detected. Each task has a fresh UUID, a 1–300 character name, a priority of `high`, `medium`, or `low`, and a `YYYY-MM-DD` deadline or `null`.

Errors return `success: false`, `error.code`, and `error.message`.

| HTTP status | Error code |
| --- | --- |
| 400 / 413 | `INVALID_INPUT` / `INPUT_TOO_LARGE` |
| 429 | `RATE_LIMITED` |
| 500 | `CONFIGURATION_ERROR` or `INTERNAL_ERROR` |
| 502 / 503 / 504 | `INVALID_LLM_OUTPUT` / `PROVIDER_UNAVAILABLE` / `PROVIDER_TIMEOUT` |

## Verification

| Scope | Evidence |
| --- | --- |
| Automated tests | **40 passed locally** across [38 core tests](tests/core.test.ts) and [2 UI tests](tests/ui.test.tsx). Cases cover calendar rules, validation, provider errors, multi-task deadlines, retries, and empty results. |
| Code quality | ESLint, TypeScript, Vitest with coverage, and the Next.js production build passed locally on Node.js 22. |
| Docker | Verified locally on Linux ARM64. The non-root container served HTML and CSS, extracted mock tasks, and rejected blank input. The workflow smoke test also passed locally with external networking disabled. |
| Live OpenAI | Manual checks resolved “in 3 days” in isolation. Longer meeting notes have produced a missing deadline. Automated tests stub the OpenAI transport. |
| GitHub Actions | Workflow configured. **Hosted execution and cache behavior remain unverified.** |

Run the checks locally after `npm ci`. No API credentials are required.

```sh
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm start
```

The [CI workflow](.github/workflows/ci.yml) targets pushes and pull requests on Ubuntu with Node.js 22. It caches npm downloads using the lockfile, runs `npm ci` and the checks through the production build, then builds the Docker image. Its isolated smoke test checks for an absent API key, loads the homepage, and verifies the mock provider, task name, and deadline. CI requests read-only repository contents access and does not publish images or deploy.

## Limitations and future improvements

- **Deadline omissions.** A model can omit evidence or associate a date with the wrong task. Review results against the source. Add multi-task evaluation cases to distinguish extraction errors from resolver rejections.
- **Date vocabulary.** Supported forms include ISO dates, “December 25, 2027”, “today”, “tomorrow”, and “in 3 days”. Weekdays and incomplete dates remain unresolved. Expand support with explicit ambiguity rules and calendar tests.
- **Persistence and identity.** There is no database, account system, or authentication. Saved workspaces would require storage, access controls, and a retention policy.
- **Public deployment.** The API is intended for local use. Before exposing it publicly, add authentication, rate limiting, request size limits at the network boundary, and controls on provider spend. Public deployment has not been verified.
