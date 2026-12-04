export type MotivationMode = 'gentle' | 'normal' | 'roast';
export type BudgetPeriodType = 'calendar_month' | 'salary_cycle';
export type ReminderFrequency = 'daily' | 'every_3_days' | 'weekly';
export type ThemePreference = 'dark' | 'light' | 'system';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  profile_image: string | null;
  date_joined: string;
  onboarding_completed: boolean;
}

export interface FinancialProfile {
  id: number;
  monthly_salary: string;
  salary_receiving_date: number;
  monthly_savings_goal: string;
  spending_budget: string;
  currency: string;
  motivation_mode: MotivationMode;
  budget_period: BudgetPeriodType;
  onboarding_completed: boolean;
  browser_notifications_enabled: boolean;
  reminder_time: string;
  reminder_frequency: ReminderFrequency;
  monthly_report_reminder: boolean;
  theme_preference: ThemePreference;
  current_streak: number;
  longest_streak: number;
  last_streak_date: string | null;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface Expense {
  id: number;
  title: string;
  amount: string;
  category: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  date: string;
  time: string;
  payment_method: string;
  notes: string;
  receipt_image: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseStatementCategoryBreakdown {
  name: string;
  color: string;
  count: number;
  amount: string;
  percent: number;
}

export interface ExpenseStatementPaymentBreakdown {
  method: string;
  count: number;
  amount: string;
  percent: number;
}

export interface ExpenseStatement {
  currency: string;
  total_count: number;
  total_amount: string;
  average_amount: string;
  highest_amount: string;
  period_start: string | null;
  period_end: string | null;
  generated_at: string;
  category_breakdown: ExpenseStatementCategoryBreakdown[];
  payment_breakdown: ExpenseStatementPaymentBreakdown[];
  expenses: Expense[];
}

export interface Income {
  id: number;
  source: string;
  source_type: 'salary' | 'freelance' | 'bonus' | 'investment' | 'other';
  amount: string;
  date: string;
  notes: string;
  counts_toward_extra_income: boolean;
  created_at: string;
}

export interface MonthlyBudget {
  id: number;
  year: number;
  month: number;
  monthly_salary: string;
  savings_target: string;
  spending_budget: string;
  notes: string;
}

export interface CategoryBudgetItem {
  id: number;
  category: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  year: number;
  month: number;
  budget_amount: string;
  spent_amount: string;
  remaining_amount: string;
  percent_used: number;
  status: 'healthy' | 'warning' | 'exceeded';
}

export interface SavingsGoal {
  id: number;
  title: string;
  target_amount: string;
  current_amount: string;
  remaining_amount: string;
  progress_percent: number;
  target_month: number;
  target_year: number;
  is_primary: boolean;
  status: 'active' | 'achieved' | 'paused';
}

export interface SavingsCheckIn {
  id: number;
  previous_amount: string;
  current_amount: string;
  difference: string;
  status: 'increased' | 'decreased' | 'unchanged' | 'depleted' | 'goal_achieved';
  headline: string;
  motivation_message: string;
  note: string;
  checked_in_at: string;
  updated_at: string;
}

export interface DashboardPayload {
  profile: {
    currency: string;
    motivation_mode: MotivationMode;
    budget_period: BudgetPeriodType;
    onboarding_completed: boolean;
    current_streak: number;
    longest_streak: number;
    salary_receiving_date: number;
  };
  summary: {
    period_start: string;
    period_end: string;
    monthly_salary: string;
    extra_income: string;
    total_income: string;
    savings_target: string;
    spending_budget: string;
    available_budget: string;
    total_expenses: string;
    remaining_budget: string;
    daily_spending_limit: string;
    remaining_days: number;
    total_days: number;
    budget_exceeded: boolean;
    budget_utilization_percent: number;
    today_expenses: string;
    weekly_expenses: string;
    daily_expense_warning?: string | null;
  };
  savings: {
    current_reported_savings: string;
    savings_target: string;
    remaining_to_goal: string;
    progress_percent: number;
    has_checked_in: boolean;
    checked_in_today: boolean;
    should_prompt_checkin: boolean;
    latest_checkin: SavingsCheckIn | null;
  };
  recent_transactions: Array<{
    id: number;
    title: string;
    amount: string;
    category_id: number;
    category_name: string;
    category_color: string;
    category_icon: string;
    date: string;
    time: string;
    payment_method: string;
  }>;
  category_spending: Array<{
    category_id: number;
    name: string;
    color: string;
    icon: string;
    amount: number;
    count: number;
  }>;
  monthly_spending_chart: Array<{
    date: string;
    iso_date: string;
    spent: number;
    cumulative: number;
    budget_pace: number;
  }>;
  savings_progress_chart: Array<{
    date: string;
    amount: number;
    target: number;
  }>;
  motivational_message: string;
  unread_notifications_count: number;
}

export interface TransactionRecord {
  id: number;
  title: string;
  amount: string;
  category: number | null;
  category_name: string;
  category_color: string;
  date: string;
  payment_method: string;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  transaction_type: 'expense' | 'income' | 'razorpay_payment';
  reference_id: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  notes: string;
  created_at: string;
}

export interface RazorpayOrder {
  id: number;
  order_id: string;
  receipt: string;
  amount: string;
  amount_paise: number;
  currency: string;
  title: string;
  category: number | null;
  category_name: string;
  notes: string;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  razorpay_payment_id: string;
  refund_id: string;
  verified_at: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  expires_at?: string;
}

export interface AchievementItem {
  id: number;
  code: string;
  name: string;
  description: string;
  icon: string;
  milestone_percent: number | null;
  badge_color: string;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface AnalyticsOverview {
  period: string;
  start_date: string;
  end_date: string;
  currency: string;
  totals: {
    expenses: string;
    extra_income: string;
    transaction_count: number;
  };
  daily_spending: Array<{ date: string; iso_date: string; amount: number }>;
  monthly_spending: Array<{
    month: string;
    short_month: string;
    income: number;
    expenses: number;
    budget: number;
    savings_target: number;
  }>;
  category_pie: Array<{ name: string; color: string; value: number; count: number }>;
  savings_history: Array<{
    date: string;
    amount: number;
    difference: number;
    target: number;
    status: string;
  }>;
  income_vs_expense: Array<{
    month: string;
    short_month: string;
    income: number;
    expenses: number;
    budget: number;
    savings_target: number;
  }>;
  monthly_comparison: Array<{ metric: string; current: number; previous: number }>;
}

export interface MonthlyReport {
  year: number;
  month: number;
  month_label: string;
  period_start: string;
  period_end: string;
  currency: string;
  monthly_income: string;
  salary: string;
  extra_income: string;
  expenses: string;
  spending_budget: string;
  remaining_budget: string;
  budget_utilization_percent: number;
  savings_goal: string;
  current_reported_savings: string;
  savings_goal_completion_percent: number;
  savings_change: string;
  most_expensive_category: { name: string; color: string; amount: string; count: number; percent: number } | null;
  most_frequent_expense: { title: string; count: number; total_amount: string } | null;
  average_daily_spending: string;
  expense_count: number;
  previous_month: {
    year: number;
    month: number;
    income: string;
    expenses: string;
    reported_savings: string;
    expense_change_percent: number;
  };
  category_breakdown: Array<{
    name: string;
    color: string;
    amount: string;
    count: number;
    percent: number;
  }>;
}
