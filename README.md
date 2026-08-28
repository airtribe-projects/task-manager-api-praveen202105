# Task Manager API

A RESTful API built with Node.js and Express for managing an in-memory list of
tasks. It supports CRUD operations, validation, filtering, sorting, and task
priorities.

## Requirements

- Node.js 18 or newer
- npm

## Setup

```bash
git clone https://github.com/airtribe-projects/task-manager-api-praveen202105.git
cd task-manager-api-praveen202105
npm install
npm start
```

The server runs on `http://localhost:3000` by default. Set the `PORT`
environment variable to use another port:

```bash
PORT=4000 npm start
```

## Task schema

```json
{
  "id": 16,
  "title": "Create a new project",
  "description": "Create a new project using Express",
  "completed": false,
  "priority": "medium"
}
```

`title`, `description`, and `completed` are required when creating or replacing
a task. `priority` is optional and defaults to `medium`. Supported priority
values are `low`, `medium`, and `high`.

## API endpoints

| Method | Endpoint | Description | Success status |
| --- | --- | --- | --- |
| `GET` | `/tasks` | List tasks, with optional filters and sorting | `200` |
| `GET` | `/tasks/:id` | Get one task by ID | `200` |
| `POST` | `/tasks` | Create a task | `201` |
| `PUT` | `/tasks/:id` | Completely update a task | `200` |
| `DELETE` | `/tasks/:id` | Delete a task | `200` |

### Create a task

```bash
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Write API documentation",
    "description": "Document every Task Manager endpoint",
    "completed": false,
    "priority": "high"
  }'
```

### Get or update a task

```bash
curl http://localhost:3000/tasks/1

curl -X PUT http://localhost:3000/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Set up environment",
    "description": "Install Node.js, npm, and git",
    "completed": true,
    "priority": "low"
  }'
```

`PUT` uses full-replacement semantics, so `title`, `description`, and
`completed` must all be supplied. If `priority` is omitted, the task's existing
priority is preserved.

### Delete a task

```bash
curl -X DELETE http://localhost:3000/tasks/1
```

## Filtering and sorting

`GET /tasks` accepts these query parameters:

| Parameter | Accepted values | Behavior |
| --- | --- | --- |
| `completed` | `true`, `false` | Filter by completion status |
| `priority` | `low`, `medium`, `high` | Filter by priority |
| `sortBy` | `id`, `title`, `description`, `completed`, `priority` | Select the sort field |
| `order` | `asc`, `desc` | Select sort direction; defaults to `asc` |

Filters can be combined with sorting:

```bash
curl "http://localhost:3000/tasks?completed=false&priority=high"
curl "http://localhost:3000/tasks?sortBy=title&order=asc"
curl "http://localhost:3000/tasks?sortBy=priority&order=desc"
```

Supplying `order` without `sortBy` sorts by `id`.

## Validation and errors

Validation failures and malformed IDs/query values return `400 Bad Request`.
Missing tasks and routes return `404 Not Found`. Errors use a consistent JSON
shape:

```json
{
  "error": "Task not found"
}
```

## Tests

Run the Airtribe grader tests and the extended Supertest suite with:

```bash
npm test
```

## Storage behavior

Tasks are loaded from `task.json` once when the process starts and then kept in
memory. Creates, updates, and deletes are intentionally reset whenever the
server restarts; the JSON seed file is never modified at runtime.
