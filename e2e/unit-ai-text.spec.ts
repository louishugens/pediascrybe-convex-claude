import { test, expect } from "@playwright/test";
import { applySuggestion } from "@/lib/ai-text";

test.describe("ScrybeGPT suggestion in the diagnostic box", () => {
  test("empty box takes the suggestion in both modes", () => {
    expect(applySuggestion("", "Otitis", "replace")).toBe("Otitis");
    expect(applySuggestion("  ", "Otitis", "append")).toBe("Otitis");
  });

  test("replace and add under the text", () => {
    expect(applySuggestion("Fever\n", "Otitis", "replace")).toBe("Otitis");
    expect(applySuggestion("Fever\n", "Otitis", "append")).toBe("Fever\n\nOtitis");
  });

  test("each part of the stream starts again from the doctor's text", () => {
    const typed = "Fever";
    const shown = ["Ot", "Otitis", "Otitis media"].map((s) => applySuggestion(typed, s, "append"));
    expect(shown.at(-1)).toBe("Fever\n\nOtitis media");
  });

  test("a failed or empty suggestion leaves the text unchanged", () => {
    for (const failed of [undefined, null, "", " \n"]) {
      expect(applySuggestion("Fever\n", failed, "replace")).toBe("Fever\n");
      expect(applySuggestion("Fever\n", failed, "append")).toBe("Fever\n");
    }
  });
});
