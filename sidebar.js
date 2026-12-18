const SIDEBAR_STORE_RANKS = new Set(["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"]);

const manifestLink = document.createElement("link");
manifestLink.rel = "manifest";
manifestLink.href = new URL("./manifest.webmanifest", document.baseURI).href;
document.head.append(manifestLink);

const rankBadgeStylesheet = document.createElement("link");
rankBadgeStylesheet.rel = "stylesheet";
rankBadgeStylesheet.href = new URL(
  "./styles/rank-badges.css?v=owner-badge-1",
  document.currentScript.src,
).href;
document.head.append(rankBadgeStylesheet);

const themeColor = document.createElement("meta");
themeColor.name = "theme-color";
themeColor.content = "#170022";
document.head.append(themeColor);

const canonicalSidebarStyle = document.createElement("style");
canonicalSidebarStyle.id = "purplechess-canonical-sidebar-style";
canonicalSidebarStyle.textContent = `
  :root {
    --sidebar-width: 260px;
    --sidebar-padding: 24px;
  }
  #sidebarToggle {
    display: flex !important;
    position: fixed !important;
    top: 16px !important;
    left: calc(var(--sidebar-width) + 16px) !important;
    width: 40px !important;
    height: 40px !important;
    transition: left 300ms cubic-bezier(.16, 1, .3, 1) !important;
  }
  body.sidebar-collapsed #sidebarToggle {
    left: 16px !important;
  }
  body.sidebar-collapsed #siteSidebar {
    transform: translateX(-100%);
  }
  body.sidebar-collapsed #sidebarToggle .icon {
    transform: rotate(0deg);
  }
  #siteSidebar {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 260px !important;
    min-width: 260px !important;
    max-width: 260px !important;
    height: 100vh !important;
    min-height: 100vh !important;
    display: flex !important;
    flex-direction: column !important;
    overflow-x: hidden !important;
    overflow-y: auto !important;
    scrollbar-width: none !important;
    -ms-overflow-style: none !important;
    font-family: Poppins, sans-serif !important;
  }
  #siteSidebar::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
  #siteSidebar .sidebar-header {
    box-sizing: border-box !important;
    width: 260px !important;
    min-height: 104px !important;
    flex: 0 0 auto !important;
    display: flex !important;
    align-items: center !important;
    gap: 12px !important;
    padding: 20px 24px !important;
  }
  #siteSidebar .sidebar-logo {
    width: 64px !important;
    height: 64px !important;
    min-width: 64px !important;
    min-height: 64px !important;
    object-fit: contain !important;
  }
  #siteSidebar .sidebar-title {
    font-family: Poppins, sans-serif !important;
    font-size: 19px !important;
    line-height: 24px !important;
    font-weight: 700 !important;
  }
  #siteSidebar .sidebar-nav {
    box-sizing: border-box !important;
    width: 260px !important;
    flex: 0 0 auto !important;
    height: auto !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 8px !important;
    padding: 16px 0 !important;
    overflow: visible !important;
  }
  #siteSidebar .sidebar-nav-group {
    box-sizing: border-box !important;
    width: 260px !important;
    padding: 8px 24px !important;
  }
  #siteSidebar .sidebar-group-title {
    font-family: Poppins, sans-serif !important;
    padding: 8px 12px !important;
    font-size: 11px !important;
    line-height: 15px !important;
    font-weight: 700 !important;
    letter-spacing: 1px !important;
  }
  #siteSidebar .sidebar-nav-link {
    box-sizing: border-box !important;
    width: 212px !important;
    min-height: 46px !important;
    display: flex !important;
    align-items: center !important;
    gap: 12px !important;
    padding: 12px 16px !important;
    margin: 2px 0 !important;
    font-family: Poppins, sans-serif !important;
    font-size: 15px !important;
    line-height: 20px !important;
    font-weight: 500 !important;
  }
  #siteSidebar .sidebar-nav-link .icon,
  #siteSidebar .sidebar-nav-link svg,
  #siteSidebar .sidebar-nav-link img {
    width: 18px !important;
    height: 18px !important;
    min-width: 18px !important;
    min-height: 18px !important;
  }
  #siteSidebar .sidebar-footer {
    box-sizing: border-box !important;
    width: 260px !important;
    min-height: 48px !important;
    flex: 0 0 auto !important;
    padding: 16px 24px !important;
  }
  #siteSidebar .sidebar-footer p {
    margin: 0 !important;
    font-family: Poppins, sans-serif !important;
    font-size: 12px !important;
    line-height: 16px !important;
  }
  #siteSidebar .sidebar-auth {
    box-sizing: border-box !important;
    width: 260px !important;
    flex: 0 0 auto !important;
    margin-top: auto !important;
    padding: 12px 24px !important;
    border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
  }
  #siteSidebar .sidebar-auth-actions {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    gap: 8px !important;
  }
  #siteSidebar .sidebar-auth-link,
  #siteSidebar .sidebar-auth-signout {
    box-sizing: border-box !important;
    min-height: 40px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
    border-radius: 12px !important;
    padding: 8px 10px !important;
    color: #e4d7ff !important;
    background: rgba(255, 255, 255, 0.05) !important;
    font-family: Poppins, sans-serif !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    text-decoration: none !important;
    transition: background-color 160ms ease, border-color 160ms ease !important;
  }
  #siteSidebar .sidebar-auth-link:hover,
  #siteSidebar .sidebar-auth-signout:hover {
    border-color: rgba(192, 132, 252, 0.6) !important;
    background: rgba(168, 85, 247, 0.14) !important;
  }
  #siteSidebar .sidebar-auth-link-primary {
    border-color: rgba(192, 132, 252, 0.5) !important;
    background: rgba(168, 85, 247, 0.2) !important;
    color: #fff !important;
  }
  #siteSidebar .sidebar-auth-profile {
    display: flex !important;
    align-items: center !important;
    gap: 10px !important;
    min-width: 0 !important;
    margin-bottom: 10px !important;
  }
  #siteSidebar .sidebar-auth-avatar {
    width: 40px !important;
    height: 40px !important;
    flex: 0 0 40px !important;
    border: 1px solid rgba(255, 255, 255, 0.18) !important;
    border-radius: 50% !important;
    object-fit: cover !important;
    background: #170022 !important;
  }
  #siteSidebar .sidebar-auth-identity {
    min-width: 0 !important;
    flex: 1 1 auto !important;
  }
  #siteSidebar .sidebar-auth-username {
    display: block !important;
    overflow: hidden !important;
    color: #fff !important;
    font-family: Poppins, sans-serif !important;
    font-size: 13px !important;
    font-weight: 700 !important;
    line-height: 18px !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
  }
  #siteSidebar .sidebar-auth-tag {
    display: inline-flex !important;
    align-items: center !important;
    gap: 4px !important;
    margin-top: 3px !important;
    border: 1px solid rgba(192, 132, 252, 0.4) !important;
    border-radius: 999px !important;
    padding: 1px 7px !important;
    color: #e9d5ff !important;
    background: rgba(168, 85, 247, 0.16) !important;
    font-family: Poppins, sans-serif !important;
    font-size: 9px !important;
    font-weight: 700 !important;
    letter-spacing: 0.08em !important;
    line-height: 14px !important;
  }
  #siteSidebar .sidebar-auth-rank-tag {
    border-color: rgba(251, 191, 36, 0.4) !important;
    color: #fde68a !important;
    background: rgba(245, 158, 11, 0.12) !important;
  }
  #siteSidebar .sidebar-auth-signout {
    width: 100% !important;
    cursor: pointer !important;
  }
  #siteSidebar .sidebar-auth-status {
    margin: 8px 0 0 !important;
    color: #fca5a5 !important;
    font-family: Poppins, sans-serif !important;
    font-size: 11px !important;
    line-height: 15px !important;
  }
  @media (min-width: 901px) {
    body > main.mx-auto,
    body > footer.w-full {
      margin-left: 260px !important;
      margin-right: 0 !important;
    }
    body > main.mx-auto {
      max-width: calc(100% - 260px) !important;
    }
    body > footer.w-full {
      width: calc(100% - 260px) !important;
    }
    body.forums-page > main.has-sidebar {
      box-sizing: border-box !important;
      width: calc(100% - 260px) !important;
      transition: width 300ms cubic-bezier(.16, 1, .3, 1), margin-left 300ms cubic-bezier(.16, 1, .3, 1), max-width 300ms cubic-bezier(.16, 1, .3, 1) !important;
    }
    body.forums-page.sidebar-collapsed > main.has-sidebar {
      width: 100% !important;
      max-width: 100% !important;
      margin-left: 0 !important;
    }
    body.forums-page > footer.w-full {
      transition: width 300ms cubic-bezier(.16, 1, .3, 1), margin-left 300ms cubic-bezier(.16, 1, .3, 1) !important;
    }
    body.forums-page.sidebar-collapsed > footer.w-full {
      width: 100% !important;
      margin-left: 0 !important;
    }
  }
  @media (max-width: 900px) {
    #sidebarToggle {
      left: 16px !important;
    }
  }
`;
document.head.append(canonicalSidebarStyle);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./service-worker.js").catch((error) => {
    console.error("Could not register the PurpleChess service worker:", error);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  let toggle = document.getElementById("sidebarToggle");
  let overlay = document.getElementById("sidebarOverlay");
  let sidebar = document.getElementById("siteSidebar");
  let sidebarAuthContainer = null;
  let sidebarAuthClient = null;
  let sidebarAuthRequestId = 0;
  let sidebarAuthSession;

  const isSafeAvatarUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "images.chesscomfiles.com";
    } catch {
      return false;
    }
  };

  const currentPageForReturn = () => {
    const leaf = window.location.pathname.split("/").pop() || "index.html";
    try {
      return decodeURIComponent(leaf);
    } catch {
      return "index.html";
    }
  };
  const publishSidebarAuthState = (session) => {
    window.dispatchEvent(new CustomEvent("purplechess:auth-state", {
      detail: { userId: session?.user?.id ?? null },
    }));
  };
  const createAuthLink = (page, label, isPrimary = false) => {
    const link = document.createElement("a");
    const destination = new URL(page, window.location.href);
    destination.searchParams.set("returnTo", currentPageForReturn());
    link.href = `${destination.pathname.split("/").pop()}${destination.search}`;
    link.className = `sidebar-auth-link${isPrimary ? " sidebar-auth-link-primary" : ""}`;
    link.textContent = label;
    return link;
  };

  const showSidebarAuthError = (container, message) => {
    const status = document.createElement("p");
    status.className = "sidebar-auth-status";
    status.setAttribute("role", "alert");
    status.textContent = message;
    container.replaceChildren(status);
  };

  const renderSidebarAuth = async (session) => {
    const container = sidebarAuthContainer;
    if (!container) return;
    const requestId = ++sidebarAuthRequestId;

    if (!session?.user) {
      const actions = document.createElement("div");
      actions.className = "sidebar-auth-actions";
      actions.append(
        createAuthLink("login.html", "Sign in"),
        createAuthLink("register.html", "Sign up", true),
      );
      container.replaceChildren(actions);
      return;
    }

    const user = session.user;
    let profile = null;
    let profileLoadFailed = false;
    let rankLoadFailed = false;
    if (sidebarAuthClient) {
      const { data, error } = await sidebarAuthClient
        .from("forum_profiles")
        .select("chess_username, username, avatar_url, is_staff, is_owner")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) {
        profileLoadFailed = true;
        console.warn("Could not load the signed-in sidebar profile.", error.message);
      } else {
        profile = data;
      }
    }
    let purchasedRank = null;
    let rankGrantedByOwner = false;
    if (sidebarAuthClient) {
      try {
        const { data, error } = await sidebarAuthClient.functions.invoke("store", {
          body: { action: "rankBadges", userIds: [user.id] },
        });
        if (error) throw error;
        if (!data || !Array.isArray(data.ranks)
          || !data.ranks.every((badge) => badge
            && typeof badge.userId === "string"
            && typeof badge.grantedByOwner === "boolean"
            && SIDEBAR_STORE_RANKS.has(badge.rank))) {
          throw new Error("The store returned invalid rank badge data.");
        }
        const rankBadge = data.ranks.find((badge) => badge.userId === user.id);
        purchasedRank = rankBadge?.rank ?? null;
        rankGrantedByOwner = rankBadge?.grantedByOwner ?? false;
      } catch (error) {
        rankLoadFailed = true;
        console.warn(
          "Could not load the signed-in user's purchased rank.",
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    if (requestId !== sidebarAuthRequestId || container !== sidebarAuthContainer) return;

    const accountUsername = profile?.chess_username
      || user.user_metadata?.chess_username
      || profile?.username
      || user.user_metadata?.username
      || "Signed in";
    const username = profile?.is_owner
      && typeof accountUsername === "string"
      && accountUsername.toLowerCase() === "dasnoopz"
      ? "Dasnoopz"
      : accountUsername;
    const avatarUrl = [profile?.avatar_url, user.user_metadata?.avatar_url]
      .find((value) => typeof value === "string" && isSafeAvatarUrl(value));
    const account = document.createElement("div");
    account.className = "sidebar-auth-profile";
    const avatar = document.createElement("img");
    avatar.className = "sidebar-auth-avatar";
    avatar.alt = `${username}'s Chess.com profile picture`;
    avatar.src = avatarUrl || "./user-image.007dad08.svg";
    avatar.addEventListener("error", () => {
      avatar.src = "./user-image.007dad08.svg";
    }, { once: true });
    const identity = document.createElement("div");
    identity.className = "sidebar-auth-identity";
    const name = document.createElement("span");
    name.className = "sidebar-auth-username";
    name.textContent = username;
    identity.append(name);

    if (profile?.is_owner) {
      const badge = document.createElement("span");
      badge.className = "owner-badge";
      const ownerIcon = document.createElement("img");
      ownerIcon.className = "owner-badge__icon";
      ownerIcon.src = "./PurpleChess - Staff_files/yellow-staff-D5iQacFY.png";
      ownerIcon.alt = "";
      ownerIcon.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "owner-badge__label";
      label.textContent = "OWNER";
      badge.append(ownerIcon, label);
      badge.setAttribute("aria-label", "PurpleChess owner");
      badge.title = "PurpleChess owner";
      identity.append(badge);
    } else if (profile?.is_staff) {
      const badge = document.createElement("span");
      badge.className = "sidebar-auth-tag";
      badge.textContent = "STAFF";
      identity.append(badge);
    }
    if (purchasedRank) {
      const badge = document.createElement("span");
      badge.className = "sidebar-auth-tag sidebar-auth-rank-tag";
      badge.textContent = purchasedRank.toUpperCase();
      badge.title = rankGrantedByOwner ? "Granted by owner" : `Purchased ${purchasedRank}`;
      badge.setAttribute(
        "aria-label",
        rankGrantedByOwner ? `${purchasedRank} granted by owner` : `Purchased ${purchasedRank}`,
      );
      identity.append(badge);
    }
    account.append(avatar, identity);

    const signOut = document.createElement("button");
    signOut.type = "button";
    signOut.className = "sidebar-auth-signout";
    signOut.textContent = "Sign out";
    signOut.addEventListener("click", async () => {
      signOut.disabled = true;
      signOut.textContent = "Signing out...";
      try {
        const { error } = await sidebarAuthClient.auth.signOut();
        if (error) throw error;
      } catch (error) {
        console.error("Could not sign out from the sidebar.", error);
        signOut.disabled = false;
        signOut.textContent = "Sign out";
        const status = document.createElement("p");
        status.className = "sidebar-auth-status";
        status.setAttribute("role", "alert");
        status.textContent = error.message || "Sign out failed. Please try again.";
        signOut.after(status);
      }
    });
    container.replaceChildren(account, signOut);
    if (profileLoadFailed) {
      const status = document.createElement("p");
      status.className = "sidebar-auth-status";
      status.setAttribute("role", "status");
      status.textContent = profileLoadFailed && rankLoadFailed
        ? "Some account details could not be loaded."
        : rankLoadFailed
          ? "Purchased rank details could not be loaded."
          : "Some profile details could not be loaded.";
      container.append(status);
    }
  };

  const mountSidebarAuth = async () => {
    const container = sidebar.querySelector("[data-sidebar-auth]");
    if (!container) return;
    sidebarAuthContainer = container;
    if (sidebarAuthSession !== undefined) void renderSidebarAuth(sidebarAuthSession);
    if (sidebarAuthClient) return;

    try {
      const { supabase } = await import("./auth/supabase.js");
      sidebarAuthClient = supabase;
      supabase.auth.onAuthStateChange((_event, session) => {
        sidebarAuthSession = session;
        publishSidebarAuthState(session);
        queueMicrotask(() => void renderSidebarAuth(session));
      });
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (sidebarAuthSession === undefined) {
        sidebarAuthSession = data.session;
        publishSidebarAuthState(data.session);
        void renderSidebarAuth(data.session);
      }
    } catch (error) {
      console.error("Could not initialize sidebar account controls.", error);
      if (sidebarAuthContainer === container) {
        showSidebarAuthError(container, "Account status unavailable. Please refresh to try again.");
      }
    }
  };

  if (!toggle) {
    toggle = document.createElement("button");
    toggle.id = "sidebarToggle";
    toggle.className = "sidebar-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", "Toggle menu");
    toggle.innerHTML = '<span class="icon icon-arrow-right"></span>';
  }

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "sidebarOverlay";
    overlay.className = "sidebar-overlay";
  }

  if (!sidebar) {
    sidebar = document.createElement("aside");
    sidebar.id = "siteSidebar";
    sidebar.className = "site-sidebar";
  }

  const canonicalSidebar = `
    <a href="index.html" class="sidebar-header">
      <img src="./PurpleChessLogo.png" alt="PurpleChess Logo" class="sidebar-logo">
      <span class="sidebar-title">Home</span>
    </a>
    <nav class="sidebar-nav">
      <div class="sidebar-nav-group">
        <span class="sidebar-group-title">Play</span>
        <a href="PurpleChess%20-%20Resources.html" class="sidebar-nav-link">
          <span class="icon icon-check"></span><span>Resources</span>
        </a>
        <a href="PurpleChess%20Practice%20Stats.html" class="sidebar-nav-link">
          <img src="./PurpleChess_files/icon-DE1O5OzK.png" alt="" class="icon-trophy-img">
          <span>Rankings</span>
        </a>
      </div>
      <div class="sidebar-nav-group">
        <span class="sidebar-group-title">Information</span>
        <a href="PurpleChess%20-%20Wiki.html" class="sidebar-nav-link">
          <span class="icon icon-book"></span><span>Wiki</span>
        </a>
        <a href="PurpleChess%20-%20Rules.html" class="sidebar-nav-link">
          <span class="icon icon-scale"></span><span>Rules</span>
        </a>
        <a href="PurpleChess%20-%20FAQ.html" class="sidebar-nav-link">
          <span class="icon icon-question"></span><span>FAQ</span>
        </a>
        <a href="PurpleChess%20-%20Changelog.html" class="sidebar-nav-link">
          <span class="icon icon-clipboard-list"></span><span>Changelog</span>
        </a>
      </div>
      <div class="sidebar-nav-group">
        <span class="sidebar-group-title">Community</span>
        <a href="PurpleChess%20-%20Staff.html" class="sidebar-nav-link">
          <span class="icon icon-shield"></span><span>Staff</span>
        </a>
        <a href="Improved.html" class="sidebar-nav-link">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2v20"></path><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
          </svg>
          <span>Bank</span>
        </a>
        <a href="PurpleChess%20-%20Apply.html" class="sidebar-nav-link">
          <span class="icon icon-document"></span><span>Apply</span>
        </a>
        <a href="forums.html" class="sidebar-nav-link">
          <span class="icon icon-chat"></span><span>Forums</span>
        </a>
        <a href="https://discord.gg/purplechess" class="sidebar-nav-link" target="_blank" rel="noopener">
          <img src="./DiscordLogo.svg" alt="" class="icon-trophy-img"><span>Discord</span>
        </a>
      </div>
      <div class="sidebar-nav-group">
        <span class="sidebar-group-title">Store</span>
        <a href="PurpleChess%20-%20Store.html" class="sidebar-nav-link">
          <span class="icon icon-store"></span><span>Store</span>
        </a>
      </div>
    </nav>
    <div class="sidebar-auth" data-sidebar-auth aria-live="polite"></div>
    <div class="sidebar-footer"><p>&copy; 2026 PurpleChess</p></div>
  `;

  sidebar.innerHTML = canonicalSidebar;
  sidebar.dataset.canonicalSidebar = "true";
  if (!toggle.isConnected) document.body.prepend(toggle);
  if (!overlay.isConnected) document.body.prepend(overlay);
  if (!sidebar.isConnected) document.body.prepend(sidebar);

  if (!sidebar || !toggle) return;
  void mountSidebarAuth();

  const isDesktop = () => window.innerWidth > 900;
  const saveCollapsed = (collapsed) => {
    try {
      localStorage.setItem("sidebarCollapsed", String(collapsed));
    } catch (error) {
      console.warn("Could not save sidebar state.", error);
    }
  };
  const closeMobileSidebar = () => {
    sidebar.classList.remove("open");
    overlay?.classList.remove("active");
    document.body.style.overflow = "";
  };

  try {
    if (localStorage.getItem("sidebarCollapsed") === "true" && isDesktop()) {
      document.body.classList.add("sidebar-collapsed");
    }
  } catch (error) {
    console.warn("Could not restore sidebar state.", error);
  }

  toggle.addEventListener("click", (event) => {
    event.stopPropagation();

    if (isDesktop()) {
      document.body.classList.toggle("sidebar-collapsed");
      saveCollapsed(document.body.classList.contains("sidebar-collapsed"));
      return;
    }

    sidebar.classList.toggle("open");
    overlay?.classList.toggle("active");
    document.body.style.overflow = sidebar.classList.contains("open") ? "hidden" : "";
  });

  overlay?.addEventListener("click", closeMobileSidebar);

  document.addEventListener("click", (event) => {
    if (!isDesktop() && !sidebar.contains(event.target) && !toggle.contains(event.target)) {
      closeMobileSidebar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (!isDesktop() && sidebar.classList.contains("open")) {
      closeMobileSidebar();
    } else if (isDesktop()) {
      document.body.classList.add("sidebar-collapsed");
      saveCollapsed(true);
    }
  });

  window.addEventListener("resize", () => {
    if (isDesktop()) closeMobileSidebar();
  });

  const pathname = window.location.pathname;
  sidebar.querySelectorAll(".sidebar-nav-link").forEach((link) => {
    const href = link.getAttribute("href");
    if (!href) return;

    const target = href.replace("../", "/").replace("index.html", "");
    if (pathname.includes(target) || (pathname.endsWith("/") && target === "/")) {
      link.classList.add("active");
    }
  });

  const canonicalizeAfterAppRender = () => {
    const currentSidebar = document.getElementById("siteSidebar");
    if (!currentSidebar) {
      document.body.prepend(sidebar);
    } else if (currentSidebar !== sidebar) {
      sidebar = currentSidebar;
      if (sidebar.dataset.canonicalSidebar !== "true") {
        sidebar.innerHTML = canonicalSidebar;
        sidebar.dataset.canonicalSidebar = "true";
      }
      void mountSidebarAuth();
    }

    if (!toggle.isConnected) document.body.prepend(toggle);
    if (!overlay.isConnected) document.body.prepend(overlay);

    sidebar.querySelectorAll(".sidebar-nav-link").forEach((link) => link.classList.remove("active"));
    const decodedPath = decodeURIComponent(window.location.pathname);
    sidebar.querySelectorAll(".sidebar-nav-link").forEach((link) => {
      const href = link.getAttribute("href");
      if (!href) return;
      if (href === "index.html" && (decodedPath.endsWith("/index.html") || decodedPath.endsWith("/"))) {
        link.classList.add("active");
      } else if (href !== "index.html" && href !== "https://discord.gg/purplechess" &&
        decodedPath.includes(decodeURIComponent(href))) {
        link.classList.add("active");
      }
    });
  };

  window.addEventListener("load", canonicalizeAfterAppRender, { once: true });
  [100, 500, 1500].forEach((delay) => window.setTimeout(canonicalizeAfterAppRender, delay));
});
