import { getSettings } from "./settings";

const GITHUB_API = "https://api.github.com";

interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  labels: Array<{ name: string }>;
  html_url: string;
  created_at: string;
  updated_at: string;
  state: string;
  pull_request?: object;
}

interface Task {
  id: number;
  title: string;
  body: string;
  labels: string[];
  priority: "p1" | "p2" | "p3" | null;
  status: "ready" | "active" | "review" | "done";
  url: string;
  prUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GitHubPR {
  number: number;
  html_url: string;
  title: string;
  body: string | null;
}

function getStatusFromLabels(labels: string[], state: string, hasPR: boolean): Task["status"] {
  if (state === "closed") return "done";
  if (labels.includes("done")) return "done";
  if (labels.includes("review") || hasPR) return "review";
  if (labels.includes("active")) return "active";
  return "ready";
}

function getPriorityFromLabels(labels: string[]): Task["priority"] {
  if (labels.includes("p1")) return "p1";
  if (labels.includes("p2")) return "p2";
  if (labels.includes("p3")) return "p3";
  return null;
}

function issueToTask(issue: GitHubIssue, prUrl?: string | null): Task {
  const labels = issue.labels.map((l) => l.name);
  return {
    id: issue.number,
    title: issue.title,
    body: issue.body || "",
    labels,
    priority: getPriorityFromLabels(labels),
    status: getStatusFromLabels(labels, issue.state, !!issue.pull_request),
    url: issue.html_url,
    prUrl: prUrl ?? null,
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
  };
}

// Find PRs that reference a specific issue
async function findPRsForIssue(repo: string, token: string, issueNumber: number): Promise<string | null> {
  try {
    // Search for PRs that mention this issue in their body
    const searchQuery = encodeURIComponent(`repo:${repo} is:pr ${issueNumber} in:body`);
    const response = await fetch(`${GITHUB_API}/search/issues?q=${searchQuery}&per_page=5`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    // Return the first PR's URL that mentions this issue
    if (data.items && data.items.length > 0) {
      // Find a PR that specifically fixes/closes this issue
      for (const item of data.items) {
        const body = (item.body || "").toLowerCase();
        if (
          body.includes(`fixes #${issueNumber}`) ||
          body.includes(`closes #${issueNumber}`) ||
          body.includes(`resolves #${issueNumber}`) ||
          body.includes(`fix #${issueNumber}`) ||
          body.includes(`close #${issueNumber}`) ||
          body.includes(`resolve #${issueNumber}`)
        ) {
          return item.html_url;
        }
      }
      // Otherwise return the first PR that mentions the issue
      return data.items[0].html_url;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchIssues(): Promise<Task[]> {
  const settings = getSettings();
  const { repo, token } = settings;

  if (!repo || !token) {
    console.warn("GitHub credentials not configured");
    return [];
  }

  const response = await fetch(`${GITHUB_API}/repos/${repo}/issues?state=all&per_page=100`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    next: { revalidate: 0 },
  });

  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }

  const issues: GitHubIssue[] = await response.json();
  
  // Convert to tasks first
  const tasks = issues.map((issue) => issueToTask(issue));
  
  // For review tasks, try to find associated PRs
  const tasksWithPRs = await Promise.all(
    tasks.map(async (task) => {
      if (task.status === "review" && !task.prUrl) {
        const prUrl = await findPRsForIssue(repo, token, task.id);
        return { ...task, prUrl };
      }
      return task;
    })
  );
  
  return tasksWithPRs;
}

export async function createIssue(
  title: string,
  body: string,
  priority: string
): Promise<Task> {
  const settings = getSettings();
  const { repo, token } = settings;

  if (!repo || !token) {
    throw new Error("GitHub credentials not configured");
  }

  const labels = [priority];

  const response = await fetch(`${GITHUB_API}/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title, body, labels }),
  });

  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }

  const issue: GitHubIssue = await response.json();
  return issueToTask(issue);
}

const STATUS_LABELS = ["active", "review", "done"] as const;

export async function createPullRequest(
  branchName: string,
  issueNumber: number,
  title?: string
): Promise<{ prUrl: string; prNumber: number }> {
  const settings = getSettings();
  const { repo, token } = settings;

  if (!repo || !token) {
    throw new Error("GitHub credentials not configured");
  }

  // Get the issue details for context
  const issueResponse = await fetch(`${GITHUB_API}/repos/${repo}/issues/${issueNumber}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  let issueTitle = `Issue #${issueNumber}`;
  let issueBody = "";
  let issueUrl = `https://github.com/${repo}/issues/${issueNumber}`;
  if (issueResponse.ok) {
    const issue: GitHubIssue = await issueResponse.json();
    issueTitle = issue.title;
    issueBody = issue.body || "";
    issueUrl = issue.html_url;
  }

  // Truncate issue body if too long
  const truncatedBody = issueBody.length > 500 
    ? issueBody.slice(0, 500) + "..." 
    : issueBody;

  const prTitle = title || `[Ralph] ${issueTitle}`;
  const prBody = `This PR was automatically created by Ralph Agent.

## Related Issue

**Fixes #${issueNumber}** - [${issueTitle}](${issueUrl})

${truncatedBody ? `### Issue Description\n\n${truncatedBody}\n` : ""}
## Changes

- Implemented fix/feature for issue #${issueNumber}
- Updated progress tracking

---
*This PR is ready for review.*`;

  const response = await fetch(`${GITHUB_API}/repos/${repo}/pulls`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: prTitle,
      body: prBody,
      head: branchName,
      base: "main",
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      `Failed to create PR: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`
    );
  }

  const pr: GitHubPR = await response.json();
  return {
    prUrl: pr.html_url,
    prNumber: pr.number,
  };
}

export async function updateIssueStatus(
  issueNumber: number,
  newStatus: Task["status"]
): Promise<Task> {
  const settings = getSettings();
  const { repo, token } = settings;

  if (!repo || !token) {
    throw new Error("GitHub credentials not configured");
  }

  // First, get the current issue to preserve other labels
  const getResponse = await fetch(`${GITHUB_API}/repos/${repo}/issues/${issueNumber}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (!getResponse.ok) {
    throw new Error(`GitHub API error: ${getResponse.status} ${getResponse.statusText}`);
  }

  const issue: GitHubIssue = await getResponse.json();
  
  // Remove old status labels and add the new one
  const currentLabels = issue.labels.map((l) => l.name);
  const nonStatusLabels = currentLabels.filter((l) => !STATUS_LABELS.includes(l as typeof STATUS_LABELS[number]));
  
  // Add the new status label (except for "ready" which has no label)
  const newLabels = newStatus === "ready" 
    ? nonStatusLabels 
    : [...nonStatusLabels, newStatus];

  const updateResponse = await fetch(`${GITHUB_API}/repos/${repo}/issues/${issueNumber}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ labels: newLabels }),
  });

  if (!updateResponse.ok) {
    throw new Error(`GitHub API error: ${updateResponse.status} ${updateResponse.statusText}`);
  }

  const updatedIssue: GitHubIssue = await updateResponse.json();
  return issueToTask(updatedIssue);
}
