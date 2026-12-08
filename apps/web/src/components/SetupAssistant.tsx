import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send, Copy, Check, ExternalLink, ShieldCheck, RotateCcw } from 'lucide-react';
import {
  findAnswer,
  isGreeting,
  defaultSuggestions,
  GREETING_REPLY,
  OUT_OF_SCOPE_REPLY,
  type KnowledgeAnswer,
} from '../lib/assistant/knowledge';

type ChatMessage =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; text: string }
  | { id: number; role: 'assistant'; answer: KnowledgeAnswer };

let messageId = 0;
const nextId = () => ++messageId;

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        // Capacitor WebView fallback
        const el = document.createElement('textarea');
        el.value = value;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-brand-accent-soft transition-colors"
      aria-label="Copy snippet"
    >
      {copied ? <Check size={12} className="text-status-success" /> : <Copy size={12} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function AnswerBlock({ answer }: { answer: KnowledgeAnswer }) {
  return (
    <div className="space-y-3">
      <h4 className="text-text-primary font-semibold text-sm">{answer.title}</h4>
      <p className="text-text-secondary text-xs leading-relaxed">{answer.summary}</p>

      {answer.steps && (
        <ol className="space-y-2">
          {answer.steps.map((step, index) => (
            <li key={index} className="flex gap-2 text-xs text-text-secondary leading-relaxed">
              <span className="shrink-0 w-5 h-5 rounded-md bg-brand-accent/15 text-brand-accent-soft text-[11px] font-bold flex items-center justify-center">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}

      {answer.code && (
        <div className="rounded-xl border border-border-subtle bg-bg-primary/70 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle">
            <span className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">
              {answer.code.label ?? answer.code.language}
            </span>
            <CopyButton value={answer.code.content} />
          </div>
          <pre className="p-3 text-[11px] leading-relaxed text-text-secondary overflow-x-auto whitespace-pre-wrap break-words font-mono">
            {answer.code.content}
          </pre>
        </div>
      )}

      {answer.links && answer.links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {answer.links.map(link => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-accent-soft hover:underline"
            >
              {link.label} <ExternalLink size={11} />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

const WELCOME: ChatMessage = {
  id: nextId(),
  role: 'assistant',
  text: "I'm the CLIPVERSE Setup Assistant. I can walk you through creating the Supabase database, connecting the app, deploying the worker, or fixing a failed APK build.",
};

export function SetupAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  // Escape closes the panel, matching the aria-modal dialog semantics.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  function ask(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question) return;

    const reply: ChatMessage[] = [{ id: nextId(), role: 'user', text: question }];

    if (isGreeting(question)) {
      reply.push({ id: nextId(), role: 'assistant', text: GREETING_REPLY });
      setMessages(prev => [...prev, ...reply]);
      setInput('');
      return;
    }

    const { answer } = findAnswer(question);
    if (answer) {
      reply.push({ id: nextId(), role: 'assistant', answer });
    } else {
      reply.push({ id: nextId(), role: 'assistant', text: OUT_OF_SCOPE_REPLY });
    }

    setMessages(prev => [...prev, ...reply]);
    setInput('');
  }

  const lastMessage = messages[messages.length - 1];
  const showSuggestions = Boolean(lastMessage && lastMessage.role === 'assistant' && !('answer' in lastMessage && lastMessage.answer));
  const suggestions = defaultSuggestions();

  return (
    <>
      {/* Launcher */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-gradient-brand text-white shadow-glow px-4 py-3 text-sm font-semibold transition-transform active:scale-95 ${
          isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Open CLIPVERSE setup assistant"
      >
        <MessageCircle size={18} />
        <span className="hidden xs:inline sm:inline">Setup help</span>
      </button>

      {/* Panel */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-40 md:hidden"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div
            className="fixed z-50 inset-x-0 bottom-0 h-[78vh] md:inset-auto md:right-6 md:bottom-6 md:w-[420px] md:h-[600px]
                       bg-bg-secondary border-t md:border border-border-default md:rounded-2xl shadow-card
                       flex flex-col overflow-hidden rounded-t-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="CLIPVERSE setup assistant"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-border-default bg-bg-card">
              <div className="flex items-start gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-gradient-brand flex items-center justify-center shrink-0">
                  <MessageCircle size={15} className="text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-text-primary font-semibold text-sm leading-tight">Setup Assistant</p>
                  <p className="text-text-muted text-[11px] flex items-center gap-1 mt-0.5">
                    <ShieldCheck size={11} className="text-status-success shrink-0" />
                    CLIPVERSE setup &amp; troubleshooting only
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMessages([WELCOME])}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover"
                  aria-label="Restart conversation"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover"
                  aria-label="Close assistant"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
              {messages.map(message => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={
                      message.role === 'user'
                        ? 'max-w-[85%] rounded-2xl rounded-br-md bg-brand-accent/20 border border-brand-accent/25 px-3 py-2 text-xs text-text-primary leading-relaxed'
                        : 'max-w-[92%] rounded-2xl rounded-bl-md bg-bg-card border border-border-default px-3 py-3'
                    }
                  >
                    {'answer' in message ? (
                      <AnswerBlock answer={message.answer} />
                    ) : (
                      <p className={`text-xs leading-relaxed ${message.role === 'user' ? 'text-text-primary' : 'text-text-secondary'}`}>
                        {message.text}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {showSuggestions && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] text-text-muted px-1">Try one of these:</p>
                  {suggestions.map(topic => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => ask(topic.title)}
                      className="w-full text-left text-xs text-brand-accent-soft bg-brand-accent/10 hover:bg-brand-accent/15 border border-brand-accent/20 rounded-xl px-3 py-2 transition-colors"
                    >
                      {topic.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={event => {
                event.preventDefault();
                ask(input);
              }}
              className="border-t border-border-default bg-bg-card px-3 py-2.5"
              style={{ paddingBottom: 'calc(0.625rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  placeholder="Ask about setup or troubleshooting…"
                  className="input-field py-2.5 text-sm"
                  aria-label="Ask a setup question"
                  autoCapitalize="none"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="p-2.5 rounded-xl bg-brand-accent text-[#0A0B05] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  aria-label="Send question"
                >
                  <Send size={16} />
                </button>
              </div>
              <p className="text-text-muted text-[10px] mt-1.5 leading-relaxed">
                Fixed knowledge base — no general chat, no credentials.
              </p>
            </form>
          </div>
        </>
      )}
    </>
  );
}
