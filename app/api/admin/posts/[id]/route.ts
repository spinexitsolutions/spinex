import { announce } from "@/lib/seo";
import { getContent } from "@/lib/content-server";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { refreshSite } from "@/lib/refresh";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { oid } from "@/lib/intern-db";
import { cleanPost, postsCol, toPost, uniqueSlug } from "@/lib/post-db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, props: Ctx) {
  const params = await props.params;
  const deny = await guard("blog", "view");
  if (deny) return deny;
  const _id = oid(params.id);
  const doc = _id ? await (await postsCol()).findOne({ _id }) : null;
  if (!doc) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  return NextResponse.json(toPost(doc));
}

export async function PATCH(req: Request, props: Ctx) {
  const params = await props.params;
  const deny = await guard("blog");
  if (deny) return deny;
  const _id = oid(params.id);
  if (!_id) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  const data = cleanPost(await jsonBody(req));
  if (data.title === "") return NextResponse.json({ error: "Add a title." }, { status: 400 });
  if (data.slug !== undefined || data.title !== undefined) {
    data.slug = await uniqueSlug(String(data.slug || data.title || "post"), params.id);
  }
  if (data.status === "published" && !data.publishedAt) data.publishedAt = new Date().toISOString().slice(0, 10);
  const doc = await (await postsCol()).findOneAndUpdate({ _id }, { $set: { ...data, updatedAt: new Date().toISOString() } }, { returnDocument: "after" });
  if (!doc) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  refreshSite("posts");
  // Scheduled posts (a future date) are not announced to search engines yet.
  if (String(doc.status) === "published" && String(doc.publishedAt || "") <= new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)) void getContent().then((c) => announce([`/blog/${String(doc.slug)}`, "/blog"], c)).catch(() => undefined);
  await logActivity(await getSession(), "Blog", data.status === "published" ? "Published / updated a post" : "Edited a post", String(doc.title ?? ""), req);
  return NextResponse.json(toPost(doc));
}

export async function DELETE(_req: Request, props: Ctx) {
  const params = await props.params;
  const deny = await guard("blog");
  if (deny) return deny;
  const _id = oid(params.id);
  if (!_id) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  const gone = await (await postsCol()).findOneAndDelete({ _id }, { projection: { title: 1 } });
  if (gone) await logActivity(await getSession(), "Blog", "Deleted a post", String(gone.title ?? ""), _req);
  refreshSite("posts");
  return NextResponse.json({ ok: true });
}
