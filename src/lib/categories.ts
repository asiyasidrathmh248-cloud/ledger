export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Marketing & Advertising',
  'Software & Subscriptions',
  'Office Expenses',
  'Travel & Transportation',
  'Food & Refreshments',
  'Equipment & Hardware',
  'Internet & Phone',
  'Salaries & Payments',
  'Business Operations',
  'Miscellaneous',
];

// Subtle, harmonious palette anchored on emerald for category charts
export const CHART_COLORS: string[] = [
  '#079B70',
  '#1F7A6E',
  '#3A9B8F',
  '#5BB5A2',
  '#3B6B63',
  '#74C2AC',
  '#4B5D58',
  '#94D1BF',
  '#6E827B',
  '#B6DDD1',
];

export function getCategoryColor(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length];
}
