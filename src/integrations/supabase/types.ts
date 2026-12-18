export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      tasks: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          assigned_by: string | null
          challenges: string | null
          claimed_at: string | null
          created_at: string
          deadline: string | null
          description: string | null
          escalation_level: string | null
          estimated_hours: number
          id: string
          category: string
          lessons_learned: string | null
          task_lead_rating: number | null
          max_members: number | null
          member_id: string | null
          pending_task_lead_email: string | null
          points_awarded: number | null
          rating_notes: string | null
          rejection_reason: string | null
          requirements: string | null
          start_date: string | null
          status: string
          submitted_at: string | null
          support_document_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          assigned_by?: string | null
          challenges?: string | null
          claimed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          escalation_level?: string | null
          estimated_hours: number
          id?: string
          category?: string
          lessons_learned?: string | null
          task_lead_rating?: number | null
          max_members?: number | null
          member_id?: string | null
          pending_task_lead_email?: string | null
          points_awarded?: number | null
          rating_notes?: string | null
          rejection_reason?: string | null
          requirements?: string | null
          start_date?: string | null
          status?: string
          submitted_at?: string | null
          support_document_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          assigned_by?: string | null
          challenges?: string | null
          claimed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          escalation_level?: string | null
          estimated_hours?: number
          id?: string
          category?: string
          lessons_learned?: string | null
          task_lead_rating?: number | null
          max_members?: number | null
          member_id?: string | null
          pending_task_lead_email?: string | null
          points_awarded?: number | null
          rating_notes?: string | null
          rejection_reason?: string | null
          requirements?: string | null
          start_date?: string | null
          status?: string
          submitted_at?: string | null
          support_document_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: Database["public"]["Enums"]["activity_event_type"]
          id: string
          ip_address: unknown
          member_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: Database["public"]["Enums"]["activity_event_type"]
          id?: string
          ip_address?: unknown
          member_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: Database["public"]["Enums"]["activity_event_type"]
          id?: string
          ip_address?: unknown
          member_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_private: boolean | null
          note: string
          member_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_private?: boolean | null
          note: string
          member_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_private?: boolean | null
          note?: string
          member_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          description: string | null
          id: string
          setting_key: string
          setting_value: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          description?: string | null
          id?: string
          setting_key: string
          setting_value: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown
          new_data: Json | null
          old_data: Json | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown
          new_data?: Json | null
          old_data?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown
          new_data?: Json | null
          old_data?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      certificates: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          certificate_name: string
          certificate_url: string
          created_at: string
          id: string
          issue_date: string | null
          issuing_organization: string | null
          member_id: string
          points_awarded: number | null
          rejection_reason: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          certificate_name: string
          certificate_url: string
          created_at?: string
          id?: string
          issue_date?: string | null
          issuing_organization?: string | null
          member_id: string
          points_awarded?: number | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          certificate_name?: string
          certificate_url?: string
          created_at?: string
          id?: string
          issue_date?: string | null
          issuing_organization?: string | null
          member_id?: string
          points_awarded?: number | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      terms_acceptance: {
        Row: {
          accepted_at: string
          terms_version: string
          created_at: string
          id: string
          ip_address: unknown
          member_id: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          accepted_at?: string
          terms_version?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          member_id: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          accepted_at?: string
          terms_version?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          member_id?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terms_acceptance_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_ledger: {
        Row: {
          amount: number
          category: string
          cost_type: Database["public"]["Enums"]["cost_type"]
          created_at: string
          created_by: string | null
          currency: string | null
          description: string | null
          id: string
          incurred_at: string | null
          member_id: string
        }
        Insert: {
          amount: number
          category: string
          cost_type: Database["public"]["Enums"]["cost_type"]
          created_at?: string
          created_by?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          incurred_at?: string | null
          member_id: string
        }
        Update: {
          amount?: number
          category?: string
          cost_type?: Database["public"]["Enums"]["cost_type"]
          created_at?: string
          created_by?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          incurred_at?: string | null
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      development_plans: {
        Row: {
          created_at: string
          learning_goal: string | null
          generated_at: string
          id: string
          member_id: string
          plan_content: string
          version: number
        }
        Insert: {
          created_at?: string
          learning_goal?: string | null
          generated_at?: string
          id?: string
          member_id: string
          plan_content: string
          version?: number
        }
        Update: {
          created_at?: string
          learning_goal?: string | null
          generated_at?: string
          id?: string
          member_id?: string
          plan_content?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "development_plans_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      checkin_logs: {
        Row: {
          counterpart: string
          created_at: string
          id: string
          checkin_date: string
          checkin_type: string
          notes: string | null
          member_id: string
          points_awarded: number | null
          proof_url: string | null
        }
        Insert: {
          counterpart: string
          created_at?: string
          id?: string
          checkin_date: string
          checkin_type: string
          notes?: string | null
          member_id: string
          points_awarded?: number | null
          proof_url?: string | null
        }
        Update: {
          counterpart?: string
          created_at?: string
          id?: string
          checkin_date?: string
          checkin_type?: string
          notes?: string | null
          member_id?: string
          points_awarded?: number | null
          proof_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkin_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          last_resent_at: string | null
          opened_at: string | null
          member_id: string
          joined_at: string | null
          resend_count: number | null
          sent_at: string | null
          status: Database["public"]["Enums"]["invitation_status"]
          token: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          last_resent_at?: string | null
          opened_at?: string | null
          member_id: string
          joined_at?: string | null
          resend_count?: number | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          last_resent_at?: string | null
          opened_at?: string | null
          member_id?: string
          joined_at?: string | null
          resend_count?: number | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      task_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          name_ar: string
          name_en: string
          slug: string | null
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          name_ar: string
          name_en: string
          slug?: string | null
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          name_ar?: string
          name_en?: string
          slug?: string | null
        }
        Relationships: []
      }
      task_lead_invitations: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          expires_at: string | null
          id: string
          intended_role: string
          name: string | null
          joined_at: string | null
          status: string
          token: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          expires_at?: string | null
          id?: string
          intended_role?: string
          name?: string | null
          joined_at?: string | null
          status?: string
          token?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          intended_role?: string
          name?: string | null
          joined_at?: string | null
          status?: string
          token?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          booking_link_clicked_at: string | null
          completed_at: string | null
          host_notes: string | null
          created_at: string
          id: string
          member_id: string
          scheduled_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          booking_link_clicked_at?: string | null
          completed_at?: string | null
          host_notes?: string | null
          created_at?: string
          id?: string
          member_id: string
          scheduled_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          booking_link_clicked_at?: string | null
          completed_at?: string | null
          host_notes?: string | null
          created_at?: string
          id?: string
          member_id?: string
          scheduled_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          created_at: string
          error_message: string | null
          event: string
          id: string
          recipient_email: string
          recipient_name: string | null
          status: string
          task_id: string | null
          task_title: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event: string
          id?: string
          recipient_email: string
          recipient_name?: string | null
          status?: string
          task_id?: string | null
          task_title: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event?: string
          id?: string
          recipient_email?: string
          recipient_name?: string | null
          status?: string
          task_id?: string | null
          task_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          coordinator_ids: string[] | null
          created_at: string
          attachment_url: string | null
          email: string
          member_code: string
          entity: string | null
          experience_level: string | null
          bio: string | null
          id: string
          category: string | null
          last_login_at: string | null
          linkedin_url: string | null
          location: string | null
          login_count: number | null
          name_ar: string
          name_en: string | null
          pending_coordinator_email: string | null
          phone: string | null
          completion_date: string | null
          completion_note: string | null
          completion_track: string | null
          primary_coordinator: string | null
          profile_completed_at: string | null
          profile_completion_percent: number | null
          skills: string[] | null
          status: Database["public"]["Enums"]["member_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          coordinator_ids?: string[] | null
          created_at?: string
          attachment_url?: string | null
          email: string
          member_code: string
          entity?: string | null
          experience_level?: string | null
          bio?: string | null
          id?: string
          category?: string | null
          last_login_at?: string | null
          linkedin_url?: string | null
          location?: string | null
          login_count?: number | null
          name_ar: string
          name_en?: string | null
          pending_coordinator_email?: string | null
          phone?: string | null
          completion_date?: string | null
          completion_note?: string | null
          completion_track?: string | null
          primary_coordinator?: string | null
          profile_completed_at?: string | null
          profile_completion_percent?: number | null
          skills?: string[] | null
          status?: Database["public"]["Enums"]["member_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          coordinator_ids?: string[] | null
          created_at?: string
          attachment_url?: string | null
          email?: string
          member_code?: string
          entity?: string | null
          experience_level?: string | null
          bio?: string | null
          id?: string
          category?: string | null
          last_login_at?: string | null
          linkedin_url?: string | null
          location?: string | null
          login_count?: number | null
          name_ar?: string
          name_en?: string | null
          pending_coordinator_email?: string | null
          phone?: string | null
          completion_date?: string | null
          completion_note?: string | null
          completion_track?: string | null
          primary_coordinator?: string | null
          profile_completed_at?: string | null
          profile_completion_percent?: number | null
          skills?: string[] | null
          status?: Database["public"]["Enums"]["member_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      point_rules: {
        Row: {
          action_slug: string
          category: string
          created_at: string
          description: string | null
          display_name: string
          display_name_ar: string
          id: string
          is_active: boolean
          is_dynamic: boolean
          points_value: number
          updated_at: string
        }
        Insert: {
          action_slug: string
          category?: string
          created_at?: string
          description?: string | null
          display_name: string
          display_name_ar: string
          id?: string
          is_active?: boolean
          is_dynamic?: boolean
          points_value?: number
          updated_at?: string
        }
        Update: {
          action_slug?: string
          category?: string
          created_at?: string
          description?: string | null
          display_name?: string
          display_name_ar?: string
          id?: string
          is_active?: boolean
          is_dynamic?: boolean
          points_value?: number
          updated_at?: string
        }
        Relationships: []
      }
      point_transactions: {
        Row: {
          action_slug: string
          created_at: string
          created_by: string | null
          id: string
          metadata: Json | null
          member_id: string
          period_month: string | null
          points_awarded: number
          reason: string
          reference_id: string | null
          reference_type: string | null
        }
        Insert: {
          action_slug: string
          created_at?: string
          created_by?: string | null
          id?: string
          metadata?: Json | null
          member_id: string
          period_month?: string | null
          points_awarded: number
          reason: string
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          action_slug?: string
          created_at?: string
          created_by?: string | null
          id?: string
          metadata?: Json | null
          member_id?: string
          period_month?: string | null
          points_awarded?: number
          reason?: string
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "point_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      points_reset_log: {
        Row: {
          id: string
          notes: string | null
          period_month: string
          reset_at: string
          reset_by: string
          total_points_archived: number
          total_transactions_archived: number
        }
        Insert: {
          id?: string
          notes?: string | null
          period_month: string
          reset_at?: string
          reset_by: string
          total_points_archived?: number
          total_transactions_archived?: number
        }
        Update: {
          id?: string
          notes?: string | null
          period_month?: string
          reset_at?: string
          reset_by?: string
          total_points_archived?: number
          total_transactions_archived?: number
        }
        Relationships: []
      }
      track_preferences: {
        Row: {
          applied_at: string | null
          created_at: string
          eligibility_reason: string | null
          id: string
          is_eligible: boolean | null
          member_id: string
          priority: number | null
          status: string | null
          track: Database["public"]["Enums"]["track_type"]
        }
        Insert: {
          applied_at?: string | null
          created_at?: string
          eligibility_reason?: string | null
          id?: string
          is_eligible?: boolean | null
          member_id: string
          priority?: number | null
          status?: string | null
          track: Database["public"]["Enums"]["track_type"]
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          eligibility_reason?: string | null
          id?: string
          is_eligible?: boolean | null
          member_id?: string
          priority?: number | null
          status?: string | null
          track?: Database["public"]["Enums"]["track_type"]
        }
        Relationships: [
          {
            foreignKeyName: "track_preferences_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      task_lead_invitations_safe: {
        Row: {
          created_at: string | null
          created_by: string | null
          email: string | null
          expires_at: string | null
          id: string | null
          intended_role: string | null
          name: string | null
          joined_at: string | null
          status: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string | null
          intended_role?: string | null
          name?: string | null
          joined_at?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string | null
          intended_role?: string | null
          name?: string | null
          joined_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      award_points: {
        Args: {
          _action_slug: string
          _metadata?: Json
          _override_points?: number
          _member_id: string
          _reason: string
          _reference_id?: string
          _reference_type?: string
        }
        Returns: number
      }
      calculate_profile_completion: {
        Args: { _member_id: string }
        Returns: number
      }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          expires_at: string
          id: string
          member_email: string
          member_id: string
          member_name_ar: string
          status: Database["public"]["Enums"]["invitation_status"]
        }[]
      }
      get_task_lead_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          email: string
          expires_at: string
          id: string
          intended_role: string
          name: string
          status: string
        }[]
      }
      get_member_id: { Args: { _user_id: string }; Returns: string }
      get_member_points: {
        Args: { _member_id: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_popup_views: { Args: never; Returns: undefined }
      is_coordinator: { Args: { _user_id: string }; Returns: boolean }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_task_lead: { Args: { _user_id: string }; Returns: boolean }
      link_member_by_email: { Args: never; Returns: Json }
    }
    Enums: {
      activity_event_type:
        | "login"
        | "logout"
        | "profile_update"
        | "terms_accept"
        | "track_select"
        | "attachment_upload"
        | "page_view"
        | "learning_click"
        | "session_click"
        | "development_plan_generate"
      app_role: "admin" | "member" | "task_lead" | "coordinator"
      cost_type: "committed" | "activated"
      invitation_status:
        | "pending"
        | "sent"
        | "opened"
        | "joined"
        | "expired"
      member_status:
        | "invited"
        | "joined"
        | "terms_accepted"
        | "profile_complete"
        | "active"
        | "completed"
        | "exempt"
        | "removed"
        | "withdrawn"
      track_type:
        | "group_projects"
        | "learning_circles"
        | "mentoring"
        | "workshops"
        | "challenges"
        | "tasks"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      activity_event_type: [
        "login",
        "logout",
        "profile_update",
        "terms_accept",
        "track_select",
        "attachment_upload",
        "page_view",
        "learning_click",
        "session_click",
        "development_plan_generate",
      ],
      app_role: ["admin", "member", "task_lead", "coordinator"],
      cost_type: ["committed", "activated"],
      invitation_status: ["pending", "sent", "opened", "joined", "expired"],
      member_status: [
        "invited",
        "joined",
        "terms_accepted",
        "profile_complete",
        "active",
        "completed",
        "exempt",
        "removed",
        "withdrawn",
      ],
      track_type: [
        "group_projects",
        "learning_circles",
        "mentoring",
        "workshops",
        "challenges",
        "tasks",
      ],
    },
  },
} as const
