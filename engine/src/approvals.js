// Nolan's approval step for articles. Unless AUTO_PUBLISH=true, the daily job only publishes articles approved here.
const TEXT = /^content\/articles\/[a-z0-9-]+\.md$/;

export async function listArticles(db) {
  return (await db.query("SELECT slug, title, created_at, approved_at, branch IS NOT NULL AS publishing FROM articles WHERE status = 'vetted' ORDER BY created_at")).rows
    .map((r) => ({ slug: r.slug, title: r.title, created_at: r.created_at, state: r.approved_at ? (r.publishing ? 'publishing' : 'approved') : 'waiting for approval' }));
}

export async function readArticle(db, slug) {
  const r = (await db.query('SELECT slug, title, status, approved_at, files FROM articles WHERE slug = $1', [slug])).rows[0];
  if (!r) return null;
  return { slug: r.slug, title: r.title, status: r.status, approved_at: r.approved_at, text: Object.entries(r.files || {}).filter(([k]) => TEXT.test(k)).map(([, v]) => v).join('\n') };
}

export async function decideArticle(db, slug, decision) {
  const sql = decision === 'approve'
    ? "UPDATE articles SET approved_at = COALESCE(approved_at, now()), updated_at = now() WHERE slug = $1 AND status = 'vetted' RETURNING slug"
    : "UPDATE articles SET status = 'rejected_quality', status_reason = 'Declined by the owner', approved_at = NULL, updated_at = now() WHERE slug = $1 AND status = 'vetted' AND branch IS NULL RETURNING slug";
  const ok = (await db.query(sql, [slug])).rows.length > 0;
  if (ok && decision === 'reject') await db.query("UPDATE accomplishments SET status = 'rejected_quality', status_reason = 'Declined by the owner' WHERE article_slug = $1", [slug]);
  return ok;
}
