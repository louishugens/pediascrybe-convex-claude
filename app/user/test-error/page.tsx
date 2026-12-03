"use client";

import { useEffect, useState } from "react";

// Throws on the client after mount so the /user error boundary shows. It must
// not throw while the build prerenders the page's shell.
export default function TestErrorPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (mounted) {
    throw new Error("Test error for error boundary");
  }
  return null;
}
