// T-Ledger 帳務模組：資料模型（唯一真相）。
// 核心：所有錢的移動都是一筆 Entry；預算是目標、核銷是產生 Entry 的流程、
// 存放位置（Fund）決定錢在哪、誰保管；公開帳目只是投影，不另存一份。

/** 金額一律以「元」整數存，不用浮點。 */
export type Money = number;
/** ISO 日期 YYYY-MM-DD */
export type ISODate = string;

export type Role = "finance" | "officer" | "public";

export interface Person {
  id: string;
  name: string;
  role: Role;
}

export interface Department {
  id: string;
  name: string; // 會本部、秘書部、活動部…
  code?: string; // 部門編號（科目的「款」），例：11、22；舊資料可能沒有
}

export interface Term {
  id: string; // "114-1"
  name: string; // "114 學年度第一學期"
  start: ISODate;
  end: ISODate;
}

/** 存放位置。保管人是「人」，不是職稱：章程沒有這個職位，系統要求每個位置都指定一個。 */
export type FundKind = "school_account" | "cash" | "grant";
export interface Fund {
  id: string;
  name: string; // 「學校專戶（學輔處代管）」「秘書部現金袋」「教育局社團補助」
  kind: FundKind;
  custodianId: string; // Person.id
  /** 專款專用：限定只能支用到這些預算科目，並有支用期限（例：教育局補助須於 115 年度內支用）。 */
  restrictedTo?: string[]; // BudgetLine.id
  deadline?: ISODate;
}

/** 實體財物：印章、器材、活動物資。和錢一樣，每一項都要有保管人。 */
export type AssetStatus = "in_stock" | "lent" | "lost" | "disposed";
export interface Asset {
  id: string;
  name: string;
  category: string; // 印信、器材、物資…
  qty: number;
  unit: string;
  location: string; // 實際放在哪（學生會辦公室櫃子、某人家…）
  custodianId: string; // Person.id
  status: AssetStatus;
  entryId?: string; // 用哪一筆帳買的（可回查金額與憑證）
  acquiredAt?: ISODate;
  note?: string;
}

/**
 * 保管移交紀錄：錢的存放位置與財物共用。
 * 換屆時「把 A 保管的全部移交給 B」會一次產生多筆，batchId 相同。
 */
export interface CustodyTransfer {
  id: string;
  target: { kind: "fund" | "asset"; id: string };
  fromId: string;
  toId: string;
  date: ISODate;
  batchId?: string;
  note?: string;
}

export type Direction = "income" | "expense";

/** 預算科目：款（部門）→ 項（必填）→ 目（選填），對應總預算表與會計科目編號表（subjects.ts）。 */
export interface BudgetLine {
  id: string;
  termId: string;
  dept: string;
  category: string; // 項名稱：辦公費、事業費、會費收入…
  item?: string; // 目名稱：郵電費、活動費用…；沒有目就空著
  subjectCode?: string; // 項或目的編號（"12"／"1216"）；舊資料沒有
  direction: Direction;
  planned: Money; // 期初預算（會員大會通過的數字）
  note?: string;
}

/** 預算修正／追加：不改原數字，疊加一筆有出處的修正。 */
export interface BudgetAmendment {
  id: string;
  lineId: string;
  delta: Money; // 正數追加、負數刪減
  reason: string;
  approvedAt: ISODate;
  ref?: string; // 會議紀錄連結或案號
}

export type ProofKind = "invoice" | "receipt" | "school_receipt" | "none";

/** 帳目（決算明細的一列）。只有「已入帳」的錢才是 Entry。 */
export interface Entry {
  id: string;
  termId: string;
  date: ISODate; // 實際收支時間
  occurredAt?: ISODate; // 發生時間
  lineId?: string; // 對應預算科目；沒有就是「預算外」，總覽會標紅
  dept: string;
  title: string; // 款項細分／品項
  unitPrice: Money;
  qty: number;
  unit: string;
  direction: Direction;
  fundId: string; // 錢進出哪個存放位置
  handlerId: string; // 負責人
  proof: ProofKind;
  proofUrl?: string;
  claimId?: string; // 由哪張核銷單產生
  note?: string;
  /** 對外公開時是否顯示這一列的明細（預設只公開彙總） */
  publicDetail?: boolean;
}

/** 存放位置之間的調撥（例：秘書部向學輔處取款 → 學校專戶轉到現金袋）。不算收支。 */
export interface Transfer {
  id: string;
  date: ISODate;
  fromFundId: string;
  toFundId: string;
  amount: Money;
  operatorId: string;
  note?: string;
}

/** 經費支用申請。單筆 < 1000 元走「臨時經費支用」，不必先申請（SOP-007）。 */
export type RequestStatus = "submitted" | "approved" | "rejected";
export interface SpendRequest {
  id: string;
  lineId: string;
  applicantId: string;
  amount: Money;
  purpose: string;
  submittedAt: ISODate;
  status: RequestStatus;
  reviewerId?: string;
  reviewedAt?: ISODate;
  reviewNote?: string;
}

/**
 * 核銷單：負責人代墊後申請拿回錢。
 * submitted → approved（秘書部核可，可部分核銷）→ disbursed（款項交付，產生 Entry）
 *           ↘ rejected（附 SOP 列舉的理由）
 */
export type ClaimStatus = "submitted" | "approved" | "rejected" | "disbursed";
export type RejectReason =
  | "over_request" // 超出申請額
  | "incomplete" // 資訊不實不全
  | "no_proof" // 無收據或發票
  | "bad_proof" // 憑證無法辨識或不合規
  | "private_use"; // 物品私用或損毀

export interface ClaimItem {
  title: string;
  unitPrice: Money;
  qty: number;
  unit: string;
  proof: ProofKind;
  proofUrl?: string;
}

export interface Claim {
  id: string;
  termId: string;
  lineId: string;
  requestId?: string; // 臨時經費支用沒有申請單
  applicantId: string; // 代墊人
  items: ClaimItem[];
  spentAt: ISODate; // 單據日期
  submittedAt: ISODate;
  status: ClaimStatus;
  reviewerId?: string;
  reviewedAt?: ISODate;
  approvedAmount?: Money; // 可小於申請額（部分核銷）
  rejectReasons?: RejectReason[];
  reviewNote?: string;
  payFundId?: string; // 從哪個存放位置付給代墊人
  disbursedAt?: ISODate;
}

export interface LedgerState {
  term: Term;
  people: Person[];
  departments: Department[];
  funds: Fund[];
  assets: Asset[];
  custody: CustodyTransfer[];
  budget: BudgetLine[];
  amendments: BudgetAmendment[];
  entries: Entry[];
  transfers: Transfer[];
  requests: SpendRequest[];
  claims: Claim[];
}
