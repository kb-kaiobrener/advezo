import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildCopyPrompt, COPY_SYSTEM_PROMPT, type CreativeType, type Objective } from '@/lib/ai/copies'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MODEL = 'claude-haiku-4-5-20251001'

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const body = await req.json() as {
    clientId?: string
    workspaceId?: string
    creativeType?: CreativeType
    objective?: Objective
  }
  const { clientId, workspaceId, creativeType, objective } = body

  if (!clientId || !workspaceId || !creativeType || !objective) {
    return new Response('Bad Request', { status: 400 })
  }

  const validTypes: CreativeType[] = ['video', 'static']
  const validObjectives: Objective[] = ['conversion', 'leads', 'traffic', 'engagement']
  if (!validTypes.includes(creativeType) || !validObjectives.includes(objective)) {
    return new Response('Bad Request', { status: 400 })
  }

  const admin = createAdminClient()

  // Verify client belongs to workspace
  const { data: client } = await admin
    .from('clients')
    .select('id, name')
    .eq('id', clientId)
    .eq('workspace_id', workspaceId)
    .single()

  if (!client) return new Response('Not Found', { status: 404 })

  // Load client context if it exists
  const { data: ctx } = await admin
    .from('client_contexts')
    .select('niche, product, target_audience, tone_of_voice, differentials')
    .eq('client_id', clientId)
    .maybeSingle()

  const prompt = buildCopyPrompt(
    {
      niche: ctx?.niche ?? null,
      product: ctx?.product ?? null,
      targetAudience: ctx?.target_audience ?? null,
      toneOfVoice: ctx?.tone_of_voice ?? null,
      differentials: ctx?.differentials ?? null,
    },
    creativeType,
    objective,
  )

  // Stream JSON response to client; save to DB once complete
  let fullResponse = ''
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()

  ;(async () => {
    try {
      const stream = anthropic.messages.stream({
        model: MODEL,
        max_tokens: 2000,
        system: COPY_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
      })

      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          fullResponse += event.delta.text
          await writer.write(encoder.encode(event.delta.text))
        }
      }

      const finalMsg = await stream.finalMessage()

      // Parse variations and save to DB
      try {
        const parsed = JSON.parse(fullResponse) as { variations: unknown[] }
        const variations = parsed.variations ?? []

        await admin.from('copy_generations').insert({
          client_id: clientId,
          workspace_id: workspaceId,
          creative_type: creativeType,
          objective,
          variations: variations as import('@/lib/supabase/types').Json,
          model: MODEL,
          input_tokens: finalMsg.usage.input_tokens,
          output_tokens: finalMsg.usage.output_tokens,
          created_by: user.id,
        })
      } catch (parseErr) {
        console.error('[ai/copies] JSON parse error:', parseErr, fullResponse)
      }
    } catch (err) {
      console.error('[ai/copies] stream error:', err)
      if (fullResponse === '') {
        await writer.write(encoder.encode('{"error":"Erro ao gerar copies. Tente novamente."}'))
      }
    } finally {
      try { await writer.close() } catch {}
    }
  })()

  return new Response(readable, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
