import { Outlet, useLocation } from "react-router-dom";

/** Centered card for the signed-out screens. */
export function AuthLayout() {
    const location = useLocation();

    return (
        <main className="grid min-h-dvh place-items-center px-4 py-10">
            <div className="w-full max-w-md">
                <div className="mb-6 flex flex-col items-center text-center">
                    <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-white/95 px-4 py-1.5 shadow-xs backdrop-blur-xs">
                        <span className="h-2.5 w-2.5 rounded-full bg-(--primary)" />
                        <span className="text-lg font-bold tracking-tight text-brand">
                            Luqmatna
                        </span>
                    </div>
                    <span className="mt-2 text-xs font-medium tracking-wide text-muted">
                        Campus Cafeteria Ordering
                    </span>
                </div>

                <div
                    key={`${location.pathname}${location.search}`}
                    className="page-transition rounded-2xl border border-line bg-white p-8 shadow-sm"
                >
                    <Outlet />
                </div>
            </div>
        </main>
    );
}