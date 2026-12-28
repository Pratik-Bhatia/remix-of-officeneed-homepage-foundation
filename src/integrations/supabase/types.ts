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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      b2b_companies: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          company_name: string
          created_at: string
          gst_number: string
          id: string
          payment_terms: string
          payment_terms_template_id: string | null
          payment_terms_template_name: string | null
          shopify_company_id: string
          shopify_company_location_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          company_name: string
          created_at?: string
          gst_number: string
          id?: string
          payment_terms?: string
          payment_terms_template_id?: string | null
          payment_terms_template_name?: string | null
          shopify_company_id: string
          shopify_company_location_id: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          company_name?: string
          created_at?: string
          gst_number?: string
          id?: string
          payment_terms?: string
          payment_terms_template_id?: string | null
          payment_terms_template_name?: string | null
          shopify_company_id?: string
          shopify_company_location_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      business_account_requests: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          b2b_company_id: string | null
          city: string | null
          company_name: string
          contact_name: string | null
          country: string | null
          created_at: string
          gst_number: string
          id: string
          phone: string | null
          pin: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shopify_customer_id: string
          staff_notified_at: string | null
          state: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line1?: string | null
          address_line2?: string | null
          b2b_company_id?: string | null
          city?: string | null
          company_name: string
          contact_name?: string | null
          country?: string | null
          created_at?: string
          gst_number: string
          id?: string
          phone?: string | null
          pin?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shopify_customer_id: string
          staff_notified_at?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address_line1?: string | null
          address_line2?: string | null
          b2b_company_id?: string | null
          city?: string | null
          company_name?: string
          contact_name?: string | null
          country?: string | null
          created_at?: string
          gst_number?: string
          id?: string
          phone?: string | null
          pin?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shopify_customer_id?: string
          staff_notified_at?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_account_requests_b2b_company_id_fkey"
            columns: ["b2b_company_id"]
            isOneToOne: false
            referencedRelation: "b2b_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      buy_now_customization_records: {
        Row: {
          created_at: string
          customization_data: Json | null
          id: string
          logo_filename: string | null
          logo_flip_horizontal: boolean
          logo_flip_vertical: boolean
          logo_height_mm: number | null
          logo_position_x: number | null
          logo_position_y: number | null
          logo_rotation: number | null
          logo_url: string | null
          logo_width_mm: number | null
          preview_image_url: string | null
          printing_method: string | null
          product_name: string | null
          product_variant: string | null
          quantity: number | null
          shopify_order_id: string | null
          shopify_variant_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customization_data?: Json | null
          id?: string
          logo_filename?: string | null
          logo_flip_horizontal?: boolean
          logo_flip_vertical?: boolean
          logo_height_mm?: number | null
          logo_position_x?: number | null
          logo_position_y?: number | null
          logo_rotation?: number | null
          logo_url?: string | null
          logo_width_mm?: number | null
          preview_image_url?: string | null
          printing_method?: string | null
          product_name?: string | null
          product_variant?: string | null
          quantity?: number | null
          shopify_order_id?: string | null
          shopify_variant_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customization_data?: Json | null
          id?: string
          logo_filename?: string | null
          logo_flip_horizontal?: boolean
          logo_flip_vertical?: boolean
          logo_height_mm?: number | null
          logo_position_x?: number | null
          logo_position_y?: number | null
          logo_rotation?: number | null
          logo_url?: string | null
          logo_width_mm?: number | null
          preview_image_url?: string | null
          printing_method?: string | null
          product_name?: string | null
          product_variant?: string | null
          quantity?: number | null
          shopify_order_id?: string | null
          shopify_variant_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      corporate_quote_requests: {
        Row: {
          additional_requirements: string | null
          company_name: string
          created_at: string
          customer_name: string
          customization_data: Json | null
          delivery_location: string
          id: string
          logo_filename: string | null
          logo_flip_horizontal: boolean
          logo_flip_vertical: boolean
          logo_position_x: number | null
          logo_position_y: number | null
          logo_rotation: number | null
          logo_scale: number | null
          logo_storage_path: string | null
          phone: string
          preview_image_path: string | null
          printing_method: string | null
          product_id: string
          product_name: string
          product_variant: string | null
          product_variant_id: string | null
          quantity: number
          request_pdf_path: string | null
          required_delivery_date: string | null
          status: string
          updated_at: string
          work_email: string
        }
        ComputedFields: never
        Insert: {
          additional_requirements?: string | null
          company_name: string
          created_at?: string
          customer_name: string
          customization_data?: Json | null
          delivery_location: string
          id?: string
          logo_filename?: string | null
          logo_flip_horizontal?: boolean
          logo_flip_vertical?: boolean
          logo_position_x?: number | null
          logo_position_y?: number | null
          logo_rotation?: number | null
          logo_scale?: number | null
          logo_storage_path?: string | null
          phone: string
          preview_image_path?: string | null
          printing_method?: string | null
          product_id: string
          product_name: string
          product_variant?: string | null
          product_variant_id?: string | null
          quantity: number
          request_pdf_path?: string | null
          required_delivery_date?: string | null
          status?: string
          updated_at?: string
          work_email: string
        }
        Update: {
          additional_requirements?: string | null
          company_name?: string
          created_at?: string
          customer_name?: string
          customization_data?: Json | null
          delivery_location?: string
          id?: string
          logo_filename?: string | null
          logo_flip_horizontal?: boolean
          logo_flip_vertical?: boolean
          logo_position_x?: number | null
          logo_position_y?: number | null
          logo_rotation?: number | null
          logo_scale?: number | null
          logo_storage_path?: string | null
          phone?: string
          preview_image_path?: string | null
          printing_method?: string | null
          product_id?: string
          product_name?: string
          product_variant?: string | null
          product_variant_id?: string | null
          quantity?: number
          request_pdf_path?: string | null
          required_delivery_date?: string | null
          status?: string
          updated_at?: string
          work_email?: string
        }
        Relationships: []
      }
      customer_address_labels: {
        Row: {
          created_at: string
          id: string
          label: string
          shopify_address_id: string
          shopify_customer_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          shopify_address_id: string
          shopify_customer_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          shopify_address_id?: string
          shopify_customer_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_business_details: {
        Row: {
          address1: string | null
          address2: string | null
          city: string | null
          company_name: string | null
          contact_name: string | null
          created_at: string
          id: string
          location_name: string | null
          phone: string | null
          pin: string | null
          shopify_customer_id: string
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address1?: string | null
          address2?: string | null
          city?: string | null
          company_name?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          location_name?: string | null
          phone?: string | null
          pin?: string | null
          shopify_customer_id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          address1?: string | null
          address2?: string | null
          city?: string | null
          company_name?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          location_name?: string | null
          phone?: string | null
          pin?: string | null
          shopify_customer_id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      customer_carts: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          shopify_customer_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          shopify_customer_id: string
          updated_at?: string
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          shopify_customer_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_saves: {
        Row: {
          created_at: string
          id: string
          product_handle: string
          shopify_customer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_handle: string
          shopify_customer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_handle?: string
          shopify_customer_id?: string
        }
        Relationships: []
      }
      logo_processing_cache: {
        Row: {
          created_at: string
          credits_charged: string | null
          error_message: string | null
          fingerprint: string
          laser_logo_url: string | null
          lease_expires_at: string | null
          owner_token: string | null
          response_height: string | null
          response_type: string | null
          response_width: string | null
          status: string
          updated_at: string
          uv_logo_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_charged?: string | null
          error_message?: string | null
          fingerprint: string
          laser_logo_url?: string | null
          lease_expires_at?: string | null
          owner_token?: string | null
          response_height?: string | null
          response_type?: string | null
          response_width?: string | null
          status: string
          updated_at?: string
          uv_logo_url?: string | null
        }
        Update: {
          created_at?: string
          credits_charged?: string | null
          error_message?: string | null
          fingerprint?: string
          laser_logo_url?: string | null
          lease_expires_at?: string | null
          owner_token?: string | null
          response_height?: string | null
          response_type?: string | null
          response_width?: string | null
          status?: string
          updated_at?: string
          uv_logo_url?: string | null
        }
        Relationships: []
      }
      logo_processing_concurrency_slots: {
        Row: {
          created_at: string
          expires_at: string
          identity_key: string
          slot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          identity_key: string
          slot_id?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          identity_key?: string
          slot_id?: string
        }
        Relationships: []
      }
      logo_processing_daily_counters: {
        Row: {
          count: number
          day: string
          scope: string
          scope_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day: string
          scope: string
          scope_key: string
          updated_at?: string
        }
        Update: {
          count?: number
          day?: string
          scope?: string
          scope_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      logo_processing_usage: {
        Row: {
          created_at: string
          credits_charged: string | null
          duration_ms: number | null
          error_message: string | null
          fingerprint: string | null
          id: string
          identity_key: string
          outcome: string
          response_height: string | null
          response_type: string | null
          response_width: string | null
          was_outbound_call: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_charged?: string | null
          duration_ms?: number | null
          error_message?: string | null
          fingerprint?: string | null
          id?: string
          identity_key: string
          outcome: string
          response_height?: string | null
          response_type?: string | null
          response_width?: string | null
          was_outbound_call?: boolean
        }
        Update: {
          created_at?: string
          credits_charged?: string | null
          duration_ms?: number | null
          error_message?: string | null
          fingerprint?: string | null
          id?: string
          identity_key?: string
          outcome?: string
          response_height?: string | null
          response_type?: string | null
          response_width?: string | null
          was_outbound_call?: boolean
        }
        Relationships: []
      }
      paid_order_internal_pdf_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          request_pdf_path: string | null
          shopify_order_id: string
          shopify_order_number: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          request_pdf_path?: string | null
          shopify_order_id: string
          shopify_order_number?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          request_pdf_path?: string | null
          shopify_order_id?: string
          shopify_order_number?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_enquiries: {
        Row: {
          category: string
          company: string | null
          created_at: string
          customer_email_sent: boolean
          email: string
          email_status: string | null
          id: string
          internal_email_sent: boolean
          message: string
          name: string
          product_name: string
          product_slug: string
          quantity: number | null
          request_pdf_path: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          category: string
          company?: string | null
          created_at?: string
          customer_email_sent?: boolean
          email: string
          email_status?: string | null
          id?: string
          internal_email_sent?: boolean
          message: string
          name: string
          product_name: string
          product_slug: string
          quantity?: number | null
          request_pdf_path?: string | null
          status?: string
        }
        Update: {
          category?: string
          company?: string | null
          created_at?: string
          customer_email_sent?: boolean
          email?: string
          email_status?: string | null
          id?: string
          internal_email_sent?: boolean
          message?: string
          name?: string
          product_name?: string
          product_slug?: string
          quantity?: number | null
          request_pdf_path?: string | null
          status?: string
        }
        Relationships: []
      }
      product_enquiry_attachments: {
        Row: {
          created_at: string
          enquiry_id: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          storage_path: string
          upload_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enquiry_id: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          storage_path: string
          upload_status?: string
        }
        Update: {
          created_at?: string
          enquiry_id?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          storage_path?: string
          upload_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_enquiry_attachments_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "product_enquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      product_review_images: {
        Row: {
          created_at: string
          full_path: string
          height: number | null
          id: string
          position: number
          product_handle: string
          review_id: string
          thumb_path: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_path: string
          height?: number | null
          id?: string
          position: number
          product_handle: string
          review_id: string
          thumb_path: string
          width?: number | null
        }
        Update: {
          created_at?: string
          full_path?: string
          height?: number | null
          id?: string
          position?: number
          product_handle?: string
          review_id?: string
          thumb_path?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_review_images_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "product_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_review_images_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "product_reviews_public"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          author_email: string
          author_name: string
          body: string
          created_at: string
          id: string
          is_verified_buyer: boolean
          product_handle: string
          rating: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          author_name: string
          body: string
          created_at?: string
          id?: string
          is_verified_buyer?: boolean
          product_handle: string
          rating: number
          status?: string
          title: string
        }
        Update: {
          author_email?: string
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          is_verified_buyer?: boolean
          product_handle?: string
          rating?: number
          status?: string
          title?: string
        }
        Relationships: []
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
          role: Database["public"]["Enums"]["app_role"]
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
      product_reviews_public: {
        Row: {
          author_name: string | null
          body: string | null
          created_at: string | null
          id: string | null
          is_verified_buyer: boolean | null
          product_handle: string | null
          rating: number | null
          status: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body?: string | null
          created_at?: string | null
          id?: string | null
          is_verified_buyer?: boolean | null
          product_handle?: string | null
          rating?: number | null
          status?: string | null
          title?: string | null
        }
        Update: {
          author_name?: string | null
          body?: string | null
          created_at?: string | null
          id?: string | null
          is_verified_buyer?: boolean | null
          product_handle?: string | null
          rating?: number | null
          status?: string | null
          title?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      extend_logo_processing_lease: {
        Args: {
          p_extension_seconds?: number
          p_fingerprint: string
          p_owner_token: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      reclaim_stale_logo_processing_cache: {
        Args: {
          p_fingerprint: string
          p_lease_seconds?: number
          p_owner_token: string
        }
        Returns: boolean
      }
      release_logo_processing_concurrency_slot: {
        Args: { p_slot_id: string }
        Returns: boolean
      }
      reserve_logo_processing_concurrency_slot: {
        Args: {
          p_identity_key: string
          p_lease_seconds?: number
          p_limit: number
        }
        Returns: {
          reserved: boolean
          slot_id: string
        }[]
      }
      reserve_logo_processing_daily_quota: {
        Args: {
          p_global_daily_limit: number
          p_identity_key: string
          p_user_daily_limit: number
        }
        Returns: {
          rejected_scope: string
          reserved: boolean
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
