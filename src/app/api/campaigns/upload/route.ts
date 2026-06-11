import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'

export const dynamic = 'force-dynamic'

const BUCKET = 'campaign-creatives'
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB

export async function POST(req: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const form = await req.formData()
  const file = form.get('file') as File | null
  const workspaceId = form.get('workspaceId') as string | null

  if (!file || !workspaceId) {
    return NextResponse.json({ error: 'file e workspaceId são obrigatórios' }, { status: 400 })
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: `Arquivo muito grande (máx 50 MB)` }, { status: 400 })
  }

  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')
  if (!isImage && !isVideo) {
    return NextResponse.json({ error: 'Apenas imagens e vídeos são aceitos' }, { status: 400 })
  }

  const ext = file.name.split('.').pop() ?? (isImage ? 'jpg' : 'mp4')
  const storagePath = `${workspaceId}/${randomUUID()}.${ext}`

  const admin = createAdminClient()

  // Ensure bucket exists (idempotent)
  const { data: buckets } = await admin.storage.listBuckets()
  const bucketExists = buckets?.some(b => b.name === BUCKET)
  if (!bucketExists) {
    await admin.storage.createBucket(BUCKET, { public: false, fileSizeLimit: MAX_FILE_SIZE })
  }

  const bytes = await file.arrayBuffer()
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(storagePath, bytes, {
    contentType: file.type,
    upsert: false,
  })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  return NextResponse.json({
    storagePath,
    fileName: file.name,
    fileType: isImage ? 'image' : 'video',
    mimeType: file.type,
    fileSizeBytes: file.size,
  })
}
