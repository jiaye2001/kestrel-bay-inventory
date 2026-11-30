"use client";
// "Find an item": type a code or a name, pick it, and go to its page.
// Every frozen item is reachable this way, not only the ones on today's lists
// (the transcript: "click into any item and see why").
import { useRouter } from "next/navigation";
import { useState } from "react";

export type SearchItem = { code: string; name: string };

export default function ItemSearch({ items }: { items: SearchItem[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState(false);

  // An exact code, or the first item whose code or name contains what was typed.
  const find = (q: string) => {
    const s = q.trim().toUpperCase();
    if (!s) return undefined;
    const code = s.split(" · ")[0];
    return items.find((i) => i.code === code) ?? items.find((i) => i.code.includes(s) || i.name.toUpperCase().includes(s));
  };
  const go = (q: string) => {
    const hit = find(q);
    if (hit) router.push(`/item/${encodeURIComponent(hit.code)}`);
    else setError(true);
  };

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(text);
      }}
      className="relative w-full sm:w-[26rem]"
    >
      <label htmlFor="item-search" className="sr-only">
        Find an item
      </label>
      <input
        id="item-search"
        list="item-search-list"
        value={text}
        placeholder="Find an item, e.g. 16/20 or salmon"
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          setError(false);
          // Picking a suggestion fills in "CODE · NAME": go straight there.
          if (v.includes(" · ") && items.some((i) => `${i.code} · ${i.name}` === v)) go(v);
        }}
        className="w-full rounded-md bg-white px-3 py-1.5 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-navy-100"
      />
      <datalist id="item-search-list">
        {items.map((i) => (
          <option key={i.code} value={`${i.code} · ${i.name}`} />
        ))}
      </datalist>
      {error && <p className="absolute mt-1 text-sm text-red-200">No item matches &ldquo;{text}&rdquo;.</p>}
    </form>
  );
}
