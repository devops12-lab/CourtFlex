// Published legal documents (privacy policy, terms) for the public pages.

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";

export type LegalType = "privacy_policy" | "terms_and_conditions";

export interface LegalDocument {
  type: LegalType;
  version: number;
  title: string;
  /** Server-sanitized HTML; safe to render. */
  content: string;
  effective_at: string | null;
  published_at: string | null;
}

const legalDocumentSchema = z.object({
  type: z.enum(["privacy_policy", "terms_and_conditions"]),
  version: z.number().int(),
  title: z.string(),
  content: z.string(),
  effective_at: z.string().nullable(),
  published_at: z.string().nullable(),
});

/** The published version of a legal document. No sign-in required. */
export function useLegalDocument(type: LegalType) {
  return useQuery({
    queryKey: ["legal", type],
    queryFn: () => api<LegalDocument>(`/public/legal/${type}`, { schema: legalDocumentSchema }),
    staleTime: 5 * 60_000,
    retry: false,
  });
}
