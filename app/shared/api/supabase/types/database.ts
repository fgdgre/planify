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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          assistant_name: string | null
          created_at: string
          details: string | null
          entity_id: string | null
          id: string
          restorable_until: string | null
          restored_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          assistant_name?: string | null
          created_at?: string
          details?: string | null
          entity_id?: string | null
          id?: string
          restorable_until?: string | null
          restored_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          action?: string
          assistant_name?: string | null
          created_at?: string
          details?: string | null
          entity_id?: string | null
          id?: string
          restorable_until?: string | null
          restored_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_links: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          label: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          label: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          label?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "browser_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_news: {
        Row: {
          link_id: string
          notification_id: string
        }
        ComputedFields: never
        Insert: {
          link_id: string
          notification_id: string
        }
        Update: {
          link_id?: string
          notification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "browser_news_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "browser_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "browser_news_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_reminders: {
        Row: {
          event_id: string
          event_start_at: string
          lead_minutes: number
          link_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_start_at: string
          lead_minutes: number
          link_id: string
        }
        Update: {
          event_id?: string
          event_start_at?: string
          lead_minutes?: number
          link_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "browser_reminders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "browser_reminders_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "browser_links"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_settings: {
        Row: {
          notification_types: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification_types: string[]
          user_id: string
        }
        Update: {
          notification_types?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "browser_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_event_series: {
        Row: {
          calendar_id: string
          created_at: string
          google_account_id: string
          recurrence_rule: string | null
          recurring_event_id: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          created_at?: string
          google_account_id: string
          recurrence_rule?: string | null
          recurring_event_id: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          google_account_id?: string
          recurrence_rule?: string | null
          recurring_event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_series_google_account_id_fkey"
            columns: ["google_account_id"]
            isOneToOne: false
            referencedRelation: "google_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          calendar_id: string | null
          creator_email: string | null
          description: string | null
          end_at: string
          etag: string | null
          external_event_id: string | null
          google_account_id: string | null
          html_link: string | null
          ical_uid: string | null
          id: string
          is_internal: boolean
          location: string | null
          meeting_url: string | null
          organizer_email: string | null
          organizer_name: string | null
          priority: string | null
          recurrence_rule: string | null
          recurring_event_id: string | null
          response_status: string | null
          start_at: string
          status: string
          synced_at: string
          title: string | null
          updated_at_google: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          calendar_id?: string | null
          creator_email?: string | null
          description?: string | null
          end_at: string
          etag?: string | null
          external_event_id?: string | null
          google_account_id?: string | null
          html_link?: string | null
          ical_uid?: string | null
          id?: string
          is_internal?: boolean
          location?: string | null
          meeting_url?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          priority?: string | null
          recurrence_rule?: string | null
          recurring_event_id?: string | null
          response_status?: string | null
          start_at: string
          status?: string
          synced_at?: string
          title?: string | null
          updated_at_google?: string | null
          user_id: string
        }
        Update: {
          all_day?: boolean
          calendar_id?: string | null
          creator_email?: string | null
          description?: string | null
          end_at?: string
          etag?: string | null
          external_event_id?: string | null
          google_account_id?: string | null
          html_link?: string | null
          ical_uid?: string | null
          id?: string
          is_internal?: boolean
          location?: string | null
          meeting_url?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          priority?: string | null
          recurrence_rule?: string | null
          recurring_event_id?: string | null
          response_status?: string | null
          start_at?: string
          status?: string
          synced_at?: string
          title?: string | null
          updated_at_google?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_google_account_id_fkey"
            columns: ["google_account_id"]
            isOneToOne: false
            referencedRelation: "google_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_conflicts: {
        Row: {
          first_key: string
          gaps: number[]
          kept_at: string | null
          second_key: string
          seen_at: string
          user_id: string
        }
        Insert: {
          first_key: string
          gaps: number[]
          kept_at?: string | null
          second_key: string
          seen_at?: string
          user_id: string
        }
        Update: {
          first_key?: string
          gaps?: number[]
          kept_at?: string | null
          second_key?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_conflicts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guests: {
        Row: {
          email: string
          event_id: string
          name: string | null
          response: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          event_id: string
          name?: string | null
          response?: string | null
          user_id: string
        }
        Update: {
          email?: string
          event_id?: string
          name?: string | null
          response?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_templates: {
        Row: {
          all_day: boolean
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          location: string | null
          name: string
          note_content: string | null
          note_id: string | null
          note_title: string | null
          priority: string | null
          recurrence_rule: string | null
          start_time: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          location?: string | null
          name: string
          note_content?: string | null
          note_id?: string | null
          note_title?: string | null
          priority?: string | null
          recurrence_rule?: string | null
          start_time?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          all_day?: boolean
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          location?: string | null
          name?: string
          note_content?: string | null
          note_id?: string | null
          note_title?: string | null
          priority?: string | null
          recurrence_rule?: string | null
          start_time?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_templates_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_templates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          context: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          may_contact: boolean
          message: string
          page: string | null
          rating: number | null
          source: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          kind: string
          may_contact?: boolean
          message?: string
          page?: string | null
          rating?: number | null
          source: string
          status?: string
          user_id: string
        }
        Update: {
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          may_contact?: boolean
          message?: string
          page?: string | null
          rating?: number | null
          source?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      google_accounts: {
        Row: {
          access_token: string
          created_at: string
          display_name: string | null
          email: string
          expires_at: string
          google_user_id: string
          id: string
          is_active: boolean
          picture_url: string | null
          reconnect_needed_at: string | null
          refresh_token: string
          scopes: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          display_name?: string | null
          email: string
          expires_at: string
          google_user_id: string
          id?: string
          is_active?: boolean
          picture_url?: string | null
          reconnect_needed_at?: string | null
          refresh_token: string
          scopes?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          display_name?: string | null
          email?: string
          expires_at?: string
          google_user_id?: string
          id?: string
          is_active?: boolean
          picture_url?: string | null
          reconnect_needed_at?: string | null
          refresh_token?: string
          scopes?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendars: {
        Row: {
          calendar_id: string
          created_at: string
          description: string | null
          google_account_id: string
          id: string
          is_primary: boolean
          last_synced_at: string | null
          selected: boolean
          summary: string | null
          time_zone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          created_at?: string
          description?: string | null
          google_account_id: string
          id?: string
          is_primary?: boolean
          last_synced_at?: string | null
          selected?: boolean
          summary?: string | null
          time_zone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          description?: string | null
          google_account_id?: string
          id?: string
          is_primary?: boolean
          last_synced_at?: string | null
          selected?: boolean
          summary?: string | null
          time_zone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_calendars_google_account_id_fkey"
            columns: ["google_account_id"]
            isOneToOne: false
            referencedRelation: "google_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_calendars_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      note_events: {
        Row: {
          calendar_event_id: string
          created_at: string
          id: string
          note_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calendar_event_id: string
          created_at?: string
          id?: string
          note_id: string
          user_id: string
        }
        Update: {
          calendar_event_id?: string
          created_at?: string
          id?: string
          note_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_events_calendar_event_id_fkey"
            columns: ["calendar_event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_events_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          content: string
          content_text: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          content_text?: never
          created_at?: string
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          content_text?: never
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          account_connected: boolean
          account_disconnected: boolean
          account_reconnect: boolean
          event_cancelled: boolean
          event_conflict: boolean
          event_created: boolean
          event_deleted: boolean
          event_invited: boolean
          event_moved: boolean
          preferences_updated: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_connected?: boolean
          account_disconnected?: boolean
          account_reconnect?: boolean
          event_cancelled?: boolean
          event_conflict?: boolean
          event_created?: boolean
          event_deleted?: boolean
          event_invited?: boolean
          event_moved?: boolean
          preferences_updated?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          account_connected?: boolean
          account_disconnected?: boolean
          account_reconnect?: boolean
          event_cancelled?: boolean
          event_conflict?: boolean
          event_created?: boolean
          event_deleted?: boolean
          event_invited?: boolean
          event_moved?: boolean
          preferences_updated?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          all_day: boolean
          author_email: string | null
          author_name: string | null
          calendar_event_id: string | null
          conflict: string | null
          created_at: string
          description: string | null
          event_start_at: string | null
          id: string
          occurrence_count: number | null
          previous_start_at: string | null
          priority: string | null
          read_at: string | null
          recurrence_rule: string | null
          recurring_event_id: string | null
          reminder_lead_minutes: number | null
          source: string
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          author_email?: string | null
          author_name?: string | null
          calendar_event_id?: string | null
          conflict?: string | null
          created_at?: string
          description?: string | null
          event_start_at?: string | null
          id?: string
          occurrence_count?: number | null
          previous_start_at?: string | null
          priority?: string | null
          read_at?: string | null
          recurrence_rule?: string | null
          recurring_event_id?: string | null
          reminder_lead_minutes?: number | null
          source: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          all_day?: boolean
          author_email?: string | null
          author_name?: string | null
          calendar_event_id?: string | null
          conflict?: string | null
          created_at?: string
          description?: string | null
          event_start_at?: string | null
          id?: string
          occurrence_count?: number | null
          previous_start_at?: string | null
          priority?: string | null
          read_at?: string | null
          recurrence_rule?: string | null
          recurring_event_id?: string | null
          reminder_lead_minutes?: number | null
          source?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_calendar_event_id_fkey"
            columns: ["calendar_event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          id: string
          last_name?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          created_at: string
          preferences: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          preferences: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_deliveries: {
        Row: {
          notification_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          sent_at?: string
        }
        Update: {
          notification_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: true
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_links: {
        Row: {
          chat_id: number | null
          created_at: string
          lead_minutes: number[]
          link_token_expires_at: string | null
          link_token_hash: string | null
          linked_at: string | null
          message_details: string[]
          notification_types: string[]
          telegram_username: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: number | null
          created_at?: string
          lead_minutes?: number[]
          link_token_expires_at?: string | null
          link_token_hash?: string | null
          linked_at?: string | null
          message_details?: string[]
          notification_types?: string[]
          telegram_username?: string | null
          user_id: string
        }
        Update: {
          chat_id?: number | null
          created_at?: string
          lead_minutes?: number[]
          link_token_expires_at?: string | null
          link_token_hash?: string | null
          linked_at?: string | null
          message_details?: string[]
          notification_types?: string[]
          telegram_username?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_ideas: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_label: {
        Args: { account_id: string; google_name: string; preferences: Json }
        Returns: string
      }
      assistant_change_note_links: {
        Args: {
          add_event_ids?: string[]
          remove_event_ids?: string[]
          target_note_id: string
        }
        Returns: Json
      }
      assistant_create_event: {
        Args: {
          new_all_day?: boolean
          new_description?: string
          new_end: string
          new_location?: string
          new_start: string
          new_title: string
          note_ids?: string[]
        }
        Returns: Json
      }
      assistant_create_note: {
        Args: { event_ids?: string[]; new_content?: string; new_title: string }
        Returns: Json
      }
      assistant_delete_event: {
        Args: { target_event_id: string }
        Returns: Json
      }
      assistant_delete_note: { Args: { target_note_id: string }; Returns: Json }
      assistant_remove_cancelled_event: {
        Args: { target_event_id: string }
        Returns: Json
      }
      assistant_replace_in_note: {
        Args: { find_text: string; new_text: string; target_note_id: string }
        Returns: Json
      }
      assistant_update_event: {
        Args: { changes: Json; target_event_id: string }
        Returns: Json
      }
      assistant_update_note: {
        Args: {
          append?: boolean
          expected_version?: string
          new_content?: string
          new_title?: string
          target_note_id: string
        }
        Returns: Json
      }
      assistants_allowed_to_change: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      claim_telegram_link: {
        Args: { telegram_chat_id: number; token_hash: string; username: string }
        Returns: {
          lead_minutes: number[]
          user_id: string
        }[]
      }
      connect_browser: {
        Args: {
          browser_auth: string
          browser_endpoint: string
          browser_label: string
          browser_p256dh: string
          owner_id: string
        }
        Returns: undefined
      }
      create_event_series: {
        Args: { dates: Json; new_event: Json }
        Returns: string[]
      }
      delete_event_series: { Args: { target_event_id: string }; Returns: number }
      dismiss_cancelled_event: {
        Args: { target_event_id: string }
        Returns: boolean
      }
      due_browser_news: {
        Args: { max_rows?: number }
        Returns: {
          all_day: boolean
          auth: string
          clock: string
          conflict: string
          description: string
          endpoint: string
          event_id: string
          link_id: string
          notification_id: string
          occurrence_count: number
          p256dh: string
          previous_start_at: string
          priority: string
          start_at: string
          time_zone: string
          title: string
          type: string
        }[]
      }
      due_browser_reminders: {
        Args: { max_rows?: number }
        Returns: {
          account_name: string
          auth: string
          clock: string
          endpoint: string
          event_id: string
          lead_minutes: number
          link_id: string
          location: string
          meeting_url: string
          message_details: string[]
          p256dh: string
          priority: string
          start_at: string
          time_zone: string
          title: string
        }[]
      }
      due_event_reminders: {
        Args: { max_rows?: number }
        Returns: {
          account_email: string
          account_name: string
          chat_id: number
          end_at: string
          event_id: string
          lead_minutes: number
          location: string
          meeting_url: string
          message_details: string[]
          note_content: string
          note_title: string
          organizer: string
          priority: string
          start_at: string
          time_zone: string
          title: string
          user_id: string
        }[]
      }
      due_telegram_notifications: {
        Args: { max_rows?: number }
        Returns: {
          account_email: string
          account_name: string
          all_day: boolean
          author: string
          chat_id: number
          conflict: string
          description: string
          event_id: string
          event_link: string
          message_details: string[]
          notification_id: string
          occurrence_count: number
          previous_start_at: string
          priority: string
          start_at: string
          time_zone: string
          title: string
          type: string
          user_id: string
        }[]
      }
      event_filter_options: { Args: Record<PropertyKey, never>; Returns: Json }
      event_priority: {
        Args: { account_id: string; own_priority: string; preferences: Json }
        Returns: string
      }
      feedback_check_in_due: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      filter_events: {
        Args: {
          account?: string
          answer?: string
          from_time?: string
          has_note?: boolean
          importance?: string
          kind?: string
          max_rows?: number
          own_events?: boolean
          person?: string
          term?: string
          to_time?: string
        }
        Returns: {
          all_day: boolean
          calendar_id: string | null
          creator_email: string | null
          description: string | null
          end_at: string
          etag: string | null
          external_event_id: string | null
          google_account_id: string | null
          html_link: string | null
          ical_uid: string | null
          id: string
          is_internal: boolean
          location: string | null
          meeting_url: string | null
          organizer_email: string | null
          organizer_name: string | null
          priority: string | null
          recurrence_rule: string | null
          recurring_event_id: string | null
          response_status: string | null
          start_at: string
          status: string
          synced_at: string
          title: string | null
          updated_at_google: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "calendar_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      filter_notes: {
        Args: {
          account?: string
          in_section: string
          page_size?: number
          page_start?: number
          person?: string
          term?: string
        }
        Returns: {
          content: string
          content_text: string
          created_at: string
          event_account_id: string
          event_all_day: boolean
          event_count: number
          event_id: string
          event_start_at: string
          event_title: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }[]
      }
      keep_both_events: {
        Args: {
          first_event_id: string
          keep?: boolean
          second_event_id: string
        }
        Returns: boolean
      }
      log_activity: {
        Args: {
          activity: string
          activity_details: string
          activity_entity_id: string
          activity_title: string
          target_user_id: string
        }
        Returns: undefined
      }
      note_sections: {
        Args: { account?: string; person?: string; term?: string }
        Returns: {
          section: string
          total: number
        }[]
      }
      profile_author: {
        Args: { target_user_id: string }
        Returns: Record<string, unknown>
      }
      replace_event_guests: {
        Args: { account: string; events: Json }
        Returns: undefined
      }
      restore_change: { Args: { entry_id: string }; Returns: string }
      set_assistant_changes: {
        Args: { allowed: boolean; assistant_id: string }
        Returns: boolean
      }
      set_event_priority: {
        Args: {
          new_priority: string
          target_event_id: string
          whole_series?: boolean
        }
        Returns: number
      }
      should_notify: {
        Args: {
          notification_source: string
          notification_type: string
          target_user_id: string
        }
        Returns: boolean
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      verify_cron_secret: { Args: { candidate: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
