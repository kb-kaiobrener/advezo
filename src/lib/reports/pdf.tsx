import React from 'react'
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { ReportMetrics } from './generate'

const PLATFORM_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads' }
const STATUS_PT: Record<string, string> = {
  active: 'Ativa', paused: 'Pausada', archived: 'Arquivada', deleted: 'Deletada', unknown: '—',
}

function fmtCurrency(n: number): string {
  return `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}
function fmtPct(n: number): string {
  return `${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

const styles = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 9, color: '#18181b', padding: 36 },
  header: { marginBottom: 16, borderBottom: 1, borderBottomColor: '#e4e4e7', paddingBottom: 12 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  subtitle: { fontSize: 9, color: '#71717a' },
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 6 },
  kpiRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  kpiBox: { flex: 1, minWidth: 70, backgroundColor: '#f4f4f5', borderRadius: 4, padding: 6 },
  kpiLabel: { fontSize: 7, color: '#71717a', marginBottom: 2 },
  kpiValue: { fontSize: 10, fontFamily: 'Helvetica-Bold' },
  platformRow: { flexDirection: 'row', gap: 8 },
  platformBox: { flex: 1, border: 1, borderColor: '#e4e4e7', borderRadius: 4, padding: 8 },
  platformTitle: { fontSize: 10, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  platformGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  platformCell: { width: '45%' },
  cellLabel: { fontSize: 7, color: '#71717a' },
  cellValue: { fontSize: 9, fontFamily: 'Helvetica-Bold' },
  table: { border: 1, borderColor: '#e4e4e7', borderRadius: 4, overflow: 'hidden' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#f4f4f5', borderBottom: 1, borderBottomColor: '#e4e4e7', paddingHorizontal: 6, paddingVertical: 4 },
  tableRow: { flexDirection: 'row', borderBottom: 1, borderBottomColor: '#f4f4f5', paddingHorizontal: 6, paddingVertical: 3 },
  thText: { fontSize: 7, color: '#71717a', fontFamily: 'Helvetica-Bold' },
  tdText: { fontSize: 8, color: '#3f3f46' },
  colName: { flex: 2.5 },
  colPlatform: { flex: 1 },
  colStatus: { flex: 0.8 },
  colNum: { flex: 1, textAlign: 'right' },
  notes: { backgroundColor: '#f4f4f5', borderRadius: 4, padding: 8, fontSize: 9, color: '#52525b', lineHeight: 1.4 },
  notesTitle: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
})

interface ReportPDFProps {
  title: string
  clientName: string
  periodStart: string
  periodEnd: string
  platforms: string[]
  metrics: ReportMetrics
  notes?: string
}

export function ReportPDF({ title, clientName, periodStart, periodEnd, platforms, metrics, notes }: ReportPDFProps) {
  const { summary, byPlatform, campaigns } = metrics

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>
            {clientName} · {periodStart} → {periodEnd}
            {platforms.length > 0 ? ` · ${platforms.map(p => PLATFORM_LABELS[p] ?? p).join(', ')}` : ''}
          </Text>
        </View>

        {/* Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumo do período</Text>
          <View style={styles.kpiRow}>
            {[
              ['Gasto total', fmtCurrency(summary.spend)],
              ['Impressões', fmtInt(summary.impressions)],
              ['Cliques', fmtInt(summary.clicks)],
              ['Conversões', fmtInt(summary.conversions)],
              ['CTR médio', fmtPct(summary.ctr)],
              ['CPC médio', fmtCurrency(summary.cpc)],
            ].map(([label, value]) => (
              <View key={label} style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>{label}</Text>
                <Text style={styles.kpiValue}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* By platform */}
        {Object.keys(byPlatform).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Por plataforma</Text>
            <View style={styles.platformRow}>
              {Object.entries(byPlatform).map(([platform, p]) => {
                if (!p) return null
                return (
                  <View key={platform} style={styles.platformBox}>
                    <Text style={styles.platformTitle}>{PLATFORM_LABELS[platform] ?? platform}</Text>
                    <View style={styles.platformGrid}>
                      {[
                        ['Gasto', fmtCurrency(p.spend)],
                        ['Impressões', fmtInt(p.impressions)],
                        ['Cliques', fmtInt(p.clicks)],
                        ['CTR', fmtPct(p.ctr)],
                        ['Conversões', fmtInt(p.conversions)],
                        ['CPC', fmtCurrency(p.cpc)],
                      ].map(([label, value]) => (
                        <View key={label} style={styles.platformCell}>
                          <Text style={styles.cellLabel}>{label}</Text>
                          <Text style={styles.cellValue}>{value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )
              })}
            </View>
          </View>
        )}

        {/* Campaigns table */}
        {campaigns.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Campanhas ({campaigns.length})</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.thText, styles.colName]}>Campanha</Text>
                <Text style={[styles.thText, styles.colPlatform]}>Plataforma</Text>
                <Text style={[styles.thText, styles.colStatus]}>Status</Text>
                <Text style={[styles.thText, styles.colNum]}>Gasto</Text>
                <Text style={[styles.thText, styles.colNum]}>Impressões</Text>
                <Text style={[styles.thText, styles.colNum]}>Cliques</Text>
                <Text style={[styles.thText, styles.colNum]}>CTR</Text>
                <Text style={[styles.thText, styles.colNum]}>CPC</Text>
              </View>
              {campaigns.slice(0, 30).map(c => (
                <View key={c.id} style={styles.tableRow}>
                  <Text style={[styles.tdText, styles.colName]}>{c.name}</Text>
                  <Text style={[styles.tdText, styles.colPlatform]}>{PLATFORM_LABELS[c.platform] ?? c.platform}</Text>
                  <Text style={[styles.tdText, styles.colStatus]}>{STATUS_PT[c.status] ?? c.status}</Text>
                  <Text style={[styles.tdText, styles.colNum]}>{fmtCurrency(c.spend)}</Text>
                  <Text style={[styles.tdText, styles.colNum]}>{fmtInt(c.impressions)}</Text>
                  <Text style={[styles.tdText, styles.colNum]}>{fmtInt(c.clicks)}</Text>
                  <Text style={[styles.tdText, styles.colNum]}>{fmtPct(c.ctr)}</Text>
                  <Text style={[styles.tdText, styles.colNum]}>{fmtCurrency(c.cpc)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Notes */}
        {notes && (
          <View style={styles.section}>
            <Text style={styles.notesTitle}>Observações do gestor</Text>
            <Text style={styles.notes}>{notes}</Text>
          </View>
        )}
      </Page>
    </Document>
  )
}
