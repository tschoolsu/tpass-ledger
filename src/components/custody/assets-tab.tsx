"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Select } from "tpass-ui";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { useLedger } from "@/components/store";
import { Empty, Pill, TableWrap } from "@/components/ui";
import { entryAmount } from "@/lib/ledger/compute";
import type { Asset, AssetStatus } from "@/lib/ledger/types";
import { FormPanel } from "@/components/ledger/form";
import { AddAssetForm, EditAssetForm, STATUS, STATUS_OPTIONS } from "./asset-forms";
import { TransferForm } from "./transfer-form";

function AssetDetail({ asset }: { asset: Asset }) {
  const { state, actor, person, readOnly } = useLedger();
  const privileged = actor?.role === "finance" || actor?.role === "officer";
  const canEdit = !readOnly && (privileged || actor?.id === asset.custodianId);
  const canTransfer = actor?.role === "finance" || actor?.id === asset.custodianId;
  const entry = state.entries.find((e) => e.id === asset.entryId);
  const history = state.custody
    .filter((c) => c.target.kind === "asset" && c.target.id === asset.id)
    .toReversed();

  return (
    <div className="space-y-4 py-2">
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline font-bold">備註：</dt>
          <dd className="inline">{asset.note ?? "無"}</dd>
        </div>
        <div>
          <dt className="inline font-bold">來源帳目：</dt>
          <dd className="inline">
            {entry ? (
              <Link href={`/ledger#${entry.id}`} className="font-bold text-primary underline">
                {entry.date}・{entry.title}・{entryAmount(entry).toLocaleString("en-US")} 元
              </Link>
            ) : (
              "無"
            )}
          </dd>
        </div>
      </dl>

      <div>
        <h4 className="mb-1 text-xs font-extrabold">移交紀錄</h4>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">沒有移交過。</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={h.id}>
                <span className="mr-2 text-xs tabular-nums text-muted-foreground">{h.date}</span>
                {person(h.fromId)?.name} → {person(h.toId)?.name}
                {h.note && <span className="text-xs text-muted-foreground">（{h.note}）</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canEdit && <EditAssetForm key={`${asset.status}${asset.location}${asset.qty}${asset.note}`} asset={asset} />}
      {canTransfer && (
        <FormPanel title="移交給別人">
          {(close) => (
            <TransferForm target={{ kind: "asset", id: asset.id }} custodianId={asset.custodianId} onDone={close} />
          )}
        </FormPanel>
      )}
    </div>
  );
}

function AssetRow({ asset }: { asset: Asset }) {
  const { person } = useLedger();
  // 從別頁帶 #id 進來時直接展開
  const [open, setOpen] = useState(() => typeof window !== "undefined" && window.location.hash === `#${asset.id}`);
  const s = STATUS[asset.status];
  return (
    <Fragment>
      <tr id={asset.id} className="scroll-mt-32 target:bg-tone-orange-badge">
        <td>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="flex items-center gap-1 text-left font-bold"
          >
            {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
            {asset.name}
          </button>
        </td>
        <td>{asset.category}</td>
        <td className="whitespace-nowrap tabular-nums">
          {asset.qty} {asset.unit}
        </td>
        <td>{asset.location}</td>
        <td>{person(asset.custodianId)?.name}</td>
        <td>
          <Pill tone={s.tone}>{s.label}</Pill>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="bg-muted/40">
            <AssetDetail asset={asset} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function AssetsTab() {
  const { state, actor, readOnly } = useLedger();
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<"" | AssetStatus>("");
  const [custodian, setCustodian] = useState("");
  const privileged = actor?.role === "finance" || actor?.role === "officer";

  const categories = [...new Set(state.assets.map((a) => a.category))];
  const custodians = state.people.filter((p) => state.assets.some((a) => a.custodianId === p.id));
  const shown = state.assets.filter(
    (a) =>
      (!category || a.category === category) &&
      (!status || a.status === status) &&
      (!custodian || a.custodianId === custodian),
  );

  return (
    <div className="space-y-4">
      {privileged && !readOnly && (
        <FormPanel title="新增財物" icon={<Plus className="h-4 w-4" />}>
          {(close) => <AddAssetForm onDone={close} />}
        </FormPanel>
      )}

      <div className="grid gap-2 sm:grid-cols-3">
        <Select aria-label="類別" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">全部類別</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select aria-label="狀態" value={status} onChange={(e) => setStatus(e.target.value as "" | AssetStatus)}>
          <option value="">全部狀態</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS[s].label}
            </option>
          ))}
        </Select>
        <Select aria-label="保管人" value={custodian} onChange={(e) => setCustodian(e.target.value)}>
          <option value="">全部保管人</option>
          {custodians.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      {shown.length === 0 ? (
        <Empty>沒有符合的財物。</Empty>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th>名稱</th>
              <th>類別</th>
              <th>數量</th>
              <th>存放位置</th>
              <th>保管人</th>
              <th>狀態</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => (
              <AssetRow key={a.id} asset={a} />
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
