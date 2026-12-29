export declare function sharesOf(e: { amount: number; payer: string; splitMethod?: string; customShares?: Record<string, number>; involved?: string[]; split?: string[] }): Record<string, number>
export declare function convertMoney(amount: number, from: string, to: string, currencies?: Record<string, { rate?: number }>): number
