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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          active: boolean
          button_label: string | null
          button_url: string | null
          created_at: string
          id: string
          media_type: string
          media_url: string | null
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          id?: string
          media_type?: string
          media_url?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          id?: string
          media_type?: string
          media_url?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          from_admin: boolean
          id: string
          kind: string
          order_id: string | null
          sender_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          from_admin?: boolean
          id?: string
          kind?: string
          order_id?: string | null
          sender_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          from_admin?: boolean
          id?: string
          kind?: string
          order_id?: string | null
          sender_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "p2p_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          percent: number
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          percent: number
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          percent?: number
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      news_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          news_id: string
          user_avatar_url: string | null
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          news_id: string
          user_avatar_url?: string | null
          user_id?: string
          user_name?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          news_id?: string
          user_avatar_url?: string | null
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_comments_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "vip_news"
            referencedColumns: ["id"]
          },
        ]
      }
      news_likes: {
        Row: {
          created_at: string
          news_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          news_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          news_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_likes_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "vip_news"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          sent_at: string | null
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          sent_at?: string | null
          title: string
          url?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sent_at?: string | null
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      p2p_offers: {
        Row: {
          amount_vb: number
          contact_phone: string | null
          created_at: string
          emola_name: string | null
          emola_number: string | null
          id: string
          mpesa_name: string | null
          mpesa_number: string | null
          price_per_vb: number
          reserved_vb: number
          seller_id: string
          seller_name: string
          sold_vb: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_vb: number
          contact_phone?: string | null
          created_at?: string
          emola_name?: string | null
          emola_number?: string | null
          id?: string
          mpesa_name?: string | null
          mpesa_number?: string | null
          price_per_vb: number
          reserved_vb?: number
          seller_id: string
          seller_name?: string
          sold_vb?: number
          status?: string
          updated_at?: string
        }
        Update: {
          amount_vb?: number
          contact_phone?: string | null
          created_at?: string
          emola_name?: string | null
          emola_number?: string | null
          id?: string
          mpesa_name?: string | null
          mpesa_number?: string | null
          price_per_vb?: number
          reserved_vb?: number
          seller_id?: string
          seller_name?: string
          sold_vb?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      p2p_orders: {
        Row: {
          amount_vb: number
          buyer_id: string
          buyer_name: string
          created_at: string
          dispute_reason: string | null
          id: string
          offer_id: string
          price_per_vb: number
          receipt_image_url: string | null
          receipt_note: string | null
          seller_id: string
          status: string
          total_mt: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_vb: number
          buyer_id: string
          buyer_name?: string
          created_at?: string
          dispute_reason?: string | null
          id?: string
          offer_id: string
          price_per_vb: number
          receipt_image_url?: string | null
          receipt_note?: string | null
          seller_id: string
          status?: string
          total_mt: number
          updated_at?: string
        }
        Update: {
          amount_vb?: number
          buyer_id?: string
          buyer_name?: string
          created_at?: string
          dispute_reason?: string | null
          id?: string
          offer_id?: string
          price_per_vb?: number
          receipt_image_url?: string | null
          receipt_note?: string | null
          seller_id?: string
          status?: string
          total_mt?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "p2p_orders_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "p2p_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      p2p_settings: {
        Row: {
          id: number
          min_buy_vb: number
          min_price_per_vb: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          min_buy_vb?: number
          min_price_per_vb?: number
          updated_at?: string
        }
        Update: {
          id?: number
          min_buy_vb?: number
          min_price_per_vb?: number
          updated_at?: string
        }
        Relationships: []
      }
      prize_mail: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          label: string
          position: number
          prize_link: string | null
          prize_text: string
          prize_video_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          label?: string
          position: number
          prize_link?: string | null
          prize_text?: string
          prize_video_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          label?: string
          position?: number
          prize_link?: string | null
          prize_text?: string
          prize_video_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_contents: {
        Row: {
          content_link: string | null
          content_text: string
          created_at: string
          delivered_at: string | null
          delivered_to: string | null
          delivery_order: number
          is_universal: boolean
          media_url: string | null
          option_index: number | null
          order_key: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_link?: string | null
          content_text?: string
          created_at?: string
          delivered_at?: string | null
          delivered_to?: string | null
          delivery_order?: never
          is_universal?: boolean
          media_url?: string | null
          option_index?: number | null
          order_key?: string
          product_id: string
          updated_at?: string
        }
        Update: {
          content_link?: string | null
          content_text?: string
          created_at?: string
          delivered_at?: string | null
          delivered_to?: string | null
          delivery_order?: never
          is_universal?: boolean
          media_url?: string | null
          option_index?: number | null
          order_key?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_contents_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_mail: {
        Row: {
          buyer_answer: string | null
          buyer_question: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          content_link: string | null
          content_order: number
          content_text: string
          created_at: string
          delivery_status: string
          id: string
          media_url: string | null
          option_index: number | null
          order_key: string
          paid_vb: number
          product_id: string | null
          product_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_answer?: string | null
          buyer_question?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          content_link?: string | null
          content_order: number
          content_text?: string
          created_at?: string
          delivery_status?: string
          id?: string
          media_url?: string | null
          option_index?: number | null
          order_key?: string
          paid_vb: number
          product_id?: string | null
          product_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          buyer_answer?: string | null
          buyer_question?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          content_link?: string | null
          content_order?: number
          content_text?: string
          created_at?: string
          delivery_status?: string
          id?: string
          media_url?: string | null
          option_index?: number | null
          order_key?: string
          paid_vb?: number
          product_id?: string | null
          product_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_mail_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          allow_discount: boolean
          buyer_question: string | null
          category: string
          created_at: string
          delivery_mode: string
          description: string
          featured_rank: number | null
          gallery: NonNullable<Json>
          hide_stock: boolean
          id: string
          image_url: string | null
          maintenance: boolean
          name: string
          option_names: NonNullable<Json>
          option_prices: NonNullable<Json>
          options_enabled: boolean
          price: number
          promo_ends_at: string | null
          promo_price: number | null
          require_question: boolean
          seller_whatsapp: string
          stock: number
          updated_at: string
          vip_discount: boolean
        }
        ComputedFields: never
        Insert: {
          allow_discount?: boolean
          buyer_question?: string | null
          category?: string
          created_at?: string
          delivery_mode?: string
          description?: string
          featured_rank?: number | null
          gallery?: NonNullable<Json>
          hide_stock?: boolean
          id?: string
          image_url?: string | null
          maintenance?: boolean
          name: string
          option_names?: NonNullable<Json>
          option_prices?: NonNullable<Json>
          options_enabled?: boolean
          price?: number
          promo_ends_at?: string | null
          promo_price?: number | null
          require_question?: boolean
          seller_whatsapp?: string
          stock?: number
          updated_at?: string
          vip_discount?: boolean
        }
        Update: {
          allow_discount?: boolean
          buyer_question?: string | null
          category?: string
          created_at?: string
          delivery_mode?: string
          description?: string
          featured_rank?: number | null
          gallery?: NonNullable<Json>
          hide_stock?: boolean
          id?: string
          image_url?: string | null
          maintenance?: boolean
          name?: string
          option_names?: NonNullable<Json>
          option_prices?: NonNullable<Json>
          options_enabled?: boolean
          price?: number
          promo_ends_at?: string | null
          promo_price?: number | null
          require_question?: boolean
          seller_whatsapp?: string
          stock?: number
          updated_at?: string
          vip_discount?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          name_changed_at: string | null
          updated_at: string
          user_code: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          name_changed_at?: string | null
          updated_at?: string
          user_code?: string | null
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          name_changed_at?: string | null
          updated_at?: string
          user_code?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      recharge_codes: {
        Row: {
          amount: number
          code: string
          created_at: string
          expires_at: string | null
          funding_source: string
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          expires_at?: string | null
          funding_source?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          expires_at?: string | null
          funding_source?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Relationships: []
      }
      referral_accounts: {
        Row: {
          code: string
          created_at: string
          pending_balance: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          pending_balance?: number
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          pending_balance?: number
          user_id?: string
        }
        Relationships: []
      }
      referral_links: {
        Row: {
          invitee_id: string
          linked_at: string
          referrer_id: string
          rewarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          invitee_id: string
          linked_at?: string
          referrer_id: string
          rewarded_at?: string | null
        }
        Update: {
          invitee_id?: string
          linked_at?: string
          referrer_id?: string
          rewarded_at?: string | null
        }
        Relationships: []
      }
      referral_movements: {
        Row: {
          amount: number
          created_at: string
          id: string
          invitee_id: string | null
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invitee_id?: string | null
          kind: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invitee_id?: string | null
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_settings: {
        Row: {
          channel_url: string
          id: number
          message: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_url?: string
          id?: number
          message?: string
          updated_at?: string
        }
        Update: {
          channel_url?: string
          id?: number
          message?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string
          created_at: string
          id: string
          product_id: string
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string
          created_at?: string
          id?: string
          product_id: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          product_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      roulette_prize_content: {
        Row: {
          created_at: string
          position: number
          prize_link: string | null
          prize_text: string
          prize_video_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          position: number
          prize_link?: string | null
          prize_text?: string
          prize_video_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          position?: number
          prize_link?: string | null
          prize_text?: string
          prize_video_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roulette_prize_content_position_fkey"
            columns: ["position"]
            isOneToOne: true
            referencedRelation: "roulette_slots"
            referencedColumns: ["position"]
          },
        ]
      }
      roulette_rules: {
        Row: {
          created_at: string
          deliveries_done: number
          deliveries_total: number
          discount_days: number | null
          discount_percent: number | null
          eligible_active: boolean
          enabled: boolean
          goal_counter: number
          goal_spins: number
          min_user_spins: number
          mode: string
          position: number
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deliveries_done?: number
          deliveries_total?: number
          discount_days?: number | null
          discount_percent?: number | null
          eligible_active?: boolean
          enabled?: boolean
          goal_counter?: number
          goal_spins?: number
          min_user_spins?: number
          mode?: string
          position: number
          updated_at?: string
          weight?: number
        }
        Update: {
          created_at?: string
          deliveries_done?: number
          deliveries_total?: number
          discount_days?: number | null
          discount_percent?: number | null
          eligible_active?: boolean
          enabled?: boolean
          goal_counter?: number
          goal_spins?: number
          min_user_spins?: number
          mode?: string
          position?: number
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "roulette_rules_position_fkey"
            columns: ["position"]
            isOneToOne: true
            referencedRelation: "roulette_slots"
            referencedColumns: ["position"]
          },
        ]
      }
      roulette_settings: {
        Row: {
          id: number
          reset_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          reset_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          reset_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      roulette_slots: {
        Row: {
          image_url: string | null
          label: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          image_url?: string | null
          label?: string
          position: number
          updated_at?: string
        }
        Update: {
          image_url?: string | null
          label?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      roulette_spins: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          label: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          label?: string
          position: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          label?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      site_music_broadcast: {
        Row: {
          id: number
          is_playing: boolean
          music_name: string | null
          music_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          is_playing?: boolean
          music_name?: string | null
          music_url?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          is_playing?: boolean
          music_name?: string | null
          music_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          created_at: string
          id: string
          path: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          path?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      site_wallet_entries: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          kind: string
          source_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: string
          kind: string
          source_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          kind?: string
          source_id?: string
        }
        Relationships: []
      }
      site_wallet_periods: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          opened_by: string | null
          opening_reason: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          opened_by?: string | null
          opening_reason?: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          opened_by?: string | null
          opening_reason?: string
          starts_at?: string
        }
        Relationships: []
      }
      user_contacts: {
        Row: {
          created_at: string
          email: string
          email_changed_at: string
          full_name: string
          name_changed_at: string
          phone: string
          phone_changed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          email_changed_at?: string
          full_name: string
          name_changed_at?: string
          phone: string
          phone_changed_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          email_changed_at?: string
          full_name?: string
          name_changed_at?: string
          phone?: string
          phone_changed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vb_transfers: {
        Row: {
          amount: number
          created_at: string
          id: string
          recipient_user_id: string
          sender_user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          recipient_user_id: string
          sender_user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          recipient_user_id?: string
          sender_user_id?: string
        }
        Relationships: []
      }
      vip_memberships: {
        Row: {
          activated_at: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          activated_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      vip_news: {
        Row: {
          author_avatar_url: string | null
          author_id: string
          author_name: string
          button_label: string | null
          button_url: string | null
          comments_count: number
          content: string
          created_at: string
          id: string
          likes_count: number
          media_type: string
          media_url: string | null
        }
        ComputedFields: never
        Insert: {
          author_avatar_url?: string | null
          author_id?: string
          author_name?: string
          button_label?: string | null
          button_url?: string | null
          comments_count?: number
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          media_type?: string
          media_url?: string | null
        }
        Update: {
          author_avatar_url?: string | null
          author_id?: string
          author_name?: string
          button_label?: string | null
          button_url?: string | null
          comments_count?: number
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          media_type?: string
          media_url?: string | null
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          created_at: string
          tickets: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          tickets?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          tickets?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wishlists: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_vip: { Args: Record<PropertyKey, never>; Returns: undefined }
      admin_chat_threads: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          last_at: string
          last_body: string
          last_from_admin: boolean
          user_code: string
          user_id: string
          vip: boolean
        }[]
      }
      admin_confirm_product_delivery: {
        Args: { _id: string; _link?: string; _media?: string; _text: string }
        Returns: undefined
      }
      admin_generate_site_recharge: {
        Args: { _amount: number; _expires_at?: string }
        Returns: string
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_created_at: string
          avatar_url: string
          balance: number
          display_name: string
          email: string
          is_banned: boolean
          is_vip: boolean
          tickets: number
          user_code: string
          user_id: string
        }[]
      }
      admin_product_orders: {
        Args: Record<PropertyKey, never>
        Returns: {
          buyer_answer: string
          buyer_question: string
          confirmed_at: string
          content_link: string
          content_text: string
          created_at: string
          delivery_status: string
          display_name: string
          email: string
          id: string
          media_url: string
          paid_vb: number
          product_name: string
          user_code: string
          user_id: string
        }[]
      }
      admin_referral_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_reset_roulette: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_reset_site_wallet_period: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      admin_roulette_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          email: string
          full_name: string
          last_spin: string
          phone: string
          spins: number
          user_code: string
          user_id: string
          wins_total: number
        }[]
      }
      admin_save_product_content: {
        Args: {
          _link?: string
          _media?: string
          _option?: number
          _order_key: string
          _product_id: string
          _text: string
        }
        Returns: number
      }
      admin_save_universal_content: {
        Args: {
          _link?: string
          _media?: string
          _option?: number
          _order_key: string
          _product_id: string
          _text: string
        }
        Returns: number
      }
      admin_site_wallet_report: { Args: { _period_id: string }; Returns: Json }
      admin_site_wallet_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_user_history: {
        Args: { _user_id: string }
        Returns: {
          amount: number
          description: string
          event_at: string
          event_type: string
        }[]
      }
      buy_product_vb: {
        Args: {
          _answer?: string
          _code?: string
          _option?: number
          _product_id: string
        }
        Returns: number
      }
      buy_tickets: { Args: { _qty: number }; Returns: undefined }
      chat_send: {
        Args: { _body: string; _order_id?: string; _user_id: string }
        Returns: string
      }
      check_account_access: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      check_discount: {
        Args: { _code: string; _product_id: string }
        Returns: number
      }
      global_spins: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          created_at: string
          image_url: string
          label: string
          vip: boolean
          winner_name: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_vip: { Args: { _user_id: string }; Returns: boolean }
      lookup_transfer_recipient: {
        Args: { _code: string }
        Returns: {
          display_name: string
          user_code: string
          user_id: string
        }[]
      }
      notify_admins: {
        Args: { _body: string; _title: string; _url: string }
        Returns: undefined
      }
      notify_user: {
        Args: { _body: string; _title: string; _url: string; _user: string }
        Returns: undefined
      }
      p2p_cancel_offer: { Args: { _offer_id: string }; Returns: number }
      p2p_cancel_order: { Args: { _order_id: string }; Returns: undefined }
      p2p_confirm_order: { Args: { _order_id: string }; Returns: undefined }
      p2p_create_offer:
        | {
            Args: {
              _amount_vb: number
              _emola_name?: string
              _emola_number: string
              _mpesa_name?: string
              _mpesa_number: string
              _price_per_vb: number
            }
            Returns: string
          }
        | {
            Args: {
              _amount_vb: number
              _contact_phone: string
              _emola_name: string
              _emola_number: string
              _mpesa_name: string
              _mpesa_number: string
              _price_per_vb: number
            }
            Returns: string
          }
      p2p_create_order: {
        Args: { _amount_vb: number; _offer_id: string }
        Returns: string
      }
      p2p_expire_unpaid_orders: {
        Args: { _participant?: string }
        Returns: number
      }
      p2p_online_sellers: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      p2p_public_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          min_buy_vb: number
          min_price_per_vb: number
        }[]
      }
      p2p_purchase_status: { Args: Record<PropertyKey, never>; Returns: Json }
      p2p_reject_order: { Args: { _order_id: string }; Returns: undefined }
      p2p_report_dispute: {
        Args: { _order_id: string; _reason: string }
        Returns: undefined
      }
      p2p_resolve_dispute: {
        Args: { _order_id: string; _release: boolean }
        Returns: undefined
      }
      p2p_submit_receipt: {
        Args: { _image_url: string; _note: string; _order_id: string }
        Returns: undefined
      }
      product_option_stock: {
        Args: { _product_id: string }
        Returns: {
          available: number
          option_index: number
        }[]
      }
      purge_old_delivered_contents: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      redeem_code: { Args: { _code: string }; Returns: number }
      referral_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      referral_link: { Args: { _code: string }; Returns: undefined }
      referral_withdraw: { Args: Record<PropertyKey, never>; Returns: number }
      save_contact: {
        Args: { _email: string; _name: string; _phone: string }
        Returns: undefined
      }
      send_vb_by_user_code: {
        Args: { p_amount: number; p_recipient_code: string }
        Returns: Json
      }
      site_wallet_current_period: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      spin_roulette: { Args: Record<PropertyKey, never>; Returns: number }
      vb_transfer_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          counterparty_code: string
          counterparty_name: string
          direction: string
          transfer_at: string
          transfer_id: string
        }[]
      }
      verify_push_dispatch: { Args: { _token: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
