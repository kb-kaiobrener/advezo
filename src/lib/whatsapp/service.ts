// Helper for Next.js API routes to communicate with the standalone WhatsApp service.
// WHATSAPP_SERVICE_URL defaults to http://localhost:3001 (set for production deployments).

const SERVICE_URL = process.env.WHATSAPP_SERVICE_URL ?? 'http://localhost:3001'
const SERVICE_KEY = process.env.WHATSAPP_SERVICE_API_KEY ?? ''

export async function callWhatsappService(
  method: string,
  path: string,
  body?: unknown,
): Promise<unknown> {
  const res = await fetch(`${SERVICE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': SERVICE_KEY,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(data.error ?? `WhatsApp service error: ${res.status}`)
  }

  return res.json()
}

export async function isServiceAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${SERVICE_URL}/health`, {
      headers: { 'x-api-key': SERVICE_KEY },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    })
    return res.ok
  } catch {
    return false
  }
}
