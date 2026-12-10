import Link from "next/link";
import { BookOpen, ExternalLink } from "lucide-react";

import type { AiAnswerSource } from "@/services/tradepro-ai.service";

type AnswerSourcesProps = {
  sources: AiAnswerSource[];
  divided?: boolean;
};

const sourceTypeLabels: Readonly<Record<string, string>> = {
  ACCOUNT_TOOL: "Account data",
  ACCOUNT_DATA: "Account data",
  INTERNAL_ACCOUNT_DATA: "Account data",
  MARKET_DATA: "Market data",
  MARKET_TOOL: "Market data",
  NEWS: "News",
  MARKET_NEWS: "News",
  GENERAL_KNOWLEDGE: "General knowledge",
  GENERAL_EDUCATION: "General education",
  TOOL_RESULT: "TradePro data",
  NO_VERIFIED_SOURCE: "No verified source available",
  UNAVAILABLE: "No verified source available",
  SOURCE_UNAVAILABLE: "No verified source available",
  KNOWLEDGE_DOCUMENT: "Knowledge document",
  KNOWLEDGE_BASE: "Knowledge document",
  RAG: "Knowledge document",
};

function cleanText(value: string | null | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned || undefined;
}

function getSourceType(source: AiAnswerSource): string {
  return cleanText(source.type) ?? cleanText(source.sourceType) ?? "";
}

function normalizeSourceType(type: string): string {
  return type.trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function humanizeIdentifier(value: string): string {
  const words = value
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  return words ? `${words.charAt(0).toUpperCase()}${words.slice(1)}` : "Source";
}

function getTypeLabel(type: string): string {
  const normalizedType = normalizeSourceType(type);
  return sourceTypeLabels[normalizedType] ?? humanizeIdentifier(normalizedType);
}

function getSafeUrl(value: string | null | undefined): string | undefined {
  const candidate = cleanText(value);
  if (!candidate) return undefined;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function getReadableToolName(value: string | null | undefined): string | undefined {
  const toolName = cleanText(value);
  if (!toolName) return undefined;

  const readableName = toolName
    .replace(/^(?:get|fetch|list|retrieve)_+/i, "")
    .replace(/^my_+/i, "")
    .replace(/_+tool$/i, "");

  return humanizeIdentifier(readableName);
}

function getSourceTitle(source: AiAnswerSource, typeLabel: string): string {
  const normalizedType = normalizeSourceType(getSourceType(source));

  if (
    normalizedType === "NO_VERIFIED_SOURCE" ||
    normalizedType === "UNAVAILABLE" ||
    normalizedType === "SOURCE_UNAVAILABLE"
  ) {
    return "No verified source available";
  }

  return (
    cleanText(source.documentTitle) ??
    cleanText(source.title) ??
    cleanText(source.description) ??
    cleanText(source.label) ??
    cleanText(source.sourceName) ??
    cleanText(source.name) ??
    cleanText(source.provider) ??
    cleanText(source.publisher) ??
    getReadableToolName(source.toolName) ??
    typeLabel
  );
}

function normalizeIdentityPart(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function getSourceIdentity(source: AiAnswerSource): string {
  const sourceId = cleanText(source.sourceId) ?? cleanText(source.id);
  if (sourceId) return `source:${sourceId}`;

  const documentId = cleanText(source.documentId);
  if (documentId) {
    return `document:${documentId}:page:${source.pageNumber ?? ""}`;
  }

  const safeUrl = getSafeUrl(source.url) ?? getSafeUrl(source.sourceUrl);
  if (safeUrl) return `url:${safeUrl}`;

  return [
    normalizeSourceType(getSourceType(source)),
    source.documentTitle,
    source.title,
    source.description,
    source.label,
    source.sourceName,
    source.name,
    source.provider,
    source.publisher,
    source.toolName,
    source.documentVersion ?? source.version,
    source.pageNumber,
  ]
    .map(normalizeIdentityPart)
    .join("|");
}

function deduplicateSources(sources: AiAnswerSource[]): AiAnswerSource[] {
  const distinctSources = new Map<string, AiAnswerSource>();

  for (const source of sources) {
    const identity = getSourceIdentity(source);
    if (!distinctSources.has(identity)) distinctSources.set(identity, source);
  }

  return [...distinctSources.values()];
}

export function AnswerSources({
  sources,
  divided = false,
}: AnswerSourcesProps) {
  const distinctSources = deduplicateSources(sources);
  if (!distinctSources.length) return null;

  return (
    <section
      aria-label="Sources"
      className={`w-full ${divided ? "mt-3 border-t border-slate-200 pt-3" : ""}`}
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <BookOpen size={14} className="text-blue-600" aria-hidden="true" />
        <span>Sources</span>
      </div>
      <ul className="mb-0 mt-2 space-y-2 pl-0">
        {distinctSources.map((source) => {
          const sourceType = getSourceType(source);
          const typeLabel = getTypeLabel(sourceType);
          const title = getSourceTitle(source, typeLabel);
          const version = source.documentVersion ?? source.version;
          const url = getSafeUrl(source.url) ?? getSafeUrl(source.sourceUrl);

          return (
            <li
              key={getSourceIdentity(source)}
              className="flex min-w-0 items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
            >
              <div className="min-w-0">
                {url ? (
                  <Link
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 break-words text-xs font-medium text-blue-700 no-underline hover:underline [overflow-wrap:anywhere]"
                  >
                    {title}
                    <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
                  </Link>
                ) : (
                  <p className="m-0 break-words text-xs font-medium text-slate-700 [overflow-wrap:anywhere]">
                    {title}
                  </p>
                )}
                <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                  {title !== typeLabel ? <span>{typeLabel}</span> : null}
                  {version !== undefined && version !== null ? (
                    <span>Version: {version}</span>
                  ) : null}
                  {source.pageNumber !== undefined &&
                  source.pageNumber !== null ? (
                    <span>Page: {source.pageNumber}</span>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
