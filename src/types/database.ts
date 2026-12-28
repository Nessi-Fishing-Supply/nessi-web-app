export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          created_at: string
          id: string
          is_default: boolean
          label: string | null
          line1: string
          line2: string | null
          phone: string | null
          recipient_name: string | null
          state: string
          updated_at: string
          user_id: string
          zip: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          line1: string
          line2?: string | null
          phone?: string | null
          recipient_name?: string | null
          state: string
          updated_at?: string
          user_id: string
          zip: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string | null
          line1?: string
          line2?: string | null
          phone?: string | null
          recipient_name?: string | null
          state?: string
          updated_at?: string
          user_id?: string
          zip?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          added_at: string
          added_from: string | null
          expires_at: string
          fulfillment_method: string | null
          id: string
          listing_id: string
          price_at_add: number
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_from?: string | null
          expires_at?: string
          fulfillment_method?: string | null
          id?: string
          listing_id: string
          price_at_add: number
          quantity?: number
          user_id: string
        }
        Update: {
          added_at?: string
          added_from?: string | null
          expires_at?: string
          fulfillment_method?: string | null
          id?: string
          listing_id?: string
          price_at_add?: number
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      checkouts: {
        Row: {
          address_id: string | null
          buyer_email: string
          buyer_id: string
          completed_at: string | null
          created_at: string
          expires_at: string
          fulfillment_method: string
          id: string
          lines: Json
          payment_intent_id: string | null
          refunded_lines: Json
          shipping_address: Json | null
          shipping_cents: number
          status: string
          subtotal_cents: number
          total_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          buyer_email: string
          buyer_id: string
          completed_at?: string | null
          created_at?: string
          expires_at: string
          fulfillment_method?: string
          id?: string
          lines: Json
          payment_intent_id?: string | null
          refunded_lines?: Json
          shipping_address?: Json | null
          shipping_cents: number
          status?: string
          subtotal_cents: number
          total_cents: number
          updated_at?: string
        }
        Update: {
          address_id?: string | null
          buyer_email?: string
          buyer_id?: string
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          fulfillment_method?: string
          id?: string
          lines?: Json
          payment_intent_id?: string | null
          refunded_lines?: Json
          shipping_address?: Json | null
          shipping_cents?: number
          status?: string
          subtotal_cents?: number
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkouts_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkouts_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      flags: {
        Row: {
          created_at: string
          description: string | null
          id: string
          reason: Database["public"]["Enums"]["flag_reason"]
          reporter_id: string
          status: Database["public"]["Enums"]["flag_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["flag_target_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          reason: Database["public"]["Enums"]["flag_reason"]
          reporter_id: string
          status?: Database["public"]["Enums"]["flag_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["flag_target_type"]
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["flag_reason"]
          reporter_id?: string
          status?: Database["public"]["Enums"]["flag_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["flag_target_type"]
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          id: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          id?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          id?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_drafts: {
        Row: {
          created_at: string
          current_step: number
          data: Json
          expires_at: string
          id: string
          seller_id: string
          shop_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_step?: number
          data?: Json
          expires_at?: string
          id?: string
          seller_id: string
          shop_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_step?: number
          data?: Json
          expires_at?: string
          id?: string
          seller_id?: string
          shop_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_drafts_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_drafts_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_photos: {
        Row: {
          created_at: string
          focal_x: number
          focal_y: number
          id: string
          image_url: string
          listing_id: string
          position: number
          thumbnail_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          focal_x?: number
          focal_y?: number
          id?: string
          image_url: string
          listing_id: string
          position?: number
          thumbnail_url?: string | null
        }
        Update: {
          created_at?: string
          focal_x?: number
          focal_y?: number
          id?: string
          image_url?: string
          listing_id?: string
          position?: number
          thumbnail_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_photos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          brand: string | null
          attributes: Json
          category: Database["public"]["Enums"]["listing_category"]
          condition: Database["public"]["Enums"]["listing_condition"]
          cover_focal_x: number
          cover_focal_y: number
          cover_photo_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          favorite_count: number
          id: string
          inquiry_count: number
          is_featured: boolean
          is_visible: boolean
          local_pickup: boolean
          location_city: string | null
          location_state: string | null
          member_id: string | null
          model: string | null
          price_cents: number
          published_at: string | null
          quantity: number
          search_vector: unknown
          seller_id: string
          shipping_paid_by:
            | Database["public"]["Enums"]["shipping_paid_by"]
            | null
          shipping_price_cents: number | null
          shop_id: string | null
          sold_at: string | null
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          updated_at: string
          view_count: number
          watcher_count: number
          weight_oz: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          attributes?: Json
          category: Database["public"]["Enums"]["listing_category"]
          condition: Database["public"]["Enums"]["listing_condition"]
          cover_focal_x?: number
          cover_focal_y?: number
          cover_photo_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          favorite_count?: number
          id?: string
          inquiry_count?: number
          is_featured?: boolean
          is_visible?: boolean
          local_pickup?: boolean
          location_city?: string | null
          location_state?: string | null
          member_id?: string | null
          model?: string | null
          price_cents: number
          published_at?: string | null
          quantity?: number
          search_vector?: unknown
          seller_id: string
          shipping_paid_by?:
            | Database["public"]["Enums"]["shipping_paid_by"]
            | null
          shipping_price_cents?: number | null
          shop_id?: string | null
          sold_at?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          title: string
          updated_at?: string
          view_count?: number
          watcher_count?: number
          weight_oz?: number | null
        }
        Update: {
          brand?: string | null
          attributes?: Json
          category?: Database["public"]["Enums"]["listing_category"]
          condition?: Database["public"]["Enums"]["listing_condition"]
          cover_focal_x?: number
          cover_focal_y?: number
          cover_photo_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          favorite_count?: number
          id?: string
          inquiry_count?: number
          is_featured?: boolean
          is_visible?: boolean
          local_pickup?: boolean
          location_city?: string | null
          location_state?: string | null
          member_id?: string | null
          model?: string | null
          price_cents?: number
          published_at?: string | null
          quantity?: number
          search_vector?: unknown
          seller_id?: string
          shipping_paid_by?:
            | Database["public"]["Enums"]["shipping_paid_by"]
            | null
          shipping_price_cents?: number | null
          shop_id?: string | null
          sold_at?: string | null
          status?: Database["public"]["Enums"]["listing_status"]
          title?: string
          updated_at?: string
          view_count?: number
          watcher_count?: number
          weight_oz?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      maker_stories: {
        Row: {
          author: string
          created_at: string
          id: string
          image_caption: string | null
          image_url: string
          is_published: boolean
          narrative: string
          quote: string
          shop_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author: string
          created_at?: string
          id?: string
          image_caption?: string | null
          image_url: string
          is_published?: boolean
          narrative: string
          quote: string
          shop_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          image_caption?: string | null
          image_url?: string
          is_published?: boolean
          narrative?: string
          quote?: string
          shop_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maker_stories_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      member_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          avatar_url: string | null
          average_rating: number | null
          bio: string | null
          created_at: string
          deleted_at: string | null
          first_name: string
          follower_count: number
          home_state: string | null
          id: string
          is_seller: boolean
          is_stripe_connected: boolean
          last_name: string
          last_seen_at: string | null
          notification_preferences: Json
          onboarding_completed_at: string | null
          primary_species: string[]
          primary_technique: string[]
          response_time_hours: number | null
          review_count: number
          slug: string
          status: Database["public"]["Enums"]["member_status"]
          stripe_account_id: string | null
          stripe_onboarding_status: string
          total_transactions: number
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string
          years_fishing: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          average_rating?: number | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          first_name: string
          follower_count?: number
          home_state?: string | null
          id: string
          is_seller?: boolean
          is_stripe_connected?: boolean
          last_name: string
          last_seen_at?: string | null
          notification_preferences?: Json
          onboarding_completed_at?: string | null
          primary_species?: string[]
          primary_technique?: string[]
          response_time_hours?: number | null
          review_count?: number
          slug: string
          status?: Database["public"]["Enums"]["member_status"]
          stripe_account_id?: string | null
          stripe_onboarding_status?: string
          total_transactions?: number
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
          years_fishing?: number | null
        }
        Update: {
          avatar_url?: string | null
          average_rating?: number | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          first_name?: string
          follower_count?: number
          home_state?: string | null
          id?: string
          is_seller?: boolean
          is_stripe_connected?: boolean
          last_name?: string
          last_seen_at?: string | null
          notification_preferences?: Json
          onboarding_completed_at?: string | null
          primary_species?: string[]
          primary_technique?: string[]
          response_time_hours?: number | null
          review_count?: number
          slug?: string
          status?: Database["public"]["Enums"]["member_status"]
          stripe_account_id?: string | null
          stripe_onboarding_status?: string
          total_transactions?: number
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
          years_fishing?: number | null
        }
        Relationships: []
      }
      message_thread_participants: {
        Row: {
          context_id: string
          context_type: Database["public"]["Enums"]["participant_context_type"]
          id: string
          is_blocked: boolean
          joined_at: string
          last_read_at: string | null
          member_id: string
          role: Database["public"]["Enums"]["participant_role"]
          thread_id: string
          unread_count: number
        }
        ComputedFields: never
        Insert: {
          context_id: string
          context_type?: Database["public"]["Enums"]["participant_context_type"]
          id?: string
          is_blocked?: boolean
          joined_at?: string
          last_read_at?: string | null
          member_id: string
          role: Database["public"]["Enums"]["participant_role"]
          thread_id: string
          unread_count?: number
        }
        Update: {
          context_id?: string
          context_type?: Database["public"]["Enums"]["participant_context_type"]
          id?: string
          is_blocked?: boolean
          joined_at?: string
          last_read_at?: string | null
          member_id?: string
          role?: Database["public"]["Enums"]["participant_role"]
          thread_id?: string
          unread_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_thread_participants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_thread_participants_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          created_at: string
          created_by: string
          id: string
          last_message_at: string | null
          last_message_preview: string | null
          listing_id: string | null
          shop_id: string | null
          status: Database["public"]["Enums"]["thread_status"]
          type: Database["public"]["Enums"]["thread_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          listing_id?: string | null
          shop_id?: string | null
          status?: Database["public"]["Enums"]["thread_status"]
          type: Database["public"]["Enums"]["thread_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string | null
          listing_id?: string | null
          shop_id?: string | null
          status?: Database["public"]["Enums"]["thread_status"]
          type?: Database["public"]["Enums"]["thread_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_filtered: boolean
          metadata: Json | null
          original_content: string | null
          sender_id: string
          thread_id: string
          type: Database["public"]["Enums"]["message_type"]
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_filtered?: boolean
          metadata?: Json | null
          original_content?: string | null
          sender_id: string
          thread_id: string
          type?: Database["public"]["Enums"]["message_type"]
        }
        Update: {
          content?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_filtered?: boolean
          metadata?: Json | null
          original_content?: string | null
          sender_id?: string
          thread_id?: string
          type?: Database["public"]["Enums"]["message_type"]
        }
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_flags: {
        Row: {
          action: string
          context: string
          created_at: string
          filtered_content: string | null
          id: string
          member_id: string
          original_content: string
          source_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          context: string
          created_at?: string
          filtered_content?: string | null
          id?: string
          member_id: string
          original_content: string
          source_id?: string | null
        }
        Update: {
          action?: string
          context?: string
          created_at?: string
          filtered_content?: string | null
          id?: string
          member_id?: string
          original_content?: string
          source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moderation_flags_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          data: Json | null
          id: string
          is_read: boolean
          link: string | null
          title: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          link?: string | null
          title?: string | null
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          link?: string | null
          title?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          amount_cents: number
          consumed_at: string | null
          consumed_order_id: string | null
          buyer_id: string
          created_at: string
          ended_at: string | null
          ended_reason: string | null
          expires_at: string
          id: string
          listing_id: string
          offered_by: string
          parent_offer_id: string | null
          seller_id: string
          status: Database["public"]["Enums"]["offer_status"]
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          consumed_at?: string | null
          consumed_order_id?: string | null
          buyer_id: string
          created_at?: string
          ended_at?: string | null
          ended_reason?: string | null
          expires_at: string
          id?: string
          listing_id: string
          offered_by: string
          parent_offer_id?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["offer_status"]
          thread_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          consumed_at?: string | null
          consumed_order_id?: string | null
          buyer_id?: string
          created_at?: string
          ended_at?: string | null
          ended_reason?: string | null
          expires_at?: string
          id?: string
          listing_id?: string
          offered_by?: string
          parent_offer_id?: string | null
          seller_id?: string
          status?: Database["public"]["Enums"]["offer_status"]
          thread_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_parent_offer_id_fkey"
            columns: ["parent_offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      order_disputes: {
        Row: {
          created_at: string
          description: string
          id: string
          opened_by: string | null
          order_id: string
          reason: string
          resolution: string | null
          resolved_at: string | null
          status: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          opened_by?: string | null
          order_id: string
          reason: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          opened_by?: string | null
          order_id?: string
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_disputes_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_disputes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_cents: number
          buyer_accepted_at: string | null
          buyer_email: string
          buyer_id: string | null
          carrier: string | null
          checkout_id: string | null
          created_at: string
          delivered_at: string | null
          escrow_status: string
          fulfillment_method: string
          id: string
          listing_id: string
          nessi_fee_cents: number
          quantity: number
          released_at: string | null
          release_claimed_at: string | null
          sale_counted_at: string | null
          seller_id: string
          shop_id: string | null
          shipped_at: string | null
          shipping_address: Json | null
          shipping_cost_cents: number
          status: string
          stripe_payment_intent_id: string
          tracking_number: string | null
          updated_at: string
          verification_deadline: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          buyer_accepted_at?: string | null
          buyer_email: string
          buyer_id?: string | null
          carrier?: string | null
          checkout_id?: string | null
          created_at?: string
          delivered_at?: string | null
          escrow_status?: string
          fulfillment_method?: string
          id?: string
          listing_id: string
          nessi_fee_cents: number
          quantity?: number
          released_at?: string | null
          release_claimed_at?: string | null
          sale_counted_at?: string | null
          seller_id: string
          shop_id?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cost_cents?: number
          status?: string
          stripe_payment_intent_id: string
          tracking_number?: string | null
          updated_at?: string
          verification_deadline?: string | null
        }
        Update: {
          amount_cents?: number
          buyer_accepted_at?: string | null
          buyer_email?: string
          buyer_id?: string | null
          carrier?: string | null
          checkout_id?: string | null
          created_at?: string
          delivered_at?: string | null
          escrow_status?: string
          fulfillment_method?: string
          id?: string
          listing_id?: string
          nessi_fee_cents?: number
          quantity?: number
          released_at?: string | null
          release_claimed_at?: string | null
          sale_counted_at?: string | null
          seller_id?: string
          shop_id?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cost_cents?: number
          status?: string
          stripe_payment_intent_id?: string
          tracking_number?: string | null
          updated_at?: string
          verification_deadline?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_checkout_id_fkey"
            columns: ["checkout_id"]
            isOneToOne: false
            referencedRelation: "checkouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      price_drop_notifications: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          new_price_cents: number
          old_price_cents: number
          processed: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          new_price_cents: number
          old_price_cents: number
          processed?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          new_price_cents?: number
          old_price_cents?: number
          processed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "price_drop_notifications_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      recently_viewed: {
        Row: {
          id: string
          listing_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          listing_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          id?: string
          listing_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recently_viewed_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recently_viewed_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          reserved_by: string
          reserved_until: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          reserved_by: string
          reserved_until: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          reserved_by?: string
          reserved_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_reserved_by_fkey"
            columns: ["reserved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_hidden: boolean
          listing_id: string | null
          listing_title: string
          order_id: string
          rating: number
          reviewer_id: string | null
          reviewer_role: string
          subject_id: string
          subject_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          listing_id?: string | null
          listing_title: string
          order_id: string
          rating: number
          reviewer_id?: string | null
          reviewer_role?: string
          subject_id: string
          subject_type: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          listing_id?: string | null
          listing_title?: string
          order_id?: string
          rating?: number
          reviewer_id?: string | null
          reviewer_role?: string
          subject_id?: string
          subject_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      search_suggestions: {
        Row: {
          category: Database["public"]["Enums"]["listing_category"] | null
          created_at: string
          id: string
          popularity: number
          term: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["listing_category"] | null
          created_at?: string
          id?: string
          popularity?: number
          term: string
        }
        Update: {
          category?: Database["public"]["Enums"]["listing_category"] | null
          created_at?: string
          id?: string
          popularity?: number
          term?: string
        }
        Relationships: []
      }
      shop_invites: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role_id: string
          shop_id: string
          status: Database["public"]["Enums"]["invite_status"]
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role_id: string
          shop_id: string
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role_id?: string
          shop_id?: string
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_invites_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "shop_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_invites_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_members: {
        Row: {
          created_at: string
          id: string
          member_id: string
          role_id: string
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          role_id: string
          shop_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          role_id?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_members_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "shop_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_members_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_ownership_transfers: {
        Row: {
          created_at: string
          expires_at: string
          from_member_id: string
          id: string
          shop_id: string
          status: string
          to_member_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          from_member_id: string
          id?: string
          shop_id: string
          status?: string
          to_member_id: string
          token?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          from_member_id?: string
          id?: string
          shop_id?: string
          status?: string
          to_member_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_ownership_transfers_from_member_id_fkey"
            columns: ["from_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_ownership_transfers_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_ownership_transfers_to_member_id_fkey"
            columns: ["to_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_roles: {
        Row: {
          created_at: string
          id: string
          is_system: boolean
          name: string
          permissions: Json
          shop_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          is_system?: boolean
          name: string
          permissions: Json
          shop_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_system?: boolean
          name?: string
          permissions?: Json
          shop_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_roles_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          avatar_url: string | null
          average_rating: number | null
          brand_colors: Json | null
          created_at: string
          deleted_at: string | null
          description: string | null
          follower_count: number
          hero_banner_url: string | null
          id: string
          identity_tags: string[]
          is_featured: boolean
          is_stripe_connected: boolean
          is_verified: boolean
          owner_id: string
          review_count: number
          shop_name: string
          slug: string
          status: Database["public"]["Enums"]["shop_status"]
          stripe_account_id: string | null
          stripe_onboarding_status: string
          stripe_subscription_id: string | null
          subscription_status: string
          subscription_tier: string
          tagline: string | null
          total_transactions: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          average_rating?: number | null
          brand_colors?: Json | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          follower_count?: number
          hero_banner_url?: string | null
          id?: string
          identity_tags?: string[]
          is_featured?: boolean
          is_stripe_connected?: boolean
          is_verified?: boolean
          owner_id: string
          review_count?: number
          shop_name: string
          slug: string
          status?: Database["public"]["Enums"]["shop_status"]
          stripe_account_id?: string | null
          stripe_onboarding_status?: string
          stripe_subscription_id?: string | null
          subscription_status?: string
          subscription_tier?: string
          tagline?: string | null
          total_transactions?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          average_rating?: number | null
          brand_colors?: Json | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          follower_count?: number
          hero_banner_url?: string | null
          id?: string
          identity_tags?: string[]
          is_featured?: boolean
          is_stripe_connected?: boolean
          is_verified?: boolean
          owner_id?: string
          review_count?: number
          shop_name?: string
          slug?: string
          status?: Database["public"]["Enums"]["shop_status"]
          stripe_account_id?: string | null
          stripe_onboarding_status?: string
          stripe_subscription_id?: string | null
          subscription_status?: string
          subscription_tier?: string
          tagline?: string | null
          total_transactions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shops_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      slugs: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          slug: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          slug?: string
        }
        Relationships: []
      }
      test_payments: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          idempotency_key: string
          kind: string
          metadata: Json
          payment_intent_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id: string
          idempotency_key: string
          kind: string
          metadata?: Json
          payment_intent_id?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          kind?: string
          metadata?: Json
          payment_intent_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      watchers: {
        Row: {
          id: string
          last_notified_price_cents: number | null
          listing_id: string
          user_id: string
          watched_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_notified_price_cents?: number | null
          listing_id: string
          user_id: string
          watched_at?: string
        }
        Update: {
          id?: string
          last_notified_price_cents?: number | null
          listing_id?: string
          user_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watchers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_id: string
          event_type: string
          id: string
          payload: Json | null
          processed_at: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          event_id: string
          event_type: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          source: string
          status?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_id?: string
          event_type?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_ownership_transfer: {
        Args: {
          p_from_member_id: string
          p_manager_role_id: string
          p_owner_role_id: string
          p_shop_id: string
          p_to_member_id: string
          p_transfer_id: string
        }
        Returns: undefined
      }
      auth_link_email_matches: {
        Args: { p_email: string; p_token_hash: string }
        Returns: string
      }
      check_slug_available: { Args: { p_slug: string }; Returns: boolean }
      end_listing_offers: {
        Args: {
          p_buyer_body: string
          p_except_buyer: string | null
          p_listing_id: string
          p_reason: string
          p_seller_body: string
        }
        Returns: string[]
      }
      create_checkout_order: {
        Args: {
          p_amount_cents: number
          p_buyer_email: string
          p_buyer_id: string
          p_checkout_id: string
          p_fulfillment_method?: string
          p_listing_id: string
          p_nessi_fee_cents: number
          p_offer_id?: string
          p_quantity: number
          p_seller_id: string
          p_shipping_address: Json | null
          p_shipping_cost_cents: number
          p_stripe_payment_intent_id: string
        }
        Returns: string
      }
      get_dashboard_summary: {
        Args: { p_shop_id?: string | null }
        Returns: Json
      }
      listing_hold_ends: {
        Args: { p_listing_ids: string[] }
        Returns: { listing_id: string; reserved_until: string }[]
      }
      listings_by_state_order: {
        Args: { search_query?: string; state_order: string[] }
        Returns: {
          brand: string | null
          category: Database["public"]["Enums"]["listing_category"]
          condition: Database["public"]["Enums"]["listing_condition"]
          cover_focal_x: number
          cover_focal_y: number
          cover_photo_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          favorite_count: number
          id: string
          inquiry_count: number
          is_featured: boolean
          is_visible: boolean
          location_city: string | null
          location_state: string | null
          member_id: string | null
          model: string | null
          price_cents: number
          published_at: string | null
          quantity: number
          search_vector: unknown
          seller_id: string
          shipping_paid_by:
            | Database["public"]["Enums"]["shipping_paid_by"]
            | null
          shipping_price_cents: number | null
          shop_id: string | null
          sold_at: string | null
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          updated_at: string
          view_count: number
          watcher_count: number
          weight_oz: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      open_order_dispute: {
        Args: {
          p_description: string
          p_order_id: string
          p_reason: string
        }
        Returns: string | null
      }
      refresh_review_aggregates: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: undefined
      }
      release_expired_reservations: { Args: never; Returns: undefined }
      try_reserve_listing: {
        Args: { p_buyer_id: string; p_listing_id: string; p_minutes?: number }
        Returns: {
          failure: string | null
          reserved_until: string | null
        }[]
      }
      release_slug: {
        Args: { p_entity_id: string; p_entity_type: string }
        Returns: undefined
      }
      reserve_slug: {
        Args: { p_entity_id: string; p_entity_type: string; p_slug: string }
        Returns: undefined
      }
      search_listings: {
        Args: { search_query: string }
        Returns: {
          brand: string | null
          category: Database["public"]["Enums"]["listing_category"]
          condition: Database["public"]["Enums"]["listing_condition"]
          cover_focal_x: number
          cover_focal_y: number
          cover_photo_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          favorite_count: number
          id: string
          inquiry_count: number
          is_featured: boolean
          is_visible: boolean
          location_city: string | null
          location_state: string | null
          member_id: string | null
          model: string | null
          price_cents: number
          published_at: string | null
          quantity: number
          search_vector: unknown
          seller_id: string
          shipping_paid_by:
            | Database["public"]["Enums"]["shipping_paid_by"]
            | null
          shipping_price_cents: number | null
          shop_id: string | null
          sold_at: string | null
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          updated_at: string
          view_count: number
          watcher_count: number
          weight_oz: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "listings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      suggest_search_terms: {
        Args: { q: string }
        Returns: {
          category: string
          distance: number
          ordinal: number
          suggestion: string
          word: string
        }[]
      }
    }
    Enums: {
      flag_reason:
        | "spam"
        | "prohibited_item"
        | "counterfeit"
        | "inappropriate_content"
        | "off_platform_transaction"
        | "harassment"
        | "other"
      flag_status: "pending" | "reviewed" | "resolved" | "dismissed"
      flag_target_type: "listing" | "member" | "shop" | "message"
      invite_status: "pending" | "accepted" | "expired" | "revoked"
      listing_category:
        | "rods"
        | "reels"
        | "lures"
        | "flies"
        | "tackle"
        | "line"
        | "apparel"
        | "electronics"
        | "watercraft"
        | "other"
      listing_condition:
        | "new_with_tags"
        | "new_without_tags"
        | "like_new"
        | "good"
        | "fair"
        | "poor"
      listing_status:
        | "draft"
        | "active"
        | "reserved"
        | "sold"
        | "archived"
        | "deleted"
      member_status: "onboarding" | "active" | "suspended" | "deleted"
      message_type:
        | "text"
        | "system"
        | "offer_node"
        | "custom_request_node"
        | "listing_node"
        | "nudge"
        | "image"
      offer_status:
        | "pending"
        | "accepted"
        | "declined"
        | "countered"
        | "expired"
      participant_context_type: "member" | "shop"
      participant_role: "buyer" | "seller" | "initiator" | "recipient"
      shipping_paid_by: "seller" | "buyer" | "split"
      shop_status: "active" | "suspended" | "archived" | "deleted"
      thread_status: "active" | "archived" | "closed"
      thread_type: "inquiry" | "direct" | "offer" | "custom_request"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      flag_reason: [
        "spam",
        "prohibited_item",
        "counterfeit",
        "inappropriate_content",
        "off_platform_transaction",
        "harassment",
        "other",
      ],
      flag_status: ["pending", "reviewed", "resolved", "dismissed"],
      flag_target_type: ["listing", "member", "shop", "message"],
      invite_status: ["pending", "accepted", "expired", "revoked"],
      listing_category: [
        "rods",
        "reels",
        "lures",
        "flies",
        "tackle",
        "line",
        "apparel",
        "electronics",
        "watercraft",
        "other",
      ],
      listing_condition: [
        "new_with_tags",
        "new_without_tags",
        "like_new",
        "good",
        "fair",
        "poor",
      ],
      listing_status: [
        "draft",
        "active",
        "reserved",
        "sold",
        "archived",
        "deleted",
      ],
      member_status: ["onboarding", "active", "suspended", "deleted"],
      message_type: [
        "text",
        "system",
        "offer_node",
        "custom_request_node",
        "listing_node",
        "nudge",
        "image",
      ],
      offer_status: ["pending", "accepted", "declined", "countered", "expired"],
      participant_context_type: ["member", "shop"],
      participant_role: ["buyer", "seller", "initiator", "recipient"],
      shipping_paid_by: ["seller", "buyer", "split"],
      shop_status: ["active", "suspended", "archived", "deleted"],
      thread_status: ["active", "archived", "closed"],
      thread_type: ["inquiry", "direct", "offer", "custom_request"],
    },
  },
} as const
