import * as React from "react";
import "./ContentEditor.css";

export type PortfolioPage = {
  heading: string;
  sub: string;
  lines: string[];
  link?: string;
  links?: string[][];
};
export type PortfolioCategory = {
  label: string;
  code: string;
  color: string;
  pages: PortfolioPage[];
};
type Props = {
  categories: PortfolioCategory[];
  onChange: (categories: PortfolioCategory[]) => void;
  upload: (file: File) => Promise<string>;
};

function safeLink(value: string) {
  if (!value || /[\s\\\x00-\x1f]/.test(value)) return false;
  if (value.startsWith("/media/"))
    return (
      new URL(value, "https://local.test").pathname.startsWith("/media/") &&
      value.length > 7
    );
  try {
    const u = new URL(value);
    return u.protocol === "https:" && value.startsWith("https://")
      ? !!u.hostname
      : ["mailto:", "tel:"].includes(u.protocol) && !!u.pathname;
  } catch {
    return false;
  }
}

// An unfinished URL or empty required field stays local until it's valid.
function Field({
  title,
  value,
  commit,
  max = 80,
  validate,
  placeholder,
  multi = false,
}: {
  title: string;
  value: string;
  commit: (v: string) => void;
  max?: number;
  validate?: (v: string) => string;
  placeholder?: string;
  multi?: boolean;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const error = draft === null ? "" : validate?.(draft) || "";
  function update(v: string) {
    if (validate?.(v)) {
      setDraft(v);
      return;
    }
    setDraft(null);
    commit(v);
  }
  const props = {
    value: draft ?? value,
    maxLength: max,
    placeholder,
    "aria-invalid": !!error,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      update(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (draft !== null && e.key === "Escape") {
        e.stopPropagation();
        setDraft(null);
      }
    },
  };
  return (
    <label>
      {title}
      {multi ? (
        <textarea rows={4} {...props} />
      ) : (
        <input type="text" {...props} />
      )}
      {error && <small className="ce-error">{error} · Not saved</small>}
    </label>
  );
}
const required = (v: string) => (v.trim() ? "" : "Required");

export default function ContentEditor({ categories, onChange, upload }: Props) {
  const [channel, setChannel] = React.useState(0),
    [index, setIndex] = React.useState(0);
  const [removing, setRemoving] = React.useState(false),
    [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(""),
    [newTitle, setTitle] = React.useState(""),
    [url, setUrl] = React.useState("");
  const input = React.useRef<HTMLInputElement>(null);
  const current = React.useRef(categories);
  current.current = categories;
  React.useEffect(() => {
    current.current = categories;
    return () => {
      current.current = [];
    };
  }, [categories]);
  if (categories.length !== 8 || categories.some((c) => !c.pages?.length))
    return (
      <p role="alert">Expected eight channels with at least one page each.</p>
    );
  const cat = categories[channel],
    pages = cat.pages,
    n = Math.min(index, pages.length - 1),
    page = pages[n];
  const links = page.links ?? (page.link ? [["View project", page.link]] : []);
  function patch(values: Partial<PortfolioCategory>) {
    onChange(
      categories.map((c, i) => (i === channel ? { ...c, ...values } : c)),
    );
  }
  function edit(values: Partial<PortfolioPage>) {
    patch({ pages: pages.map((p, i) => (i === n ? { ...p, ...values } : p)) });
  }
  function changePage(i: number) {
    setIndex(i);
    setRemoving(false);
    setError("");
    setTitle("");
    setUrl("");
  }
  function replace(next: PortfolioPage[], i: number) {
    patch({ pages: next });
    changePage(i);
  }
  function move(dir: number) {
    const next = pages.slice();
    next.splice(n + dir, 0, ...next.splice(n, 1));
    replace(next, n + dir);
  }
  function setLinks(list: string[][]) {
    const next = { ...page };
    delete next.link;
    if (list.length) next.links = list;
    else delete next.links;
    patch({ pages: pages.map((p, i) => (i === n ? next : p)) });
  }
  function editLink(i: number, key: number, value: string) {
    setLinks(
      links.map((pair, k) =>
        k === i ? pair.map((s, j) => (j === key ? value : s)) : pair,
      ),
    );
  }
  async function attach(file: File) {
    if (
      !["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(
        file.type,
      ) ||
      !file.size ||
      file.size > 3 * 1024 * 1024
    )
      return setError("Choose a PNG, JPEG, WebP or PDF up to 3 MB.");
    setBusy(true);
    setError("");
    try {
      const href = await upload(file);
      if (!safeLink(href)) throw new Error("Unsupported attachment URL");
      if (JSON.stringify(current.current) !== JSON.stringify(categories))
        throw new Error(
          "Content changed during upload. Attach the file again.",
        );
      setLinks([...links, [file.name.slice(0, 80), href]]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ce-root">
      <fieldset disabled={busy}>
        <label>
          Channel
          <select
            value={channel}
            onChange={(e) => {
              setChannel(+e.target.value);
              changePage(0);
            }}
          >
            {categories.map((c, i) => (
              <option key={i} value={i}>
                {String(i + 1).padStart(2, "0")}　{c.label}
              </option>
            ))}
          </select>
        </label>
        <div key={channel} className="ce-row ce-channel">
          <Field
            title="Label"
            value={cat.label}
            max={32}
            validate={required}
            commit={(label) => patch({ label })}
          />
          <Field
            title="Code"
            value={cat.code}
            max={12}
            validate={required}
            commit={(code) => patch({ code })}
          />
          <label>
            Color
            <input
              type="color"
              value={cat.color}
              title={cat.color}
              onChange={(e) => patch({ color: e.target.value })}
            />
          </label>
        </div>
        <div className="ce-divider">
          <b>Pages · {pages.length}</b>
          <button
            type="button"
            onClick={() =>
              replace(
                [...pages, { heading: "New page", sub: "", lines: [""] }],
                pages.length,
              )
            }
          >
            + Page
          </button>
        </div>
        <div className="ce-row">
          <select
            aria-label="Page"
            value={n}
            onChange={(e) => changePage(+e.target.value)}
          >
            {pages.map((p, i) => (
              <option key={i} value={i}>
                {i + 1}. {p.heading}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Move page up"
            title="Move page up"
            disabled={!n}
            onClick={() => move(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Move page down"
            title="Move page down"
            disabled={n === pages.length - 1}
            onClick={() => move(1)}
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="Remove page"
            title="Remove page"
            disabled={pages.length === 1}
            onClick={() => setRemoving(!removing)}
          >
            ×
          </button>
        </div>
        {removing && (
          <div className="ce-row">
            <span>Remove page {n + 1}?</span>
            <button type="button" onClick={() => setRemoving(false)}>
              Cancel
            </button>
            <button
              className="ce-danger"
              type="button"
              onClick={() =>
                replace(
                  pages.filter((_, i) => i !== n),
                  Math.min(n, pages.length - 2),
                )
              }
            >
              Remove
            </button>
          </div>
        )}
        <div className="ce-fields" key={[channel, n, pages.length].join(".")}>
          <Field
            title="Heading"
            value={page.heading}
            validate={required}
            commit={(heading) => edit({ heading })}
          />
          <Field
            title="Subtitle"
            value={page.sub}
            commit={(sub) => edit({ sub })}
          />
          <Field
            title="Description · 4 display lines"
            multi
            max={484}
            value={page.lines.join("\n")}
            validate={(v) =>
              v.split("\n").length > 4
                ? "Use up to four lines"
                : v.split("\n").some((l) => l.length > 120)
                  ? "Limit each line to 120 characters"
                  : ""
            }
            commit={(v) => edit({ lines: v.split("\n") })}
          />
          <div className="ce-divider">
            <b>Links & files</b>
            <button type="button" onClick={() => input.current?.click()}>
              {busy ? "Uploading…" : "+ Attach file"}
            </button>
            <input
              ref={input}
              hidden
              aria-label="Upload attachment"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void attach(f);
              }}
            />
          </div>
          <small>PNG, JPEG, WebP or PDF · Up to 3 MB each</small>
          {error && (
            <small role="alert" className="ce-error">
              {error}
            </small>
          )}
          {links.map(([title, href], i) => (
            <div className="ce-link" key={i + "-" + links.length}>
              <div className="ce-row">
                <Field
                  title="Link text"
                  value={title}
                  validate={required}
                  commit={(v) => editLink(i, 0, v)}
                />
                <button
                  type="button"
                  title="Remove link"
                  aria-label={"Remove " + title}
                  onClick={() => setLinks(links.filter((_, k) => k !== i))}
                >
                  ×
                </button>
              </div>
              <Field
                title="URL"
                value={href}
                max={2048}
                validate={(v) => (safeLink(v) ? "" : "Enter a valid URL")}
                commit={(v) => editLink(i, 1, v)}
              />
            </div>
          ))}
          <label>
            New link
            <input
              value={newTitle}
              placeholder="Link text"
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div className="ce-row">
            <input
              aria-label="New link URL"
              value={url}
              placeholder="https://"
              maxLength={2048}
              onChange={(e) => setUrl(e.target.value.trim())}
            />
            <button
              className="ce-primary"
              type="button"
              disabled={!safeLink(url) || !newTitle.trim()}
              onClick={() => {
                setLinks([...links, [newTitle.trim(), url]]);
                setTitle("");
                setUrl("");
              }}
            >
              Add
            </button>
          </div>
          {url && !safeLink(url) && (
            <small className="ce-error">Enter a valid URL.</small>
          )}
        </div>
      </fieldset>
    </div>
  );
}
