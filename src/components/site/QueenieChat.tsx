import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, RotateCcw, Send, MessageCircleMore } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useProducts } from "@/lib/cms-products";
import { getProductPricing } from "@/lib/product-display";
import type { Reply } from "@/lib/queenie";
import { Queenie, StitchIcon } from "./Atelier";
import { GuideSteps } from "./GiftStudio";

const OpenChat = createContext<(button: HTMLButtonElement) => void>(() => {});
type Turn = { question: string; reply: Reply; label: string; key: number };

export function AskQueenie(props: ComponentProps<"button">) {
  const open = useContext(OpenChat);
  return (
    <button
      {...props}
      type="button"
      aria-haspopup="dialog"
      onClick={(e) => open(e.currentTarget)}
    />
  );
}

export function ChatLauncher() {
  return (
    <AskQueenie className="queen-launch" aria-label="Chat with Queenie">
      <Queenie pose="wave" />
      <span>Ask Queenie</span>
      <MessageCircleMore size={17} aria-hidden="true" />
    </AskQueenie>
  );
}

export function QueenieHost({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<Reply | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const token = useRef(0);
  const opener = useRef<HTMLButtonElement | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const path = useLocation({ select: (l) => l.pathname });
  const { products, loading, error, refreshProducts } = useProducts();
  const viewed = products.find((p) => path === "/product/" + encodeURIComponent(p.id));
  const recent = turns.at(-1)?.reply;
  const lastResults = turns
    .slice()
    .reverse()
    .find((t) => t.reply.picks?.length)?.reply;
  const lastPick = lastResults?.picks?.length === 1 ? lastResults.picks[0] : undefined;
  const inspiration = guide?.designId
    ? products.find((p) => p.isActive && p.id === guide.designId)
    : undefined;
  const prompts =
    recent?.next ||
    (viewed
      ? ["Tell me about this design", "Care instructions", "Delivery time"]
      : ["Show designs", "Gifts under ₹1,000", "Custom order", "Delivery time"]);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    if (!open || guide) return;
    const frame = requestAnimationFrame(() => {
      const list = log.current;
      if (!list) return;
      const latest = list.querySelectorAll<HTMLElement>(".queen-exchange").item(turns.length - 1);
      list.scrollTop = busy
        ? list.scrollHeight
        : latest
          ? Math.min(
              list.scrollHeight,
              latest.getBoundingClientRect().top -
                list.getBoundingClientRect().top +
                list.scrollTop -
                10,
            )
          : 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, guide, turns, busy]);

  function clear() {
    token.current++;
    setBusy(false);
    setTurns([]);
    setDraft("");
    input.current?.focus();
  }
  async function send(value: string) {
    const question = value.trim().slice(0, 300);
    if (!question || busy) return;
    const key = ++token.current;
    setDraft("");
    setBusy(true);
    try {
      const [{ answer, sensitive, pages }] = await Promise.all([
        import("@/lib/queenie"),
        new Promise((resolve) => setTimeout(resolve, 260)),
      ]);
      if (token.current !== key) return;
      const reply = answer(question, {
        products,
        focus: viewed?.id ?? lastPick,
        previous: lastResults?.picks,
        more: lastResults?.more,
        limit: recent?.requestLimit,
        unavailable: !!error || (loading && !products.length),
      });
      const turn = {
        key,
        question: sensitive(question) ? "Private details hidden" : question,
        reply,
        label: pages[reply.source],
      };
      setTurns((old) => [...old.slice(-23), turn]);
    } catch {
      if (token.current === key)
        setTurns((old) => [
          ...old.slice(-23),
          {
            key,
            question: "Shop question",
            reply: {
              text: "I couldn’t open my shop guide. Please try again or contact the maker.",
              source: "/contact",
            },
            label: "Contact the maker",
          },
        ]);
    } finally {
      if (token.current === key) setBusy(false);
    }
  }

  return (
    <OpenChat.Provider
      value={(button) => {
        opener.current = button;
        setGuide(null);
        setOpen(true);
      }}
    >
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={guide ? "shop-dialog guide-dialog" : "shop-dialog queen-panel"}
          onEscapeKeyDown={(e) => {
            if (guide) {
              e.preventDefault();
              setGuide(null);
            }
          }}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (window.matchMedia("(pointer:fine)").matches) input.current?.focus();
            else log.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener.current?.focus({ preventScroll: true });
          }}
        >
          {guide ? (
            <>
              <button
                type="button"
                className="flex w-fit items-center gap-2 min-h-11 font-bold"
                onClick={() => setGuide(null)}
              >
                <ArrowLeft size={16} />
                Back to chat
              </button>
              <GuideSteps
                close={() => setOpen(false)}
                limit={guide.requestLimit}
                category={guide.category}
                example={
                  inspiration && inspiration.type !== "misc"
                    ? {
                        name: inspiration.name,
                        type: inspiration.type,
                        image: inspiration.images[0] ?? "",
                      }
                    : undefined
                }
              />
            </>
          ) : (
            <>
              <header>
                <Queenie pose={busy ? "make" : recent?.picks ? "gift" : "wave"} />
                <div>
                  <DialogTitle>Queenie</DialogTitle>
                  <DialogDescription>Inventive Queen · Shop assistant</DialogDescription>
                </div>
                {!!(turns.length || busy) && (
                  <button
                    className="queen-reset"
                    type="button"
                    aria-label="Clear chat"
                    title="Clear chat"
                    onClick={clear}
                  >
                    <RotateCcw size={17} />
                  </button>
                )}
              </header>
              <div
                ref={log}
                tabIndex={-1}
                role="log"
                aria-label="Conversation with Queenie"
                aria-live="polite"
                className="queen-log"
              >
                <div className="queen-note">
                  <p>
                    Hi, I’m Queenie!{" "}
                    {viewed
                      ? "Ask me about " + viewed.name + ", delivery or custom options."
                      : "Looking for a handmade gift? Tell me a design or budget, or ask me how the shop works."}
                  </p>
                </div>
                {turns.map(({ key, question, reply, label }) => (
                  <div key={key} className="queen-exchange">
                    <p className="queen-question">{question}</p>
                    <div className="queen-note">
                      <p>{reply.text}</p>
                      {reply.picks?.map((id) => {
                        const item = products.find((p) => p.id === id && p.isActive);
                        return item ? (
                          <Link
                            key={id}
                            className="queen-piece"
                            to="/product/$productId"
                            params={{ productId: id }}
                            onClick={() => setOpen(false)}
                          >
                            {item.images[0] && (
                              <img src={item.images[0]} width="50" height="50" alt="" />
                            )}
                            <span>
                              {item.name}
                              <strong>{getProductPricing(item).sellingPrice}</strong>
                            </span>
                            <ArrowRight size={17} />
                          </Link>
                        ) : null;
                      })}
                      <div className="queen-references">
                        {reply.custom && (
                          <button type="button" onClick={() => setGuide(reply)}>
                            <StitchIcon name="yarn" />
                            {reply.designId ? "Personalise this design" : "Start a request"}
                          </button>
                        )}
                        {reply.retry && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void refreshProducts()}
                          >
                            {loading ? "Refreshing…" : "Refresh designs"}
                          </button>
                        )}
                        {!reply.picks && (
                          <Link to={reply.source} onClick={() => setOpen(false)}>
                            {label}
                            <ArrowRight size={14} />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="queen-thinking" role="status">
                    <span className="sr-only">Queenie is checking the shop</span>
                    <i />
                    <i />
                    <i />
                  </div>
                )}
                {!turns.length && !busy && (
                  <div className="queen-prompts">
                    {prompts.map((prompt, i) => (
                      <button key={prompt} type="button" onClick={() => void send(prompt)}>
                        <StitchIcon
                          size={27}
                          name={
                            (viewed
                              ? (["doll", "yarn", "parcel"] as const)
                              : (["all", "heart", "yarn", "parcel"] as const))[i] ?? "help"
                          }
                        />
                        {prompt}
                        <ArrowRight size={16} />
                      </button>
                    ))}
                    <button
                      type="button"
                      className="open-studio"
                      onClick={() => setGuide({ text: "", source: "/", designId: viewed?.id })}
                    >
                      <StitchIcon name="bow" size={27} />
                      {viewed ? "Personalise this design" : "Open gift studio"}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
                {!!turns.length && !busy && (
                  <div className="queen-next">
                    {prompts.map((prompt) => (
                      <button type="button" key={prompt} onClick={() => void send(prompt)}>
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <footer>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(draft);
                  }}
                >
                  <input
                    ref={input}
                    type="text"
                    aria-label="Ask Queenie about the shop"
                    placeholder="Ask about the shop…"
                    autoComplete="off"
                    maxLength={300}
                    enterKeyHint="send"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <button aria-label="Send question" disabled={!draft.trim() || busy} type="submit">
                    <Send size={18} />
                  </button>
                </form>
                <small>Shop information only · Keep personal details private</small>
              </footer>
            </>
          )}
        </DialogContent>
      </Dialog>
    </OpenChat.Provider>
  );
}
