import { Check, Copy, Instagram } from "lucide-react";
import { useState } from "react";
import { INSTAGRAM_URL } from "@/lib/collections";

export function RequestMessage({ message }: { message: string }) {
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(message);
      setManual(false);
    } catch {
      setManual(true);
    }
  }
  return (
    <div className="request-message">
      <p>
        Copy your request and paste it into a message to <strong>@inventivequeen</strong> on
        Instagram.
      </p>
      {manual && (
        <textarea
          rows={4}
          className="w-full"
          aria-label="Select and copy this request"
          readOnly
          onFocus={(e) => e.currentTarget.select()}
          value={message}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="pill frost" onClick={copy}>
          {copied === message ? (
            <>
              <Check />
              Copied
            </>
          ) : (
            <>
              <Copy />
              Copy request
            </>
          )}
        </button>
        <a className="pill violet" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
          <Instagram />
          Instagram
        </a>
      </div>
    </div>
  );
}
