import { supabase } from "./supabase.js";
import { verifyPurpleChessMembership } from "./purplechess.js";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const statusElement = document.getElementById("auth-status");

function setStatus(message, isError = false) {
    statusElement.textContent = message;
    statusElement.classList.toggle("text-red-400", isError);
    statusElement.classList.toggle("text-zinc-400", !isError);
}

function getSafePageName(candidate) {
    if (!candidate || candidate.includes("/") || candidate.includes("\\")) return null;
    let page;
    try {
        page = decodeURIComponent(candidate);
    } catch {
        return null;
    }

    if (!/^[A-Za-z0-9 _().-]+\.html$/i.test(page)
        || /^(login|register)\.html$/i.test(page)) {
        return null;
    }
    return page;
}

function getSafeReturnTo() {
    const params = new URLSearchParams(window.location.search);
    const queryTarget = getSafePageName(params.get("returnTo"));
    if (queryTarget) return queryTarget;

    try {
        const referrer = new URL(document.referrer);
        if (referrer.origin !== window.location.origin) return null;
        return getSafePageName(referrer.pathname.split("/").pop());
    } catch {
        return null;
    }
}

function redirectAfterLogin() {
    const returnTo = getSafeReturnTo();
    if (returnTo) {
        window.location.replace(new URL(returnTo, window.location.href).href);
    }
}

const returnTo = getSafeReturnTo();
if (returnTo) {
    document.querySelectorAll('a[href="login.html"], a[href="register.html"]').forEach((link) => {
        const destination = new URL(link.getAttribute("href"), window.location.href);
        destination.searchParams.set("returnTo", returnTo);
        link.href = `${destination.pathname.split("/").pop()}${destination.search}`;
    });
}

if (returnTo) {
    void supabase.auth.getSession().then(({ data, error }) => {
        if (error) {
            console.error("Could not check the account session before redirecting.", error);
            return;
        }
        if (data.session) redirectAfterLogin();
    });
}

async function rejectLogin(message) {
    const { error } = await supabase.auth.signOut();
    if (error) {
        throw new Error(`${message} Sign-out also failed: ${error.message}`);
    }
    throw new Error(message);
}

if (loginForm) {
    const submitButton = document.getElementById("login-submit");

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        submitButton.disabled = true;

        try {
            setStatus("Verifying PurpleChess membership...");
            const chessProfile = await verifyPurpleChessMembership(
                document.getElementById("login-chess-username").value,
            );

            setStatus("Signing in...");
            const { data, error } = await supabase.auth.signInWithPassword({
                email: document.getElementById("login-email").value.trim(),
                password: document.getElementById("login-password").value,
            });
            if (error) throw error;

            const { data: profile, error: profileError } = await supabase
                .from("forum_profiles")
                .select("chess_username")
                .eq("user_id", data.user.id)
                .maybeSingle();
            if (profileError) {
                await rejectLogin(`Could not verify the account's Chess.com link: ${profileError.message}`);
            }
            if (!profile) {
                await rejectLogin("This account has no forum profile. Contact support before signing in.");
            }

            if (profile.chess_username
                && profile.chess_username.toLowerCase() !== chessProfile.username.toLowerCase()) {
                await rejectLogin("This Chess.com username does not match the one linked to this account.");
            }

            if (!profile.chess_username) {
                const { error: updateError } = await supabase
                    .from("forum_profiles")
                    .update({
                        chess_username: chessProfile.username,
                        avatar_url: chessProfile.avatarUrl,
                    })
                    .eq("user_id", data.user.id);
                if (updateError) {
                    await rejectLogin(`Could not link the verified Chess.com username: ${updateError.message}`);
                }
            }

            setStatus("Signed in. Your PurpleChess membership is verified.");
            redirectAfterLogin();
        } catch (error) {
            setStatus(error.message || "Could not sign in.", true);
        } finally {
            submitButton.disabled = false;
        }
    });
}

if (registerForm) {
    const submitButton = document.getElementById("register-submit");

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        submitButton.disabled = true;

        try {
            const password = document.getElementById("register-password").value;
            const confirmPassword = document.getElementById("register-confirm").value;
            if (password !== confirmPassword) {
                throw new Error("Passwords do not match.");
            }

            setStatus("Verifying PurpleChess membership...");
            const chessProfile = await verifyPurpleChessMembership(
                document.getElementById("register-username").value,
            );

            setStatus("Creating your account...");
            const { data, error } = await supabase.auth.signUp({
                email: document.getElementById("register-email").value.trim(),
                password,
                options: {
                    data: {
                        username: chessProfile.username,
                        chess_username: chessProfile.username,
                        avatar_url: chessProfile.avatarUrl,
                    },
                    emailRedirectTo: window.location.href.split("#")[0],
                },
            });
            if (error) throw error;

            if (data.session) {
                setStatus("Account created and signed in.");
                redirectAfterLogin();
            } else {
                setStatus("Account created. Check your email to confirm it, then sign in.");
            }
        } catch (error) {
            setStatus(error.message || "Could not create your account.", true);
        } finally {
            submitButton.disabled = false;
        }
    });
}
