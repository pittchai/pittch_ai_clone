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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action_type: string
          admin_user_id: string
          created_at: string
          deleted_counts: Json | null
          details: Json | null
          id: string
          reason: string | null
          target_user_email: string | null
          target_user_id: string
          toggles_used: Json | null
        }
        Insert: {
          action_type: string
          admin_user_id: string
          created_at?: string
          deleted_counts?: Json | null
          details?: Json | null
          id?: string
          reason?: string | null
          target_user_email?: string | null
          target_user_id: string
          toggles_used?: Json | null
        }
        Update: {
          action_type?: string
          admin_user_id?: string
          created_at?: string
          deleted_counts?: Json | null
          details?: Json | null
          id?: string
          reason?: string | null
          target_user_email?: string | null
          target_user_id?: string
          toggles_used?: Json | null
        }
        Relationships: []
      }
      admin_invites: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string
          expires_at: string | null
          id: string
          invited_by: string
          status: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          email: string
          expires_at?: string | null
          id?: string
          invited_by: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          invited_by?: string
          status?: string
        }
        Relationships: []
      }
      ai_rate_limits: {
        Row: {
          id: string
          request_timestamps: string[] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          id?: string
          request_timestamps?: string[] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          id?: string
          request_timestamps?: string[] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      auth_rate_limits: {
        Row: {
          attempt_timestamps: string[] | null
          attempt_type: string
          blocked_until: string | null
          created_at: string | null
          id: string
          identifier: string
          updated_at: string | null
        }
        Insert: {
          attempt_timestamps?: string[] | null
          attempt_type: string
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          identifier: string
          updated_at?: string | null
        }
        Update: {
          attempt_timestamps?: string[] | null
          attempt_type?: string
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          identifier?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          created_at: string | null
          customer_id: string | null
          event_type: string
          id: number
          payload: Json | null
          stripe_event_id: string
          subscription_id: string | null
        }
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          event_type: string
          id?: number
          payload?: Json | null
          stripe_event_id: string
          subscription_id?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          event_type?: string
          id?: number
          payload?: Json | null
          stripe_event_id?: string
          subscription_id?: string | null
        }
        Relationships: []
      }
      blog_authors: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          id: string
          instagram: string | null
          linkedin: string | null
          name: string
          slug: string
          twitter: string | null
          updated_at: string
          user_id: string | null
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          instagram?: string | null
          linkedin?: string | null
          name: string
          slug: string
          twitter?: string | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          instagram?: string | null
          linkedin?: string | null
          name?: string
          slug?: string
          twitter?: string | null
          updated_at?: string
          user_id?: string | null
          website?: string | null
        }
        Relationships: []
      }
      blog_categories: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          featured_image_url: string | null
          id: string
          is_indexable: boolean | null
          meta_description: string | null
          meta_title: string | null
          name: string
          slug: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          featured_image_url?: string | null
          id?: string
          is_indexable?: boolean | null
          meta_description?: string | null
          meta_title?: string | null
          name: string
          slug: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          featured_image_url?: string | null
          id?: string
          is_indexable?: boolean | null
          meta_description?: string | null
          meta_title?: string | null
          name?: string
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      blog_comments: {
        Row: {
          author_email: string
          author_name: string
          content: string
          created_at: string | null
          id: string
          is_approved: boolean | null
          parent_id: string | null
          post_id: string
          updated_at: string | null
        }
        Insert: {
          author_email: string
          author_name: string
          content: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          parent_id?: string | null
          post_id: string
          updated_at?: string | null
        }
        Update: {
          author_email?: string
          author_name?: string
          content?: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          parent_id?: string | null
          post_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "blog_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_categories: {
        Row: {
          category_id: string
          created_at: string | null
          id: string
          post_id: string
        }
        Insert: {
          category_id: string
          created_at?: string | null
          id?: string
          post_id: string
        }
        Update: {
          category_id?: string
          created_at?: string | null
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_categories_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_revisions: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          excerpt: string | null
          id: string
          post_id: string
          revision_number: number
          title: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          id?: string
          post_id: string
          revision_number: number
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          id?: string
          post_id?: string
          revision_number?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_revisions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_tags: {
        Row: {
          created_at: string
          id: string
          post_id: string
          tag_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "blog_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          canonical_url: string | null
          content: string
          created_at: string | null
          enable_comments: boolean | null
          excerpt: string | null
          faq_schema: Json | null
          featured_image_url: string | null
          id: string
          last_modified_at: string | null
          meta_description: string | null
          meta_keywords: string[] | null
          meta_robots: string | null
          meta_title: string | null
          og_description: string | null
          og_image_url: string | null
          og_title: string | null
          published_at: string | null
          reading_time_minutes: number | null
          robots_follow: boolean | null
          robots_index: boolean | null
          scheduled_for: string | null
          schema_type: string | null
          secondary_keywords: string[] | null
          slug: string
          status: Database["public"]["Enums"]["blog_post_status"] | null
          target_keyword: string | null
          title: string
          twitter_card: string | null
          updated_at: string | null
          views_count: number | null
        }
        Insert: {
          author_id?: string | null
          canonical_url?: string | null
          content: string
          created_at?: string | null
          enable_comments?: boolean | null
          excerpt?: string | null
          faq_schema?: Json | null
          featured_image_url?: string | null
          id?: string
          last_modified_at?: string | null
          meta_description?: string | null
          meta_keywords?: string[] | null
          meta_robots?: string | null
          meta_title?: string | null
          og_description?: string | null
          og_image_url?: string | null
          og_title?: string | null
          published_at?: string | null
          reading_time_minutes?: number | null
          robots_follow?: boolean | null
          robots_index?: boolean | null
          scheduled_for?: string | null
          schema_type?: string | null
          secondary_keywords?: string[] | null
          slug: string
          status?: Database["public"]["Enums"]["blog_post_status"] | null
          target_keyword?: string | null
          title: string
          twitter_card?: string | null
          updated_at?: string | null
          views_count?: number | null
        }
        Update: {
          author_id?: string | null
          canonical_url?: string | null
          content?: string
          created_at?: string | null
          enable_comments?: boolean | null
          excerpt?: string | null
          faq_schema?: Json | null
          featured_image_url?: string | null
          id?: string
          last_modified_at?: string | null
          meta_description?: string | null
          meta_keywords?: string[] | null
          meta_robots?: string | null
          meta_title?: string | null
          og_description?: string | null
          og_image_url?: string | null
          og_title?: string | null
          published_at?: string | null
          reading_time_minutes?: number | null
          robots_follow?: boolean | null
          robots_index?: boolean | null
          scheduled_for?: string | null
          schema_type?: string | null
          secondary_keywords?: string[] | null
          slug?: string
          status?: Database["public"]["Enums"]["blog_post_status"] | null
          target_keyword?: string | null
          title?: string
          twitter_card?: string | null
          updated_at?: string | null
          views_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "blog_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_redirects: {
        Row: {
          created_at: string
          from_path: string
          hits: number
          id: string
          status_code: number
          to_path: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          from_path: string
          hits?: number
          id?: string
          status_code?: number
          to_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          from_path?: string
          hits?: number
          id?: string
          status_code?: number
          to_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_tags: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_indexable: boolean | null
          meta_description: string | null
          meta_title: string | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_indexable?: boolean | null
          meta_description?: string | null
          meta_title?: string | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_indexable?: boolean | null
          meta_description?: string | null
          meta_title?: string | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      brand_decision_makers: {
        Row: {
          brand_id: string
          created_at: string | null
          email: string | null
          id: string
          is_primary: boolean | null
          linkedin_url: string | null
          location: string | null
          name: string
          title: string | null
        }
        Insert: {
          brand_id: string
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          linkedin_url?: string | null
          location?: string | null
          name: string
          title?: string | null
        }
        Update: {
          brand_id?: string
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          linkedin_url?: string | null
          location?: string | null
          name?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_decision_makers_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_enrichments: {
        Row: {
          brand_colors: Json | null
          brand_id: string
          country: string | null
          created_at: string | null
          description: string | null
          domain: string | null
          employee_count: string | null
          enriched_at: string | null
          founded_year: number | null
          headquarters: string | null
          id: string
          industry: string | null
          social_facebook: string | null
          social_instagram: string | null
          social_linkedin: string | null
          social_pinterest: string | null
          social_tiktok: string | null
          social_twitter: string | null
          social_youtube: string | null
        }
        Insert: {
          brand_colors?: Json | null
          brand_id: string
          country?: string | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          employee_count?: string | null
          enriched_at?: string | null
          founded_year?: number | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_pinterest?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
        }
        Update: {
          brand_colors?: Json | null
          brand_id?: string
          country?: string | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          employee_count?: string | null
          enriched_at?: string | null
          founded_year?: number | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_pinterest?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_enrichments_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: true
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_favorites: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_favorites_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_list_items: {
        Row: {
          added_at: string
          id: string
          lead_id: string
          list_id: string
        }
        Insert: {
          added_at?: string
          id?: string
          lead_id: string
          list_id: string
        }
        Update: {
          added_at?: string
          id?: string
          lead_id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_list_items_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_pool"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "brand_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_lists: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      brand_requests: {
        Row: {
          admin_notes: string | null
          brand_name: string
          brand_url: string | null
          created_at: string
          fulfilled_at: string | null
          fulfilled_by: string | null
          id: string
          region: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          brand_name: string
          brand_url?: string | null
          created_at?: string
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          id?: string
          region?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          brand_name?: string
          brand_url?: string | null
          created_at?: string
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          id?: string
          region?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          ai_content_idea: string | null
          ai_personalized_hook: string | null
          campaign_id: string
          category: string
          created_at: string | null
          decision_maker_email: string | null
          decision_maker_name: string | null
          decision_maker_title: string | null
          id: string
          logo_url: string | null
          name: string
          products: string | null
          region: string | null
          website: string | null
        }
        Insert: {
          ai_content_idea?: string | null
          ai_personalized_hook?: string | null
          campaign_id: string
          category: string
          created_at?: string | null
          decision_maker_email?: string | null
          decision_maker_name?: string | null
          decision_maker_title?: string | null
          id?: string
          logo_url?: string | null
          name: string
          products?: string | null
          region?: string | null
          website?: string | null
        }
        Update: {
          ai_content_idea?: string | null
          ai_personalized_hook?: string | null
          campaign_id?: string
          category?: string
          created_at?: string | null
          decision_maker_email?: string | null
          decision_maker_name?: string | null
          decision_maker_title?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          products?: string | null
          region?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brands_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_pricing: {
        Row: {
          campaign_id: string
          content_type: string
          created_at: string | null
          id: string
          rate: number
        }
        Insert: {
          campaign_id: string
          content_type: string
          created_at?: string | null
          id?: string
          rate: number
        }
        Update: {
          campaign_id?: string
          content_type?: string
          created_at?: string | null
          id?: string
          rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_pricing_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          brand_count: number | null
          category: string
          content_types: string[] | null
          created_at: string | null
          creator_strengths: Json | null
          deal_max_value: number | null
          deal_min_value: number | null
          deals_won: number | null
          email_body: string | null
          email_subject: string | null
          emails_sent: number | null
          engagement_metrics: Json | null
          external_portfolio_url: string | null
          id: string
          include_engagement_metrics: boolean | null
          include_portfolio_link: boolean | null
          name: string
          responses: number | null
          selected_categories: string[] | null
          source_list_id: string | null
          status: string | null
          target_brands_count: number | null
          updated_at: string | null
          use_external_portfolio: boolean | null
          user_id: string
        }
        Insert: {
          brand_count?: number | null
          category: string
          content_types?: string[] | null
          created_at?: string | null
          creator_strengths?: Json | null
          deal_max_value?: number | null
          deal_min_value?: number | null
          deals_won?: number | null
          email_body?: string | null
          email_subject?: string | null
          emails_sent?: number | null
          engagement_metrics?: Json | null
          external_portfolio_url?: string | null
          id?: string
          include_engagement_metrics?: boolean | null
          include_portfolio_link?: boolean | null
          name: string
          responses?: number | null
          selected_categories?: string[] | null
          source_list_id?: string | null
          status?: string | null
          target_brands_count?: number | null
          updated_at?: string | null
          use_external_portfolio?: boolean | null
          user_id: string
        }
        Update: {
          brand_count?: number | null
          category?: string
          content_types?: string[] | null
          created_at?: string | null
          creator_strengths?: Json | null
          deal_max_value?: number | null
          deal_min_value?: number | null
          deals_won?: number | null
          email_body?: string | null
          email_subject?: string | null
          emails_sent?: number | null
          engagement_metrics?: Json | null
          external_portfolio_url?: string | null
          id?: string
          include_engagement_metrics?: boolean | null
          include_portfolio_link?: boolean | null
          name?: string
          responses?: number | null
          selected_categories?: string[] | null
          source_list_id?: string | null
          status?: string | null
          target_brands_count?: number | null
          updated_at?: string | null
          use_external_portfolio?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_source_list_id_fkey"
            columns: ["source_list_id"]
            isOneToOne: false
            referencedRelation: "brand_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      content: {
        Row: {
          content_type: Database["public"]["Enums"]["content_type"]
          created_at: string | null
          description: string | null
          engagement_rate: number | null
          id: string
          thumbnail_url: string | null
          title: string
          url: string
          user_id: string
          views: number | null
        }
        Insert: {
          content_type: Database["public"]["Enums"]["content_type"]
          created_at?: string | null
          description?: string | null
          engagement_rate?: number | null
          id?: string
          thumbnail_url?: string | null
          title: string
          url: string
          user_id: string
          views?: number | null
        }
        Update: {
          content_type?: Database["public"]["Enums"]["content_type"]
          created_at?: string | null
          description?: string | null
          engagement_rate?: number | null
          id?: string
          thumbnail_url?: string | null
          title?: string
          url?: string
          user_id?: string
          views?: number | null
        }
        Relationships: []
      }
      creator_portfolios: {
        Row: {
          about_image_url: string | null
          accent_color: string | null
          avatar_url: string | null
          benefits: string[] | null
          bio: string | null
          body_font: string | null
          contact_button_text: string | null
          created_at: string | null
          display_name: string | null
          email: string | null
          engagement_rate: number | null
          header_bio: string | null
          header_image_url: string | null
          heading_font: string | null
          id: string
          instagram_followers: number | null
          instagram_handle: string | null
          is_published: boolean | null
          location: string | null
          primary_color: string | null
          secondary_image_url: string | null
          slug: string
          tagline: string | null
          template: string | null
          tiktok_followers: number | null
          tiktok_handle: string | null
          updated_at: string | null
          user_id: string
          youtube_handle: string | null
          youtube_subscribers: number | null
        }
        Insert: {
          about_image_url?: string | null
          accent_color?: string | null
          avatar_url?: string | null
          benefits?: string[] | null
          bio?: string | null
          body_font?: string | null
          contact_button_text?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string | null
          engagement_rate?: number | null
          header_bio?: string | null
          header_image_url?: string | null
          heading_font?: string | null
          id?: string
          instagram_followers?: number | null
          instagram_handle?: string | null
          is_published?: boolean | null
          location?: string | null
          primary_color?: string | null
          secondary_image_url?: string | null
          slug: string
          tagline?: string | null
          template?: string | null
          tiktok_followers?: number | null
          tiktok_handle?: string | null
          updated_at?: string | null
          user_id: string
          youtube_handle?: string | null
          youtube_subscribers?: number | null
        }
        Update: {
          about_image_url?: string | null
          accent_color?: string | null
          avatar_url?: string | null
          benefits?: string[] | null
          bio?: string | null
          body_font?: string | null
          contact_button_text?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string | null
          engagement_rate?: number | null
          header_bio?: string | null
          header_image_url?: string | null
          heading_font?: string | null
          id?: string
          instagram_followers?: number | null
          instagram_handle?: string | null
          is_published?: boolean | null
          location?: string | null
          primary_color?: string | null
          secondary_image_url?: string | null
          slug?: string
          tagline?: string | null
          template?: string | null
          tiktok_followers?: number | null
          tiktok_handle?: string | null
          updated_at?: string | null
          user_id?: string
          youtube_handle?: string | null
          youtube_subscribers?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "creator_portfolios_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          amount: number | null
          brand_id: string | null
          brand_name: string
          campaign_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["deal_status"]
          status_history: Json | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          amount?: number | null
          brand_id?: string | null
          brand_name: string
          campaign_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["deal_status"]
          status_history?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          brand_id?: string | null
          brand_name?: string
          campaign_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["deal_status"]
          status_history?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deals_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      email_clicks: {
        Row: {
          clicked_at: string
          email_sequence_id: string
          id: string
          url: string
        }
        Insert: {
          clicked_at?: string
          email_sequence_id: string
          id?: string
          url: string
        }
        Update: {
          clicked_at?: string
          email_sequence_id?: string
          id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_clicks_email_sequence_id_fkey"
            columns: ["email_sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_credit_refund_requests: {
        Row: {
          admin_notes: string | null
          brand_name: string
          created_at: string
          email: string
          email_sequence_id: string | null
          id: string
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          brand_name: string
          created_at?: string
          email: string
          email_sequence_id?: string | null
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          brand_name?: string
          created_at?: string
          email?: string
          email_sequence_id?: string | null
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_credit_refund_requests_email_sequence_id_fkey"
            columns: ["email_sequence_id"]
            isOneToOne: true
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_providers: {
        Row: {
          access_token: string
          created_at: string
          email_address: string
          expires_at: string
          granted_scopes: string[] | null
          id: string
          needs_reauth: boolean | null
          provider: string
          refresh_token: string
          updated_at: string
          user_id: string
          watch_expiration_ms: number | null
          watch_history_id: string | null
        }
        Insert: {
          access_token: string
          created_at?: string
          email_address: string
          expires_at: string
          granted_scopes?: string[] | null
          id?: string
          needs_reauth?: boolean | null
          provider?: string
          refresh_token: string
          updated_at?: string
          user_id: string
          watch_expiration_ms?: number | null
          watch_history_id?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string
          email_address?: string
          expires_at?: string
          granted_scopes?: string[] | null
          id?: string
          needs_reauth?: boolean | null
          provider?: string
          refresh_token?: string
          updated_at?: string
          user_id?: string
          watch_expiration_ms?: number | null
          watch_history_id?: string | null
        }
        Relationships: []
      }
      email_replies: {
        Row: {
          brand_id: string | null
          campaign_id: string | null
          classification: string
          created_at: string | null
          email_sequence_id: string | null
          from_email: string
          gmail_message_id: string
          gmail_thread_id: string | null
          id: string
          raw_headers_json: Json | null
          received_at: string
          snippet: string | null
          user_id: string
        }
        Insert: {
          brand_id?: string | null
          campaign_id?: string | null
          classification: string
          created_at?: string | null
          email_sequence_id?: string | null
          from_email: string
          gmail_message_id: string
          gmail_thread_id?: string | null
          id?: string
          raw_headers_json?: Json | null
          received_at: string
          snippet?: string | null
          user_id: string
        }
        Update: {
          brand_id?: string | null
          campaign_id?: string | null
          classification?: string
          created_at?: string | null
          email_sequence_id?: string | null
          from_email?: string
          gmail_message_id?: string
          gmail_thread_id?: string | null
          id?: string
          raw_headers_json?: Json | null
          received_at?: string
          snippet?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_replies_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_replies_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_replies_email_sequence_id_fkey"
            columns: ["email_sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequences: {
        Row: {
          body: string
          brand_id: string
          campaign_id: string | null
          created_at: string | null
          gmail_message_id: string | null
          gmail_thread_id: string | null
          id: string
          opened_at: string | null
          replied_at: string | null
          reply_status: string | null
          rfc_message_id: string | null
          scheduled_at: string | null
          sent_at: string | null
          sequence_step: number
          subject: string
        }
        Insert: {
          body: string
          brand_id: string
          campaign_id?: string | null
          created_at?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          opened_at?: string | null
          replied_at?: string | null
          reply_status?: string | null
          rfc_message_id?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          sequence_step?: number
          subject: string
        }
        Update: {
          body?: string
          brand_id?: string
          campaign_id?: string | null
          created_at?: string | null
          gmail_message_id?: string | null
          gmail_thread_id?: string | null
          id?: string
          opened_at?: string | null
          replied_at?: string | null
          reply_status?: string | null
          rfc_message_id?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          sequence_step?: number
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sequences_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_sequences_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      email_unsubscribes: {
        Row: {
          campaign_id: string | null
          email: string
          id: string
          ip_address: string | null
          reason: string | null
          unsubscribed_at: string | null
          user_id: string
        }
        Insert: {
          campaign_id?: string | null
          email: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          unsubscribed_at?: string | null
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          email?: string
          id?: string
          ip_address?: string | null
          reason?: string | null
          unsubscribed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_unsubscribes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      email_verifications: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          type: string
          verified_at: string | null
        }
        Insert: {
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          type?: string
          verified_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          type?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      gmail_api_audit_log: {
        Row: {
          created_at: string | null
          endpoint: string
          error_message: string | null
          id: string
          method: string
          success: boolean
          user_id: string
        }
        Insert: {
          created_at?: string | null
          endpoint: string
          error_message?: string | null
          id?: string
          method: string
          success: boolean
          user_id: string
        }
        Update: {
          created_at?: string | null
          endpoint?: string
          error_message?: string | null
          id?: string
          method?: string
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      invoice_reminders: {
        Row: {
          body: string
          created_at: string
          days_offset: number
          id: string
          invoice_id: string
          reminder_type: string
          scheduled_at: string | null
          sent_at: string | null
          subject: string
        }
        Insert: {
          body: string
          created_at?: string
          days_offset?: number
          id?: string
          invoice_id: string
          reminder_type: string
          scheduled_at?: string | null
          sent_at?: string | null
          subject: string
        }
        Update: {
          body?: string
          created_at?: string
          days_offset?: number
          id?: string
          invoice_id?: string
          reminder_type?: string
          scheduled_at?: string | null
          sent_at?: string | null
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          archived: boolean
          archived_at: string | null
          brand_contact_email: string
          brand_contact_name: string | null
          brand_id: string | null
          brand_name: string
          created_at: string
          creator_address: string | null
          creator_email: string | null
          creator_phone: string | null
          currency: string
          deal_id: string | null
          deliverables: Json
          due_date: string
          id: string
          invoice_email_body: string | null
          invoice_email_subject: string | null
          invoice_number: string
          late_fee_percentage: number | null
          notes: string | null
          paid_at: string | null
          payment_links: Json | null
          payment_terms: string
          sent_at: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          archived?: boolean
          archived_at?: string | null
          brand_contact_email: string
          brand_contact_name?: string | null
          brand_id?: string | null
          brand_name: string
          created_at?: string
          creator_address?: string | null
          creator_email?: string | null
          creator_phone?: string | null
          currency?: string
          deal_id?: string | null
          deliverables?: Json
          due_date: string
          id?: string
          invoice_email_body?: string | null
          invoice_email_subject?: string | null
          invoice_number: string
          late_fee_percentage?: number | null
          notes?: string | null
          paid_at?: string | null
          payment_links?: Json | null
          payment_terms?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          archived?: boolean
          archived_at?: string | null
          brand_contact_email?: string
          brand_contact_name?: string | null
          brand_id?: string | null
          brand_name?: string
          created_at?: string
          creator_address?: string | null
          creator_email?: string | null
          creator_phone?: string | null
          currency?: string
          deal_id?: string | null
          deliverables?: Json
          due_date?: string
          id?: string
          invoice_email_body?: string | null
          invoice_email_subject?: string | null
          invoice_number?: string
          late_fee_percentage?: number | null
          notes?: string | null
          paid_at?: string | null
          payment_links?: Json | null
          payment_terms?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_enrichments: {
        Row: {
          brand_colors: Json | null
          country: string | null
          created_at: string | null
          description: string | null
          domain: string | null
          employee_count: string | null
          enriched_at: string | null
          founded_year: number | null
          headquarters: string | null
          id: string
          industry: string | null
          lead_id: string
          social_facebook: string | null
          social_instagram: string | null
          social_linkedin: string | null
          social_pinterest: string | null
          social_tiktok: string | null
          social_twitter: string | null
          social_youtube: string | null
        }
        Insert: {
          brand_colors?: Json | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          employee_count?: string | null
          enriched_at?: string | null
          founded_year?: number | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          lead_id: string
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_pinterest?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
        }
        Update: {
          brand_colors?: Json | null
          country?: string | null
          created_at?: string | null
          description?: string | null
          domain?: string | null
          employee_count?: string | null
          enriched_at?: string | null
          founded_year?: number | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          lead_id?: string
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_pinterest?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_enrichments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "lead_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_pool: {
        Row: {
          category: string
          created_at: string | null
          decision_maker_email: string | null
          decision_maker_name: string | null
          decision_maker_title: string | null
          id: string
          logo_url: string | null
          name: string
          region: string | null
          source: string | null
          website: string | null
        }
        Insert: {
          category: string
          created_at?: string | null
          decision_maker_email?: string | null
          decision_maker_name?: string | null
          decision_maker_title?: string | null
          id?: string
          logo_url?: string | null
          name: string
          region?: string | null
          source?: string | null
          website?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          decision_maker_email?: string | null
          decision_maker_name?: string | null
          decision_maker_title?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          region?: string | null
          source?: string | null
          website?: string | null
        }
        Relationships: []
      }
      millie_conversations: {
        Row: {
          created_at: string | null
          id: string
          messages: Json
          topic: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          messages?: Json
          topic?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          messages?: Json
          topic?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      millie_profiles: {
        Row: {
          accepts_gifted_deals: boolean | null
          brand_history: Json | null
          brands_worked_with: string[] | null
          communication_tone: string | null
          content_profile: Json | null
          content_style: string | null
          contract_risk_profile: Json | null
          created_at: string | null
          follower_count: number | null
          goals: Json | null
          id: string
          negotiation_profile: Json | null
          niche: string | null
          notes: Json | null
          preferences: Json | null
          pricing_profile: Json | null
          profile_data: Json | null
          rate_ceiling: number | null
          rate_floor: number | null
          red_flags_to_watch: string[] | null
          specialties: string[] | null
          strengths: string[] | null
          system_meta: Json | null
          target_industries: string[] | null
          updated_at: string | null
          usage_rights_position: Json | null
          user_id: string
          weaknesses: string[] | null
        }
        Insert: {
          accepts_gifted_deals?: boolean | null
          brand_history?: Json | null
          brands_worked_with?: string[] | null
          communication_tone?: string | null
          content_profile?: Json | null
          content_style?: string | null
          contract_risk_profile?: Json | null
          created_at?: string | null
          follower_count?: number | null
          goals?: Json | null
          id?: string
          negotiation_profile?: Json | null
          niche?: string | null
          notes?: Json | null
          preferences?: Json | null
          pricing_profile?: Json | null
          profile_data?: Json | null
          rate_ceiling?: number | null
          rate_floor?: number | null
          red_flags_to_watch?: string[] | null
          specialties?: string[] | null
          strengths?: string[] | null
          system_meta?: Json | null
          target_industries?: string[] | null
          updated_at?: string | null
          usage_rights_position?: Json | null
          user_id: string
          weaknesses?: string[] | null
        }
        Update: {
          accepts_gifted_deals?: boolean | null
          brand_history?: Json | null
          brands_worked_with?: string[] | null
          communication_tone?: string | null
          content_profile?: Json | null
          content_style?: string | null
          contract_risk_profile?: Json | null
          created_at?: string | null
          follower_count?: number | null
          goals?: Json | null
          id?: string
          negotiation_profile?: Json | null
          niche?: string | null
          notes?: Json | null
          preferences?: Json | null
          pricing_profile?: Json | null
          profile_data?: Json | null
          rate_ceiling?: number | null
          rate_floor?: number | null
          red_flags_to_watch?: string[] | null
          specialties?: string[] | null
          strengths?: string[] | null
          system_meta?: Json | null
          target_industries?: string[] | null
          updated_at?: string | null
          usage_rights_position?: Json | null
          user_id?: string
          weaknesses?: string[] | null
        }
        Relationships: []
      }
      pending_subscriptions: {
        Row: {
          claimed_at: string | null
          claimed_by_user_id: string | null
          coupon_code: string | null
          created_at: string | null
          email: string
          expires_at: string | null
          id: string
          payment_amount: number | null
          plan: string
          status: string | null
          stripe_checkout_session_id: string | null
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string | null
        }
        Insert: {
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          coupon_code?: string | null
          created_at?: string | null
          email: string
          expires_at?: string | null
          id?: string
          payment_amount?: number | null
          plan: string
          status?: string | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          coupon_code?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          payment_amount?: number | null
          plan?: string
          status?: string | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      pitch_documents: {
        Row: {
          campaign_id: string
          content: string
          created_at: string | null
          custom_pdf_url: string | null
          id: string
          pdf_url: string | null
          use_custom_pdf: boolean | null
          user_id: string
        }
        Insert: {
          campaign_id: string
          content: string
          created_at?: string | null
          custom_pdf_url?: string | null
          id?: string
          pdf_url?: string | null
          use_custom_pdf?: boolean | null
          user_id: string
        }
        Update: {
          campaign_id?: string
          content?: string
          created_at?: string | null
          custom_pdf_url?: string | null
          id?: string
          pdf_url?: string | null
          use_custom_pdf?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pitch_documents_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_brands: {
        Row: {
          brand_name: string
          created_at: string | null
          id: string
          logo_url: string | null
          portfolio_id: string
          sort_order: number | null
          website: string | null
        }
        Insert: {
          brand_name: string
          created_at?: string | null
          id?: string
          logo_url?: string | null
          portfolio_id: string
          sort_order?: number | null
          website?: string | null
        }
        Update: {
          brand_name?: string
          created_at?: string | null
          id?: string
          logo_url?: string | null
          portfolio_id?: string
          sort_order?: number | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_brands_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "creator_portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_events: {
        Row: {
          created_at: string | null
          event_data: Json | null
          event_type: string
          id: string
          portfolio_id: string
          view_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_data?: Json | null
          event_type: string
          id?: string
          portfolio_id: string
          view_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_data?: Json | null
          event_type?: string
          id?: string
          portfolio_id?: string
          view_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_events_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "creator_portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolio_events_view_id_fkey"
            columns: ["view_id"]
            isOneToOne: false
            referencedRelation: "portfolio_views"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_services: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_contact_for_price: boolean | null
          platform: string | null
          portfolio_id: string
          price: string | null
          sort_order: number | null
          title: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_contact_for_price?: boolean | null
          platform?: string | null
          portfolio_id: string
          price?: string | null
          sort_order?: number | null
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_contact_for_price?: boolean | null
          platform?: string | null
          portfolio_id?: string
          price?: string | null
          sort_order?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_services_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "creator_portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_videos: {
        Row: {
          created_at: string | null
          id: string
          is_uploaded: boolean | null
          portfolio_id: string
          sort_order: number | null
          thumbnail_url: string | null
          title: string | null
          video_file_url: string | null
          video_url: string
          views_display: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_uploaded?: boolean | null
          portfolio_id: string
          sort_order?: number | null
          thumbnail_url?: string | null
          title?: string | null
          video_file_url?: string | null
          video_url: string
          views_display?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_uploaded?: boolean | null
          portfolio_id?: string
          sort_order?: number | null
          thumbnail_url?: string | null
          title?: string | null
          video_file_url?: string | null
          video_url?: string
          views_display?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_videos_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "creator_portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_views: {
        Row: {
          country: string | null
          device_type: string | null
          id: string
          ip_hash: string | null
          portfolio_id: string
          referrer: string | null
          session_duration_ms: number | null
          user_agent: string | null
          viewed_at: string | null
          visitor_id: string
        }
        Insert: {
          country?: string | null
          device_type?: string | null
          id?: string
          ip_hash?: string | null
          portfolio_id: string
          referrer?: string | null
          session_duration_ms?: number | null
          user_agent?: string | null
          viewed_at?: string | null
          visitor_id: string
        }
        Update: {
          country?: string | null
          device_type?: string | null
          id?: string
          ip_hash?: string | null
          portfolio_id?: string
          referrer?: string | null
          session_duration_ms?: number | null
          user_agent?: string | null
          viewed_at?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_views_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "creator_portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          avg_engagement_rate: number | null
          bio: string | null
          brands_worked_with: number | null
          categories: string[] | null
          company: string | null
          content_pieces: number | null
          created_at: string | null
          creator_type: string | null
          email: string | null
          email_signature: string | null
          follower_count: string | null
          full_name: string | null
          gender: string | null
          hourly_rate: number | null
          id: string
          job_title: string | null
          landing_page: string | null
          last_sign_in_at: string | null
          onboarding_checklist: Json | null
          onboarding_completed: boolean | null
          onboarding_step: number | null
          payment_method: string | null
          phone: string | null
          project_rate: number | null
          referrer_url: string | null
          signature_email: string | null
          signature_image_url: string | null
          signup_source: string | null
          social_facebook: string | null
          social_instagram: string | null
          social_linkedin: string | null
          social_tiktok: string | null
          social_twitter: string | null
          social_youtube: string | null
          total_views: number | null
          ugc_blocker: string | null
          ugc_experience_level: string | null
          ugc_pitch_method: string | null
          ugc_revenue_goal: string | null
          updated_at: string | null
          use_custom_signature: boolean | null
          user_type: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          avg_engagement_rate?: number | null
          bio?: string | null
          brands_worked_with?: number | null
          categories?: string[] | null
          company?: string | null
          content_pieces?: number | null
          created_at?: string | null
          creator_type?: string | null
          email?: string | null
          email_signature?: string | null
          follower_count?: string | null
          full_name?: string | null
          gender?: string | null
          hourly_rate?: number | null
          id: string
          job_title?: string | null
          landing_page?: string | null
          last_sign_in_at?: string | null
          onboarding_checklist?: Json | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          payment_method?: string | null
          phone?: string | null
          project_rate?: number | null
          referrer_url?: string | null
          signature_email?: string | null
          signature_image_url?: string | null
          signup_source?: string | null
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
          total_views?: number | null
          ugc_blocker?: string | null
          ugc_experience_level?: string | null
          ugc_pitch_method?: string | null
          ugc_revenue_goal?: string | null
          updated_at?: string | null
          use_custom_signature?: boolean | null
          user_type?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          avg_engagement_rate?: number | null
          bio?: string | null
          brands_worked_with?: number | null
          categories?: string[] | null
          company?: string | null
          content_pieces?: number | null
          created_at?: string | null
          creator_type?: string | null
          email?: string | null
          email_signature?: string | null
          follower_count?: string | null
          full_name?: string | null
          gender?: string | null
          hourly_rate?: number | null
          id?: string
          job_title?: string | null
          landing_page?: string | null
          last_sign_in_at?: string | null
          onboarding_checklist?: Json | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          payment_method?: string | null
          phone?: string | null
          project_rate?: number | null
          referrer_url?: string | null
          signature_email?: string | null
          signature_image_url?: string | null
          signup_source?: string | null
          social_facebook?: string | null
          social_instagram?: string | null
          social_linkedin?: string | null
          social_tiktok?: string | null
          social_twitter?: string | null
          social_youtube?: string | null
          total_views?: number | null
          ugc_blocker?: string | null
          ugc_experience_level?: string | null
          ugc_pitch_method?: string | null
          ugc_revenue_goal?: string | null
          updated_at?: string | null
          use_custom_signature?: boolean | null
          user_type?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          website?: string | null
        }
        Relationships: []
      }
      promo_code_redemptions: {
        Row: {
          id: string
          promo_code_id: string
          redeemed_at: string | null
          user_id: string
        }
        Insert: {
          id?: string
          promo_code_id: string
          redeemed_at?: string | null
          user_id: string
        }
        Update: {
          id?: string
          promo_code_id?: string
          redeemed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_code_redemptions_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string | null
          current_uses: number | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          plan: Database["public"]["Enums"]["subscription_plan"]
        }
        Insert: {
          code: string
          created_at?: string | null
          current_uses?: number | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          plan: Database["public"]["Enums"]["subscription_plan"]
        }
        Update: {
          code?: string
          created_at?: string | null
          current_uses?: number | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          created_at: string | null
          custom_body_scripts: string | null
          custom_head_scripts: string | null
          default_og_image_url: string | null
          default_robots_follow: boolean | null
          default_robots_index: boolean | null
          domain: string
          ga4_measurement_id: string | null
          gsc_verification_meta: string | null
          id: string
          site_name: string | null
          social_twitter_handle: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          custom_body_scripts?: string | null
          custom_head_scripts?: string | null
          default_og_image_url?: string | null
          default_robots_follow?: boolean | null
          default_robots_index?: boolean | null
          domain?: string
          ga4_measurement_id?: string | null
          gsc_verification_meta?: string | null
          id?: string
          site_name?: string | null
          social_twitter_handle?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          custom_body_scripts?: string | null
          custom_head_scripts?: string | null
          default_og_image_url?: string | null
          default_robots_follow?: boolean | null
          default_robots_index?: boolean | null
          domain?: string
          ga4_measurement_id?: string | null
          gsc_verification_meta?: string | null
          id?: string
          site_name?: string | null
          social_twitter_handle?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      subscription_sync_anomalies: {
        Row: {
          anomaly_type: string
          created_at: string
          db_access_status: string | null
          details: Json | null
          id: string
          source_component: string
          stripe_plan: string | null
          stripe_subscribed: boolean | null
          user_email: string | null
          user_id: string
        }
        Insert: {
          anomaly_type: string
          created_at?: string
          db_access_status?: string | null
          details?: Json | null
          id?: string
          source_component: string
          stripe_plan?: string | null
          stripe_subscribed?: boolean | null
          user_email?: string | null
          user_id: string
        }
        Update: {
          anomaly_type?: string
          created_at?: string
          db_access_status?: string | null
          details?: Json | null
          id?: string
          source_component?: string
          stripe_plan?: string | null
          stripe_subscribed?: boolean | null
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          access_status: string | null
          ai_credits_limit: number | null
          ai_credits_used: number | null
          billing_period_end: string | null
          billing_period_start: string | null
          cancel_at_period_end: boolean | null
          contacts_limit: number | null
          contacts_used: number | null
          created_at: string | null
          emails_daily_limit: number | null
          emails_daily_reset_at: string | null
          emails_daily_used: number | null
          emails_limit: number | null
          emails_used: number | null
          id: string
          is_trial: boolean | null
          plan: Database["public"]["Enums"]["subscription_plan"]
          status: string | null
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          trial_ends_at: string | null
          unlocks_daily_limit: number | null
          unlocks_daily_reset_at: string | null
          unlocks_daily_used: number | null
          unlocks_limit: number | null
          unlocks_used: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          access_status?: string | null
          ai_credits_limit?: number | null
          ai_credits_used?: number | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          cancel_at_period_end?: boolean | null
          contacts_limit?: number | null
          contacts_used?: number | null
          created_at?: string | null
          emails_daily_limit?: number | null
          emails_daily_reset_at?: string | null
          emails_daily_used?: number | null
          emails_limit?: number | null
          emails_used?: number | null
          id?: string
          is_trial?: boolean | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          status?: string | null
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_ends_at?: string | null
          unlocks_daily_limit?: number | null
          unlocks_daily_reset_at?: string | null
          unlocks_daily_used?: number | null
          unlocks_limit?: number | null
          unlocks_used?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_status?: string | null
          ai_credits_limit?: number | null
          ai_credits_used?: number | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          cancel_at_period_end?: boolean | null
          contacts_limit?: number | null
          contacts_used?: number | null
          created_at?: string | null
          emails_daily_limit?: number | null
          emails_daily_reset_at?: string | null
          emails_daily_used?: number | null
          emails_limit?: number | null
          emails_used?: number | null
          id?: string
          is_trial?: boolean | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          status?: string | null
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_ends_at?: string | null
          unlocks_daily_limit?: number | null
          unlocks_daily_reset_at?: string | null
          unlocks_daily_used?: number | null
          unlocks_limit?: number | null
          unlocks_used?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      unlocked_emails: {
        Row: {
          brand_name: string | null
          email: string
          id: string
          unlocked_at: string | null
          user_id: string
        }
        Insert: {
          brand_name?: string | null
          email: string
          id?: string
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          brand_name?: string | null
          email?: string
          id?: string
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_reading_time: { Args: { content: string }; Returns: number }
      check_and_reserve_ai_credit: {
        Args: { p_amount?: number; p_user_id: string }
        Returns: Json
      }
      get_admin_role: { Args: { _user_id: string }; Returns: string }
      get_campaign_brand_counts: {
        Args: { p_campaign_ids: string[] }
        Returns: {
          brand_count: number
          campaign_id: string
        }[]
      }
      get_unenriched_leads: {
        Args: {
          batch_limit?: number
          force_all?: boolean
          refresh_days?: number
        }
        Returns: {
          id: string
          name: string
          website: string
        }[]
      }
      get_user_email_providers: {
        Args: { p_user_id: string }
        Returns: {
          created_at: string
          email_address: string
          id: string
          provider: string
          updated_at: string
        }[]
      }
      get_user_reply_ids: {
        Args: { p_user_id: string }
        Returns: {
          reply_id: string
        }[]
      }
      has_any_admin_role: { Args: { _user_id: string }; Returns: boolean }
      has_email_provider: {
        Args: { p_provider: string; p_user_id: string }
        Returns: {
          email_address: string
          is_connected: boolean
          needs_reauth: boolean
        }[]
      }
      has_gmail_read_scope: { Args: { p_user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_ai_credits:
        | { Args: { p_user_id: string }; Returns: undefined }
        | { Args: { p_amount?: number; p_user_id: string }; Returns: undefined }
      update_last_sign_in: { Args: { p_user_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "super_admin" | "blogger"
      blog_post_status: "draft" | "scheduled" | "published"
      content_type: "video" | "photo" | "reel"
      deal_status: "lead" | "contacted" | "negotiating" | "won" | "lost"
      invoice_status: "draft" | "sent" | "paid" | "overdue" | "cancelled"
      subscription_plan: "free" | "pro" | "growth" | "starter" | "pending"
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
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user", "super_admin", "blogger"],
      blog_post_status: ["draft", "scheduled", "published"],
      content_type: ["video", "photo", "reel"],
      deal_status: ["lead", "contacted", "negotiating", "won", "lost"],
      invoice_status: ["draft", "sent", "paid", "overdue", "cancelled"],
      subscription_plan: ["free", "pro", "growth", "starter", "pending"],
    },
  },
} as const
