import { clearSession } from "./auth.ts";

/**
 * Back/forward-navigation protection: any history navigation (or restoring a page
 * from the bfcache) wipes the session and forces the user to sign in again.
 *
 * Lives outside RouteGuards.tsx so that file only exports components (React Fast Refresh).
 */

let forceReAuth = false;

export function isReAuthForced(): boolean {
    return forceReAuth;
}

export function isBackForwardNavigation(): boolean {
    try {
        const navEntry = performance.getEntriesByType("navigation")[0] as
            | PerformanceNavigationTiming
            | undefined;
        return Boolean(navEntry && "type" in navEntry && navEntry.type === "back_forward");
    } catch {
        return false;
    }
}

export function wipeSessionAndRedirect(): void {
    forceReAuth = true;
    clearSession();
    try {
        localStorage.removeItem("token");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        sessionStorage.clear();
    } catch {
        // Ignore storage errors
    }

    if (typeof document !== "undefined" && document.body) {
        document.body.style.visibility = "hidden";
    }

    setTimeout(() => {
        window.location.replace("/");
    }, 0);
}

if (typeof window !== "undefined") {
    if (isBackForwardNavigation()) {
        forceReAuth = true;
        clearSession();
    }

    window.addEventListener("popstate", () => {
        wipeSessionAndRedirect();
    });

    window.addEventListener("pageshow", (event: PageTransitionEvent) => {
        if (event.persisted || isBackForwardNavigation()) {
            wipeSessionAndRedirect();
        }
    });
}
