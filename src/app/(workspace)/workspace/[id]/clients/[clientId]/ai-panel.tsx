'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react'

export interface AiAnalysisEntry {
  id: string
  analysis: string
  created_at: string
  input_tokens: number | null
  output_tokens: number | null
}

interface AiPanelProps {
  clientId: string
  workspaceId: string
  clientName: string
  initialHistory: AiAnalysisEntry[]
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AiPanel({ clientId, workspaceId, clientName, initialHistory }: AiPanelProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [history, setHistory] = useState<AiAnalysisEntry[]>(initialHistory)
  const [error, setError] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll while streaming
  useEffect(() => {
    if (isStreaming && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [streamingText, isStreaming])

  // Show most recent on open if no active selection
  useEffect(() => {
    if (isOpen && !activeId && history.length > 0) {
      setActiveId(history[0].id)
    }
  }, [isOpen, history, activeId])

  async function handleAnalyze() {
    setIsStreaming(true)
    setStreamingText('')
    setActiveId(null)
    setError('')

    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, workspaceId }),
      })

      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || 'Falha ao conectar com a API')
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let full = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        full += decoder.decode(value, { stream: true })
        setStreamingText(full)
      }

      const newEntry: AiAnalysisEntry = {
        id: `local-${Date.now()}`,
        analysis: full,
        created_at: new Date().toISOString(),
        input_tokens: null,
        output_tokens: null,
      }
      setHistory(prev => [newEntry, ...prev])
      setActiveId(newEntry.id)
      setStreamingText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
    } finally {
      setIsStreaming(false)
    }
  }

  const activeEntry = isStreaming ? null : history.find(h => h.id === activeId)
  const displayText = isStreaming ? streamingText : (activeEntry?.analysis ?? '')

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 transition-colors shrink-0"
      >
        <Sparkles className="h-4 w-4" />
        Analisar com IA
        {history.length > 0 && (
          <span className="ml-0.5 rounded-full bg-brand-200 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
            {history.length}
          </span>
        )}
      </button>

      {/* Slide-over overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setIsOpen(false)}
          />

          {/* Panel */}
          <div className="relative z-10 flex h-full w-full max-w-[520px] flex-col bg-white shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-600" />
                <h2 className="text-sm font-semibold text-zinc-900">Análise com IA</h2>
                <span className="text-xs text-zinc-400">{clientName}</span>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* History chips */}
            {history.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5 scrollbar-hide">
                {history.slice(0, 10).map((h, i) => (
                  <button
                    key={h.id}
                    onClick={() => { setActiveId(h.id); setStreamingText('') }}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                      activeId === h.id && !isStreaming
                        ? 'bg-brand-600 text-white'
                        : 'bg-white border border-zinc-200 text-zinc-600 hover:border-brand-300 hover:text-brand-700'
                    }`}
                  >
                    {i === 0 ? 'Mais recente' : formatDate(h.created_at)}
                  </button>
                ))}
              </div>
            )}

            {/* Analysis content */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
              {error && (
                <div className="rounded-lg bg-danger-50 border border-danger-200 px-4 py-3 text-sm text-danger-700">
                  {error}
                </div>
              )}

              {isStreaming && !streamingText && (
                <div className="flex flex-col items-center gap-3 py-16 text-zinc-400">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                  <p className="text-sm">Analisando campanhas de {clientName}…</p>
                </div>
              )}

              {displayText && (
                <div className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap font-[system-ui]">
                  {displayText}
                  {isStreaming && (
                    <span className="inline-block h-4 w-0.5 bg-brand-500 animate-pulse ml-0.5 align-middle" />
                  )}
                </div>
              )}

              {!displayText && !isStreaming && !error && (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-zinc-400">
                  <Sparkles className="h-8 w-8 text-zinc-200" />
                  <p className="text-sm font-medium text-zinc-500">Nenhuma análise ainda</p>
                  <p className="text-xs max-w-64">
                    Clique em &quot;Nova análise&quot; para gerar insights de IA sobre as campanhas deste cliente.
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-zinc-100 bg-white p-4">
              <button
                onClick={handleAnalyze}
                disabled={isStreaming}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {isStreaming
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> Analisando…</>
                  : <><RefreshCw className="h-4 w-4" /> Nova análise</>
                }
              </button>
              <p className="mt-2 text-center text-[10px] text-zinc-400">
                Powered by Claude Haiku · análise baseada nos últimos 30 dias
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
