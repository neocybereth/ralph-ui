# Ralph Agent Dashboard

Build a Next.js 16 application with Tailwind CSS that provides a visual interface for managing GitHub issues as agent tasks, with live status updates and agent loop controls.

## Architecture

```mermaid
flowchart TD
    subgraph ui [Frontend UI]
        Dashboard[Dashboard Page]
        Kanban[Kanban Board]
        AgentPanel[Agent Status Panel]
        AddTask[Add Task Modal]
    end

    subgraph api [API Routes]
        AgentLoopAPI["/api/agent-loop"]
        ControlAPI["/api/agent/control"]
    end

    subgraph external [External Services]
        GitHub[GitHub API]
        AgentProcess[Ralph Agent Process]
    end

    Dashboard --> AgentPanel
    Dashboard --> Kanban
    Dashboard --> AddTask
    AgentPanel --> ControlAPI
    Kanban --> AgentLoopAPI
    AddTask --> AgentLoopAPI
    AgentLoopAPI --> GitHub
    ControlAPI --> AgentProcess
```

## Key Features

1. **Kanban Board**: 4 columns (Ready, Active, Review, Done) populated from GitHub issues
2. **Agent Status Panel**: Shows current task, live activity, progress log, running state
3. **Agent Controls**: Start/Stop buttons that spawn or kill the `ralph` script process
4. **Add Task**: Modal to create new GitHub issues with priority labels
5. **Auto-refresh**: Polls every 15 seconds for updated issue states

## Project Structure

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
│   ├── KanbanColumn.tsx
│   ├── TaskCard.tsx
│   ├── AgentPanel.tsx
│   ├── AddTaskModal.tsx
│   └── ProgressLog.tsx
└── lib/
    ├── github.ts             # GitHub API helpers
    └── agent.ts              # Agent process management
```

## Environment Variables

```
AGENT_LOOP_REPO="owner/repo"       # GitHub repo to monitor
AGENT_LOOP_TOKEN="ghp_xxxxx"       # GitHub token with repo scope
```

## Design Direction

Moving away from the generic blue/slate palette toward a **warm amber + charcoal** theme with:

- Iosevka or JetBrains Mono for code elements
- Fraunces or Playfair Display for headings
- Subtle grain texture overlay
- Glowing status indicators
- Staggered fade-in animations on load

## Implementation Notes

- The agent control endpoint will spawn/kill the existing `ralph` bash script
- Issue-to-column mapping based on labels (active, review, done) and PR state
- Priority derived from p1/p2/p3 labels
- Progress log read from `progress.txt` in the repo
- Write a README.md to explain the architecture and how it works

## Implementation Status

### Completed

- [x] **Project Setup**: Initialized Next.js 15 project with TypeScript and Tailwind CSS
- [x] **Core Layout**: Created root layout with Google Fonts (Inter, JetBrains Mono, Fraunces)
- [x] **Design System**: Implemented warm amber + charcoal theme with CSS variables
- [x] **Dashboard Page**: Main client component with state management and auto-refresh (15s polling)
- [x] **Kanban Board**: 4-column layout (Ready, Active, Review, Done) with task cards
- [x] **Task Cards**: Display title, description, priority badges, and labels
- [x] **Agent Panel**: Status display, current task, activity log, Start/Stop controls
- [x] **Progress Log**: Component showing recent progress entries
- [x] **Add Task Modal**: Form to create new GitHub issues with priority selection
- [x] **GitHub API Integration**: Fetch issues, create issues, map labels to status/priority
- [x] **Agent Process Management**: Start/stop ralph script, track PID and activity
- [x] **API Routes**: `/api/agent-loop` (GET/POST) and `/api/agent/control` (GET/POST)
- [x] **Visual Polish**: Grain texture overlay, glowing status indicators, staggered animations
- [x] **README.md**: Write documentation explaining architecture and usage

### Pending

None - all tasks complete!
