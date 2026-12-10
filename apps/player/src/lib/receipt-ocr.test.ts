import { describe, expect, it } from "vitest";
import { extractReference, normalize } from "./receipt-ocr";

describe("normalize", () => {
  it("uppercases and collapses the whitespace OCR leaves behind", () => {
    expect(normalize("  gcash   receipt\n\n  sent  ")).toBe("GCASH RECEIPT\n\nSENT");
  });

  it("strips accents and folds typographic punctuation", () => {
    expect(normalize("Ref\u00a0No.\u2013123")).toBe("REF NO.-123");
  });
});

describe("extractReference", () => {
  it("reads a labelled GCash confirmation number and stops at the number", () => {
    expect(extractReference("Ref No. 1234567890123\nJan 5, 2026 14:32")).toBe("1234567890123");
  });

  it("reads Maya's grouped reference", () => {
    expect(extractReference("Reference No. 1234 5678 9012 3456")).toBe("1234567890123456");
  });

  it("reads a bare 13-digit confirmation number", () => {
    expect(extractReference("GCash\nSent to Juan\n0123456789012")).toBe("0123456789012");
  });

  it("accepts letters and dashes in the reference", () => {
    expect(extractReference("Reference #: ABC-123456")).toBe("ABC-123456");
  });

  it("returns null when the screenshot carries no reference", () => {
    expect(extractReference("You sent PHP 500.00 to Juan Dela Cruz")).toBeNull();
  });
});
