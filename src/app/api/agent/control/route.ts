import { NextResponse } from "next/server";
import { getAgentStatus, startAgent, stopAgent } from "@/lib/agent";

export async function GET() {
  return NextResponse.json(getAgentStatus());
}

export async function POST(request: Request) {
  try {
    const { action } = await request.json();

    if (action === "start") {
      return NextResponse.json(startAgent());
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
      { error: error instanceof Error ? error.message : "Failed to control agent" },
      { status: 500 }
    );
  }
}
