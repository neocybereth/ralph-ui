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

## Issue #10 Analysis: Calendar Sync Failure on Todo Creation

### Problem Summary
Creating a todo in the lifeplanner app sometimes fails to sync with Google Calendar, showing "Todo created (calendar sync failed)" message.

### Root Cause Analysis

After thorough code review of the lifeplanner repository's calendar sync implementation, the following issues were identified:

#### 1. **Async Token Refresh Handler (Primary Issue)**
Location: `src/app/lib/googleCalendar.ts` - `getCalendarClient()` function

```typescript
oauth2Client.on("tokens", async (tokens) => {
  // This is async but NOT awaited
  await supabaseServer.from("user_google_tokens").update({...})
});
```

The token refresh callback is asynchronous but runs independently of the main flow. If a token refresh occurs during `createCalendarEvent()`:
- The callback fires to update tokens in the database
- If this update fails (network issue, DB error), it fails silently
- The original API call may succeed with refreshed tokens
- But subsequent calls may fail because the new tokens weren't persisted

#### 2. **Race Condition in Todo-Calendar Linking**
Location: `src/app/api/google-calendar/route.ts` - POST handler

After creating the calendar event, the API updates the todo with the `calendar_event_id`:
```typescript
const { error: updateError } = await supabaseServer
  .from("todos")
  .update({ calendar_event_id: eventId })
  .eq("id", todoId)
```

If this update fails:
- The calendar event exists in Google Calendar
- But the todo has no reference to it (`calendar_event_id` is null)
- Future updates/deletes won't sync the orphaned calendar event

#### 3. **Timezone Handling**
Location: `src/app/todos/page.tsx` - `createGoogleCalendarEvent()`

The client sends `startDate.toISOString()` (UTC), but the server's `formatDateForGoogle()` applies the server's timezone offset. This can cause events to appear at unexpected times.

### Recommended Fixes

1. **Token Refresh Error Handling**: Wrap token refresh in try-catch and implement retry logic
2. **Transactional Calendar Sync**: Use database transactions to ensure todo and calendar event are linked atomically
3. **Explicit Timezone Passing**: Send the user's timezone from client to server for proper event scheduling
4. **Add Retry Mechanism**: Implement exponential backoff for calendar API calls

### Impact
- Users see "calendar sync failed" intermittently
- Orphaned calendar events may accumulate
- Events may appear at wrong times in different timezones

### Issue #10 Implementation (Completed)

The following fixes were implemented in the lifeplanner repository:

#### 1. **Token Refresh Error Handling** (Fixed)
Location: `src/app/lib/googleCalendar.ts`

Added try-catch wrapper and logging to the token refresh callback:
- Errors during token persistence are now logged with user ID for debugging
- Success messages logged for tracking token refresh cycles
- Prevents silent failures that could cause subsequent API calls to fail

#### 2. **Todo-Calendar Linking with Retry** (Fixed)
Location: `src/app/api/google-calendar/route.ts`

Implemented retry mechanism with exponential backoff:
- Up to 3 retry attempts for linking todo to calendar event
- Exponential backoff: 100ms, 200ms, 400ms between retries
- Returns HTTP 207 (Multi-Status) when calendar event created but linking fails
- Logs orphaned events with identifiers for potential cleanup
- Frontend now handles partial success responses

#### 3. **Timezone Support** (Fixed)
Location: Multiple files

- `CalendarEvent` interface extended with optional `timezone` field
- `createCalendarEvent()` and `updateCalendarEvent()` now accept timezone parameter
- Server uses ISO 8601 format with explicit timeZone in Google Calendar API calls
- Frontend passes user's local timezone via `Intl.DateTimeFormat().resolvedOptions().timeZone`
- Falls back to UTC if timezone not provided

**Files Modified:**
- `src/app/lib/googleCalendar.ts` - Token refresh error handling, timezone support
- `src/app/api/google-calendar/route.ts` - Retry logic, timezone parameter
- `src/app/todos/page.tsx` - Pass timezone to API, handle partial success

**Status:** ✅ COMPLETE - All fixes merged to lifeplanner main branch (commit e0edf16)

#### 4. **Invalid Grant Error Handling** (Specification)

The specific error from Issue #10 (`invalid_grant`) indicates the refresh token has been revoked or expired. This can occur when:
- User revoked app access in Google Account settings
- Refresh token expired (6+ months of inactivity)
- User changed their Google password
- OAuth app hit refresh token limit (100 per user)

**Implementation Details:**

##### A. Backend Changes (`src/app/lib/googleCalendar.ts`)

Add helper function to detect invalid_grant errors:
```typescript
function isInvalidGrantError(error: unknown): boolean {
  if (error instanceof Error) {
    return error.message.includes('invalid_grant');
  }
  if (typeof error === 'object' && error !== null) {
    const err = error as { message?: string; code?: string };
    return err.message?.includes('invalid_grant') || err.code === 'invalid_grant';
  }
  return false;
}
```

