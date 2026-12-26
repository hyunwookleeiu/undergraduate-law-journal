import { PDF_BUCKET } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = publicClient();
  // Read as a visitor: drafts are invisible here, and so are their files.
  const { data: article, error } = await db.from("articles").select("pdf_path").eq("slug", slug).maybeSingle();
  if (error) return new Response("The article can’t be loaded right now.", { status: 503 });
  if (!article?.pdf_path) return new Response("Not found", { status: 404 });

  const { data: file } = await db.storage.from(PDF_BUCKET).download(article.pdf_path);
  if (!file) return new Response("The article can’t be loaded right now.", { status: 503 });

  const save = new URL(request.url).searchParams.has("download");
  return new Response(file.stream(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(file.size),
      "Content-Disposition": `${save ? "attachment" : "inline"}; filename="${slug}.pdf"`,
      "Cache-Control": "public, max-age=0, s-maxage=3600",
    },
  });
}
