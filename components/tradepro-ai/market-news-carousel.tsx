"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Newspaper } from "lucide-react";

import type { AiNewsSource } from "@/services/tradepro-ai.service";

type MarketNewsCarouselProps = {
  sources: AiNewsSource[];
};

type SafeNewsSource = AiNewsSource & {
  safeUrl: string;
  safeImageUrl: string | null;
  sourceKey: string;
};

function getSafeHttpUrl(value?: string | null): string | null {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function normalizeDeduplicationValue(value?: string | null): string {
  return value?.trim().replace(/\s+/g, " ").toLocaleLowerCase() ?? "";
}

function prepareSources(sources: AiNewsSource[]): SafeNewsSource[] {
  const seen = new Set<string>();
  const safeSources: SafeNewsSource[] = [];

  sources.forEach((source) => {
    const title = source.title.trim();
    const safeUrl = getSafeHttpUrl(source.url);
    const deduplicationKey = `${normalizeDeduplicationValue(title)}::${normalizeDeduplicationValue(source.publisher)}`;

    if (!title || !safeUrl || seen.has(deduplicationKey)) return;
    seen.add(deduplicationKey);
    safeSources.push({
      ...source,
      title,
      safeUrl,
      safeImageUrl: getSafeHttpUrl(source.imageUrl),
      sourceKey: deduplicationKey,
    });
  });

  return safeSources;
}

function formatPublishedDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function MarketNewsCarousel({ sources }: MarketNewsCarouselProps) {
  const articles = useMemo(() => prepareSources(sources), [sources]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [canScrollPrevious, setCanScrollPrevious] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const updateControls = () => {
      setCanScrollPrevious(container.scrollLeft > 4);
      setCanScrollNext(
        container.scrollLeft + container.clientWidth < container.scrollWidth - 4,
      );
    };

    updateControls();
    container.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);
    return () => {
      container.removeEventListener("scroll", updateControls);
      window.removeEventListener("resize", updateControls);
    };
  }, [articles]);

  if (!articles.length) return null;

  function scroll(direction: -1 | 1) {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollBy({
      left: direction * Math.max(220, container.clientWidth * 0.75),
      behavior: "smooth",
    });
  }

  return (
    <section aria-label="Market news sources" className="mt-3 min-w-0 max-w-full">
      <p className="mb-2 mt-0 text-sm font-semibold text-slate-800">
        Market news for you
      </p>

      <div className="relative min-w-0 max-w-full">
        <div
          ref={scrollContainerRef}
          className="flex max-w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 pr-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4 sm:pr-12"
        >
          {articles.map((article) => {
            const showImage =
              article.safeImageUrl && !failedImages.has(article.sourceKey);

            return (
              <a
                key={article.sourceKey}
                href={article.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group w-[210px] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 bg-white text-left no-underline shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md sm:w-[260px]"
              >
                <div className="aspect-video overflow-hidden bg-slate-100">
                  {showImage ? (
                    // Publisher image domains are dynamic, so a validated native image is intentional.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={article.safeImageUrl ?? undefined}
                      alt={article.title}
                      loading="lazy"
                      onError={() =>
                        setFailedImages((current) => {
                          const next = new Set(current);
                          next.add(article.sourceKey);
                          return next;
                        })
                      }
                      className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-slate-100 text-slate-400">
                      <Newspaper size={28} aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 p-3.5">
                  <div className="flex min-w-0 items-start gap-2">
                    <h3 className="m-0 line-clamp-3 min-w-0 flex-1 break-words text-sm font-semibold leading-5 text-blue-700 [overflow-wrap:anywhere] sm:text-[15px]">
                      {article.title}
                    </h3>
                    <ExternalLink
                      size={13}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-slate-400 group-hover:text-blue-600"
                    />
                  </div>
                  <p className="mb-0 mt-2 truncate text-[11px] font-medium text-slate-500">
                    {article.publisher?.trim() || "Unknown publisher"}
                  </p>
                  <time className="mt-0.5 block text-[10px] text-slate-400">
                    {formatPublishedDate(article.publishedAt)}
                  </time>
                </div>
              </a>
            );
          })}
        </div>

        {canScrollPrevious ? (
          <button
            type="button"
            aria-label="Previous market news articles"
            onClick={() => scroll(-1)}
            className="absolute left-2 top-1/2 z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition duration-200 hover:scale-105 hover:border-blue-300 hover:text-blue-600 sm:flex"
          >
            <ChevronLeft size={22} />
          </button>
        ) : null}
        {canScrollNext ? (
          <button
            type="button"
            aria-label="Next market news articles"
            onClick={() => scroll(1)}
            className="absolute right-2 top-1/2 z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition duration-200 hover:scale-105 hover:border-blue-300 hover:text-blue-600 sm:flex"
          >
            <ChevronRight size={22} />
          </button>
        ) : null}
      </div>
    </section>
  );
}