In `createCalendarEvent()` and other calendar operations, detect and handle invalid_grant:
```typescript
try {
  // ... existing calendar API call
} catch (error) {
  if (isInvalidGrantError(error)) {
    // Clear tokens from database to force re-authentication
    await supabaseServer
      .from("user_google_tokens")
      .delete()
      .eq("user_id", userId);

    console.error(`[Calendar] invalid_grant for user ${userId} - tokens cleared`);
    throw new InvalidGrantError('Google Calendar authentication expired. Please reconnect.');
  }
  throw error;
}
```

##### B. API Route Changes (`src/app/api/google-calendar/route.ts`)

Return REAUTH_REQUIRED status when invalid_grant is detected:
```typescript
} catch (error) {
  console.error("Error creating calendar event:", error);

  // Check for invalid_grant specifically
  if (error instanceof InvalidGrantError ||
      (error instanceof Error && error.message.includes('invalid_grant'))) {
    return NextResponse.json(
      {
        error: "Google Calendar authentication expired",
        code: "REAUTH_REQUIRED",
        message: "Please reconnect your Google Calendar account"
      },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { error: "Failed to create calendar event" },
    { status: 500 }
  );
}
```

##### C. Frontend Changes (`src/app/todos/page.tsx`)

Handle REAUTH_REQUIRED response and show reconnect prompt:
```typescript
const createGoogleCalendarEvent = async (todoData) => {
  try {
    const response = await fetch('/api/google-calendar', {
      method: 'POST',
      body: JSON.stringify({ ...todoData, timezone }),
    });

    if (response.status === 401) {
      const data = await response.json();
      if (data.code === 'REAUTH_REQUIRED') {
        // Show reconnection modal or redirect to OAuth flow
        setShowReconnectModal(true);
        toast.warning('Please reconnect your Google Calendar to sync todos');
        return { success: false, needsReauth: true };
      }
    }

    // ... handle other responses
  } catch (error) {
    console.error('Calendar sync error:', error);
  }
};
```

**Files Modified:**
- `src/app/lib/googleCalendar.ts` - Added `InvalidGrantError` class, `isInvalidGrantError()` helper, `clearUserGoogleTokens()` function, and invalid_grant handling in all calendar operations
- `src/app/api/google-calendar/route.ts` - Returns 401 with REAUTH_REQUIRED code for all handlers (POST, PUT, DELETE)
- `src/app/todos/page.tsx` - Handles REAUTH_REQUIRED response, clears local connection state, shows reconnect prompt with toast notification

**Commit:** 4e45271 - "fix: handle invalid_grant OAuth errors with user-friendly reconnect prompt (#10)"

**Branch:** `ralph/issue-10-invalid-grant` in lifeplanner repository

**Status:** ✅ IMPLEMENTATION COMPLETE - Ready for merge to main

This ensures users get a clear path to resolution (reconnecting their Google account) rather than repeated sync failures with confusing error messages.

## Issue #12: Add Bloodwork Section to Health

### Problem Summary
Users need a way to track their bloodwork results within the Health section of the lifeplanner app.

### Implementation Details

Added a new "Bloodwork" tab to the Health section in the Yearly Plan view, allowing users to:
- Create bloodwork entries to track lab test results
- View bloodwork history organized by year
- Link bloodwork entries to other items (e.g., wellness goals, experiments)
- Add notes, dates, and images to bloodwork entries

### Files Modified

1. **`src/types/item.ts`**
   - Added `bloodwork: Item[]` to the `Categories` interface (line 23)

2. **`src/app/yearly-plan/page.tsx`**
   - Added `bloodwork: []` to `getDefaultCategories()` function (line 56)
   - Added `bloodworkItems: categories.bloodwork` to the Health section in `sectionMap` (line 633)
   - Added `bloodworkItems = []` to the section rendering destructuring (line 867)
   - Added "Bloodwork" tab to the Health section tabs array (lines 953-957)
   - Added "Bloodwork" option to the category dropdown in the edit modal (line 1097)

### User Experience

The Bloodwork tab appears alongside "Wellness" and "Experiments" in the Health section. Users can:
- Click the "+" button to add new bloodwork entries
- Track various lab tests (CBC, lipid panel, metabolic panel, etc.)
- Add test dates for historical tracking
- Attach lab report images
- Link bloodwork to related wellness goals or experiments

**Branch:** `ralph/issue-12-1768619404` in lifeplanner repository

**Commit:** 7a7308c - "feat: add bloodwork section to Health tab (#12)"

**Status:** ✅ IMPLEMENTATION COMPLETE - Pushed to lifeplanner repository
