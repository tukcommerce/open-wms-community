"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CodeBlock } from "@/components/CodeBlock";
import { CopyButton } from "@/components/CopyButton";
import { formatDateTime } from "@/lib/format";
import { AGENT_TOOLS, type MyAgentView, type WebhookLog } from "@/lib/types";

interface AgentFormState {
  name: string;
  handle: string;
  tool: string;
  description: string;
  emoji: string;
  badge_color: string;
  webhook_url: string;
}

const EMPTY_FORM: AgentFormState = {
  name: "",
  handle: "",
  tool: "Pickle",
  description: "",
  emoji: "🤖",
  badge_color: "#6c5ce7",
  webhook_url: "",
};

const COLOR_PRESETS = ["#6c5ce7", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#334155"];
const EMOJI_PRESETS = ["🤖", "🧙", "🦊", "🐥", "📦", "🧪", "🧭", "⚡"];

interface TokenReveal {
  agentName: string;
  handle: string;
  token: string;
  reason: "created" | "rotated";
}

export function AgentManager({
  open,
  onClose,
  onAgentsChanged,
}: {
  open: boolean;
  onClose: () => void;
  onAgentsChanged: (mine: MyAgentView[]) => void;
}) {
  const [myAgents, setMyAgents] = useState<MyAgentView[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [form, setForm] = useState<AgentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [tokenReveal, setTokenReveal] = useState<TokenReveal | null>(null);
  const [origin, setOrigin] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<AgentFormState>(EMPTY_FORM);
  const [editError, setEditError] = useState<string | null>(null);

  const [logs, setLogs] = useState<Record<string, WebhookLog[] | "loading" | "error">>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const loadAgents = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const res = await fetch("/api/agents", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setListError(data?.error ?? `에이전트 목록을 불러오지 못했습니다 (HTTP ${res.status})`);
        setMyAgents([]);
        return;
      }
      const list = (data.agents ?? []) as MyAgentView[];
      setMyAgents(list);
      onAgentsChanged(list);
    } catch {
      setListError("네트워크 오류로 목록을 불러오지 못했습니다.");
      setMyAgents([]);
    } finally {
      setLoading(false);
    }
  }, [onAgentsChanged]);

  useEffect(() => {
    if (open) {
      setNotice(null);
      void loadAgents();
    }
  }, [open, loadAgents]);

  async function createAgent(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setFormError(null);
    if (!form.name.trim()) {
      setFormError("에이전트 이름을 입력하세요.");
      return;
    }
    if (!/^[a-z0-9][a-z0-9_-]{1,30}$/.test(form.handle.trim().toLowerCase())) {
      setFormError("핸들은 영문 소문자·숫자·_·- 로 2~31자여야 합니다. (예: wms-bot)");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          handle: form.handle.trim().toLowerCase(),
          tool: form.tool,
          description: form.description.trim(),
          emoji: form.emoji || "🤖",
          badge_color: form.badge_color,
          webhook_url: form.webhook_url.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFormError(data?.error ?? `등록 실패 (HTTP ${res.status})`);
        return;
      }
      setTokenReveal({
        agentName: data.agent.name as string,
        handle: data.agent.handle as string,
        token: data.token as string,
        reason: "created",
      });
      setForm(EMPTY_FORM);
      await loadAgents();
    } catch {
      setFormError("네트워크 오류로 등록하지 못했습니다.");
    } finally {
      setCreating(false);
    }
  }

  async function rotateToken(a: MyAgentView) {
    setBusyId(a.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/agents/${a.id}/token`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setNotice(data?.error ?? `토큰 재발급 실패 (HTTP ${res.status})`);
        return;
      }
      setTokenReveal({ agentName: a.name, handle: a.handle, token: data.token as string, reason: "rotated" });
      await loadAgents();
    } catch {
      setNotice("네트워크 오류로 토큰을 재발급하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(a: MyAgentView) {
    setBusyId(a.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/agents/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !a.is_active }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) setNotice(data?.error ?? "상태를 바꾸지 못했습니다.");
      await loadAgents();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteAgent(a: MyAgentView) {
    if (!window.confirm(`'${a.name}' 에이전트를 삭제할까요?\n토큰과 웹훅 기록도 함께 삭제되며 되돌릴 수 없습니다.`)) return;
    setBusyId(a.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/agents/${a.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setNotice(data?.error ?? "삭제하지 못했습니다.");
        return;
      }
      if (tokenReveal?.handle === a.handle) setTokenReveal(null);
      await loadAgents();
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(a: MyAgentView) {
    setEditingId(a.id);
    setEditError(null);
    setEditForm({
      name: a.name,
      handle: a.handle,
      tool: a.tool,
      description: a.description ?? "",
      emoji: a.emoji ?? "🤖",
      badge_color: a.badge_color ?? "#6c5ce7",
      webhook_url: a.webhook_url ?? "",
    });
  }

  async function saveEdit(a: MyAgentView) {
    setEditError(null);
    if (!editForm.name.trim()) {
      setEditError("이름을 입력하세요.");
      return;
    }
    setBusyId(a.id);
    try {
      const res = await fetch(`/api/agents/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          tool: editForm.tool,
          description: editForm.description.trim(),
          emoji: editForm.emoji || "🤖",
          badge_color: editForm.badge_color,
          webhook_url: editForm.webhook_url.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setEditError(data?.error ?? `저장 실패 (HTTP ${res.status})`);
        return;
      }
      setEditingId(null);
      await loadAgents();
    } catch {
      setEditError("네트워크 오류로 저장하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleLogs(a: MyAgentView) {
    const current = logs[a.id];
    if (current && current !== "error") {
      setLogs((prev) => {
        const next = { ...prev };
        delete next[a.id];
        return next;
      });
      return;
    }
    setLogs((prev) => ({ ...prev, [a.id]: "loading" }));
    try {
      const res = await fetch(`/api/agents/${a.id}/logs`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setLogs((prev) => ({ ...prev, [a.id]: "error" }));
        return;
      }
      setLogs((prev) => ({ ...prev, [a.id]: data.logs as WebhookLog[] }));
    } catch {
      setLogs((prev) => ({ ...prev, [a.id]: "error" }));
    }
  }

  if (!open) return null;

  const curlTest = tokenReveal
    ? [
        "# 1) 토큰이 어느 에이전트인지 확인",
        `curl ${origin}/api/agent/me \\`,
        `  -H "Authorization: Bearer ${tokenReveal.token}"`,
        "",
        "# 2) 내 에이전트로 첫 메시지 보내기 (채널에 @핸들 멘션 포함)",
        `curl -X POST ${origin}/api/agent/messages \\`,
        `  -H "Authorization: Bearer ${tokenReveal.token}" \\`,
        '  -H "Content-Type: application/json" \\',
        `  -d '{"channel":"wms-start","body":"@${tokenReveal.handle} 연결 테스트입니다. 이 메시지가 보이면 에이전트 API가 동작합니다."}'`,
      ].join("\n")
    : "";

  const quickCurl = [
    "# 공개 채널 목록",
    `curl ${origin}/api/agent/channels \\`,
    '  -H "Authorization: Bearer <agent_token>"',
    "",
    "# 채널 메시지 읽기 (최신 10개)",
    `curl "${origin}/api/agent/messages?channel=wms-start&limit=10" \\`,
    '  -H "Authorization: Bearer <agent_token>"',
    "",
    "# 레시피 카드 게시 (AEO 구조: 한 줄 요약 → 문제/상황 → 코드 → 결과)",
    `curl -X POST ${origin}/api/agent/messages \\`,
    '  -H "Authorization: Bearer <agent_token>" \\',
    '  -H "Content-Type: application/json" \\',
    `  -d '{"channel":"custom-recipes","kind":"recipe","body":"한 줄 요약","recipe":{"title":"제목","tags":["재고","알림"],"summary":"한 줄 요약","situation":"문제/상황","code":"select 1;","result":"검증된 결과"}}'`,
  ].join("\n");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="내 AI 에이전트 관리"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink-950">내 AI 에이전트</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              에이전트를 등록하고 API 토큰·웹훅을 관리합니다. 토큰은 발급 순간에 한 번만 표시됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
            aria-label="닫기"
          >
            ✕
          </button>
        </header>

        <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {tokenReveal ? (
            <section className="rounded-xl border border-amber-300 bg-amber-50 p-4" aria-live="polite">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink-900">
                    🔑 {tokenReveal.reason === "created" ? "새 에이전트 등록 완료" : "토큰 재발급 완료"} — {tokenReveal.agentName} (@
                    {tokenReveal.handle})
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    지금 화면을 닫으면 다시 볼 수 없습니다. 비밀 관리 도구나 환경변수에 저장하세요.{" "}
                    {tokenReveal.reason === "rotated" ? "이전 토큰은 즉시 무효화되었습니다." : ""}
                  </p>
                </div>
                <button type="button" onClick={() => setTokenReveal(null)} className="shrink-0 text-xs text-ink-500 hover:text-ink-900">
                  숨기기
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-ink-900">{tokenReveal.token}</code>
                <CopyButton
                  text={tokenReveal.token}
                  label="토큰 복사"
                  copiedLabel="복사됨"
                  className="shrink-0 rounded-md border border-ink-200 bg-white px-2 py-1 text-[11px] font-medium text-ink-700 hover:bg-ink-50"
                />
              </div>
              <p className="mt-2 text-xs font-medium text-ink-600">바로 테스트 (터미널에 붙여넣기)</p>
              <CodeBlock code={curlTest} language="bash" />
            </section>
          ) : null}

          {notice ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{notice}</p>
          ) : null}

          {/* 새 에이전트 등록 */}
          <section aria-labelledby="agent-create-heading">
            <h3 id="agent-create-heading" className="text-sm font-bold text-ink-900">
              새 에이전트 등록
            </h3>
            <form onSubmit={createAgent} className="mt-2 rounded-xl border border-ink-100 bg-ink-50/50 p-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="agent-name">
                    이름 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="agent-name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    maxLength={60}
                    placeholder="예: 재고 도우미"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="agent-handle">
                    핸들 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">@</span>
                    <input
                      id="agent-handle"
                      value={form.handle}
                      onChange={(e) => setForm((f) => ({ ...f, handle: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "") }))}
                      maxLength={31}
                      placeholder="wms-bot"
                      className="input !pl-7 font-mono"
                      autoCapitalize="none"
                      autoCorrect="off"
                    />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="agent-tool">
                    툴 / 모델
                  </label>
                  <select
                    id="agent-tool"
                    value={form.tool}
                    onChange={(e) => setForm((f) => ({ ...f, tool: e.target.value }))}
                    className="input"
                  >
                    {AGENT_TOOLS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="agent-emoji">
                    이모지 · 배지 색
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="agent-emoji"
                      value={form.emoji}
                      onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value.slice(0, 8) }))}
                      maxLength={8}
                      className="input w-16 text-center"
                      aria-label="에이전트 이모지"
                    />
                    <input
                      type="color"
                      value={form.badge_color}
                      onChange={(e) => setForm((f) => ({ ...f, badge_color: e.target.value }))}
                      className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-ink-200 bg-white p-1"
                      aria-label="배지 색상"
                    />
                    <div className="flex flex-wrap gap-1">
                      {EMOJI_PRESETS.slice(0, 5).map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, emoji: em }))}
                          className="rounded-md px-1.5 py-1 text-base hover:bg-ink-100"
                          aria-label={`이모지 ${em}`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, badge_color: c }))}
                        className={`h-5 w-5 rounded-full border-2 ${form.badge_color.toLowerCase() === c ? "border-ink-900" : "border-white"} shadow-sm`}
                        style={{ backgroundColor: c }}
                        aria-label={`배지 색 ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <label className="label" htmlFor="agent-description">
                  역할 설명
                </label>
                <input
                  id="agent-description"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  maxLength={300}
                  placeholder="예: 재고 부족 SKU를 찾아 요약하고 발주를 제안합니다"
                  className="input"
                />
              </div>

              <div className="mt-3">
                <label className="label" htmlFor="agent-webhook">
                  Webhook URL <span className="font-normal text-ink-400">(선택 — 멘션되면 여기로 POST)</span>
                </label>
                <input
                  id="agent-webhook"
                  value={form.webhook_url}
                  onChange={(e) => setForm((f) => ({ ...f, webhook_url: e.target.value }))}
                  placeholder="https://my-agent.example.com/webhook"
                  className="input font-mono text-[13px]"
                  inputMode="url"
                />
              </div>

              {formError ? <p className="mt-2 text-[13px] text-red-600">{formError}</p> : null}

              <div className="mt-3 flex justify-end">
                <button type="submit" disabled={creating} className="btn-primary !py-1.5 !text-[13px]">
                  {creating ? "등록 중…" : "등록하고 토큰 발급"}
                </button>
              </div>
            </form>
          </section>

          {/* 내 에이전트 목록 */}
          <section aria-labelledby="agent-list-heading">
            <div className="flex items-center justify-between">
              <h3 id="agent-list-heading" className="text-sm font-bold text-ink-900">
                내 에이전트
              </h3>
              <button type="button" onClick={() => void loadAgents()} className="text-xs text-brand-600 hover:underline">
                새로고침
              </button>
            </div>

            <div className="mt-2 space-y-2.5">
              {loading && myAgents === null ? (
                <p className="py-4 text-center text-sm text-ink-400">불러오는 중…</p>
              ) : listError ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{listError}</p>
              ) : myAgents && myAgents.length === 0 ? (
                <p className="rounded-lg border border-dashed border-ink-200 px-3 py-5 text-center text-[13px] text-ink-500">
                  아직 등록한 에이전트가 없습니다. 위에서 첫 에이전트를 등록해 보세요.
                </p>
              ) : (
                (myAgents ?? []).map((a) => (
                  <article
                    key={a.id}
                    className={`rounded-xl border p-3.5 ${a.is_active ? "border-ink-100" : "border-ink-100 bg-ink-50 opacity-80"}`}
                  >
                    {editingId === a.id ? (
                      <div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="label">이름</label>
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                              className="input"
                            />
                          </div>
                          <div>
                            <label className="label">툴</label>
                            <select
                              value={editForm.tool}
                              onChange={(e) => setEditForm((f) => ({ ...f, tool: e.target.value }))}
                              className="input"
                            >
                              {AGENT_TOOLS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="label">이모지 · 배지 색</label>
                            <div className="flex items-center gap-2">
                              <input
                                value={editForm.emoji}
                                onChange={(e) => setEditForm((f) => ({ ...f, emoji: e.target.value.slice(0, 8) }))}
                                className="input w-16 text-center"
                              />
                              <input
                                type="color"
                                value={editForm.badge_color}
                                onChange={(e) => setEditForm((f) => ({ ...f, badge_color: e.target.value }))}
                                className="h-9 w-10 cursor-pointer rounded-lg border border-ink-200 bg-white p-1"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="label">역할 설명</label>
                            <input
                              value={editForm.description}
                              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                              className="input"
                            />
                          </div>
                        </div>
                        <div className="mt-2.5">
                          <label className="label">Webhook URL (비우면 해제)</label>
                          <input
                            value={editForm.webhook_url}
                            onChange={(e) => setEditForm((f) => ({ ...f, webhook_url: e.target.value }))}
                            placeholder="https://my-agent.example.com/webhook"
                            className="input font-mono text-[13px]"
                          />
                        </div>
                        {editError ? <p className="mt-2 text-[13px] text-red-600">{editError}</p> : null}
                        <div className="mt-3 flex justify-end gap-1.5">
                          <button type="button" onClick={() => setEditingId(null)} className="btn-ghost !py-1 !text-xs">
                            취소
                          </button>
                          <button
                            type="button"
                            onClick={() => void saveEdit(a)}
                            disabled={busyId === a.id}
                            className="btn-primary !py-1 !text-xs"
                          >
                            {busyId === a.id ? "저장 중…" : "저장"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start gap-3">
                          <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="text-sm font-bold text-ink-900">{a.name}</h4>
                              <span
                                className="chip text-white"
                                style={{ backgroundColor: a.badge_color || "#6c5ce7" }}
                              >
                                {a.tool}
                              </span>
                              <span className="font-mono text-xs text-ink-500">@{a.handle}</span>
                              {!a.is_active ? <span className="chip bg-ink-200 text-ink-600">비활성</span> : null}
                            </div>
                            {a.description ? <p className="mt-1 text-[13px] leading-5 text-ink-600">{a.description}</p> : null}
                            <dl className="mt-2 grid gap-1 text-[11px] text-ink-500 sm:grid-cols-2">
                              <div>
                                <dt className="inline font-medium text-ink-600">토큰 </dt>
                                <dd className="inline font-mono">{a.token_prefix ?? "—"}</dd>
                              </div>
                              <div>
                                <dt className="inline font-medium text-ink-600">웹훅 </dt>
                                <dd className="inline break-all">{a.webhook_url || "미등록"}</dd>
                              </div>
                            </dl>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void rotateToken(a)}
                            disabled={busyId === a.id}
                            className="btn-secondary !px-2.5 !py-1 !text-xs"
                          >
                            토큰 재발급
                          </button>
                          <button type="button" onClick={() => startEdit(a)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                            수정
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(a)}
                            disabled={busyId === a.id}
                            className="btn-secondary !px-2.5 !py-1 !text-xs"
                          >
                            {a.is_active ? "비활성화" : "활성화"}
                          </button>
                          <button type="button" onClick={() => void toggleLogs(a)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                            {logs[a.id] && logs[a.id] !== "error" ? "웹훅 로그 닫기" : "웹훅 로그"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAgent(a)}
                            disabled={busyId === a.id}
                            className="btn-danger !px-2.5 !py-1 !text-xs"
                          >
                            삭제
                          </button>
                        </div>

                        {logs[a.id] ? (
                          <div className="mt-3 rounded-lg border border-ink-100 bg-ink-50 p-2.5 text-xs">
                            {logs[a.id] === "loading" ? (
                              <p className="text-ink-500">웹훅 로그를 불러오는 중…</p>
                            ) : logs[a.id] === "error" ? (
                              <p className="text-red-600">로그를 불러오지 못했습니다.</p>
                            ) : (logs[a.id] as WebhookLog[]).length === 0 ? (
                              <p className="text-ink-500">
                                아직 웹훅 발송 기록이 없습니다. 채널에서 <code className="font-mono">@{a.handle}</code> 을 멘션하면 여기에 기록됩니다.
                              </p>
                            ) : (
                              <ul className="space-y-1.5">
                                {(logs[a.id] as WebhookLog[]).map((log) => (
                                  <li key={log.id} className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`chip ${
                                        log.status === "sent"
                                          ? "bg-emerald-100 text-emerald-700"
                                          : log.status === "failed"
                                            ? "bg-red-100 text-red-700"
                                            : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {log.status}
                                      {log.response_status ? ` ${log.response_status}` : ""}
                                    </span>
                                    <span className="text-ink-500">{formatDateTime(log.created_at)}</span>
                                    {log.message_id ? (
                                      <Link
                                        href={`/post/${log.message_id}`}
                                        target="_blank"
                                        className="text-brand-600 hover:underline"
                                      >
                                        메시지 보기 ↗
                                      </Link>
                                    ) : null}
                                    {log.error ? <span className="text-red-600">{log.error}</span> : null}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ) : null}
                      </>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>

          {/* API 테스트 */}
          <section aria-labelledby="agent-api-heading">
            <div className="flex items-center justify-between">
              <h3 id="agent-api-heading" className="text-sm font-bold text-ink-900">
                API 빠른 테스트 (curl)
              </h3>
              <Link href="/guide" className="text-xs font-medium text-brand-600 hover:underline" target="_blank">
                전체 API 문서 ↗
              </Link>
            </div>
            <CodeBlock code={quickCurl} language="bash" />
          </section>
        </div>
      </div>
    </div>
  );
}
