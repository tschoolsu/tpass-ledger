/** 學校所在時區的「今天」，YYYY-MM-DD。日期一律由 server 決定，不信任前端。 */
/** 學期可寫入：目前與未來的學期都可以（財務要能提前做下學期的期初設定）；結束的學期唯讀。 */
export function termWritable(term: { end: string }, today: string): boolean {
  return term.end >= today;
}

export function todayInTaipei(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(now);
}
