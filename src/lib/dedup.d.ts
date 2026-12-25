type Offer = { title: string; company: string; city: string; site: string };
export function classify(a: Offer, b: Offer, days: number): { verdict: string | null; why: string; score?: number };
export function normTitle(t: string): string;
export function similarity(a: string, b: string): number;
