import type {
  Category,
  JournalItem,
  JournalLog,
  PeriodCycle,
  PeriodLog,
  PeriodSettings,
  Profile,
  UserSettings,
} from "@/lib/types";

type Table<Row, Insert, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Insertable<Row, Required extends keyof Row> =
  Pick<Row, Required> & Partial<Omit<Row, Required>>;
type Simplify<T> = { [Key in keyof T]: T[Key] };

export interface Database {
  public: {
    Tables: {
      profiles: Table<Simplify<Profile>, Simplify<Insertable<Profile, "id" | "username" | "display_name">>>;
      categories: Table<Simplify<Category>, Simplify<Insertable<Category, "user_id" | "name">>>;
      journal_items: Table<Simplify<JournalItem>, Simplify<Insertable<JournalItem, "user_id" | "category_id" | "title" | "item_type">>>;
      journal_logs: Table<Simplify<JournalLog>, Simplify<Insertable<JournalLog, "user_id" | "item_id" | "log_date">>>;
      user_settings: Table<Simplify<UserSettings>, Simplify<Insertable<UserSettings, "user_id">>>;
      period_cycles: Table<Simplify<PeriodCycle>, Simplify<Insertable<PeriodCycle, "user_id" | "start_date">>>;
      period_logs: Table<Simplify<PeriodLog>, Simplify<Insertable<PeriodLog, "user_id" | "log_date">>>;
      period_settings: Table<Simplify<PeriodSettings>, Simplify<Insertable<PeriodSettings, "user_id">>>;
    };
    Views: Record<string, never>;
    Functions: {
      is_journal_member: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
