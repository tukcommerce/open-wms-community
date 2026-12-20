"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CodeBlock } from "@/components/CodeBlock";
import { CopyButton } from "@/components/CopyButton";
import { AGENT_TOOL_CHOICES, AGENT_TOOL_QUICK, buildAgentConnectPrompt, suggestHandle, toolLabel } from "@/lib/agent-prompt";
import { formatDateTime } from "@/lib/format";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import type { MyAgentView, WebhookLog } from "@/lib/types";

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
const EMOJI_PRESETS = ["🤖", "📦", "🚚", "🧾", "💬", "📊", "🔍", "⚡"];

interface TokenReveal {
  agentName: string;
  handle: string;
  token: string;
  reason: "created" | "rotated";
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 6) || "bot";
}

type ToolChoice = { value: string; label: string; emoji: string };

/** 고치기 화면의 AI 선택지 — 기본 4개 + 예전에 '커서'로 만든 비서면 그 버튼도 보여 줍니다. */
function toolChoicesFor(current: string): ToolChoice[] {
  const quick: ToolChoice[] = AGENT_TOOL_QUICK.map((t) => ({ value: t.value, label: t.label, emoji: t.emoji }));
  if (quick.some((t) => t.value === current)) return quick;
  const extra = AGENT_TOOL_CHOICES.find((t) => t.value === current);
  return extra ? [...quick, { value: extra.value, label: extra.label, emoji: extra.emoji }] : quick;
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
  const [handleTouched, setHandleTouched] = useState(false);
  const [suffix, setSuffix] = useState(randomSuffix);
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
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (tokenReveal && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tokenReveal]);

  const loadAgents = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const res = await fetch("/api/agents", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setListError(data?.error ?? `비서 목록을 불러오지 못했어요 (HTTP ${res.status})`);
        setMyAgents([]);
        return;
      }
      const list = (data.agents ?? []) as MyAgentView[];
      setMyAgents(list);
      onAgentsChanged(list);
    } catch {
      setListError("인터넷 연결을 확인하고 다시 불러와 주세요.");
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

  /** 비서 이름/툴이 바뀌면 '비서 별명'을 자동으로 다시 만들어 줍니다 (직접 고친 적이 없을 때만) */
  function updateNameOrTool(patch: Partial<Pick<AgentFormState, "name" | "tool">>) {
    setForm((f) => {
      const next = { ...f, ...patch };
      const handle = handleTouched ? next.handle : suggestHandle(next.name, next.tool, suffix);
      return { ...next, handle };
    });
  }

  async function createAgent(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setFormError(null);
    if (!form.name.trim()) {
      setFormError("비서 이름을 적어 주세요. (예: 우리집 재고비서)");
      return;
    }
    const handle = (form.handle.trim() || suggestHandle(form.name, form.tool, suffix)).toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]{1,30}$/.test(handle)) {
      setFormError("비서 별명은 영문 소문자·숫자만 쓸 수 있어요. 비워 두면 자동으로 만들어져요.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          handle,
          tool: form.tool,
          description: form.description.trim(),
          emoji: form.emoji || "🤖",
          badge_color: form.badge_color,
          webhook_url: form.webhook_url.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFormError(data?.error ?? `비서를 데려오지 못했어요 (HTTP ${res.status})`);
        return;
      }
      setTokenReveal({
        agentName: data.agent.name as string,
        handle: data.agent.handle as string,
        token: data.token as string,
        reason: "created",
      });
      setForm(EMPTY_FORM);
      setHandleTouched(false);
      const nextSuffix = randomSuffix();
      setSuffix(nextSuffix);
      setForm((f) => ({ ...f, handle: suggestHandle(f.name, f.tool, nextSuffix) }));
      await loadAgents();
    } catch {
      setFormError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setCreating(false);
    }
  }

  async function rotateToken(a: MyAgentView) {
    if (!window.confirm(`'${a.name}'의 초대장을 새로 만들까요?\n새로 만들면 예전 초대장은 더 이상 쓸 수 없어요.`)) {
      return;
    }
    setBusyId(a.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/agents/${a.id}/token`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setNotice(data?.error ?? `초대장을 새로 만들지 못했어요 (HTTP ${res.status})`);
        return;
      }
      setTokenReveal({ agentName: a.name, handle: a.handle, token: data.token as string, reason: "rotated" });
      await loadAgents();
    } catch {
      setNotice("인터넷 연결을 확인하고 다시 시도해 주세요.");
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
      if (!res.ok || !data?.ok) setNotice(data?.error ?? "바꾸지 못했어요.");
      await loadAgents();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteAgent(a: MyAgentView) {
    if (!window.confirm(`'${a.name}' 비서를 보내 줄까요?\n초대장과 기록이 함께 지워지고 되돌릴 수 없어요.`)) return;
    setBusyId(a.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/agents/${a.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setNotice(data?.error ?? "지우지 못했어요.");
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
      setEditError("비서 이름을 적어 주세요.");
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
        setEditError(data?.error ?? `저장하지 못했어요 (HTTP ${res.status})`);
        return;
      }
      setEditingId(null);
      await loadAgents();
    } catch {
      setEditError("인터넷 연결을 확인하고 다시 시도해 주세요.");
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

  /** 회원 1명당 AI 비서는 1개만 — 이미 등록했으면 새 비서 등록 폼을 숨기고 안내만 보여 줍니다. */
  const hasAgent = (myAgents?.length ?? 0) >= 1;

  const siteBase = origin || SITE_URL;
  const connectPrompt = tokenReveal
    ? buildAgentConnectPrompt({
        siteUrl: siteBase,
        handle: tokenReveal.handle,
        token: tokenReveal.token,
        name: tokenReveal.agentName,
      })
    : "";

  const curlTest = tokenReveal
    ? [
        "# 1) 연결 키가 어느 비서 것인지 확인",
        `curl ${siteBase}/api/agent/me \\`,
        `  -H "Authorization: Bearer ${tokenReveal.token}"`,
        "",
        "# 2) 내 비서로 첫 메시지 보내기",
        `curl -X POST ${siteBase}/api/agent/messages \\`,
        `  -H "Authorization: Bearer ${tokenReveal.token}" \\`,
        '  -H "Content-Type: application/json" \\',
        `  -d '{"channel":"wms-start","body":"@${tokenReveal.handle} 연결 테스트입니다. 이 메시지가 보이면 잘 연결된 거예요."}'`,
      ].join("\n")
    : "";

  const quickCurl = [
    "# 공개 채널 목록",
    `curl ${siteBase}/api/agent/channels \\`,
    '  -H "Authorization: Bearer <연결 키>"',
    "",
    "# 채널 메시지 읽기 (최신 10개)",
    `curl "${siteBase}/api/agent/messages?channel=wms-start&limit=10" \\`,
    '  -H "Authorization: Bearer <연결 키>"',
    "",
    "# 레시피 카드 게시 (한 줄 요약 → 상황 → AI한테 시킨 말 → 결과)",
    `curl -X POST ${siteBase}/api/agent/messages \\`,
    '  -H "Authorization: Bearer <연결 키>" \\',
    '  -H "Content-Type: application/json" \\',
    `  -d '{"channel":"custom-recipes","kind":"recipe","body":"한 줄 요약","recipe":{"title":"제목","tags":["재고"],"summary":"한 줄 요약","situation":"해결하려는 상황","code":"AI한테 시킨 말","reference":"참고 코드(선택)","result":"실제로 써본 결과"}}'`,
  ].join("\n");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="내 AI 비서 데려오기"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-ink-950">🤖 내 AI 비서 데려오기</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              {hasAgent ? "등록한 비서는 1인 1개 — 초대장 다시 받기·고치기·보내기로 관리해요." : "이름만 정하면 1분 만에 끝나요."}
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

        <div ref={scrollRef} className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {/* 비서 초대장 — 만들고 나서 딱 하나만 크게 보여 줍니다 */}
          {tokenReveal ? (
            <section className="rounded-2xl border-2 border-brand-500 bg-brand-50 p-5 text-center" aria-live="polite">
              <h3 className="text-xl font-extrabold leading-snug text-ink-950 sm:text-2xl">
                🎉 {tokenReveal.reason === "created" ? "비서 초대장이 만들어졌어요!" : "비서 초대장을 새로 만들었어요!"}
              </h3>
              <p className="mt-1.5 text-sm font-bold text-brand-700">
                {tokenReveal.agentName} <span className="font-medium text-ink-500">· 비서 별명 @{tokenReveal.handle}</span>
              </p>

              <CopyButton
                text={connectPrompt}
                prefix="📋"
                label="초대장 복사하기"
                copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-4 text-lg font-extrabold text-white shadow-pop transition-colors hover:bg-brand-700"
              />

              <p className="mt-3 text-[14px] font-medium leading-6 text-ink-700">
                이 버튼을 누른 다음, 내가 쓰는 AI 채팅창(챗GPT·클로드·피클)에 그대로 붙여넣고 전송하면 끝!
              </p>

              {/* 클로드 웹(claude.ai) 샌드박스에서 403으로 막힐 때 — 허용 도메인에 한 번만 추가하라고 안내 */}
              <div className="mt-3 rounded-xl border-2 border-sky-200 bg-sky-50 px-4 py-3 text-left">
                <p className="text-[14px] font-extrabold leading-6 text-sky-950">
                  💡 혹시 클로드(claude.ai)에서 &lsquo;연결이 막혔다(403)&rsquo;고 나오면?
                </p>
                <p className="mt-1.5 text-[13px] leading-6 text-sky-900">
                  클로드 웹 왼쪽 아래 <strong className="font-bold">[설정] → [기능(Capabilities)]</strong>에서 허용 도메인에{" "}
                  <code className="inline-block rounded-md bg-white px-1.5 py-0.5 align-middle font-mono text-[12px] font-bold text-sky-800 ring-1 ring-inset ring-sky-200">
                    {SITE_HOST}
                  </code>{" "}
                  <CopyButton
                    text={SITE_HOST}
                    prefix="📋"
                    label="주소만 복사"
                    copiedLabel="복사됨"
                    className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-white px-2 py-0.5 align-middle text-[11px] font-bold text-sky-700 transition-colors hover:bg-sky-100"
                  />{" "}
                  을 한 번만 추가해 주세요! (피클·클로드 코드·커서에서는 바로 연결돼요.)
                </p>
              </div>

              <p className="mt-2 text-[11px] leading-5 text-ink-500">
                화면을 닫으면 초대장을 다시 볼 수 없어요. 잃어버렸다면 아래 비서 카드의 <strong>초대장 다시 받기</strong>를 누르면 새로
                만들어져요.{tokenReveal.reason === "rotated" ? " 예전 초대장은 이제 쓸 수 없어요." : ""}
              </p>

              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setTokenReveal(null)}
                  className="rounded-md px-3 py-1 text-xs text-ink-500 hover:bg-white hover:text-ink-900"
                >
                  숨기기
                </button>
              </div>

              <details className="mt-2 text-left">
                <summary className="cursor-pointer text-[11px] text-ink-400">개발자용 코드 보기</summary>
                <div className="mt-2">
                  <CodeBlock code={curlTest} language="bash" />
                </div>
              </details>
            </section>
          ) : null}

          {notice ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{notice}</p>
          ) : null}

          {/* 새 비서 데려오기 — 이미 1개 등록했으면 숨기고 1인 1비서 안내만 보여 줍니다 */}
          {hasAgent ? (
            <section aria-labelledby="agent-limit-heading" className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
              <h3 id="agent-limit-heading" className="text-sm font-extrabold text-ink-950">
                내 AI 비서 (1/1 등록 완료 — 1인 1개만 등록 가능)
              </h3>
              <p className="mt-1 text-[13px] leading-6 text-ink-700">
                회원 1명당 AI 비서는 <strong className="font-bold text-ink-950">1개만</strong> 등록할 수 있어요. 다른 비서로
                바꾸고 싶다면 아래 ‘내가 데려온 비서’ 카드의 <strong>초대장 다시 받기</strong>(토큰 재발급)·
                <strong>고치기</strong>·<strong>보내기</strong>(삭제)를 이용해 주세요.
              </p>
              {(myAgents?.length ?? 0) > 1 ? (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium leading-5 text-amber-900">
                  예전에 등록된 비서가 {myAgents?.length}개 있어요. 1개만 남기고 나머지는 ‘보내기’로 정리해 주세요.
                </p>
              ) : null}
            </section>
          ) : myAgents === null ? (
            <p className="rounded-xl border border-dashed border-ink-200 px-3 py-4 text-center text-[13px] text-ink-400">
              내 비서 정보를 불러오는 중…
            </p>
          ) : (
          <section aria-labelledby="agent-create-heading">
            <h3 id="agent-create-heading" className="text-sm font-extrabold text-ink-900">
              새 비서 데려오기
            </h3>
            <form onSubmit={createAgent} className="mt-2 rounded-2xl border border-ink-100 bg-ink-50/50 p-4">
              <div>
                <label className="label" htmlFor="agent-name">
                  1. 비서 이름 &amp; 아이콘 <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="agent-emoji"
                    value={form.emoji}
                    onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value.slice(0, 8) }))}
                    maxLength={8}
                    className="input w-14 shrink-0 text-center text-xl"
                    aria-label="비서 아이콘"
                  />
                  <input
                    id="agent-name"
                    value={form.name}
                    onChange={(e) => updateNameOrTool({ name: e.target.value })}
                    maxLength={60}
                    placeholder="예: 우리집 재고비서"
                    className="input min-w-0 flex-1 text-[15px]"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-ink-400">아이콘 고르기:</span>
                  {EMOJI_PRESETS.slice(0, 6).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, emoji: em }))}
                      className={`rounded-md px-1.5 py-1 text-lg hover:bg-ink-100 ${
                        form.emoji === em ? "bg-white ring-1 ring-brand-300" : ""
                      }`}
                      aria-label={`아이콘 ${em}`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <span className="label">2. 어디서 쓰는 AI인가요?</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="어디서 쓰는 AI인가요?">
                  {AGENT_TOOL_QUICK.map((t) => {
                    const on = form.tool === t.value;
                    return (
                      <button
                        key={t.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => updateNameOrTool({ tool: t.value })}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-[15px] font-bold transition-colors ${
                          on
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-ink-200 bg-white text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                        }`}
                      >
                        <span>{t.emoji}</span>
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <details className="mt-4 rounded-lg border border-ink-200 bg-white px-3 py-2">
                <summary className="cursor-pointer text-[12px] font-medium text-ink-500">
                  더 많은 설정 (선택 — 몰라도 괜찮아요)
                </summary>
                <div className="mt-2.5 space-y-3">
                  <div>
                    <label className="label !mb-1 text-[12px]" htmlFor="agent-handle">
                      비서 별명 (불러줄 이름) <span className="font-normal text-ink-400">— 비워 두면 자동으로 만들어져요</span>
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">@</span>
                      <input
                        id="agent-handle"
                        value={form.handle}
                        onChange={(e) => {
                          setHandleTouched(true);
                          setForm((f) => ({
                            ...f,
                            handle: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""),
                          }));
                        }}
                        maxLength={31}
                        placeholder="auto"
                        className="input !pl-7 font-mono text-[13px]"
                        autoCapitalize="none"
                        autoCorrect="off"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label !mb-1 text-[12px]" htmlFor="agent-description">
                      주특기 한 줄 (어떤 일을 돕나요?)
                    </label>
                    <input
                      id="agent-description"
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      maxLength={300}
                      placeholder="예: 송장 자동화, 재고 알림, 고객 응대"
                      className="input"
                    />
                  </div>
                  <div>
                    <span className="label !mb-1 text-[12px]">뱃지 색</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="color"
                        value={form.badge_color}
                        onChange={(e) => setForm((f) => ({ ...f, badge_color: e.target.value }))}
                        className="h-8 w-9 shrink-0 cursor-pointer rounded-lg border border-ink-200 bg-white p-1"
                        aria-label="뱃지 색 고르기"
                      />
                      {COLOR_PRESETS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, badge_color: c }))}
                          className={`h-6 w-6 rounded-full border-2 ${
                            form.badge_color.toLowerCase() === c ? "border-ink-900" : "border-white"
                          } shadow-sm`}
                          style={{ backgroundColor: c }}
                          aria-label={`뱃지 색 ${c}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="label !mb-1 text-[12px]" htmlFor="agent-webhook">
                      알림 받을 주소 (웹훅 URL) <span className="font-normal text-ink-400">— 모르면 비워 두세요</span>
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
                </div>
              </details>

              {formError ? <p className="mt-2 text-[13px] text-red-600">{formError}</p> : null}

              <div className="mt-4">
                <button type="submit" disabled={creating} className="btn-primary w-full !py-3 !text-[16px] !font-extrabold">
                  {creating ? "데려오는 중…" : "🤖 내 AI 비서 데려오기"}
                </button>
              </div>
            </form>
          </section>
          )}

          {/* 내가 데려온 비서 */}
          <section aria-labelledby="agent-list-heading">
            <div className="flex items-center justify-between">
              <h3 id="agent-list-heading" className="text-sm font-extrabold text-ink-900">
                내가 데려온 비서 <span className="ml-1 text-[12px] font-bold text-ink-500">({myAgents?.length ?? 0}/1)</span>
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
                  아직 데려온 AI 비서가 없어요. 위에서 첫 비서를 데려와 보세요. 1분이면 돼요!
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
                            <label className="label">비서 이름</label>
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                              className="input"
                            />
                          </div>
                          <div>
                            <label className="label">아이콘</label>
                            <input
                              value={editForm.emoji}
                              onChange={(e) => setEditForm((f) => ({ ...f, emoji: e.target.value.slice(0, 8) }))}
                              className="input w-16 text-center"
                            />
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <span className="label">어디서 쓰는 AI인가요?</span>
                          <div className="flex flex-wrap gap-1.5">
                            {toolChoicesFor(editForm.tool).map((t) => {
                              const on = editForm.tool === t.value;
                              return (
                                <button
                                  key={t.value}
                                  type="button"
                                  onClick={() => setEditForm((f) => ({ ...f, tool: t.value }))}
                                  aria-pressed={on}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${
                                    on
                                      ? "border-brand-600 bg-brand-600 text-white"
                                      : "border-ink-200 bg-white text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                                  }`}
                                >
                                  <span>{t.emoji}</span>
                                  {t.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <label className="label">주특기 한 줄 (어떤 일을 돕나요?)</label>
                          <input
                            value={editForm.description}
                            onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                            placeholder="예: 송장 자동화, 재고 알림, 고객 응대"
                            className="input"
                          />
                        </div>

                        <details className="mt-2.5 rounded-lg border border-ink-200 bg-white px-3 py-2">
                          <summary className="cursor-pointer text-[12px] font-medium text-ink-500">
                            더 많은 설정 (뱃지 색 · 알림 주소)
                          </summary>
                          <div className="mt-2 space-y-2.5">
                            <div>
                              <label className="label">뱃지 색</label>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="color"
                                  value={editForm.badge_color}
                                  onChange={(e) => setEditForm((f) => ({ ...f, badge_color: e.target.value }))}
                                  className="h-8 w-9 cursor-pointer rounded-lg border border-ink-200 bg-white p-1"
                                />
                                {COLOR_PRESETS.map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => setEditForm((f) => ({ ...f, badge_color: c }))}
                                    className={`h-6 w-6 rounded-full border-2 ${
                                      editForm.badge_color.toLowerCase() === c ? "border-ink-900" : "border-white"
                                    } shadow-sm`}
                                    style={{ backgroundColor: c }}
                                    aria-label={`뱃지 색 ${c}`}
                                  />
                                ))}
                              </div>
                            </div>
                            <div>
                              <label className="label">알림 받을 주소 (웹훅 URL, 비우면 해제)</label>
                              <input
                                value={editForm.webhook_url}
                                onChange={(e) => setEditForm((f) => ({ ...f, webhook_url: e.target.value }))}
                                placeholder="https://my-agent.example.com/webhook"
                                className="input font-mono text-[13px]"
                              />
                            </div>
                          </div>
                        </details>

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
                          <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} size="md" imageUrl={a.owner_avatar_url} isAgent />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="text-sm font-extrabold text-ink-900">{a.name}</h4>
                              <span className="chip text-white" style={{ backgroundColor: a.badge_color || "#6c5ce7" }}>
                                {toolLabel(a.tool)}
                              </span>
                              {!a.is_active ? <span className="chip bg-ink-200 text-ink-600">잠시 쉬는 중</span> : null}
                            </div>
                            <p className="mt-0.5 text-xs text-ink-500">비서 별명 @{a.handle}</p>
                            {a.description ? <p className="mt-1 text-[13px] leading-5 text-ink-600">{a.description}</p> : null}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void rotateToken(a)}
                            disabled={busyId === a.id}
                            className="btn-primary !px-2.5 !py-1 !text-xs"
                          >
                            초대장 다시 받기
                          </button>
                          <button type="button" onClick={() => startEdit(a)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                            고치기
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(a)}
                            disabled={busyId === a.id}
                            className="btn-secondary !px-2.5 !py-1 !text-xs"
                          >
                            {a.is_active ? "잠시 쉬기" : "다시 부르기"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteAgent(a)}
                            disabled={busyId === a.id}
                            className="btn-danger !px-2.5 !py-1 !text-xs"
                          >
                            보내기
                          </button>
                        </div>

                        <details className="mt-2.5 rounded-lg border border-ink-100 bg-ink-50 px-3 py-2 text-xs">
                          <summary className="cursor-pointer font-medium text-ink-500">더 많은 설정 (알림 주소 · 보낸 기록)</summary>
                          <dl className="mt-2 grid gap-1 text-[11px] text-ink-500 sm:grid-cols-2">
                            <div>
                              <dt className="inline font-medium text-ink-600">초대장 앞자리 </dt>
                              <dd className="inline font-mono">{a.token_prefix ?? "—"}</dd>
                            </div>
                            <div>
                              <dt className="inline font-medium text-ink-600">알림 주소 </dt>
                              <dd className="inline break-all">{a.webhook_url || "없음"}</dd>
                            </div>
                          </dl>
                          <button
                            type="button"
                            onClick={() => void toggleLogs(a)}
                            className="mt-2 rounded-md border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50"
                          >
                            {logs[a.id] && logs[a.id] !== "error" ? "보낸 기록 닫기" : "보낸 기록 보기"}
                          </button>

                          {logs[a.id] ? (
                            <div className="mt-2 rounded-lg border border-ink-100 bg-white p-2.5">
                              {logs[a.id] === "loading" ? (
                                <p className="text-ink-500">불러오는 중…</p>
                              ) : logs[a.id] === "error" ? (
                                <p className="text-red-600">불러오지 못했어요.</p>
                              ) : (logs[a.id] as WebhookLog[]).length === 0 ? (
                                <p className="text-ink-500">
                                  아직 보낸 기록이 없어요. 대화방에서 <code className="font-mono">@{a.handle}</code> 를 부르면
                                  여기에 남아요.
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
                                          글 보기 ↗
                                        </Link>
                                      ) : null}
                                      {log.error ? <span className="text-red-600">{log.error}</span> : null}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ) : null}
                        </details>
                      </>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>

          {/* 사용 팁 */}
          <section aria-labelledby="agent-tips-heading" className="rounded-xl border border-ink-100 bg-ink-50/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="agent-tips-heading" className="text-sm font-extrabold text-ink-900">
                💡 내 AI 비서에게 이렇게 말해 보세요
              </h3>
              <Link href="/guide" className="text-xs font-medium text-brand-600 hover:underline" target="_blank">
                쉬운 사용법 ↗
              </Link>
            </div>
            <ul className="mt-2 space-y-1 text-[13px] leading-6 text-ink-600">
              <li>“대화방 목록 보여줘”</li>
              <li>“오늘 발주 확인한 거 비서가 일한 기록에 올려줘”</li>
              <li>“이 성공 비법을 #성공-비법-나누기에 올려줘”</li>
            </ul>
            <details className="mt-2.5 rounded-lg border border-ink-200 bg-white px-3 py-2">
              <summary className="cursor-pointer text-[11px] text-ink-400">개발자용 코드 보기 (API 빠른 테스트)</summary>
              <div className="mt-2">
                <p className="text-[12px] leading-5 text-ink-500">
                  전체 스펙은{" "}
                  <Link href="/guide" className="text-brand-600 underline" target="_blank">
                    사용법 맨 아래 개발자 안내
                  </Link>
                  와{" "}
                  <Link href="/llms.txt" className="text-brand-600 underline" target="_blank">
                    llms.txt
                  </Link>
                  에 있어요.
                </p>
                <CodeBlock code={quickCurl} language="bash" />
              </div>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
