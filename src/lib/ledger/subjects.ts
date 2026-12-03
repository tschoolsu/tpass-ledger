// 會計科目編號表：對應學生會總預算表的「會計科目編號表」分頁。
// 科目三格：款＝部門（Department.code）、項（必填）、目（選填）。
// 完整編號＝部門編號＋（目編號，沒有目就用項編號），例：數位部 22 + 會務推動費用 1216 → 221216。
import type { BudgetLine, Department, Direction } from "./types";

export interface Subject {
  code: string; // 項：2 碼（"12"）；目：4 碼（"1216"）
  name: string;
}

export interface SubjectGroup extends Subject {
  children: Subject[]; // 目；空陣列＝這個項底下沒有目
}

const g = (code: string, name: string, children: Subject[] = []): SubjectGroup => ({ code, name, children });
const s = (code: string, name: string): Subject => ({ code, name });

export const SUBJECTS: Record<Direction, SubjectGroup[]> = {
  income: [
    g("11", "前期轉入"),
    g("12", "會費收入"),
    g("13", "捐贈收入"),
    g("14", "補助款收入", [s("1411", "學校補助款"), s("1412", "政府補助款"), s("1413", "其他補助款")]),
    g("15", "會員代辦收入"),
    g("16", "代辦收入"),
    g("17", "孳息收入"),
    g("18", "服務收入"),
    g("19", "銷售收入"),
    g("20", "其他收入"),
  ],
  expense: [
    g("11", "辦公費", [s("1110", "郵電費"), s("1111", "文具印刷費"), s("1112", "雜支")]),
    g("12", "事業費", [
      s("1211", "會議費用"),
      s("1212", "選務費用"),
      s("1213", "教育費用"),
      s("1214", "活動費用"),
      s("1215", "出版發行費"),
      s("1216", "會務推動費用"),
      s("1217", "公關及聯繫交流費用"),
      s("1218", "福利費用"),
      s("1219", "其他事業費"),
    ]),
    g("13", "雜項購置"),
    g("14", "特別費"),
    g("15", "預備金", [s("1511", "第一預備金"), s("1512", "第二預備金")]),
    g("20", "其他支出"),
  ],
};

/** 依收支方向與項／目編號找科目；目必須屬於該項。找不到回 null。 */
export function resolveSubject(direction: Direction, xiang: string, mu?: string) {
  const group = SUBJECTS[direction]?.find((x) => x.code === xiang);
  if (!group) return null;
  if (!mu) return { group, leaf: undefined };
  const leaf = group.children.find((x) => x.code === mu);
  return leaf ? { group, leaf } : null;
}

/** 科目顯示名稱：有目用目，沒有用項（舊資料的「款項」也存在 item）。 */
export function lineName(l: Pick<BudgetLine, "category" | "item">): string {
  return l.item || l.category;
}

/** 「名稱（完整編號）」；部門或科目沒有編號的舊資料只顯示名稱。 */
export function lineLabel(l: BudgetLine, departments: Department[]): string {
  const deptCode = departments.find((d) => d.id === l.dept)?.code;
  const name = lineName(l);
  return deptCode && l.subjectCode ? `${name}（${deptCode}${l.subjectCode}）` : name;
}
