'use client'

import { useState, useEffect, useRef, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import * as Dialog from '@radix-ui/react-dialog'
import { CheckCircle2, Loader2, MessageSquare, Phone, Plus, QrCode, RefreshCw, Trash2, WifiOff, X, AlertCircle } from 'lucide-react'

interface Connection {
  id: string
  label: string | null
  phone_number: string | null
  display_name: string | null
  status: string
  created_at: string
  last_seen_at: string | null
}

interface ConnectionDetail {
  id: string
  status: string
  qrCode: string | null
  phoneNumber: string | null
  displayName: string | null
}

export function WhatsappClient({
  workspaceId,
  initialConnections,
}: {
  workspaceId: string
  initialConnections: Connection[]
}) {
  const [connections, setConnections] = useState<Connection[]>(initialConnections)
  const [connectingId, setConnectingId] = useState<string | null>(null)
  const [qrDetail, setQrDetail] = useState<ConnectionDetail | null>(null)
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [labelInput, setLabelInput] = useState('')
  const [newConnOpen, setNewConnOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [testPhone, setTestPhone] = useState('')
  const [testSending, setTestSending] = useState('')
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null)
  const [, startTransition] = useTransition()
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function stopPoll() {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  function startPoll(connectionId: string) {
    stopPoll()
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/whatsapp/connections/${connectionId}`, { cache: 'no-store' })
        const data = await res.json() as ConnectionDetail
        setQrDetail(data)

        if (data.status === 'connected') {
          stopPoll()
          // Update the connection in the list
          setConnections(prev => prev.map(c =>
            c.id === connectionId
              ? { ...c, status: 'connected', phone_number: data.phoneNumber, display_name: data.displayName }
              : c
          ))
          setTimeout(() => setQrModalOpen(false), 1500)
        }
      } catch { /* ignore poll errors */ }
    }, 2500)
  }

  function openQrModal(conn: Connection) {
    setQrDetail({ id: conn.id, status: conn.status, qrCode: null, phoneNumber: conn.phone_number, displayName: conn.display_name })
    setQrModalOpen(true)
    startPoll(conn.id)
  }

  function closeQrModal() {
    stopPoll()
    setQrModalOpen(false)
    setQrDetail(null)
  }

  useEffect(() => () => stopPoll(), [])

  async function handleCreate() {
    setIsCreating(true)
    setCreateError('')
    try {
      const res = await fetch('/api/whatsapp/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, label: labelInput.trim() || null }),
      })
      const data = await res.json() as { connection?: Connection; error?: string }
      if (data.error || !data.connection) {
        setCreateError(data.error ?? 'Erro ao criar conexão')
        return
      }
      const newConn: Connection = {
        ...data.connection,
        phone_number: null, display_name: null,
        created_at: new Date().toISOString(), last_seen_at: null,
      }
      setConnections(prev => [...prev, newConn])
      setNewConnOpen(false)
      setLabelInput('')
      openQrModal(newConn)
    } catch {
      setCreateError('Erro de rede. Tente novamente.')
    } finally {
      setIsCreating(false)
    }
  }

  async function handleDelete(id: string) {
    setConnectingId(id)
    try {
      await fetch(`/api/whatsapp/connections/${id}`, { method: 'DELETE' })
      setConnections(prev => prev.filter(c => c.id !== id))
    } finally {
      setConnectingId(null)
    }
  }

  async function handleReconnect(conn: Connection) {
    setConnectingId(conn.id)
    try {
      await fetch(`/api/whatsapp/connections/${conn.id}`, { method: 'PATCH' })
      setConnections(prev => prev.map(c => c.id === conn.id ? { ...c, status: 'connecting' } : c))
      openQrModal({ ...conn, status: 'connecting' })
    } finally {
      setConnectingId(null)
    }
  }

  async function handleTest(connId: string) {
    if (!testPhone) return
    setTestSending(connId)
    setTestResult(null)
    try {
      const res = await fetch(`/api/whatsapp/connections/${connId}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: testPhone }),
      })
      const data = await res.json() as { sent?: boolean; error?: string }
      setTestResult(data.sent ? { ok: true, msg: 'Mensagem enviada!' } : { ok: false, msg: data.error ?? 'Erro' })
    } catch {
      setTestResult({ ok: false, msg: 'Erro de rede' })
    } finally {
      setTestSending('')
    }
  }

  return (
    <div className="space-y-4">
      {/* Service notice */}
      <div className="rounded-lg border border-info-200 bg-info-50 px-4 py-3 text-sm text-info-700">
        <span className="font-semibold">Atenção:</span> O WhatsApp utiliza um serviço separado
        ({' '}<code className="text-xs bg-info-100 px-1 rounded">services/whatsapp/</code>).
        Execute <code className="text-xs bg-info-100 px-1 rounded">npm run dev</code> nesse diretório
        antes de conectar.
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-600">
          {connections.length} conexão{connections.length !== 1 ? 'ões' : ''}
        </p>
        <Dialog.Root open={newConnOpen} onOpenChange={setNewConnOpen}>
          <Dialog.Trigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              Nova conexão
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40 animate-in fade-in-0" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
              <Dialog.Title className="text-sm font-semibold text-zinc-900 mb-4">
                Nova conexão WhatsApp
              </Dialog.Title>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-zinc-600 block mb-1">
                    Nome da conexão (opcional)
                  </label>
                  <input
                    type="text"
                    value={labelInput}
                    onChange={e => setLabelInput(e.target.value)}
                    placeholder="ex: Conta principal"
                    className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                {createError && <p className="text-xs text-danger-600">{createError}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <Dialog.Close asChild>
                    <Button variant="ghost" size="sm">Cancelar</Button>
                  </Dialog.Close>
                  <Button size="sm" onClick={handleCreate} disabled={isCreating}>
                    {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Criar e gerar QR Code
                  </Button>
                </div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* Connection list */}
      {connections.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white px-6 py-12 text-center">
          <MessageSquare className="mx-auto h-10 w-10 text-zinc-200 mb-3" />
          <p className="text-sm font-medium text-zinc-500">Nenhuma conexão configurada</p>
          <p className="text-xs text-zinc-400 mt-1">
            Clique em "Nova conexão" para começar.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {connections.map(conn => (
            <div key={conn.id} className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
              {/* Header row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100">
                    {conn.status === 'connected'
                      ? <CheckCircle2 className="h-5 w-5 text-success-500" />
                      : conn.status === 'connecting'
                      ? <Loader2 className="h-5 w-5 text-warning-500 animate-spin" />
                      : <WifiOff className="h-5 w-5 text-zinc-400" />
                    }
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">
                      {conn.label ?? 'Conexão WhatsApp'}
                    </p>
                    {conn.status === 'connected' && (conn.display_name || conn.phone_number) && (
                      <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {conn.display_name && <span>{conn.display_name}</span>}
                        {conn.phone_number && (
                          <span className="text-zinc-400">+{conn.phone_number}</span>
                        )}
                      </p>
                    )}
                    {conn.status === 'connecting' && (
                      <p className="text-xs text-warning-600 mt-0.5">Aguardando QR Code…</p>
                    )}
                    {conn.status === 'disconnected' && (
                      <p className="text-xs text-zinc-400 mt-0.5">Desconectado</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge status={conn.status} />

                  {(conn.status === 'connecting' || conn.status === 'disconnected') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openQrModal(conn)}
                      disabled={connectingId === conn.id}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      QR Code
                    </Button>
                  )}

                  {conn.status === 'disconnected' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleReconnect(conn)}
                      disabled={connectingId === conn.id}
                    >
                      {connectingId === conn.id
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <RefreshCw className="h-3.5 w-3.5" />
                      }
                      Reconectar
                    </Button>
                  )}

                  <button
                    onClick={() => handleDelete(conn.id)}
                    disabled={connectingId === conn.id}
                    className="p-1.5 rounded text-zinc-400 hover:text-danger-600 hover:bg-danger-50 transition-colors disabled:opacity-40"
                    title="Remover conexão"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Test message (connected only) */}
              {conn.status === 'connected' && (
                <div className="border-t border-zinc-50 pt-3 flex items-center gap-2">
                  <input
                    type="tel"
                    value={testPhone}
                    onChange={e => setTestPhone(e.target.value)}
                    placeholder="5511999998888"
                    className="flex-1 rounded-md border border-zinc-200 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleTest(conn.id)}
                    disabled={testSending === conn.id || !testPhone}
                  >
                    {testSending === conn.id
                      ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      : <MessageSquare className="h-3.5 w-3.5" />
                    }
                    Testar
                  </Button>
                  {testResult && testSending === '' && (
                    <span className={`text-xs ${testResult.ok ? 'text-success-600' : 'text-danger-600'}`}>
                      {testResult.msg}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* QR Code modal */}
      <Dialog.Root open={qrModalOpen} onOpenChange={open => { if (!open) closeQrModal() }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40 animate-in fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl text-center">
            <Dialog.Close asChild>
              <button className="absolute right-4 top-4 text-zinc-400 hover:text-zinc-700">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>

            {qrDetail?.status === 'connected' ? (
              <>
                <CheckCircle2 className="mx-auto h-14 w-14 text-success-500 mb-3" />
                <Dialog.Title className="text-base font-semibold text-zinc-900">
                  Conectado!
                </Dialog.Title>
                <p className="text-sm text-zinc-500 mt-1">
                  {qrDetail.displayName && <span className="font-medium">{qrDetail.displayName} — </span>}
                  {qrDetail.phoneNumber && <span>+{qrDetail.phoneNumber}</span>}
                </p>
              </>
            ) : (
              <>
                <Dialog.Title className="text-base font-semibold text-zinc-900 mb-1">
                  Escaneie o QR Code
                </Dialog.Title>
                <p className="text-xs text-zinc-400 mb-4">
                  Abra o WhatsApp no celular → Dispositivos vinculados → Vincular dispositivo
                </p>

                <div className="flex items-center justify-center min-h-64">
                  {qrDetail?.qrCode ? (
                    <img
                      src={qrDetail.qrCode}
                      alt="QR Code WhatsApp"
                      className="w-64 h-64 rounded-lg border border-zinc-100"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3 text-zinc-400">
                      <Loader2 className="h-8 w-8 animate-spin" />
                      <p className="text-sm">Gerando QR Code…</p>
                      {!process.env.NEXT_PUBLIC_WHATSAPP_SERVICE_URL && (
                        <div className="flex items-start gap-1.5 text-xs text-warning-700 bg-warning-50 rounded px-3 py-2 text-left">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          Serviço WhatsApp não detectado. Certifique-se de que está rodando em <code>localhost:3001</code>.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-zinc-300 mt-3">
                  O QR Code atualiza automaticamente quando expira
                </p>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'connected') return <Badge variant="active">Conectado</Badge>
  if (status === 'connecting') return <Badge variant="warning">Conectando</Badge>
  return <Badge variant="default">Desconectado</Badge>
}
