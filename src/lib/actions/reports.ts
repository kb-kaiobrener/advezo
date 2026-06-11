'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { generateReportMetrics } from '@/lib/reports/generate'

const createReportSchema = z.object({
  workspaceId: z.string().uuid(),
  clientId: z.string().uuid(),
  title: z.string().min(2).max(120),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  platforms: z.array(z.string()).default([]),
})

export async function createReportAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; success?: boolean; reportId?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const raw = {
    workspaceId: formData.get('workspaceId') as string,
    clientId: formData.get('clientId') as string,
    title: formData.get('title') as string,
    periodStart: formData.get('periodStart') as string,
    periodEnd: formData.get('periodEnd') as string,
    platforms: formData.getAll('platforms').map(String),
  }

  const parsed = createReportSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' }

  const { workspaceId, clientId, title, periodStart, periodEnd, platforms } = parsed.data

  if (periodEnd < periodStart) return { error: 'Data de fim deve ser após a data de início' }

  // Generate metrics
  const metrics = await generateReportMetrics(clientId, workspaceId, periodStart, periodEnd, platforms)

  const { data: report, error } = await supabase
    .from('reports')
    .insert({
      workspace_id: workspaceId,
      client_id: clientId,
      title,
      period_start: periodStart,
      period_end: periodEnd,
      platforms,
      status: 'draft',
      metrics_snapshot: metrics as unknown as import('@/lib/supabase/types').Json,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single()

  if (error || !report) return { error: error?.message ?? 'Erro ao criar relatório' }

  revalidatePath(`/workspace/${workspaceId}/reports`)
  return { success: true, reportId: report.id }
}

export async function updateReportStatusAction(
  reportId: string,
  newStatus: 'in_review' | 'approved' | 'published' | 'draft',
  workspaceId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('reports')
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
      ...(newStatus === 'approved' ? { approved_by: user.id } : {}),
      ...(newStatus === 'published' ? { published_at: new Date().toISOString() } : {}),
    })
    .eq('id', reportId)
    .eq('workspace_id', workspaceId)

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/reports`)
  revalidatePath(`/workspace/${workspaceId}/reports/${reportId}`)
  return {}
}

export async function saveReportNotesAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const reportId = formData.get('reportId') as string
  const workspaceId = formData.get('workspaceId') as string
  const notes = formData.get('notes') as string

  const { error } = await supabase
    .from('reports')
    .update({ notes, updated_at: new Date().toISOString() })
    .eq('id', reportId)
    .eq('workspace_id', workspaceId)
    .in('status', ['draft', 'in_review', 'approved'])

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/reports/${reportId}`)
  return { success: true }
}

export async function regenerateReportAction(
  reportId: string,
  workspaceId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: report } = await supabase
    .from('reports')
    .select('client_id, period_start, period_end, platforms')
    .eq('id', reportId)
    .eq('workspace_id', workspaceId)
    .single()

  if (!report) return { error: 'Relatório não encontrado' }

  const metrics = await generateReportMetrics(
    report.client_id, workspaceId,
    report.period_start, report.period_end,
    report.platforms ?? [],
  )

  const { error } = await supabase
    .from('reports')
    .update({
      metrics_snapshot: metrics as unknown as import('@/lib/supabase/types').Json,
      status: 'draft',
      updated_at: new Date().toISOString(),
    })
    .eq('id', reportId)
    .eq('workspace_id', workspaceId)

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/reports`)
  revalidatePath(`/workspace/${workspaceId}/reports/${reportId}`)
  return {}
}

export async function deleteReportAction(
  reportId: string,
  workspaceId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('reports')
    .delete()
    .eq('id', reportId)
    .eq('workspace_id', workspaceId)
    .in('status', ['draft', 'in_review']) // can't delete approved/published

  if (error) return { error: error.message }

  revalidatePath(`/workspace/${workspaceId}/reports`)
  redirect(`/workspace/${workspaceId}/reports`)
}
