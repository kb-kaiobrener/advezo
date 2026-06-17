export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type UserRole = 'super_admin' | 'owner' | 'client'
export type WorkspaceStatus = 'active' | 'archived'

export interface Database {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string
          name: string
          status: WorkspaceStatus
          owner_id: string | null
          logo_url: string | null
          created_at: string
          archived_at: string | null
        }
        Insert: {
          id?: string
          name: string
          status?: WorkspaceStatus
          owner_id?: string | null
          logo_url?: string | null
          created_at?: string
          archived_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          status?: WorkspaceStatus
          owner_id?: string | null
          logo_url?: string | null
          archived_at?: string | null
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          role: UserRole
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          role: UserRole
          created_at?: string
        }
        Update: {
          role?: UserRole
        }
        Relationships: []
      }
      invitations: {
        Row: {
          id: string
          workspace_id: string
          email: string
          role: 'owner' | 'client'
          token: string
          expires_at: string
          accepted_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          email: string
          role: 'owner' | 'client'
          token?: string
          expires_at?: string
          accepted_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          accepted_at?: string | null
        }
        Relationships: []
      }
      clients: {
        Row: {
          id: string
          workspace_id: string
          name: string
          email: string
          status: 'active' | 'archived'
          auth_user_id: string | null
          platforms: string[]
          created_at: string
          archived_at: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          email: string
          status?: 'active' | 'archived'
          auth_user_id?: string | null
          platforms?: string[]
          created_at?: string
          archived_at?: string | null
        }
        Update: {
          name?: string
          email?: string
          status?: 'active' | 'archived'
          auth_user_id?: string | null
          platforms?: string[]
          archived_at?: string | null
        }
        Relationships: []
      }
      ad_accounts: {
        Row: {
          id: string
          client_id: string
          workspace_id: string
          platform: 'meta' | 'google'
          external_account_id: string
          account_name: string | null
          status: 'active' | 'expired' | 'error' | 'pending' | 'disconnected'
          last_synced_at: string | null
          last_error: string | null
          last_error_type: string | null
          token_expires_at: string | null
          access_token_enc: string | null
          refresh_token_enc: string | null
          token_scope: string | null
          account_currency: string | null
          account_timezone: string | null
          monthly_spend: number | null
          monthly_budget: number | null
          login_customer_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          workspace_id: string
          platform: 'meta' | 'google'
          external_account_id: string
          account_name?: string | null
          status?: 'active' | 'expired' | 'error' | 'pending' | 'disconnected'
          last_synced_at?: string | null
          last_error?: string | null
          last_error_type?: string | null
          token_expires_at?: string | null
          access_token_enc?: string | null
          refresh_token_enc?: string | null
          token_scope?: string | null
          account_currency?: string | null
          account_timezone?: string | null
          monthly_spend?: number | null
          monthly_budget?: number | null
          login_customer_id?: string | null
          created_at?: string
        }
        Update: {
          account_name?: string | null
          status?: 'active' | 'expired' | 'error' | 'pending' | 'disconnected'
          last_synced_at?: string | null
          last_error?: string | null
          last_error_type?: string | null
          token_expires_at?: string | null
          access_token_enc?: string | null
          refresh_token_enc?: string | null
          token_scope?: string | null
          account_currency?: string | null
          account_timezone?: string | null
          monthly_spend?: number | null
          monthly_budget?: number | null
          login_customer_id?: string | null
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          id: string
          ad_account_id: string
          workspace_id: string
          platform: 'meta' | 'google'
          external_id: string
          name: string
          status: 'active' | 'paused' | 'archived' | 'deleted' | 'unknown'
          objective: string | null
          daily_budget: number | null
          lifetime_budget: number | null
          start_date: string | null
          end_date: string | null
          platform_data: Json | null
          last_synced_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ad_account_id: string
          workspace_id: string
          platform: 'meta' | 'google'
          external_id: string
          name: string
          status?: 'active' | 'paused' | 'archived' | 'deleted' | 'unknown'
          objective?: string | null
          daily_budget?: number | null
          lifetime_budget?: number | null
          start_date?: string | null
          end_date?: string | null
          platform_data?: Json | null
          last_synced_at?: string | null
          created_at?: string
        }
        Update: {
          name?: string
          status?: 'active' | 'paused' | 'archived' | 'deleted' | 'unknown'
          objective?: string | null
          daily_budget?: number | null
          lifetime_budget?: number | null
          start_date?: string | null
          end_date?: string | null
          platform_data?: Json | null
          last_synced_at?: string | null
        }
        Relationships: []
      }
      campaign_stats: {
        Row: {
          id: string
          campaign_id: string
          workspace_id: string
          stat_date: string
          spend: number
          impressions: number
          clicks: number
          conversions: number
          platform_data: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          campaign_id: string
          workspace_id: string
          stat_date: string
          spend?: number
          impressions?: number
          clicks?: number
          conversions?: number
          platform_data?: Json | null
          created_at?: string
        }
        Update: {
          spend?: number
          impressions?: number
          clicks?: number
          conversions?: number
          platform_data?: Json | null
        }
        Relationships: []
      }
      sync_errors: {
        Row: {
          id: string
          ad_account_id: string
          workspace_id: string
          error_type: string
          error_message: string | null
          raw_error: Json | null
          synced_at: string
        }
        Insert: {
          id?: string
          ad_account_id: string
          workspace_id: string
          error_type: string
          error_message?: string | null
          raw_error?: Json | null
          synced_at?: string
        }
        Update: Record<string, never>
        Relationships: []
      }
      ad_groups: {
        Row: {
          id: string
          campaign_id: string
          workspace_id: string
          external_id: string
          name: string
          status: 'active' | 'paused' | 'removed' | 'unknown'
          default_cpc_micros: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          campaign_id: string
          workspace_id: string
          external_id: string
          name: string
          status?: 'active' | 'paused' | 'removed' | 'unknown'
          default_cpc_micros?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          name?: string
          status?: 'active' | 'paused' | 'removed' | 'unknown'
          default_cpc_micros?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      alert_configs: {
        Row: {
          id: string
          ad_account_id: string
          workspace_id: string
          spend_pct_thresholds: number[]
          inactive_days_threshold: number
          enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          ad_account_id: string
          workspace_id: string
          spend_pct_thresholds?: number[]
          inactive_days_threshold?: number
          enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          spend_pct_thresholds?: number[]
          inactive_days_threshold?: number
          enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      alert_events: {
        Row: {
          id: string
          ad_account_id: string
          workspace_id: string
          type: 'spend_threshold' | 'inactive' | 'token_expiring' | 'error'
          payload: Json | null
          dedup_key: string
          acknowledged_at: string | null
          acknowledged_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ad_account_id: string
          workspace_id: string
          type: 'spend_threshold' | 'inactive' | 'token_expiring' | 'error'
          payload?: Json | null
          dedup_key: string
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          id: string
          workspace_id: string
          client_id: string
          title: string
          period_start: string
          period_end: string
          platforms: string[]
          status: 'draft' | 'in_review' | 'approved' | 'published'
          metrics_snapshot: Json | null
          notes: string | null
          created_by: string | null
          approved_by: string | null
          published_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          client_id: string
          title: string
          period_start: string
          period_end: string
          platforms?: string[]
          status?: 'draft' | 'in_review' | 'approved' | 'published'
          metrics_snapshot?: Json | null
          notes?: string | null
          created_by?: string | null
          approved_by?: string | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          title?: string
          status?: 'draft' | 'in_review' | 'approved' | 'published'
          metrics_snapshot?: Json | null
          notes?: string | null
          approved_by?: string | null
          published_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      campaign_submissions: {
        Row: {
          id: string
          workspace_id: string
          client_id: string
          ad_account_id: string
          platform: 'meta' | 'google'
          config: Json
          status: 'draft' | 'pending' | 'published' | 'error'
          external_campaign_id: string | null
          publish_error: string | null
          published_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          client_id: string
          ad_account_id: string
          platform: 'meta' | 'google'
          config?: Json
          status?: 'draft' | 'pending' | 'published' | 'error'
          external_campaign_id?: string | null
          publish_error?: string | null
          published_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          config?: Json
          status?: 'draft' | 'pending' | 'published' | 'error'
          external_campaign_id?: string | null
          publish_error?: string | null
          published_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      campaign_creatives: {
        Row: {
          id: string
          submission_id: string
          workspace_id: string
          storage_path: string
          file_name: string
          file_type: 'image' | 'video'
          mime_type: string
          file_size_bytes: number | null
          external_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          submission_id: string
          workspace_id: string
          storage_path: string
          file_name: string
          file_type: 'image' | 'video'
          mime_type: string
          file_size_bytes?: number | null
          external_id?: string | null
          created_at?: string
        }
        Update: {
          external_id?: string | null
        }
        Relationships: []
      }
      account_views: {
        Row: {
          id: string
          workspace_id: string
          name: string
          account_ids: string[]
          columns: string[]
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          account_ids?: string[]
          columns?: string[]
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          name?: string
          account_ids?: string[]
          columns?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      ai_analyses: {
        Row: {
          id: string
          client_id: string
          workspace_id: string
          analysis: string
          model: string
          input_tokens: number | null
          output_tokens: number | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          workspace_id: string
          analysis: string
          model: string
          input_tokens?: number | null
          output_tokens?: number | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          analysis?: string
        }
        Relationships: []
      }
      whatsapp_connections: {
        Row: {
          id: string
          workspace_id: string
          label: string | null
          phone_number: string | null
          display_name: string | null
          status: 'disconnected' | 'connecting' | 'connected'
          qr_code: string | null
          created_by: string | null
          created_at: string
          last_seen_at: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          label?: string | null
          phone_number?: string | null
          display_name?: string | null
          status?: 'disconnected' | 'connecting' | 'connected'
          qr_code?: string | null
          created_by?: string | null
          created_at?: string
          last_seen_at?: string | null
        }
        Update: {
          label?: string | null
          phone_number?: string | null
          display_name?: string | null
          status?: 'disconnected' | 'connecting' | 'connected'
          qr_code?: string | null
          last_seen_at?: string | null
        }
        Relationships: []
      }
      whatsapp_report_configs: {
        Row: {
          id: string
          client_id: string
          connection_id: string | null
          recipient_phone: string
          frequency: 'daily' | 'weekly' | 'monthly'
          send_hour: number
          send_day_of_week: number | null
          send_day_of_month: number | null
          enabled: boolean
          last_sent_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          connection_id: string
          recipient_phone: string
          frequency?: 'daily' | 'weekly' | 'monthly'
          send_hour?: number
          send_day_of_week?: number | null
          send_day_of_month?: number | null
          enabled?: boolean
          last_sent_at?: string | null
          created_at?: string
        }
        Update: {
          connection_id?: string | null
          recipient_phone?: string
          frequency?: 'daily' | 'weekly' | 'monthly'
          send_hour?: number
          send_day_of_week?: number | null
          send_day_of_month?: number | null
          enabled?: boolean
          last_sent_at?: string | null
        }
        Relationships: []
      }
      whatsapp_alert_logs: {
        Row: {
          id: string
          connection_id: string
          ad_account_id: string
          alert_type: string
          recipient_phone: string
          sent_at: string
        }
        Insert: {
          id?: string
          connection_id: string
          ad_account_id: string
          alert_type: string
          recipient_phone: string
          sent_at?: string
        }
        Update: Record<string, never>
        Relationships: []
      }
      pixel_configs: {
        Row: {
          id: string
          workspace_id: string
          client_id: string
          pixel_id: string
          access_token_enc: string
          test_event_code: string | null
          enabled: boolean
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          client_id: string
          pixel_id: string
          access_token_enc: string
          test_event_code?: string | null
          enabled?: boolean
          created_at?: string
        }
        Update: {
          pixel_id?: string
          access_token_enc?: string
          test_event_code?: string | null
          enabled?: boolean
        }
        Relationships: []
      }
      lead_tracking_links: {
        Row: {
          id: string
          workspace_id: string
          client_id: string
          ad_account_id: string | null
          label: string | null
          whatsapp_phone: string
          whatsapp_message: string | null
          utm_source: string | null
          utm_medium: string | null
          utm_campaign: string | null
          utm_content: string | null
          short_code: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          client_id: string
          ad_account_id?: string | null
          label?: string | null
          whatsapp_phone: string
          whatsapp_message?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          short_code?: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          label?: string | null
          whatsapp_phone?: string
          whatsapp_message?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
        }
        Relationships: []
      }
      client_contexts: {
        Row: {
          id: string
          client_id: string
          workspace_id: string
          niche: string | null
          product: string | null
          target_audience: string | null
          tone_of_voice: string | null
          differentials: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          client_id: string
          workspace_id: string
          niche?: string | null
          product?: string | null
          target_audience?: string | null
          tone_of_voice?: string | null
          differentials?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          niche?: string | null
          product?: string | null
          target_audience?: string | null
          tone_of_voice?: string | null
          differentials?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      copy_generations: {
        Row: {
          id: string
          client_id: string
          workspace_id: string
          creative_type: 'video' | 'static'
          objective: 'conversion' | 'leads' | 'traffic' | 'engagement'
          variations: Json
          model: string
          input_tokens: number | null
          output_tokens: number | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          workspace_id: string
          creative_type: 'video' | 'static'
          objective: 'conversion' | 'leads' | 'traffic' | 'engagement'
          variations?: Json
          model: string
          input_tokens?: number | null
          output_tokens?: number | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          variations?: Json
        }
        Relationships: []
      }
      lead_events: {
        Row: {
          id: string
          link_id: string | null
          workspace_id: string
          client_id: string | null
          source: 'meta' | 'google' | 'other'
          utm_source: string | null
          utm_medium: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_term: string | null
          ctwa_clid: string | null
          fbclid: string | null
          gclid: string | null
          ip_address: string | null
          user_agent: string | null
          conversions_api_event_id: string | null
          conversions_api_sent_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          link_id?: string | null
          workspace_id: string
          client_id?: string | null
          source?: 'meta' | 'google' | 'other'
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_term?: string | null
          ctwa_clid?: string | null
          fbclid?: string | null
          gclid?: string | null
          ip_address?: string | null
          user_agent?: string | null
          conversions_api_event_id?: string | null
          conversions_api_sent_at?: string | null
          created_at?: string
        }
        Update: {
          conversions_api_event_id?: string | null
          conversions_api_sent_at?: string | null
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_super_admin: { Args: Record<string, never>; Returns: boolean }
      get_user_workspace_id: { Args: Record<string, never>; Returns: string | null }
      get_user_role: { Args: Record<string, never>; Returns: UserRole | null }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
