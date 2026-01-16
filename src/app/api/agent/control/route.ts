import { NextResponse } from "next/server";
import { getAgentStatus, startAgent, stopAgent } from "@/lib/agent";

export async function GET() {
  return NextResponse.json(getAgentStatus());
}

export async function POST(request: Request) {
  try {
    const { action, taskIds } = await request.json();

    if (action === "start") {
      if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
        return NextResponse.json(
          { error: "At least one task ID is required to start the agent" },
          { status: 400 }
        );
      }
      return NextResponse.json(startAgent(taskIds));
    } else if (action === "stop") {
      return NextResponse.json(stopAgent());
    } else {
      return NextResponse.json(
        { error: "Invalid action. Use 'start' or 'stop'" },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Error controlling agent:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to control agent",
      },
      { status: 500 }
    );
  }
}
