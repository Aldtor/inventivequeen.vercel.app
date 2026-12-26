import { useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Copy, Instagram } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { collections, INSTAGRAM_URL, type DesignExample } from "@/lib/collections";
import { Queenie, StitchIcon } from "./Atelier";

const yarn = [
  ["Lilac", "#b698e0"],
  ["Rose", "#ed96ac"],
  ["Honey", "#f4c860"],
  ["Sage", "#93bba4"],
  ["Sky", "#80b7e5"],
  ["Cream", "#ffebcc"],
  ["Cherry", "#b53d60"],
  ["Cocoa", "#885b50"],
] as const;
const occasions = ["Birthday", "Anniversary", "Graduation", "Wedding", "Just because"];

export function GuideSteps({
  close,
  example,
  category,
  limit,
}: {
  close: () => void;
  example: DesignExample | undefined;
  category?: string | undefined;
  limit?: number | undefined;
}) {
  const [choice, setChoice] = useState(
    collections.find((c) => c.type === (example?.type ?? category)),
  );
  const [details, setDetails] = useState(
    example ? "I like the “" + example.name + "” design." : "",
  );
  const [shades, setShades] = useState<string[]>([]);
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState(limit ? String(limit) : "");
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  function changeDesign(next: typeof choice) {
    setChoice(next);
    if (choice && details === "I like the “" + example?.name + "” design.") setDetails("");
    setManual("");
    setCopied("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest(".guide-dialog")?.scrollTo({ top: 0, behavior: "instant" });
    });
  }

  const message = choice
    ? [
        "Hi Inventive Queen! I’d like to request " + choice.prompt + ".",
        occasion && "Occasion — " + occasion,
        shades.length && "Preferred colours — " + shades.join(", "),
        Number(budget) > 0 && "Budget — up to ₹" + Number(budget).toLocaleString("en-IN"),
        details.trim(),
        "Could you confirm the colours, price and timing?",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const done = Boolean(message && copied === message);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(message);
      setManual("");
    } catch {
      setCopied("");
      setManual(message);
    }
  }
  return (
    <>
      <header className="guide-intro">
        <Queenie pose={done ? "gift" : choice ? "make" : "wave"} />
        <div>
          <DialogTitle ref={heading} tabIndex={-1} className="outline-none">
            {done ? "Request copied!" : choice ? "Make it yours" : "Queenie’s gift studio"}
          </DialogTitle>
          <DialogDescription aria-live="polite">
            {done
              ? "Paste it into a message to the maker."
              : choice
                ? "Pick the details you’d like to share."
                : "Choose a starting point for your custom piece."}
          </DialogDescription>
        </div>
      </header>
      {!choice ? (
        <>
          <div className="guide-grid">
            {collections.map((c) => (
              <button key={c.type} onClick={() => changeDesign(c)}>
                <img src={c.image} alt="" />
                {c.title}
              </button>
            ))}
          </div>
          <Link to="/how-to-order" onClick={close} className="text-sm underline">
            How online ordering works
          </Link>
        </>
      ) : (
        <div className="guide-details gift-design">
          <button className="gift-choice" type="button" onClick={() => changeDesign(undefined)}>
            <ArrowLeft size={17} />
            <img src={(example?.type === choice.type && example.image) || choice.image} alt="" />
            <strong>{choice.title}</strong>
            <span>Change</span>
          </button>
          <YarnSamples shades={shades} setShades={setShades} />
          <div className="gift-options">
            <label>
              Occasion
              <select value={occasion} onChange={(e) => setOccasion(e.target.value)}>
                <option value="">Any occasion</option>
                {occasions.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
            <label>
              Budget (₹)
              <input
                type="text"
                inputMode="numeric"
                placeholder="Optional"
                value={budget}
                onChange={(e) => setBudget(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </label>
          </div>
          <label>
            Your idea
            <textarea
              aria-label="Custom design details"
              placeholder={choice.tip}
              maxLength={700}
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </label>
          <details className="gift-preview">
            <summary>
              <StitchIcon name="bow" size={24} /> Preview request
            </summary>
            <p>{message}</p>
          </details>
          {manual === message && (
            <textarea
              readOnly
              rows={5}
              aria-label="Select and copy this request"
              onFocus={(e) => e.target.select()}
              value={message}
            />
          )}
          <div className="gift-send">
            <p role="status">
              {done
                ? "Attach your reference photo when you send the request."
                : manual === message
                  ? "Select and copy the message above, then paste it into Instagram."
                  : "Copy and send to @inventivequeen on Instagram for a quote. No order is placed here."}
            </p>
            <div>
              <button className="pill frost" type="button" onClick={copy}>
                {done ? <Check /> : <Copy />}
                {done ? "Copied" : "Copy request"}
              </button>
              <a className="pill violet" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
                <Instagram /> Instagram
              </a>
            </div>
          </div>
          <Link
            to={choice.to}
            search={choice.to === "/characters" ? { type: choice.type } : {}}
            onClick={close}
            className="inline-flex items-center gap-2 font-semibold"
          >
            Browse {choice.title.toLowerCase()} <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </>
  );
}

export function YarnSamples({
  shades,
  setShades,
}: {
  shades: string[];
  setShades: (value: string[]) => void;
}) {
  return (
    <fieldset className="studio-colours">
      <legend>
        Yarn colours <span>Choose up to three</span>
      </legend>
      <div className="yarn-samples">
        {yarn.map(([name, colour]) => {
          const selected = shades.includes(name);
          return (
            <button
              type="button"
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={selected}
              disabled={!selected && shades.length >= 3}
              style={{ "--yarn": colour } as CSSProperties}
              onClick={() =>
                setShades(selected ? shades.filter((s) => s !== name) : [...shades, name])
              }
            >
              <span>{selected && <Check size={16} strokeWidth={3} />}</span>
            </button>
          );
        })}
      </div>
      <p role="status">
        {shades.length ? shades.join(" + ") : "The maker will confirm available shades."}
      </p>
    </fieldset>
  );
}
