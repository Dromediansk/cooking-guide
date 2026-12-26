export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      attendance: {
        Row: {
          household_id: string
          member_id: string
          slot: string
          weekday: number
        }
        Insert: {
          household_id: string
          member_id: string
          slot: string
          weekday: number
        }
        Update: {
          household_id?: string
          member_id?: string
          slot?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_member_id_household_id_fkey"
            columns: ["member_id", "household_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id", "household_id"]
          },
        ]
      }
      feedback: {
        Row: {
          household_id: string
          meal_id: string
          user_id: string
          value: number
        }
        Insert: {
          household_id: string
          meal_id: string
          user_id: string
          value: number
        }
        Update: {
          household_id?: string
          meal_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "feedback_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      free_slots: {
        Row: {
          household_id: string
          slot: string
          weekday: number
        }
        Insert: {
          household_id: string
          slot: string
          weekday: number
        }
        Update: {
          household_id?: string
          slot?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "free_slots_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_users: {
        Row: {
          created_at: string
          household_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          household_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          household_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_users_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          id: string
          max_active_min: number
          name: string
          stores: string[]
        }
        Insert: {
          created_at?: string
          id?: string
          max_active_min?: number
          name: string
          stores?: string[]
        }
        Update: {
          created_at?: string
          id?: string
          max_active_min?: number
          name?: string
          stores?: string[]
        }
        Relationships: []
      }
      invites: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          household_id: string
          id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          household_id: string
          id?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          household_id?: string
          id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_prices: {
        Row: {
          household_id: string
          ingredient_id: string
          observed_on: string
          pack_amount: number
          price_cents: number
          store: string
        }
        Insert: {
          household_id: string
          ingredient_id: string
          observed_on: string
          pack_amount: number
          price_cents: number
          store: string
        }
        Update: {
          household_id?: string
          ingredient_id?: string
          observed_on?: string
          pack_amount?: number
          price_cents?: number
          store?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_prices_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          allergies: string[]
          created_at: string
          diet: string
          disliked: string[]
          household_id: string
          id: string
          name: string
          protein_goal_g: number | null
          user_id: string | null
        }
        Insert: {
          allergies?: string[]
          created_at?: string
          diet: string
          disliked?: string[]
          household_id: string
          id?: string
          name: string
          protein_goal_g?: number | null
          user_id?: string | null
        }
        Update: {
          allergies?: string[]
          created_at?: string
          diet?: string
          disliked?: string[]
          household_id?: string
          id?: string
          name?: string
          protein_goal_g?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_entries: {
        Row: {
          date: string
          eater_ids: string[]
          empty_reason: string | null
          free: boolean
          household_id: string
          locked: boolean
          meal_id: string | null
          plan_id: string
          seen: string[]
          slot: string
        }
        Insert: {
          date: string
          eater_ids?: string[]
          empty_reason?: string | null
          free?: boolean
          household_id: string
          locked?: boolean
          meal_id?: string | null
          plan_id: string
          seen?: string[]
          slot: string
        }
        Update: {
          date?: string
          eater_ids?: string[]
          empty_reason?: string | null
          free?: boolean
          household_id?: string
          locked?: boolean
          meal_id?: string | null
          plan_id?: string
          seen?: string[]
          slot?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_entries_plan_id_household_id_fkey"
            columns: ["plan_id", "household_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id", "household_id"]
          },
        ]
      }
      plans: {
        Row: {
          confirmed_at: string | null
          created_at: string
          household_id: string
          id: string
          seed: number
          start_date: string
          version: number
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          household_id: string
          id?: string
          seed: number
          start_date: string
          version?: number
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          household_id?: string
          id?: string
          seed?: number
          start_date?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "plans_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      price_offers: {
        Row: {
          ingredient_id: string | null
          loose: boolean
          loyalty_cents: number | null
          match: string
          note: string | null
          observed_on: string
          pack_amount: number
          pack_unit: string
          price_cents: number | null
          product_key: string
          product_name: string
          promo_cents: number | null
          promo_from: string | null
          promo_to: string | null
          source: string
          store: string
        }
        Insert: {
          ingredient_id?: string | null
          loose?: boolean
          loyalty_cents?: number | null
          match: string
          note?: string | null
          observed_on: string
          pack_amount: number
          pack_unit: string
          price_cents?: number | null
          product_key: string
          product_name: string
          promo_cents?: number | null
          promo_from?: string | null
          promo_to?: string | null
          source: string
          store: string
        }
        Update: {
          ingredient_id?: string | null
          loose?: boolean
          loyalty_cents?: number | null
          match?: string
          note?: string | null
          observed_on?: string
          pack_amount?: number
          pack_unit?: string
          price_cents?: number | null
          product_key?: string
          product_name?: string
          promo_cents?: number | null
          promo_from?: string | null
          promo_to?: string | null
          source?: string
          store?: string
        }
        Relationships: []
      }
      price_runs: {
        Row: {
          finished_at: string | null
          id: number
          message: string | null
          offers: number | null
          source: string
          started_at: string
          status: string
        }
        Insert: {
          finished_at?: string | null
          id?: never
          message?: string | null
          offers?: number | null
          source: string
          started_at?: string
          status?: string
        }
        Update: {
          finished_at?: string | null
          id?: never
          message?: string | null
          offers?: number | null
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      shopping_items: {
        Row: {
          at_home: boolean
          at_home_ts: string | null
          bought: number
          bought_ts: string | null
          deleted: boolean
          deleted_ts: string | null
          household_id: string
          key: string
          name: string | null
          plan_id: string
        }
        Insert: {
          at_home?: boolean
          at_home_ts?: string | null
          bought?: number
          bought_ts?: string | null
          deleted?: boolean
          deleted_ts?: string | null
          household_id: string
          key: string
          name?: string | null
          plan_id: string
        }
        Update: {
          at_home?: boolean
          at_home_ts?: string | null
          bought?: number
          bought_ts?: string | null
          deleted?: boolean
          deleted_ts?: string | null
          household_id?: string
          key?: string
          name?: string | null
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_items_plan_id_household_id_fkey"
            columns: ["plan_id", "household_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id", "household_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invite: {
        Args: { p_member?: string; p_token: string }
        Returns: undefined
      }
      add_member: {
        Args: { p_link_me?: boolean; p_member: Json; p_slots: string[] }
        Returns: string
      }
      apply_shopping_ops: {
        Args: { p_ops: Json; p_plan: string }
        Returns: {
          at_home: boolean
          at_home_ts: string | null
          bought: number
          bought_ts: string | null
          deleted: boolean
          deleted_ts: string | null
          household_id: string
          key: string
          name: string | null
          plan_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "shopping_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_household: {
        Args: { p_member: Json; p_name: string; p_slots: string[] }
        Returns: string
      }
      create_invite: {
        Args: never
        Returns: {
          expires_at: string
          token: string
        }[]
      }
      leave_household: { Args: never; Returns: undefined }
      preview_invite: { Args: { p_token: string }; Returns: Json }
      remove_member: { Args: { p_member: string }; Returns: undefined }
      replace_price_offers: {
        Args: { p_offers: Json; p_source: string }
        Returns: number
      }
      save_plan: {
        Args: {
          p_entries: Json
          p_plan: string
          p_seed: number
          p_start: string
          p_version: number
        }
        Returns: string
      }
      save_schedule: {
        Args: { p_attendance: Json; p_free: Json }
        Returns: undefined
      }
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
    Enums: {},
  },
} as const

