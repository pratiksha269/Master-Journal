export type Username = "harsh" | "pratiksha";

export interface Profile {
  id: string;
  username: Username;
  display_name: string;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  is_default: boolean;
  is_shared: boolean;
  created_at: string;
}

export interface JournalItem {
  id: string;
  user_id: string;
  created_by: string | null;
  category_id: string;
  parent_id: string | null;
  title: string;
  item_type: "boolean" | "checklist";
  section_tag: "national" | "international" | null;
  sort_order: number;
  created_at: string;
}

export interface JournalLog {
  id: string;
  user_id: string;
  completed_by: string | null;
  item_id: string;
  log_date: string;
  bool_value: boolean | null;
  is_completed: boolean;
  notes: string | null;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  show_analytics: boolean;
  show_streaks: boolean;
  show_category_breakdown: boolean;
  show_shared_comparison: boolean;
  show_together_analytics: boolean;
  default_range_days: 7 | 30 | 90;
}

export interface PeriodLog {
  id: string;
  user_id: string;
  log_date: string;
  flow_level: "none" | "spotting" | "light" | "medium" | "heavy" | null;
  symptoms: string[];
  pain_level: number | null;
  mood: string | null;
  notes: string | null;
}

export interface PeriodCycle {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string | null;
  cycle_length_days: number | null;
  period_length_days: number | null;
  notes: string | null;
}

export interface PeriodSettings {
  user_id: string;
  default_cycle_length: number;
  default_period_length: number;
  show_predictions_on_dashboard: boolean;
  show_cycle_analytics: boolean;
  reminder_days_before: number;
}

export interface JournalItemTree extends JournalItem {
  children: JournalItemTree[];
  logs: JournalLog[];
}

export interface DashboardData {
  categories: Category[];
  items: JournalItem[];
  logs: JournalLog[];
  members: Profile[];
}
