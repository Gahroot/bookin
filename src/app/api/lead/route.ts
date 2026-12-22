import 'server-only'
import { submitInquiry } from '@/lib/lead/submit'

export async function POST(request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }
  const result = await submitInquiry(body)
  return Response.json(result.body, { status: result.status })
}
