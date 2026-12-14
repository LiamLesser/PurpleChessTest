import { supabase } from "./supabase.js";

const avatarUrlIsSafe = (value) => {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === "images.chesscomfiles.com";
    } catch {
        return false;
    }
};

const isStorePage = () => {
    const pagePath = decodeURIComponent(window.location.pathname).toLowerCase();
    return pagePath.endsWith("/store.html") || pagePath.endsWith("/purplechess - store.html");
};

function createProfileControl(username, avatarUrl, isMobile, allowSignOut) {
    const control = document.createElement("div");
    control.className = isMobile ? "w-full" : "relative";

    const trigger = document.createElement(allowSignOut ? "button" : "div");
    if (allowSignOut) {
        trigger.type = "button";
        trigger.dataset.navbarProfileTrigger = "";
        trigger.setAttribute("aria-haspopup", "menu");
        trigger.setAttribute("aria-expanded", "false");
        trigger.setAttribute("aria-label", `Account menu for ${username}`);
    } else {
        trigger.setAttribute("role", "group");
        trigger.setAttribute("aria-label", `Signed in as ${username}`);
    }
    trigger.className = isMobile
        ? `flex w-full items-center ${allowSignOut ? "justify-between" : ""} rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left${allowSignOut ? " transition-colors hover:border-primary/40 hover:bg-white/10" : ""}`
        : `flex max-w-56 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2 py-1.5 text-left${allowSignOut ? " transition-colors hover:border-primary/40 hover:bg-white/10" : ""}`;

    const identity = document.createElement("span");
    identity.className = "flex min-w-0 items-center gap-2";
    const avatar = document.createElement("img");
    avatar.className = "h-9 w-9 shrink-0 rounded-full border border-white/10 object-cover";
    avatar.alt = `${username}'s Chess.com profile picture`;
    avatar.loading = "lazy";
    if (avatarUrl && avatarUrlIsSafe(avatarUrl)) {
        avatar.src = avatarUrl;
    } else {
        avatar.classList.add("hidden");
    }

    const name = document.createElement("span");
    name.className = "max-w-40 truncate text-xs font-bold uppercase tracking-widest text-white font-tech";
    name.textContent = username;
    identity.append(avatar, name);
    trigger.append(identity);

    if (!allowSignOut) {
        control.append(trigger);
        return control;
    }

    const arrow = document.createElement("span");
    arrow.className = "material-symbols-outlined text-base text-zinc-400";
    arrow.textContent = "expand_more";
    trigger.append(arrow);

    const menu = document.createElement("div");
    menu.dataset.navbarProfileMenu = "";
    menu.id = isMobile ? "mobile-navbar-profile-menu" : "desktop-navbar-profile-menu";
    menu.setAttribute("role", "menu");
    trigger.setAttribute("aria-controls", menu.id);
    menu.className = isMobile
        ? "relative mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-2 shadow-2xl"
        : "absolute right-0 top-full z-[60] mt-2 min-w-52 rounded-2xl border border-white/10 bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-xl";
    Object.assign(menu.style, {
        opacity: "0",
        visibility: "hidden",
        transform: "translateY(-6px) scale(0.98)",
        transition: "opacity 160ms ease, transform 160ms ease, visibility 160ms ease",
        pointerEvents: "none",
        ...(isMobile ? {
            maxHeight: "0",
            marginTop: "0",
            paddingTop: "0",
            paddingBottom: "0",
            borderColor: "transparent",
        } : { minWidth: "13rem" }),
    });

    const signOut = document.createElement("button");
    signOut.type = "button";
    signOut.dataset.navbarSignOut = "";
    signOut.setAttribute("role", "menuitem");
    signOut.className = "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold uppercase tracking-widest text-zinc-300 transition-colors hover:bg-red-500/10 hover:text-red-300 font-tech";
    const signOutIcon = document.createElement("span");
    signOutIcon.className = "material-symbols-outlined text-base";
    signOutIcon.textContent = "logout";
    const signOutLabel = document.createElement("span");
    signOutLabel.textContent = "Sign out";
    signOut.append(signOutIcon, signOutLabel);
    menu.append(signOut);
    control.append(trigger, menu);
    return control;
}

function showSignedInProfile(username, avatarUrl) {
    const desktopActions = document.querySelector("header nav .hidden.lg\\:flex.items-center.gap-3");
    if (desktopActions) {
        desktopActions.closest("nav").style.overflow = "visible";
        desktopActions.querySelectorAll('a[href="login.html"], a[href="register.html"]')
            .forEach((link) => link.classList.add("hidden"));
        let profile = desktopActions.querySelector("[data-navbar-profile]");
        if (!profile) {
            profile = document.createElement("div");
            profile.dataset.navbarProfile = "";
            desktopActions.append(profile);
        }
        profile.replaceChildren(createProfileControl(username, avatarUrl, false, !isStorePage()));
    }

    const mobileMenu = document.getElementById("mobile-menu");
    const mobileActions = mobileMenu?.querySelector(".pt-3.border-t");
    if (mobileActions) {
        mobileMenu.style.overflow = "visible";
        mobileActions.querySelectorAll('a[href="login.html"], a[href="register.html"]')
            .forEach((link) => link.classList.add("hidden"));
        let profile = mobileActions.querySelector("[data-navbar-profile]");
        if (!profile) {
            profile = document.createElement("div");
            profile.dataset.navbarProfile = "";
            profile.className = "w-full";
            mobileActions.append(profile);
        }
        profile.replaceChildren(createProfileControl(username, avatarUrl, true, !isStorePage()));
    }
}

