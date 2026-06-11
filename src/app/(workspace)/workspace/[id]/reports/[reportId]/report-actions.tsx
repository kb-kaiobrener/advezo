'use client'

import { useState, useTransition, useActionState } from 'react'
import { useRouter } from 'next/navigation'
import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  updateReportStatusAction,
  saveReportNotesAction,
  regenerateReportAction,
  deleteReportAction,
} from '@/lib/actions/reports'
import { CheckCircle2, ChevronRight, Download, Loader2, Pencil, RefreshCw, Send, Trash2 } from 'lucide-react'

const STATUS_LABELS: Record<string, string> = {
  draft: 'Rascunho',
  in_review: 'Em revisão',
  approved: 'Aprovado',
  published: 'Publicado',
}
const STATUS_VARIANTS: Record<string, 'default' | 'warning' | 'info' | 'active'> = {
  draft: 'default',
  in_review: 'warning',
  approved: 'info',
  published: 'active',
}

interface ReportActionsProps {
  reportId: string
  workspaceId: string
  status: string
  notes: string | null
}

export function ReportActions({ reportId, workspaceId, status, notes }: ReportActionsProps) {
  const router = useRouter()
  const [editingNotes, setEditingNotes] = useState(false)
  const [isPending, startTransition] = useTransition()

  const [notesState, notesAction, notesPending] = useActionState(saveReportNotesAction, null)

  function advance() {
    const next = status === 'draft' ? 'in_review'
      : status === 'in_review' ? 'approved'
      : status === 'approved' ? 'published'
      : null
    if (!next) return
    startTransition(async () => {
      await updateReportStatusAction(reportId, next as 'in_review' | 'approved' | 'published' | 'draft', workspaceId)
      router.refresh()
    })
  }

  function revert() {
    const prev = status === 'in_review' ? 'draft'
      : status === 'approved' ? 'in_review'
      : null
    if (!prev) return
    startTransition(async () => {
      await updateReportStatusAction(reportId, prev as 'in_review' | 'approved' | 'published' | 'draft', workspaceId)
      router.refresh()
    })
  }

  function handleRegenerate() {
    startTransition(async () => {
      await regenerateReportAction(reportId, workspaceId)
      router.refresh()
    })
  }

  function handleDelete() {
    if (!confirm('Tem certeza que deseja excluir este relatório? Esta ação não pode ser desfeita.')) return
    startTransition(async () => {
      await deleteReportAction(reportId, workspaceId)
    })
  }

  const nextLabels: Record<string, string> = {
    draft: 'Enviar para revisão',
    in_review: 'Aprovar',
    approved: 'Publicar para cliente',
  }
  const nextIcons: Record<string, React.ReactNode> = {
    draft: <Send className="h-4 w-4 mr-1.5" />,
    in_review: <CheckCircle2 className="h-4 w-4 mr-1.5" />,
    approved: <CheckCircle2 className="h-4 w-4 mr-1.5" />,
  }

  const canDelete = status === 'draft' || status === 'in_review'
  const canRegenerate = status !== 'published'
  const canAdvance = status !== 'published'
  const canRevert = status === 'in_review' || status === 'approved'

  return (
    <div className="flex flex-wrap items-start gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-lg">
      {/* Status badge */}
      <div className="flex items-center gap-2 mr-2">
        <Badge variant={STATUS_VARIANTS[status] ?? 'default'} dot>
          {STATUS_LABELS[status] ?? status}
        </Badge>
        {status !== 'published' && (
          <span className="text-xs text-zinc-400 flex items-center gap-0.5">
            <ChevronRight className="h-3 w-3" />
            {nextLabels[status] ?? '—'}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2 ml-auto">
        {/* PDF download */}
        <Button
          variant="secondary"
          asChild
        >
          <a href={`/api/reports/${reportId}/pdf`} target="_blank" rel="noreferrer">
            <Download className="h-4 w-4 mr-1.5" />
            PDF
          </a>
        </Button>

        {/* Regenerate */}
        {canRegenerate && (
          <Button variant="secondary" onClick={handleRegenerate} disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
            Regenerar
          </Button>
        )}

        {/* Edit notes */}
        {status !== 'published' && (
          <Button variant="secondary" onClick={() => setEditingNotes(v => !v)}>
            <Pencil className="h-4 w-4 mr-1.5" />
            Observações
          </Button>
        )}

        {/* Revert */}
        {canRevert && (
          <Button variant="secondary" onClick={revert} disabled={isPending}>
            Voltar
          </Button>
        )}

        {/* Advance */}
        {canAdvance && (
          <Button onClick={advance} disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : nextIcons[status]}
            {nextLabels[status]}
          </Button>
        )}

        {/* Delete */}
        {canDelete && (
          <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
            <Trash2 className="h-4 w-4 mr-1.5" />
            Excluir
          </Button>
        )}
      </div>

      {/* Notes editor (inline) */}
      {editingNotes && (
        <div className="w-full mt-2 border-t border-zinc-200 pt-3">
          <form action={notesAction} className="space-y-2">
            <input type="hidden" name="reportId" value={reportId} />
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <Label htmlFor="notes" className="text-xs">Observações (visíveis para o cliente após publicação)</Label>
            <textarea
              id="notes"
              name="notes"
              defaultValue={notes ?? ''}
              rows={4}
              className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="Adicione observações, destaques ou recomendações..."
            />
            {notesState?.error && (
              <p className="text-xs text-danger-600">{notesState.error}</p>
            )}
            {notesState?.success && (
              <p className="text-xs text-success-600">Observações salvas</p>
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={notesPending}>
                {notesPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                Salvar
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditingNotes(false)}>
                Fechar
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
