// Generated from the development database. Only Json and Database are needed by this app.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      approved_staff: {
        Row: {
          created_at: string;
          email: string;
          is_active: boolean;
          is_permanent_admin: boolean;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          is_active?: boolean;
          is_permanent_admin?: boolean;
          role: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          is_active?: boolean;
          is_permanent_admin?: boolean;
          role?: string;
        };
        Relationships: [];
      };
      buildings: {
        Row: {
          id: string;
          name: string;
          pending: NonNullable<Json>;
          region: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          name: string;
          pending?: NonNullable<Json>;
          region: string;
        };
        Update: {
          id?: string;
          name?: string;
          pending?: NonNullable<Json>;
          region?: string;
        };
        Relationships: [];
      };
      locations: {
        Row: {
          building_id: string;
          description: string;
          fixture: string;
          floor: string | null;
          id: string;
          is_active: boolean;
          is_placeholder: boolean;
          label: string;
          latitude: number | null;
          longitude: number | null;
        };
        ComputedFields: never;
        Insert: {
          building_id: string;
          description: string;
          fixture: string;
          floor?: string | null;
          id: string;
          is_active?: boolean;
          is_placeholder?: boolean;
          label: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Update: {
          building_id?: string;
          description?: string;
          fixture?: string;
          floor?: string | null;
          id?: string;
          is_active?: boolean;
          is_placeholder?: boolean;
          label?: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'locations_building_id_fkey';
            columns: ['building_id'];
            isOneToOne: false;
            referencedRelation: 'buildings';
            referencedColumns: ['id'];
          },
        ];
      };
      staff_history: {
        Row: {
          actor_email: string;
          actor_id: string | null;
          after_value: Json | null;
          before_value: Json | null;
          created_at: string;
          id: number;
          target_email: string;
        };
        ComputedFields: never;
        Insert: {
          actor_email: string;
          actor_id?: string | null;
          after_value?: Json | null;
          before_value?: Json | null;
          created_at?: string;
          id?: never;
          target_email: string;
        };
        Update: {
          actor_email?: string;
          actor_id?: string | null;
          after_value?: Json | null;
          before_value?: Json | null;
          created_at?: string;
          id?: never;
          target_email?: string;
        };
        Relationships: [];
      };
      staff_issue_resolutions: {
        Row: {
          actor_email: string;
          actor_id: string;
          created_at: string;
          id: number;
          location_id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_email: string;
          actor_id: string;
          created_at?: string;
          id?: never;
          location_id: string;
          note?: string | null;
        };
        Update: {
          actor_email?: string;
          actor_id?: string;
          created_at?: string;
          id?: never;
          location_id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'staff_issue_resolutions_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'locations';
            referencedColumns: ['id'];
          },
        ];
      };
      staff_restocks: {
        Row: {
          actor_email: string;
          actor_id: string;
          created_at: string;
          id: number;
          location_id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_email: string;
          actor_id: string;
          created_at?: string;
          id?: never;
          location_id: string;
          note?: string | null;
        };
        Update: {
          actor_email?: string;
          actor_id?: string;
          created_at?: string;
          id?: never;
          location_id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'staff_restocks_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'locations';
            referencedColumns: ['id'];
          },
        ];
      };
      student_reports: {
        Row: {
          created_at: string;
          id: number;
          level: string;
          location_id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          level: string;
          location_id: string;
          note?: string | null;
        };
        Update: {
          created_at?: string;
          id?: never;
          level?: string;
          location_id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'student_reports_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'locations';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_location_statuses: { Args: Record<PropertyKey, never>; Returns: Json };
      get_recent_activity: { Args: { p_limit?: number }; Returns: Json };
      get_staff_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      log_station_action: {
        Args: { p_action: string; p_location_id: string; p_note?: string };
        Returns: Json;
      };
      manage_staff: {
        Args: { p_action?: string; p_email?: string; p_role?: string };
        Returns: Json;
      };
      submit_report: {
        Args: {
          p_level: string;
          p_location_id: string;
          p_note?: string;
          p_trap?: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
