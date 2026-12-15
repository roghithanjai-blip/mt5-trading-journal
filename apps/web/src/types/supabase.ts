export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      strategies: {
        Row: {
          color: string;
          created_at: string;
          description: string;
          id: string;
          name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          color: string;
          created_at: string;
          id: string;
          name: string;
          user_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          id?: string;
          name: string;
          user_id?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      trade_tags: {
        Row: {
          tag_id: string;
          trade_id: string;
          user_id: string;
        };
        Insert: {
          tag_id: string;
          trade_id: string;
          user_id?: string;
        };
        Update: {
          tag_id?: string;
          trade_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trade_tags_tag_id_fkey';
            columns: ['tag_id'];
            isOneToOne: false;
            referencedRelation: 'tags';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trade_tags_trade_id_fkey';
            columns: ['trade_id'];
            isOneToOne: false;
            referencedRelation: 'trades';
            referencedColumns: ['id'];
          }
        ];
      };
      trades: {
        Row: {
          account_id: string;
          commission: number;
          created_at: string;
          direction: string;
          entry_price: number;
          entry_time: string;
          exit_price: number | null;
          exit_time: string | null;
          id: string;
          notes: string;
          profit: number | null;
          profit_currency: string;
          screenshot_urls: string[];
          status: string;
          strategy_id: string | null;
          swap: number;
          symbol: string;
          updated_at: string;
          user_id: string;
          volume: number;
        };
        Insert: {
          account_id: string;
          commission?: number;
          created_at?: string;
          direction: string;
          entry_price: number;
          entry_time: string;
          exit_price?: number | null;
          exit_time?: string | null;
          id?: string;
          notes?: string;
          profit?: number | null;
          profit_currency?: string;
          screenshot_urls?: string[];
          status?: string;
          strategy_id?: string | null;
          swap?: number;
          symbol: string;
          updated_at?: string;
          user_id?: string;
          volume: number;
        };
        Update: {
          account_id?: string;
          commission?: number;
          created_at?: string;
          direction?: string;
          entry_price?: number;
          entry_time?: string;
          exit_price?: number | null;
          exit_time?: string | null;
          id?: string;
          notes?: string;
          profit?: number | null;
          profit_currency?: string;
          screenshot_urls?: string[];
          status?: string;
          strategy_id?: string | null;
          swap?: number;
          symbol?: string;
          updated_at?: string;
          user_id?: string;
          volume?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'trades_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'trading_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trades_strategy_id_fkey';
            columns: ['strategy_id'];
            isOneToOne: false;
            referencedRelation: 'strategies';
            referencedColumns: ['id'];
          }
        ];
      };
      trading_accounts: {
        Row: {
          balance: number;
          broker: string;
          created_at: string;
          currency: string;
          equity: number;
          id: string;
          is_active: boolean;
          leverage: number;
          margin_free: number;
          margin_used: number;
          name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          balance?: number;
          broker: string;
          created_at?: string;
          currency?: string;
          equity?: number;
          id?: string;
          is_active?: boolean;
          leverage?: number;
          margin_free?: number;
          margin_used?: number;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          balance?: number;
          broker?: string;
          created_at?: string;
          currency?: string;
          equity?: number;
          id?: string;
          is_active?: boolean;
          leverage?: number;
          margin_free?: number;
          margin_used?: number;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          auto_calculate_pnl: boolean;
          base_currency: string;
          commission_per_lot: string;
          confirm_close_trades: boolean;
          default_risk: string;
          default_volume: string;
          email: string;
          full_name: string;
          timezone: string;
          trading_name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          auto_calculate_pnl?: boolean;
          base_currency?: string;
          commission_per_lot?: string;
          confirm_close_trades?: boolean;
          default_risk?: string;
          default_volume?: string;
          email?: string;
          full_name?: string;
          timezone?: string;
          trading_name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          auto_calculate_pnl?: boolean;
          base_currency?: string;
          commission_per_lot?: string;
          confirm_close_trades?: boolean;
          default_risk?: string;
          default_volume?: string;
          email?: string;
          full_name?: string;
          timezone?: string;
          trading_name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
