# Ralph Agent Dashboard

A Next.js 15 application that provides a visual interface for managing GitHub issues as agent tasks, with live status updates and agent loop controls.

## Features

- **Kanban Board**: 4 columns (Ready, Active, Review, Done) populated from GitHub issues
- **Agent Status Panel**: Shows current task, live activity, progress log, and running state
- **Agent Controls**: Start/Stop buttons that spawn or kill the `ralph` script process
- **Add Task**: Modal to create new GitHub issues with priority labels
- **Auto-refresh**: Polls every 15 seconds for updated issue states

## Architecture

```
src/
├── app/
│   ├── page.tsx              # Main dashboard (client component)
│   ├── layout.tsx            # Root layout with fonts
│   ├── globals.css           # Tailwind + custom vars
│   └── api/
│       ├── agent-loop/
│       │   └── route.ts      # GET issues, POST create issue
│       └── agent/
│           └── control/
│               └── route.ts  # POST start/stop agent
├── components/
│   ├── KanbanColumn.tsx      # Column with title, count badge, task list
│   ├── TaskCard.tsx          # Task display with priority, labels, link
│   ├── AgentPanel.tsx        # Status, controls, current task display
│   ├── AddTaskModal.tsx      # Form modal for creating tasks
│   └── ProgressLog.tsx       # Progress entries display
└── lib/
    ├── github.ts             # GitHub API helpers
    └── agent.ts              # Agent process management
```

## Setup

### Prerequisites

- Node.js 18+
- A GitHub repository to track issues
- A GitHub personal access token with `repo` scope

### Installation

```bash
npm install
```

### Configuration

Copy the example environment file and configure your GitHub credentials:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your values:

```
AGENT_LOOP_REPO="owner/repo"       # GitHub repo to monitor
AGENT_LOOP_TOKEN="ghp_xxxxx"       # GitHub token with repo scope
```

### Running

Development:

```bash
npm run dev
```

Production:

```bash
npm run build
npm start
```

## How It Works

### Issue-to-Column Mapping

Issues are mapped to Kanban columns based on their labels and state:

| Status | Condition |
|--------|-----------|
| Done | Issue closed OR has `done` label |
| Review | Has `review` label OR has linked PR |
| Active | Has `active` label |
| Ready | Default (no status labels) |

### Priority Labels

Issues can be tagged with priority labels that display as colored badges:

- `p1` - High priority (red)
- `p2` - Medium priority (yellow)
- `p3` - Low priority (green)

### Agent Process

The dashboard can start/stop a `ralph` bash script located in the project root. The agent library:

1. Spawns the script as a child process
2. Captures stdout/stderr for activity display
3. Handles graceful shutdown (SIGTERM, then SIGKILL after 5s)
4. Reads progress from `progress.txt`

## API Endpoints

### GET /api/agent-loop

Returns all issues from the configured GitHub repository as tasks.

### POST /api/agent-loop

Creates a new GitHub issue.

**Body:**
```json
{
  "title": "Task title",
  "body": "Task description",
  "priority": "p1"
}
```

### GET /api/agent/control

Returns the current agent status.

### POST /api/agent/control

Starts or stops the agent process.

**Body:**
```json
{
  "action": "start" | "stop"
}
```

## Design

The UI uses a warm amber + charcoal color palette with:

- JetBrains Mono for code elements
- Fraunces for headings
- Inter for body text
- Subtle grain texture overlay
- Glowing status indicators
- Staggered fade-in animations

## License

MIT