function showSignedOutActions() {
    const desktopActions = document.querySelector("header nav .hidden.lg\\:flex.items-center.gap-3");
    desktopActions?.querySelectorAll('a[href="login.html"], a[href="register.html"]')
        .forEach((link) => link.classList.toggle("hidden", isStorePage()));
    desktopActions?.querySelector("[data-navbar-profile]")?.remove();

    const mobileActions = document.getElementById("mobile-menu")?.querySelector(".pt-3.border-t");
    mobileActions?.querySelectorAll('a[href="login.html"], a[href="register.html"]')
        .forEach((link) => link.classList.toggle("hidden", isStorePage()));
    mobileActions?.querySelector("[data-navbar-profile]")?.remove();
}

function closeProfileMenus(except = null) {
    document.querySelectorAll("[data-navbar-profile-menu]").forEach((menu) => {
        if (menu === except) return;
        menu.style.opacity = "0";
        menu.style.visibility = "hidden";
        menu.style.transform = "translateY(-6px) scale(0.98)";
        menu.style.pointerEvents = "none";
        if (menu.id === "mobile-navbar-profile-menu") {
            menu.style.maxHeight = "0";
            menu.style.marginTop = "0";
            menu.style.paddingTop = "0";
            menu.style.paddingBottom = "0";
            menu.style.borderColor = "transparent";
        }
        menu.parentElement?.querySelector("[data-navbar-profile-trigger]")
            ?.setAttribute("aria-expanded", "false");
    });
}

document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const trigger = target.closest("[data-navbar-profile-trigger]");
    if (trigger) {
        const menu = trigger.parentElement?.querySelector("[data-navbar-profile-menu]");
        if (!menu) return;
        const opening = trigger.getAttribute("aria-expanded") !== "true";
        closeProfileMenus(menu);
        menu.style.visibility = opening ? "visible" : "hidden";
        menu.style.opacity = opening ? "1" : "0";
        menu.style.transform = opening ? "translateY(0) scale(1)" : "translateY(-6px) scale(0.98)";
        menu.style.pointerEvents = opening ? "auto" : "none";
        if (menu.id === "mobile-navbar-profile-menu") {
            menu.style.maxHeight = opening ? "6rem" : "0";
            menu.style.marginTop = opening ? "0.5rem" : "0";
            menu.style.paddingTop = opening ? "0.5rem" : "0";
            menu.style.paddingBottom = opening ? "0.5rem" : "0";
            menu.style.borderColor = opening ? "rgba(255, 255, 255, 0.1)" : "transparent";
        }
        trigger.setAttribute("aria-expanded", String(opening));
        return;
    }

    const signOut = target.closest("[data-navbar-sign-out]");
    if (signOut instanceof HTMLButtonElement) {
        signOut.disabled = true;
        const label = signOut.querySelector("span:last-child");
        if (label) label.textContent = "Signing out...";
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
        } catch (error) {
            console.error("Could not sign out from the navbar.", error);
            signOut.disabled = false;
            if (label) label.textContent = "Sign out";
            let status = signOut.parentElement?.querySelector("[role='alert']");
            if (!status) {
                status = document.createElement("p");
                status.setAttribute("role", "alert");
                status.className = "px-3 py-2 text-xs text-red-300 font-tech";
                signOut.parentElement?.append(status);
            }
            status.textContent = "Sign out failed. Please try again.";
        }
        return;
    }

    if (!target.closest("[data-navbar-profile-menu]")) closeProfileMenus();
});

document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const trigger = document.querySelector("[data-navbar-profile-trigger][aria-expanded='true']");
    closeProfileMenus();
    trigger?.focus();
});

let navbarRequestId = 0;

async function updateNavbar(session, requestId) {
    if (!session?.user) {
        showSignedOutActions();
        return;
    }

    const user = session.user;
    let profile = null;
    const { data, error } = await supabase
        .from("forum_profiles")
        .select("chess_username, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
    if (error) {
        console.warn("Could not load the signed-in Chess.com profile for the navbar.", error.message);
    } else {
        profile = data;
    }

    if (requestId !== navbarRequestId) return;
    const username = profile?.chess_username
        || user.user_metadata?.chess_username
        || user.user_metadata?.username;
    if (!username) return;

    showSignedInProfile(username, profile?.avatar_url || user.user_metadata?.avatar_url);
}

if (isStorePage()) showSignedOutActions();
const { data, error } = await supabase.auth.getSession();
if (error) {
    console.error("Could not check the signed-in account for the navbar.", error);
} else {
    void updateNavbar(data.session, ++navbarRequestId);
}

supabase.auth.onAuthStateChange((_event, session) => {
    void updateNavbar(session, ++navbarRequestId);
});
