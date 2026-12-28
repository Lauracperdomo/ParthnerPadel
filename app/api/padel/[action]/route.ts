import { postPadelAction } from "../../../../lib/server/padel-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return postPadelAction(request, action);
}
