import { NextResponse } from "next/server";
import { fetchIssues, createIssue } from "@/lib/github";
import { readProgressLog } from "@/lib/agent";

export async function GET() {
  try {
    const [tasks, progressLog] = await Promise.all([
      fetchIssues(),
      readProgressLog(),
    ]);

    return NextResponse.json({ tasks, progressLog });
  } catch (error) {
    console.error("Error fetching issues:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch issues" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { title, body, priority } = await request.json();

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    const task = await createIssue(title, body || "", priority || "p2");
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error("Error creating issue:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create issue" },
      { status: 500 }
    );
  }
}
