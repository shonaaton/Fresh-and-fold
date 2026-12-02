import { getPublicInfo, homeMarkdown } from "@/lib/site";

export const revalidate = 3600;

// Markdown version of the homepage. The middleware also serves it at "/" when a
// client sends Accept: text/markdown.
export async function GET() {
  const body = homeMarkdown(await getPublicInfo());
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
  });
}
