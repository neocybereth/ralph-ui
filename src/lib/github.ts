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
  createdAt: string;
  updatedAt: string;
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

function issueToTask(issue: GitHubIssue): Task {
  const labels = issue.labels.map((l) => l.name);
  return {
    id: issue.number,
    title: issue.title,
    body: issue.body || "",
    labels,
    priority: getPriorityFromLabels(labels),
    status: getStatusFromLabels(labels, issue.state, !!issue.pull_request),
    url: issue.html_url,
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
  };
}

export async function fetchIssues(): Promise<Task[]> {
  const repo = process.env.AGENT_LOOP_REPO;
  const token = process.env.AGENT_LOOP_TOKEN;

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
  return issues.map(issueToTask);
}

export async function createIssue(
  title: string,
  body: string,
  priority: string
): Promise<Task> {
  const repo = process.env.AGENT_LOOP_REPO;
  const token = process.env.AGENT_LOOP_TOKEN;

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
