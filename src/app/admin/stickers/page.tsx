"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Card from "@/components/ui/Card";
import Icon from "@/components/ui/Icon";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { WALL_KINDS, type WallSticker } from "@/components/p2p/wall-rules";

type Filter = "pending" | "all";

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("uz-UZ", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

/**
 * Stikerlar devori moderatsiyasi. Mehmon qoldirgan stiker shu yerda
 * tasdiqlanmaguncha saytda boshqalarga ko'rinmaydi.
 */
export default function AdminStickersPage() {
  const { push, confirm } = useToast();
  const [items, setItems] = useState<WallSticker[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setError("");
      const res = await fetch("/api/stickers?all=1", { signal, cache: "no-store" });
      if (res.status === 401) throw new Error("Sessiya eskirgan — qaytadan kiring.");
      if (res.status === 503) throw new Error("Stikerlar jadvali hali yaratilmagan — `npm run db:migrate:run` ni ishga tushiring.");
      if (!res.ok) throw new Error("Stikerlarni yuklab bo'lmadi.");
      const data: unknown = await res.json();
      setItems(Array.isArray(data) ? (data as WallSticker[]) : []);
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") setError((err as Error).message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(ac.signal);
    return () => ac.abort();
  }, [load]);

  const pending = useMemo(() => items.filter((s) => !s.approved).length, [items]);
  const shown = filter === "pending" ? items.filter((s) => !s.approved) : items;

  async function setApproved(s: WallSticker, approved: boolean) {
    setItems((prev) => prev.map((x) => (x.id === s.id ? { ...x, approved } : x)));
    const res = await fetch(`/api/stickers/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approved }),
    });
    if (!res.ok) {
      setItems((prev) => prev.map((x) => (x.id === s.id ? { ...x, approved: s.approved } : x)));
      push({ variant: "error", title: "Holatni saqlab bo'lmadi" });
    } else {
      push({ variant: "success", title: approved ? "Devorga chiqdi" : "Devordan olindi" });
    }
  }

  async function remove(s: WallSticker) {
    const ok = await confirm({
      title: "Stiker o'chirilsinmi?",
      description: s.note ? `“${s.note}”` : "Izohsiz stiker",
      confirmLabel: "O'chirish",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/stickers/${s.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!res.ok) return push({ variant: "error", title: "O'chirib bo'lmadi" });
    setItems((prev) => prev.filter((x) => x.id !== s.id));
    push({ variant: "info", title: "Stiker o'chirildi" });
  }

  return (
    <div className="stack gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-display-m">Stikerlar devori</h1>
          <p className="mt-1.5 text-small text-ink-2">
            Mehmonlar qoldirgan stikerlar. Tasdiqlanmaguncha saytda ko&apos;rinmaydi.{" "}
            {pending > 0 ? `${pending} ta kutmoqda.` : "Kutayotgani yo'q."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="chip gap-0.5 !p-0.5" role="group" aria-label="Filtr">
            {(["pending", "all"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`min-h-[32px] rounded-1 px-3 font-mono text-micro uppercase tracking-wider transition-colors ${
                  filter === f ? "bg-accent text-accent-ink" : "text-ink-2 hover:text-ink-1"
                }`}
              >
                {f === "pending" ? "Kutmoqda" : "Hammasi"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
            className="icon-btn !size-9"
            aria-label="Yangilash"
          >
            <Icon name="undo" size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="stack gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16" rounded="rounded-3" />
          ))}
        </div>
      ) : error ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-6" interactive={false}>
          <p className="flex items-center gap-2.5 text-danger">
            <Icon name="alert" size={16} />
            {error}
          </p>
          <button type="button" className="btn btn--sm" onClick={() => load()}>
            <Icon name="undo" size={14} />
            Qayta urinish
          </button>
        </Card>
      ) : shown.length === 0 ? (
        <Card className="p-12 text-center" interactive={false}>
          <p className="display text-title font-semibold">
            {filter === "pending" ? "Tasdiq kutayotgan stiker yo'q" : "Hali stiker yo'q"}
          </p>
          <p className="mt-1.5 text-small text-ink-2">Mehmonlar devorga yopishtirgan stikerlar shu yerda paydo bo&apos;ladi.</p>
        </Card>
      ) : (
        <ul className="hairline-x card overflow-hidden !rounded-3 px-0">
          {shown.map((s) => (
            <li key={s.id} className={!s.approved ? "bg-accent-soft/25" : undefined}>
              <div className="flex flex-wrap items-center gap-4 px-4 py-3.5 md:px-5">
                <span className="text-[28px] leading-none" aria-hidden>
                  {WALL_KINDS[s.kind] ?? "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold">{s.note ? `“${s.note}”` : <span className="text-ink-3">izohsiz</span>}</p>
                  <p className="mt-0.5 font-mono text-micro text-ink-3">
                    {s.name || "mehmon"} · {fmtDate(s.createdAt)} · {s.approved ? "devorda" : "kutmoqda"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" className="btn btn--sm" onClick={() => setApproved(s, !s.approved)}>
                    <Icon name={s.approved ? "undo" : "check"} size={14} />
                    {s.approved ? "Olib tashlash" : "Tasdiqlash"}
                  </button>
                  <button type="button" className="icon-btn !size-9" aria-label="O'chirish" onClick={() => remove(s)}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
