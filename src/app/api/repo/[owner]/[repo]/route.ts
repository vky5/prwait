import { NextResponse } from "next/server";
import { getRepoStats } from "@/lib/get-repo-stats";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> },
) {
  const { owner, repo } = await params;
  const result = await getRepoStats(owner, repo);
  return NextResponse.json(result);
}
