import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ScanLine, Menu, X } from "lucide-react";
import { useState } from "react";

export function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-normal text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ScanLine className="h-4 w-4" />
          </span>
          <span className="text-lg">ScanWise AI</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          <Link to="/scan" className="transition-colors hover:text-foreground">
            Try Scan
          </Link>
          <Link to="/compare" className="transition-colors hover:text-foreground">
            Compare
          </Link>
          <Link to="/nature-first" className="transition-colors hover:text-foreground">
            NatureFirst
          </Link>
          <Link to="/dashboard" className="transition-colors hover:text-foreground">
            Dashboard
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Create account
          </Link>
        </div>

        <Button variant="plain"
          type="button"
          aria-label="Toggle menu"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-foreground hover:bg-muted md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link to="/scan" onClick={() => setMobileOpen(false)} className="py-1.5 text-foreground">
              Try Scan
            </Link>
            <Link to="/compare" onClick={() => setMobileOpen(false)} className="py-1.5 text-foreground">
              Compare
            </Link>
            <Link to="/nature-first" onClick={() => setMobileOpen(false)} className="py-1.5 text-foreground">
              NatureFirst
            </Link>
            <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="py-1.5 text-foreground">
              Dashboard
            </Link>
            <div className="mt-2 flex gap-2 border-t border-border pt-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg border border-border py-2 text-center text-foreground"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg bg-primary py-2 text-center text-primary-foreground"
              >
                Create account
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}