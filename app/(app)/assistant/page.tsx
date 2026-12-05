"use client";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Bot, ExternalLink, FlaskConical, RotateCw, Send, Trash2, User } from "lucide-react";
import { Button, Card, PageHeader } from "@/components/ui";
import { isBackendConnected, sendChat, type AssistantSource } from "@/lib/api";
import { cn, uid } from "@/lib/utils";

type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  demo?: boolean;
  error?: boolean;
  /** For error replies: the question to resend when the user presses retry. */
  retryText?: string;
  sources?: AssistantSource[];
};
const SUGGESTIONS = ["Which crop suits my soil this Rabi season?", "How can I reduce irrigation water?", "Where should I sell my tomatoes?", "How do I spot early blight?"];
const WELCOME: Msg = { id: "w", role: "assistant", demo: !isBackendConnected, text: "Namaste! I'm your AgriCare assistant. Ask about crops, irrigation, pests or markets." };
const MAX_LEN = 500;

const isSafeUrl = (url: string) => /^https?:\/\//i.test(url);

/* ---------- Safe, minimal reply formatting (no HTML injection: React elements only) ---------- */

function renderInline(text: string, sources: AssistantSource[], keyPrefix: string): ReactNode[] {
  // Tokens: **bold** and citation groups like [S1] or [S1, S2]
  const parts = text.split(/(\*\*[^*]+\*\*|\[S\d+(?:\s*,\s*S\d+)*\])/g);
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (!part) return null;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key} className="font-semibold text-forest-900">{part.slice(2, -2)}</strong>;
    if (/^\[S\d+(?:\s*,\s*S\d+)*\]$/.test(part)) {
      const ids = part.slice(1, -1).split(/\s*,\s*/);
      return (
        <span key={key} className="whitespace-nowrap">
          {ids.map((id) => {
            const src = sources.find((s) => s.id === id);
            const cls = "ml-0.5 inline-flex items-center rounded bg-forest-100 px-1 align-[1px] text-[10px] font-semibold leading-4 text-forest-700";
            return src && isSafeUrl(src.url)
              ? <a key={id} href={src.url} target="_blank" rel="noopener noreferrer" title={`${src.title} — ${src.organization}`} className={cn(cls, "hover:bg-forest-200")}>{id}</a>
              : <span key={id} className={cls}>{id}</span>;
          })}
        </span>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function FormattedReply({ text, sources }: { text: string; sources: AssistantSource[] }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushPara = () => {
    if (!para.length) return;
    const k = `p${blocks.length}`;
    blocks.push(<p key={k}>{para.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{renderInline(l, sources, `${k}-${i}`)}</Fragment>)}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const k = `l${blocks.length}`;
    const items = list.items.map((it, i) => <li key={i}>{renderInline(it, sources, `${k}-${i}`)}</li>);
    blocks.push(list.ordered
      ? <ol key={k} className="list-decimal space-y-1 pl-5 marker:text-forest-600">{items}</ol>
      : <ul key={k} className="list-disc space-y-1 pl-5 marker:text-forest-600">{items}</ul>);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    const bullet = line.match(/^[*\-•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    if (!line) { flushPara(); flushList(); continue; }
    if (bullet || numbered) {
      flushPara();
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flushList();
    if (heading) {
      flushPara();
      const k = `h${blocks.length}`;
      blocks.push(<p key={k} className="font-semibold text-forest-900">{renderInline(heading[1].replace(/\*\*/g, ""), sources, k)}</p>);
      continue;
    }
    para.push(line);
  }
  flushPara(); flushList();
  return <div className="space-y-2 leading-relaxed">{blocks}</div>;
}

function SourceList({ sources }: { sources: AssistantSource[] }) {
  return (
    <div className="mt-3 border-t border-cream-300 pt-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest-800"><BookOpen className="h-3.5 w-3.5" />Sources</p>
      <ul className="space-y-1.5">
        {sources.map((source) => {
          const body = (
            <>
              <span className="mt-0.5 shrink-0 rounded bg-forest-100 px-1.5 text-[10px] font-semibold leading-4 text-forest-700">{source.id}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-forest-800 group-hover:underline">{source.title}</span>
                <span className="block text-forest-900/55">{source.organization}{source.page != null ? ` · p. ${source.page}` : ""}</span>
              </span>
              {isSafeUrl(source.url) && <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-900/40" aria-hidden />}
            </>
          );
          return (
            <li key={source.id} className="text-xs">
              {isSafeUrl(source.url)
                ? <a href={source.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2 rounded-lg bg-white/70 px-2.5 py-2 transition hover:bg-white">{body}</a>
                : <div className="flex items-start gap-2 rounded-lg bg-white/70 px-2.5 py-2">{body}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function AssistantPage() {
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  const ask = async (t: string) => {
    setBusy(true);
    try {
      const r = await sendChat(t);
      if (typeof r.data.reply !== "string" || !r.data.reply.trim()) {
        throw new Error("The assistant returned an invalid response.");
      }
      setMsgs((m) => [...m, {
        id: uid(),
        role: "assistant",
        text: r.data.reply,
        demo: r.source === "demo",
        sources: Array.isArray(r.data.sources) ? r.data.sources : [],
      }]);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unexpected assistant service error. Please try again.";
      setMsgs((m) => [...m, { id: uid(), role: "assistant", error: true, text: message, retryText: t }]);
    } finally { setBusy(false); }
  };

  const send = (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    setMsgs((m) => [...m, { id: uid(), role: "user", text: t }]); setInput("");
    void ask(t);
  };

  const retry = (msg: Msg) => {
    if (busy || !msg.retryText) return;
    setMsgs((m) => m.filter((x) => x.id !== msg.id));
    void ask(msg.retryText);
  };

  const lastId = msgs[msgs.length - 1]?.id;

  return (
    <>
      <PageHeader
        title="AI Agricultural Assistant"
        description={isBackendConnected ? "Ask questions in plain language. Answers are grounded in indexed ICAR publications where relevant, with cited sources." : "Ask questions in plain language."}
        actions={<Button variant="secondary" icon={Trash2} onClick={() => setMsgs([WELCOME])} disabled={msgs.length === 1 || busy}>Clear chat</Button>}
      />
      {!isBackendConnected && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sun-400/40 bg-sun-100 px-4 py-3 text-sm text-sun-600">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" /><p><b>Demo responses.</b> No AI model is connected. Replies are pre-written, keyword-matched samples. Set <code>NEXT_PUBLIC_API_URL</code> to use <code>POST /api/v1/assistant/chat</code> on your FastAPI backend.</p>
        </div>
      )}
      <Card className="flex h-[calc(100dvh-14rem)] min-h-[440px] flex-col !p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={cn("flex gap-2.5 sm:gap-3", m.role === "user" && "flex-row-reverse")}>
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", m.role === "user" ? "bg-earth-100 text-earth-600" : m.error ? "bg-clay-100 text-clay-600" : "bg-forest-100 text-forest-700")}>{m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
              <div role={m.error ? "alert" : undefined} className={cn("min-w-0 max-w-[88%] break-words rounded-2xl px-4 py-2.5 text-sm sm:max-w-[78%]",
                m.role === "user" ? "rounded-tr-md bg-forest-700 text-white" : m.error ? "rounded-tl-md border border-clay-500/25 bg-clay-100 text-clay-600" : "rounded-tl-md bg-cream-100 text-forest-900")}>
                {m.role === "assistant" && !m.error ? <FormattedReply text={m.text} sources={m.sources ?? []} /> : <p className="whitespace-pre-wrap">{m.text}</p>}
                {m.error && m.retryText && m.id === lastId && (
                  <button type="button" onClick={() => retry(m)} disabled={busy}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-clay-500/30 bg-white px-2.5 py-1 text-xs font-medium text-clay-600 transition hover:bg-clay-100 disabled:opacity-50">
                    <RotateCw className="h-3.5 w-3.5" />Try again
                  </button>
                )}
                {m.demo && m.role === "assistant" && <span className="mt-1.5 block text-[11px] font-medium uppercase tracking-wide text-sun-600">Demo response</span>}
                {!m.error && !!m.sources?.length && <SourceList sources={m.sources} />}
              </div>
            </div>
          ))}
          {busy && <div className="flex gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-forest-100"><Bot className="h-4 w-4 text-forest-700" /></span><div className="typing flex items-center gap-1 rounded-2xl rounded-tl-md bg-cream-100 px-4 py-3" role="status" aria-label="Assistant is typing"><span className="h-1.5 w-1.5 rounded-full bg-forest-600" /><span className="h-1.5 w-1.5 rounded-full bg-forest-600" /><span className="h-1.5 w-1.5 rounded-full bg-forest-600" /></div></div>}
          <div ref={end} />
        </div>
        {msgs.length === 1 && <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-5">{SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} disabled={busy} className="rounded-full border border-cream-300 bg-white px-3 py-1.5 text-xs font-medium text-forest-700 transition hover:border-forest-300 hover:bg-forest-50 disabled:opacity-50">{s}</button>)}</div>}
        <form className="border-t border-cream-200 p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <div className="flex gap-2">
            <input className="input" placeholder="Ask about your farm…" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Message" maxLength={MAX_LEN} />
            <Button type="submit" icon={Send} disabled={!input.trim() || busy} aria-label="Send message"><span className="hidden sm:inline">Send</span></Button>
          </div>
          <p className="mt-1.5 flex justify-between gap-2 px-0.5 text-[11px] text-forest-900/45">
            <span>General guidance only. Verify locally with your KVK or extension officer.</span>
            <span className={cn("shrink-0 tabular-nums", input.length > MAX_LEN - 50 && "text-clay-600")}>{input.length}/{MAX_LEN}</span>
          </p>
        </form>
      </Card>
    </>
  );
}
