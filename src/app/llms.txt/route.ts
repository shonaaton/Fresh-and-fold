import { getPublicInfo, llmsTxt } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const body = llmsTxt(await getPublicInfo());
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
