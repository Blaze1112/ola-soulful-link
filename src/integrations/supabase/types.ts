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
      checkout_sessions: {
        Row: {
          attempted_at: string | null
          campaign: string
          completed_at: string | null
          country_code: string | null
          created_at: string
          device: string
          error_at: string | null
          funnel_session_id: string | null
          id: string
          last_seen_at: string
          payment_link_id: string | null
          product_id: string | null
          request_hash: string
          source: string
          started_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          campaign?: string
          completed_at?: string | null
          country_code?: string | null
          created_at?: string
          device?: string
          error_at?: string | null
          funnel_session_id?: string | null
          id?: string
          last_seen_at?: string
          payment_link_id?: string | null
          product_id?: string | null
          request_hash: string
          source?: string
          started_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          attempted_at?: string | null
          campaign?: string
          completed_at?: string | null
          country_code?: string | null
          created_at?: string
          device?: string
          error_at?: string | null
          funnel_session_id?: string | null
          id?: string
          last_seen_at?: string
          payment_link_id?: string | null
          product_id?: string | null
          request_hash?: string
          source?: string
          started_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_sessions_funnel_session_id_fkey"
            columns: ["funnel_session_id"]
            isOneToOne: false
            referencedRelation: "funnel_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_sessions_payment_link_id_fkey"
            columns: ["payment_link_id"]
            isOneToOne: false
            referencedRelation: "payment_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_sessions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string
          purchases_count: number
          total_spent_mzn: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone: string
          purchases_count?: number
          total_spent_mzn?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          purchases_count?: number
          total_spent_mzn?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          created_at: string
          event: string
          event_id: string
          id: string
          label: string
          path: string
          session_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          event_id: string
          id?: string
          label?: string
          path: string
          session_id: string
          value?: number
        }
        Update: {
          created_at?: string
          event?: string
          event_id?: string
          id?: string
          label?: string
          path?: string
          session_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "funnel_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "funnel_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_sessions: {
        Row: {
          campaign: string
          created_at: string
          device: string
          funnel_id: string
          id: string
          last_seen_at: string
          medium: string
          source: string
          token_hash: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          campaign?: string
          created_at?: string
          device?: string
          funnel_id: string
          id?: string
          last_seen_at?: string
          medium?: string
          source?: string
          token_hash: string
          visitor_id: string
        }
        Update: {
          campaign?: string
          created_at?: string
          device?: string
          funnel_id?: string
          id?: string
          last_seen_at?: string
          medium?: string
          source?: string
          token_hash?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_sessions_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "operation_funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_logs: {
        Row: {
          created_at: string
          error: string | null
          id: string
          ok: boolean | null
          provider: string
          request_payload: Json | null
          response_body: string | null
          status_code: number | null
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          ok?: boolean | null
          provider: string
          request_payload?: Json | null
          response_body?: string | null
          status_code?: number | null
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          ok?: boolean | null
          provider?: string
          request_payload?: Json | null
          response_body?: string | null
          status_code?: number | null
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          created_at: string
          id: string
          integration_key: string
          mozesms: NonNullable<Json>
          push_custom: NonNullable<Json>
          pushcut: NonNullable<Json>
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
          utmify: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          integration_key: string
          mozesms?: NonNullable<Json>
          push_custom?: NonNullable<Json>
          pushcut?: NonNullable<Json>
          settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
          utmify?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          integration_key?: string
          mozesms?: NonNullable<Json>
          push_custom?: NonNullable<Json>
          pushcut?: NonNullable<Json>
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          utmify?: NonNullable<Json>
        }
        Relationships: []
      }
      international_payments: {
        Row: {
          amount_minor: number
          authorization_url: string | null
          capability_hash: string
          checkout_session_id: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          fee_minor: number
          id: string
          paid_at: string | null
          product_id: string
          provider: string
          reference: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          authorization_url?: string | null
          capability_hash: string
          checkout_session_id?: string | null
          created_at?: string
          currency: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fee_minor: number
          id?: string
          paid_at?: string | null
          product_id: string
          provider?: string
          reference: string
          status?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          authorization_url?: string | null
          capability_hash?: string
          checkout_session_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fee_minor?: number
          id?: string
          paid_at?: string | null
          product_id?: string
          provider?: string
          reference?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_payments_checkout_session_id_fkey"
            columns: ["checkout_session_id"]
            isOneToOne: false
            referencedRelation: "checkout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_payments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_api_calls: {
        Row: {
          api_key_prefix: string | null
          created_at: string
          duration_ms: number | null
          endpoint: string
          id: string
          ip: string | null
          method: string
          origin: string | null
          origin_host: string | null
          referer: string | null
          status_code: number | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_prefix?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint: string
          id?: string
          ip?: string | null
          method: string
          origin?: string | null
          origin_host?: string | null
          referer?: string | null
          status_code?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          api_key_prefix?: string | null
          created_at?: string
          duration_ms?: number | null
          endpoint?: string
          id?: string
          ip?: string | null
          method?: string
          origin?: string | null
          origin_host?: string | null
          referer?: string | null
          status_code?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      meta_checkout_consents: {
        Row: {
          accepted: boolean
          accepted_at: string | null
          client_user_agent: string | null
          expires_at: string
          fbc: string | null
          fbp: string | null
          first_accepted_at: string | null
          id: string
          notice_version: string
          payment_id: string | null
          payment_kind: string | null
          product_id: string
          revoked_at: string | null
          token_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          accepted_at?: string | null
          client_user_agent?: string | null
          expires_at?: string
          fbc?: string | null
          fbp?: string | null
          first_accepted_at?: string | null
          id?: string
          notice_version?: string
          payment_id?: string | null
          payment_kind?: string | null
          product_id: string
          revoked_at?: string | null
          token_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted?: boolean
          accepted_at?: string | null
          client_user_agent?: string | null
          expires_at?: string
          fbc?: string | null
          fbp?: string | null
          first_accepted_at?: string | null
          id?: string
          notice_version?: string
          payment_id?: string | null
          payment_kind?: string | null
          product_id?: string
          revoked_at?: string | null
          token_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_checkout_consents_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_conversion_events: {
        Row: {
          attempts: number
          claim_until: string | null
          consent_id: string
          created_at: string
          event_id: string
          event_time: string
          http_status: number | null
          id: string
          meta_error_code: number | null
          next_attempt_at: string
          payment_id: string
          payment_kind: string
          pixel_id: string
          product_id: string
          reason: string | null
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_until?: string | null
          consent_id: string
          created_at?: string
          event_id: string
          event_time: string
          http_status?: number | null
          id?: string
          meta_error_code?: number | null
          next_attempt_at?: string
          payment_id: string
          payment_kind: string
          pixel_id: string
          product_id: string
          reason?: string | null
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          claim_until?: string | null
          consent_id?: string
          created_at?: string
          event_id?: string
          event_time?: string
          http_status?: number | null
          id?: string
          meta_error_code?: number | null
          next_attempt_at?: string
          payment_id?: string
          payment_kind?: string
          pixel_id?: string
          product_id?: string
          reason?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_conversion_events_consent_id_fkey"
            columns: ["consent_id"]
            isOneToOne: false
            referencedRelation: "meta_checkout_consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_conversion_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          message: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          message: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          message?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      operation_funnels: {
        Row: {
          active: boolean
          consent_required: boolean
          created_at: string
          id: string
          name: string
          origin: string
          steps: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          consent_required?: boolean
          created_at?: string
          id?: string
          name: string
          origin: string
          steps?: NonNullable<Json>
          user_id: string
        }
        Update: {
          active?: boolean
          consent_required?: boolean
          created_at?: string
          id?: string
          name?: string
          origin?: string
          steps?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operation_funnels_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_links: {
        Row: {
          active: boolean
          amount_mzn: number
          clicks: number
          created_at: string
          description: string | null
          id: string
          payments_count: number
          slug: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_mzn: number
          clicks?: number
          created_at?: string
          description?: string | null
          id?: string
          payments_count?: number
          slug: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          amount_mzn?: number
          clicks?: number
          created_at?: string
          description?: string | null
          id?: string
          payments_count?: number
          slug?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_config: {
        Row: {
          gateway_mode: string
          id: string
          profit_payout_emola: string | null
          profit_payout_mpesa: string | null
          test_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gateway_mode?: string
          id?: string
          profit_payout_emola?: string | null
          profit_payout_mpesa?: string | null
          test_mode?: string
          updated_at?: string
        }
        Update: {
          gateway_mode?: string
          id?: string
          profit_payout_emola?: string | null
          profit_payout_mpesa?: string | null
          test_mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_clicks: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          product_id: string
          referrer: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          product_id: string
          referrer?: string | null
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          product_id?: string
          referrer?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_clicks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_history: {
        Row: {
          changed_at: string
          changes: NonNullable<Json>
          id: string
          product_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changes?: NonNullable<Json>
          id?: string
          product_id: string
          user_id?: string | null
        }
        Update: {
          changed_at?: string
          changes?: NonNullable<Json>
          id?: string
          product_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          approval_status: string
          checkout_provider: string
          config: NonNullable<Json>
          cover_url: string | null
          created_at: string
          currency: string
          delivery_url: string | null
          description: string | null
          digital_file_path: string | null
          discount_no_balance: number
          id: string
          lawtracker_id: string | null
          name: string
          pixel_id: string | null
          price_amount: number | null
          price_mzn: number
          product_type: string
          rejection_reason: string | null
          slug: string
          sms_sender_id: string | null
          sms_template: string | null
          support_phone: string | null
          thank_you_url: string | null
          updated_at: string
          user_id: string
          utimify_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approval_status?: string
          checkout_provider?: string
          config?: NonNullable<Json>
          cover_url?: string | null
          created_at?: string
          currency?: string
          delivery_url?: string | null
          description?: string | null
          digital_file_path?: string | null
          discount_no_balance?: number
          id?: string
          lawtracker_id?: string | null
          name: string
          pixel_id?: string | null
          price_amount?: number | null
          price_mzn: number
          product_type?: string
          rejection_reason?: string | null
          slug: string
          sms_sender_id?: string | null
          sms_template?: string | null
          support_phone?: string | null
          thank_you_url?: string | null
          updated_at?: string
          user_id: string
          utimify_id?: string | null
        }
        Update: {
          active?: boolean
          approval_status?: string
          checkout_provider?: string
          config?: NonNullable<Json>
          cover_url?: string | null
          created_at?: string
          currency?: string
          delivery_url?: string | null
          description?: string | null
          digital_file_path?: string | null
          discount_no_balance?: number
          id?: string
          lawtracker_id?: string | null
          name?: string
          pixel_id?: string | null
          price_amount?: number | null
          price_mzn?: number
          product_type?: string
          rejection_reason?: string | null
          slug?: string
          sms_sender_id?: string | null
          sms_template?: string | null
          support_phone?: string | null
          thank_you_url?: string | null
          updated_at?: string
          user_id?: string
          utimify_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: string
          api_key: string
          api_key_active: boolean
          balance_mzn: number
          birth_date: string | null
          business_name: string | null
          city: string | null
          created_at: string
          full_name: string | null
          id: string
          is_merchant: boolean
          merchant_fee_fixed: number
          merchant_fee_percent: number
          neighborhood: string | null
          payout_emola_phone: string | null
          payout_mpesa_phone: string | null
          phone: string | null
          province: string | null
          support_phone: string | null
          support_phone2: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          api_key?: string
          api_key_active?: boolean
          balance_mzn?: number
          birth_date?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          is_merchant?: boolean
          merchant_fee_fixed?: number
          merchant_fee_percent?: number
          neighborhood?: string | null
          payout_emola_phone?: string | null
          payout_mpesa_phone?: string | null
          phone?: string | null
          province?: string | null
          support_phone?: string | null
          support_phone2?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          account_type?: string
          api_key?: string
          api_key_active?: boolean
          balance_mzn?: number
          birth_date?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_merchant?: boolean
          merchant_fee_fixed?: number
          merchant_fee_percent?: number
          neighborhood?: string | null
          payout_emola_phone?: string | null
          payout_mpesa_phone?: string | null
          phone?: string | null
          province?: string | null
          support_phone?: string | null
          support_phone2?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          invalidated_at: string | null
          last_error: string | null
          p256dh: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          invalidated_at?: string | null
          last_error?: string | null
          p256dh: string
          status?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          invalidated_at?: string | null
          last_error?: string | null
          p256dh?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sale_processing_locks: {
        Row: {
          locked_at: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          locked_at?: string
          transaction_id: string
        }
        Update: {
          locked_at?: string
          transaction_id?: string
        }
        Relationships: []
      }
      seller_meta_settings: {
        Row: {
          eligible_for_ads: boolean
          id: string
          pixel_id: string
          scope_key: string
          token_ciphertext: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          eligible_for_ads?: boolean
          id?: string
          pixel_id: string
          scope_key?: string
          token_ciphertext: string
          updated_at?: string
          user_id: string
        }
        Update: {
          eligible_for_ads?: boolean
          id?: string
          pixel_id?: string
          scope_key?: string
          token_ciphertext?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sms_logs: {
        Row: {
          created_at: string
          id: string
          message: string
          phone: string
          status: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          phone: string
          status?: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          phone?: string
          status?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_logs_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_mzn: number
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string
          id: string
          interval: string
          next_charge_at: string | null
          plan_name: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mzn: number
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone: string
          id?: string
          interval?: string
          next_charge_at?: string | null
          plan_name: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_mzn?: number
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          id?: string
          interval?: string
          next_charge_at?: string | null
          plan_name?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount_mzn: number
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string
          external_ref: string | null
          fee_mzn: number
          id: string
          is_test: boolean
          metadata: Json | null
          method: string
          net_mzn: number
          paid_at: string | null
          product_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mzn: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone: string
          external_ref?: string | null
          fee_mzn?: number
          id?: string
          is_test?: boolean
          metadata?: Json | null
          method: string
          net_mzn?: number
          paid_at?: string | null
          product_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_mzn?: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string
          external_ref?: string | null
          fee_mzn?: number
          id?: string
          is_test?: boolean
          metadata?: Json | null
          method?: string
          net_mzn?: number
          paid_at?: string | null
          product_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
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
        ComputedFields: never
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
      withdrawals: {
        Row: {
          amount_mzn: number
          created_at: string
          destination: string
          id: string
          method: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mzn: number
          created_at?: string
          destination: string
          id?: string
          method: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_mzn?: number
          created_at?: string
          destination?: string
          id?: string
          method?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      zar_withdrawal_requests: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          decided_at: string | null
          destination: string
          id: string
          note: string | null
          status: string
          transfer_reference: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          destination: string
          id?: string
          note?: string | null
          status?: string
          transfer_reference?: string | null
          user_id: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          destination?: string
          id?: string
          note?: string | null
          status?: string
          transfer_reference?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_withdrawal: { Args: { p_withdrawal_id: string }; Returns: Json }
      credit_pending_transaction: {
        Args: { p_event_id: string; p_transaction_id: string }
        Returns: boolean
      }
      decide_zar_withdrawal: {
        Args: {
          p_id: string
          p_note: string
          p_reference: string
          p_status: string
        }
        Returns: undefined
      }
      expire_stuck_pending_transactions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gen_api_key: { Args: Record<PropertyKey, never>; Returns: string }
      get_checkout_operation: {
        Args: { p_hours?: number; p_resource?: string }
        Returns: Json
      }
      get_checkout_operation_currency: {
        Args: { p_currency?: string; p_hours?: number; p_resource?: string }
        Returns: Json
      }
      get_external_funnel_report: {
        Args: { p_funnel: string; p_hours?: number }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_balance: {
        Args: { _amount: number; _user_id: string }
        Returns: number
      }
      request_zar_withdrawal: {
        Args: { p_amount_minor: number; p_destination: string }
        Returns: string
      }
      settle_pagar_payment: {
        Args: { p_event_id: string; p_transaction_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user" | "premium"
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
      app_role: ["admin", "user", "premium"],
    },
  },
} as const
