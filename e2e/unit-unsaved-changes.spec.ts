import { test, expect } from "@playwright/test";
import { createUnsavedChangesStore, isSamePage, leavesPage } from "@/lib/unsaved-changes";

test.describe("unsaved changes", () => {
  test("without a changed form, navigation runs at once", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    store.request(() => log.push("go"));
    expect(log).toEqual(["go"]);
    expect(store.isAsking()).toBe(false);
  });

  test("stay keeps the page and the form", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    store.register("visit", () => log.push("discard"));
    store.request(() => log.push("go"));
    expect(store.isAsking()).toBe(true);
    store.stay();
    expect(store.isAsking()).toBe(false);
    expect(store.hasUnsavedChanges()).toBe(true);
    expect(log).toEqual([]);
  });

  test("leave discards first, then navigates without a second question", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    store.register("visit", () => log.push("discard"));
    store.request(() => store.request(() => log.push("go")));
    store.leave();
    expect(log).toEqual(["discard", "go"]);
    expect(store.isAsking()).toBe(false);
  });

  test("a saved or hidden form does not ask", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    store.register("saved", () => {});
    store.release("saved");
    const hide = store.register("hidden", () => {});
    hide();
    store.request(() => log.push("go"));
    expect(log).toEqual(["go"]);
  });

  test("one changed form is enough to ask", () => {
    const store = createUnsavedChangesStore();
    store.register("a", () => {});
    store.register("b", () => {});
    store.release("a");
    store.request(() => {});
    expect(store.isAsking()).toBe(true);
  });

  test("a form that keeps its text in Unfinished does not ask", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    let kept = true;
    store.register("visit", () => log.push("discard"), () => !kept);
    store.request(() => log.push("go"));
    expect(log).toEqual(["go"]);
    // The offline guard still knows that typed text is on screen
    expect(store.hasOpenWork()).toBe(true);
    // Nothing could store the text: the question is back
    kept = false;
    store.request(() => log.push("go"));
    expect(store.isAsking()).toBe(true);
  });

  test("leave discards only the forms that asked", () => {
    const store = createUnsavedChangesStore();
    const log: string[] = [];
    store.register("kept", () => log.push("kept"), () => false);
    store.register("asks", () => log.push("asks"));
    store.request(() => log.push("go"));
    store.leave();
    expect(log).toEqual(["asks", "go"]);
    expect(store.hasOpenWork()).toBe(true);
  });
});

test.describe("link clicks", () => {
  const page = "https://app.test/user/patients/1/2/edit-appointment";
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

  test("links that leave the page in this tab", () => {
    expect(leavesPage({ ...click, href: "/user" }, page)).toBe(true);
    expect(leavesPage({ ...click, href: "https://app.test/user/patients/1", target: "_self" }, page)).toBe(true);
    expect(leavesPage({ ...click, href: "?tab=2" }, page)).toBe(true);
  });

  test("links that do not", () => {
    expect(leavesPage({ ...click, href: "#top" }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "/user", target: "_blank" }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "/file.pdf", download: true }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "/user", metaKey: true }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "/user", button: 1 }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "mailto:a@b.co" }, page)).toBe(false);
    expect(leavesPage({ ...click, href: "https://other.test/" }, page)).toBe(false);
  });

  test("a hash change is the same page", () => {
    expect(isSamePage(page, `${page}#x`)).toBe(true);
    expect(isSamePage(page, `${page}?a=1`)).toBe(false);
  });
});
