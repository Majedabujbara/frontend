import { Outlet, useLocation } from "react-router-dom";

/** Centered card for the signed-out screens. */
export function AuthLayout() {
    const location = useLocation();

    return (
        <main className="grid min-h-dvh place-items-center px-4 py-10">
            <div className="w-full max-w-md">
                <p className="mb-6 text-center text-xl font-semibold text-brand">Luqmatna</p>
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