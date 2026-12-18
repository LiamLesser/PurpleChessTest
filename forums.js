import { supabase } from "./auth/supabase.js";
const CHESS_API_URL = "https://api.chess.com/pub";
const DEFAULT_AVATAR_URL = "./user-image.007dad08.svg";
const STORE_RANK_BADGE_CLASSES = {
    "VIP Rank": "pc-rank-badge--vip",
    "MVP Rank": "pc-rank-badge--mvp",
    "Titan Rank": "pc-rank-badge--titan",
    "Legend Rank": "pc-rank-badge--legend",
};

const headings = {
    official_information: "Official Information",
    community: "The Community",
    support_appeals: "Support & Appeals",
};

const boardIconStyles = {
    forum: { color: "#c4b5fd", background: "rgba(167, 139, 250, 0.12)", name: "Purple" },
    campaign: { color: "#60a5fa", background: "rgba(59, 130, 246, 0.14)", name: "Blue" },
    event_available: { color: "#4ade80", background: "rgba(34, 197, 94, 0.14)", name: "Green" },
    lightbulb: { color: "#facc15", background: "rgba(234, 179, 8, 0.14)", name: "Yellow" },
    movie: { color: "#f472b6", background: "rgba(236, 72, 153, 0.14)", name: "Pink" },
    live_help: { color: "#fb923c", background: "rgba(249, 115, 22, 0.14)", name: "Orange" },
    support_agent: { color: "#f87171", background: "rgba(239, 68, 68, 0.14)", name: "Red" },
    contact_support: { color: "#f472b6", background: "rgba(236, 72, 153, 0.14)", name: "Pink" },
    bug_report: { color: "#f87171", background: "rgba(239, 68, 68, 0.14)", name: "Red" },
    warning: { color: "#fb923c", background: "rgba(249, 115, 22, 0.14)", name: "Orange" },
    code: { color: "#60a5fa", background: "rgba(59, 130, 246, 0.14)", name: "Blue" },
    terminal: { color: "#4ade80", background: "rgba(34, 197, 94, 0.14)", name: "Green" },
    developer_board: { color: "#c084fc", background: "rgba(168, 85, 247, 0.14)", name: "Purple" },
    data_object: { color: "#22d3ee", background: "rgba(6, 182, 212, 0.14)", name: "Cyan" },
    integration_instructions: { color: "#60a5fa", background: "rgba(59, 130, 246, 0.14)", name: "Blue" },
    security: { color: "#f87171", background: "rgba(239, 68, 68, 0.14)", name: "Red" },
    task_alt: { color: "#4ade80", background: "rgba(34, 197, 94, 0.14)", name: "Green" },
    rate_review: { color: "#f472b6", background: "rgba(236, 72, 153, 0.14)", name: "Pink" },
    sports_esports: { color: "#22d3ee", background: "rgba(6, 182, 212, 0.14)", name: "Cyan" },
    build: { color: "#fb923c", background: "rgba(249, 115, 22, 0.14)", name: "Orange" },
    construction: { color: "#fbbf24", background: "rgba(245, 158, 11, 0.14)", name: "Amber" },
    gavel: { color: "#f87171", background: "rgba(239, 68, 68, 0.14)", name: "Red" },
    star: { color: "#facc15", background: "rgba(234, 179, 8, 0.14)", name: "Yellow" },
    emoji_events: { color: "#fbbf24", background: "rgba(245, 158, 11, 0.14)", name: "Amber" },
    rocket_launch: { color: "#c084fc", background: "rgba(168, 85, 247, 0.14)", name: "Purple" },
    account_tree: { color: "#22d3ee", background: "rgba(6, 182, 212, 0.14)", name: "Cyan" },
    chat: { color: "#22d3ee", background: "rgba(6, 182, 212, 0.14)", name: "Cyan" },
    help: { color: "#c4b5fd", background: "rgba(167, 139, 250, 0.12)", name: "Purple" },
};

function boardIconStyle(icon) {
    return boardIconStyles[icon] || boardIconStyles.forum;
}

function applyBoardIconStyle(element, icon, includeBackground = true) {
    const style = boardIconStyle(icon);
    element.style.color = style.color;
    if (includeBackground) element.style.backgroundColor = style.background;
}

const elements = {
    authForm: document.getElementById("auth-form"),
    authHeading: document.getElementById("auth-heading"),
    authIcon: document.getElementById("auth-icon"),
    authMessage: document.getElementById("auth-message"),
    authAvatar: document.getElementById("auth-avatar"),
    authStatus: document.getElementById("auth-status"),
    authSubmit: document.getElementById("auth-submit"),
    authToggle: document.getElementById("auth-toggle"),
    authSignout: document.getElementById("auth-signout"),
    authChessUsername: document.getElementById("auth-chess-username"),
    usernameField: document.getElementById("username-field"),
    chessProfileForm: document.getElementById("chess-profile-form"),
    profileChessUsername: document.getElementById("profile-chess-username"),
    profileChessSubmit: document.getElementById("profile-chess-submit"),
    profileChessStatus: document.getElementById("profile-chess-status"),
    createBoardPanel: document.getElementById("create-board-panel"),
    createBoardToggle: document.getElementById("create-board-toggle"),
    createBoardForm: document.getElementById("create-board-form"),
    createBoardSubmit: document.getElementById("create-board-submit"),
    createBoardStatus: document.getElementById("create-board-status"),
    newBoardHeading: document.getElementById("new-board-heading"),
    newBoardName: document.getElementById("new-board-name"),
    newBoardDescription: document.getElementById("new-board-description"),
    newBoardIcon: document.getElementById("new-board-icon"),
    newBoardIconPreview: document.getElementById("new-board-icon-preview"),
    newBoardIconPreviewGlyph: document.getElementById("new-board-icon-preview-glyph"),
    newBoardIconPreviewColor: document.getElementById("new-board-icon-preview-color"),
    boardDirectory: document.getElementById("board-directory"),
    boardDirectoryBack: document.getElementById("board-directory-back"),
    boardDirectoryTitle: document.getElementById("board-directory-title"),
    boardDirectoryDescription: document.getElementById("board-directory-description"),
    boardCategoryLink: document.getElementById("board-category-link"),
    boardBreadcrumbBoardSeparator: document.getElementById("board-breadcrumb-board-separator"),
    boardBreadcrumbBoard: document.getElementById("board-breadcrumb-board"),
    boardBreadcrumbThreadSeparator: document.getElementById("board-breadcrumb-thread-separator"),
    boardBreadcrumbThread: document.getElementById("board-breadcrumb-thread"),
    boardView: document.getElementById("board-view"),
    boardIcon: document.getElementById("board-icon"),
    boardHeading: document.getElementById("board-heading"),
    boardTitle: document.getElementById("board-title"),
    deleteBoardButton: document.getElementById("delete-board-button"),
    boardAccessNote: document.getElementById("board-access-note"),
    boardViewStatus: document.getElementById("board-view-status"),
    boardCreatePostLink: document.getElementById("board-create-post-link"),
    boardThreadList: document.getElementById("board-thread-list"),
    createThreadForm: document.getElementById("create-thread-form"),
    threadTitle: document.getElementById("thread-title"),
    threadSubtitle: document.getElementById("thread-subtitle"),
    threadBody: document.getElementById("thread-body"),
    threadSubmit: document.getElementById("thread-submit"),
    threadCancel: document.getElementById("thread-cancel"),
    threadFormStatus: document.getElementById("thread-form-status"),
    threadView: document.getElementById("thread-view"),
    threadViewTitle: document.getElementById("thread-view-title"),
    threadViewSubtitle: document.getElementById("thread-view-subtitle"),
    threadViewAuthor: document.getElementById("thread-view-author"),
    threadViewBody: document.getElementById("thread-view-body"),
    deleteThreadButton: document.getElementById("delete-thread-button"),
    threadCommentCount: document.getElementById("thread-comment-count"),
    backToBoard: document.getElementById("back-to-board"),
    commentList: document.getElementById("comment-list"),
    commentForm: document.getElementById("comment-form"),
    commentBody: document.getElementById("comment-body"),
    commentSubmit: document.getElementById("comment-submit"),
    commentStatus: document.getElementById("comment-status"),
    recentThreadList: document.getElementById("recent-thread-list"),
    boardCount: document.getElementById("forum-board-count"),
    threadCount: document.getElementById("forum-thread-count"),
    commentCount: document.getElementById("forum-comment-count"),
    memberCount: document.getElementById("forum-member-count"),
    latestThread: document.getElementById("forum-latest-thread"),
    statsStatus: document.getElementById("forum-stats-status"),
    connectionStatus: document.getElementById("forum-connection-status"),
    search: document.getElementById("forum-search"),
    searchButton: document.getElementById("forum-search-button"),
};

const boardLists = {
    official_information: document.getElementById("board-list-official"),
    community: document.getElementById("board-list-community"),
    support_appeals: document.getElementById("board-list-support"),
};

let isSigningUp = false;
let currentUser = null;
let currentProfile = null;
let isStaff = false;
let isOwner = false;
let boards = [];
let boardPostCounts = new Map();
let currentBoard = null;
let currentThreads = [];
let currentThread = null;
let threadCommentCounts = new Map();
let recentThreadCommentCounts = new Map();
let storeRankByUserId = new Map();
let storeRankBadgesLoadedFor = new Set();
let storeRankBadgeLoadFailed = false;
let forumDataReady = false;
let realtimeConnected = false;

function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("text-red-400", isError);
    element.classList.toggle("text-zinc-400", !isError);
}

function usernameFor(record) {
    return record.forum_profiles?.chess_username || record.forum_profiles?.username || "Community member";
}

async function loadStoreRankBadges(userIds) {
    const requestedIds = [...new Set(userIds.filter((userId) =>
        typeof userId === "string" && userId.length > 0))];
    const uncachedIds = requestedIds.filter((userId) =>
        !storeRankBadgesLoadedFor.has(userId));
    if (uncachedIds.length === 0) return true;

    for (const userId of uncachedIds) storeRankByUserId.delete(userId);
    try {
        const validRanks = new Set(Object.keys(STORE_RANK_BADGE_CLASSES));
        for (let offset = 0; offset < uncachedIds.length; offset += 500) {
            const batch = uncachedIds.slice(offset, offset + 500);
            const { data, error } = await supabase.functions.invoke("store", {
                body: { action: "rankBadges", userIds: batch },
            });
            if (error) throw error;
            if (!data || !Array.isArray(data.ranks)
                || !data.ranks.every((badge) => badge
                    && typeof badge.userId === "string"
                    && batch.includes(badge.userId)
                    && typeof badge.grantedByOwner === "boolean"
                    && validRanks.has(badge.rank))) {
                throw new Error("The store returned invalid rank badge data.");
            }

            for (const badge of data.ranks) {
                storeRankByUserId.set(badge.userId, {
                    rank: badge.rank,
                    grantedByOwner: badge.grantedByOwner,
                });
            }
            for (const userId of batch) storeRankBadgesLoadedFor.add(userId);
        }
        return true;
    } catch (error) {
        storeRankBadgeLoadFailed = true;
        console.warn(
            "Could not load purchased rank badges for forum authors.",
            error instanceof Error ? error.message : String(error),
        );
        setStatus(elements.connectionStatus, "Purchased rank badges could not be loaded.", true);
        return false;
    }
}

function appendStoreRankBadge(parent, profile) {
    const rankBadge = storeRankByUserId.get(profile?.user_id);
    const rank = rankBadge?.rank;
    const rankClasses = STORE_RANK_BADGE_CLASSES[rank];
    if (!rankClasses) return;

    const badge = makeElement(
        "span",
        `pc-rank-badge ${rankClasses}`,
        rank.toUpperCase(),
    );
    badge.title = rankBadge.grantedByOwner ? "Granted by owner" : `Purchased ${rank}`;
    badge.setAttribute(
        "aria-label",
        rankBadge.grantedByOwner ? `${rank} granted by owner` : `Purchased ${rank}`,
    );
    parent.append(badge);
}

function appendProfileBadges(parent, profile) {
    if (profile?.is_owner) {
        appendOwnerBadge(parent);
    } else if (profile?.is_staff) {
        appendStaffBadge(parent);
    }
    appendStoreRankBadge(parent, profile);
}

function safeChessAvatarUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === "images.chesscomfiles.com"
            ? url.href
            : DEFAULT_AVATAR_URL;
    } catch {
        return DEFAULT_AVATAR_URL;
    }
}

function setAvatarSource(image, url) {
    image.onerror = () => {
        image.onerror = null;
        image.src = DEFAULT_AVATAR_URL;
    };
    image.src = safeChessAvatarUrl(url);
}

function appendChessAvatar(parent, profile) {
    const image = makeElement(
        "img",
        "h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/10",
    );
    image.width = 28;
    image.height = 28;
    image.loading = "lazy";
    image.alt = profile?.chess_username
        ? `${profile.chess_username} Chess.com profile picture`
        : "Default profile picture";
    setAvatarSource(image, profile?.avatar_url);
    parent.append(image);
}

function appendStaffBadge(parent) {
    parent.append(makeElement(
        "span",
        "pc-staff-badge",
        "STAFF",
    ));
}

function appendOwnerBadge(parent) {
    const badge = makeElement("span", "owner-badge");
    const ownerIcon = makeElement("img", "owner-badge__icon");
    ownerIcon.src = "./PurpleChess - Staff_files/yellow-staff-D5iQacFY.png";
    ownerIcon.alt = "";
    ownerIcon.setAttribute("aria-hidden", "true");
    badge.append(ownerIcon, makeElement("span", "owner-badge__label", "OWNER"));
    badge.setAttribute("aria-label", "PurpleChess owner");
    badge.title = "PurpleChess owner";
    parent.append(badge);
}

function appendAuthorName(parent, record, className = "") {
    const author = makeElement("span", "inline-flex items-center gap-1.5");
    appendChessAvatar(author, record.forum_profiles);
    author.append(makeElement("span", className, usernameFor(record)));
    appendProfileBadges(author, record.forum_profiles);
    parent.append(author);
}

function makeDeleteButton(label, onClick, { solid = false } = {}) {
    const colorClasses = solid
        ? "border-red-500/40 bg-red-950 hover:border-red-400/60 hover:bg-red-900"
        : "border-red-500/25 bg-red-500/[0.06] hover:border-red-400/50 hover:bg-red-500/15";
    const button = makeElement(
        "button",
        `inline-flex shrink-0 items-center gap-1.5 rounded-lg border ${colorClasses} px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-red-300 transition-colors hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60`,
    );
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    const icon = makeElement("span", "material-symbols-outlined text-sm leading-none", "delete");
    icon.setAttribute("aria-hidden", "true");
    button.append(icon, makeElement("span", "", "Delete"));
    button.addEventListener("click", onClick);
    return button;
}

function formattedDate(value) {
    return new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

function relativeDate(value) {
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
    if (elapsedMinutes < 1) return "Just now";
    if (elapsedMinutes < 60) return `${elapsedMinutes} min ago`;

    const elapsedHours = Math.floor(elapsedMinutes / 60);
    if (elapsedHours < 24) return `${elapsedHours} hr${elapsedHours === 1 ? "" : "s"} ago`;

    const elapsedDays = Math.floor(elapsedHours / 24);
    if (elapsedDays < 7) return `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} ago`;

    const elapsedWeeks = Math.floor(elapsedDays / 7);
    if (elapsedWeeks < 5) return `${elapsedWeeks} wk${elapsedWeeks === 1 ? "" : "s"} ago`;

    const elapsedMonths = Math.floor(elapsedDays / 30);
    if (elapsedMonths < 12) return `${elapsedMonths} mo ago`;
    const elapsedYears = Math.floor(elapsedDays / 365);
    return `${elapsedYears} yr${elapsedYears === 1 ? "" : "s"} ago`;
}

function forumUrl(boardSlug, threadId) {
    const url = new URL(window.location.href);
    url.search = "";
    if (boardSlug) url.searchParams.set("board", boardSlug);
    if (threadId) url.searchParams.set("thread", threadId);
    return `${url.pathname}${url.search}`;
}

function categoryUrl(category) {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("category", category);
    return `${url.pathname}${url.search}`;
}

function updateAuthUI() {
    const signedIn = Boolean(currentUser);
    const profileLoaded = Boolean(currentProfile);
    const needsChessProfile = signedIn && profileLoaded && !currentProfile.chess_username;
    const canPost = signedIn && profileLoaded && !needsChessProfile;
    elements.authForm.classList.toggle("hidden", signedIn);
    elements.authSignout.classList.toggle("hidden", !signedIn);
    elements.chessProfileForm.classList.toggle("hidden", !needsChessProfile);
    elements.authIcon.textContent = signedIn ? "account_circle" : "person";
    elements.authIcon.classList.toggle("hidden", signedIn);
    elements.authAvatar.classList.toggle("hidden", !signedIn);
    if (signedIn) {
        elements.authAvatar.alt = currentProfile?.chess_username
            ? `${currentProfile.chess_username} Chess.com profile picture`
            : "Chess.com profile picture";
        setAvatarSource(elements.authAvatar, currentProfile?.avatar_url);
    }
    elements.authHeading.replaceChildren();
    const greeting = makeElement("span", "inline-flex flex-wrap items-center gap-x-2 gap-y-1");
    greeting.append(makeElement(
        "span",
        "",
        signedIn
            ? `Welcome, ${currentProfile?.chess_username || currentUser.user_metadata?.chess_username || "member"}!`
            : "Join the discussion",
    ));
    if (signedIn && isOwner) {
        appendOwnerBadge(greeting);
    } else if (signedIn && isStaff) {
        appendStaffBadge(greeting);
    }
    elements.authHeading.append(greeting);
    elements.authMessage.textContent = !signedIn
        ? "Create an account or sign in to comment."
        : canPost
            ? "You can create posts and comment."
            : profileLoaded
                ? "Link your Chess.com account to verify PurpleChess membership before posting."
                : "Loading your forum profile...";
    elements.createBoardPanel.classList.toggle("hidden", !(isStaff || isOwner));
    elements.createBoardSubmit.disabled = !(isStaff || isOwner);
    elements.threadSubmit.disabled = !canPost;
    elements.boardCreatePostLink.classList.toggle(
        "hidden",
        !currentBoard
            || new URLSearchParams(window.location.search).has("thread")
            || !canPost,
    );
    elements.commentSubmit.disabled = !canPost;

    setStatus(
        elements.createBoardStatus,
        isStaff || isOwner ? "Create a forum under a section." : "Staff and owner only.",
    );
    setStatus(
        elements.threadFormStatus,
        canPost
            ? "You can publish posts here."
            : !signedIn
                ? "Sign in to create a post."
                : needsChessProfile
                    ? "Link your Chess.com account to comment."
                    : "Loading your forum profile...",
    );
    setStatus(
        elements.commentStatus,
        canPost ? "Posting as a signed-in member." : needsChessProfile ? "Link your Chess.com account to comment." : "Sign in to comment.",
    );
}

function setAuthMode(signingUp) {
    isSigningUp = signingUp;
    elements.usernameField.classList.toggle("hidden", !signingUp);
    elements.authChessUsername.required = signingUp;
    elements.authChessUsername.disabled = !signingUp;
    elements.authSubmit.textContent = signingUp ? "Create account" : "Sign in";
    elements.authToggle.textContent = signingUp
        ? "Already have an account? Sign in"
        : "Need an account? Sign up";
    document.getElementById("auth-password").autocomplete = signingUp
        ? "new-password"
        : "current-password";
    elements.authStatus.textContent = "";
}

function updateBoardIconPreview() {
    const icon = elements.newBoardIcon.value;
    const style = boardIconStyle(icon);
    elements.newBoardIconPreviewGlyph.textContent = icon;
    elements.newBoardIconPreviewColor.textContent = `${style.name} accent`;
    elements.newBoardIconPreviewColor.style.color = style.color;
    applyBoardIconStyle(elements.newBoardIconPreview, icon);
}

async function fetchChessApiJson(url, description) {
    const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-cache",
    });
    if (!response.ok) {
        throw new Error(`${description} returned HTTP ${response.status}.`);
    }
    return response.json();
}

async function verifyPurpleChessAccount(input) {
    const requestedUsername = input.trim();
    if (!/^[A-Za-z0-9_-]{3,25}$/.test(requestedUsername)) {
        throw new Error("Enter a valid Chess.com username.");
    }

    const members = await fetchChessApiJson(
        `${CHESS_API_URL}/club/purplechess/members`,
        "PurpleChess membership verification",
    );
    if (!members
        || typeof members !== "object"
        || !["weekly", "monthly", "all_time"].some((group) => Array.isArray(members[group]))) {
        throw new Error("Chess.com returned an invalid PurpleChess member list.");
    }
    const member = ["weekly", "monthly", "all_time"]
        .flatMap((group) => Array.isArray(members[group]) ? members[group] : [])
        .find((entry) =>
            typeof entry.username === "string"
            && entry.username.toLowerCase() === requestedUsername.toLowerCase(),
        );
    if (!member) {
        throw new Error("That Chess.com username is not a current member of PurpleChess.");
    }

    const profile = await fetchChessApiJson(
        `${CHESS_API_URL}/player/${encodeURIComponent(member.username)}`,
        "Chess.com profile lookup",
    );
    if (typeof profile.username !== "string"
        || profile.username.toLowerCase() !== member.username.toLowerCase()) {
        throw new Error("Chess.com returned a profile that did not match the club member.");
    }

    const avatarUrl = typeof profile.avatar === "string"
        ? safeChessAvatarUrl(profile.avatar)
        : DEFAULT_AVATAR_URL;
    return {
        username: profile.username,
        avatarUrl: avatarUrl === DEFAULT_AVATAR_URL ? null : avatarUrl,
    };
}

function clearStaticBoardRows() {
    for (const list of Object.values(boardLists)) {
        list.replaceChildren(
            makeElement("p", "p-5 text-sm text-zinc-400 font-tech", "Loading forums..."),
        );
    }
}

function renderBoardDirectory() {
    const searchTerm = elements.search.value.trim().toLocaleLowerCase();
    const category = new URLSearchParams(window.location.search).get("category");
    const categoryContainers = {
        official_information: document.getElementById("category-official"),
        community: document.getElementById("category-community"),
        support_appeals: document.getElementById("category-support"),
    };

    for (const [heading, container] of Object.entries(categoryContainers)) {
        container?.classList.toggle("hidden", Boolean(category) && category !== heading);
    }
    elements.boardDirectoryBack.classList.toggle("hidden", !category);
    elements.boardDirectoryTitle.textContent = category ? headings[category] || "Browse Forums" : "Browse Forums";
    elements.boardDirectoryDescription.textContent = category
        ? "Choose a forum below to browse its posts."
        : "Choose a category, then browse or create forums within it.";

    for (const list of Object.values(boardLists)) list.replaceChildren();

    for (const [heading, list] of Object.entries(boardLists)) {
        const headingBoards = boards.filter((board) => board.heading === heading);
        const filteredBoards = headingBoards.filter((board) =>
            (!category || board.heading === category)
            && `${board.name} ${board.description} ${headings[board.heading]}`
                .toLocaleLowerCase().includes(searchTerm),
        );
        if (!filteredBoards.length) {
            if (category && category !== heading) continue;
            list.append(
                makeElement(
                    "p",
                    "p-5 text-sm text-zinc-400 font-tech",
                    searchTerm ? "No forums match your search." : "No forums here yet.",
                ),
            );
            continue;
        }

        for (const board of filteredBoards) {
            const row = makeElement(
                "div",
                "forum-row flex items-center gap-4 p-5 md:px-6 border-b border-white/5 hover:bg-white/5 group transition-colors",
            );
            const link = makeElement("a", "flex flex-grow items-center gap-4 min-w-0");
            link.href = forumUrl(board.slug);
            const iconWrap = makeElement(
                "div",
                "w-12 h-12 rounded-xl bg-primary/10 flex-shrink-0 flex items-center justify-center text-primary group-hover:scale-110 transition-transform",
            );
            applyBoardIconStyle(iconWrap, board.icon);
            iconWrap.append(makeElement("span", "material-symbols-outlined text-2xl", board.icon));

            const detail = makeElement("div", "flex-grow min-w-0");
            detail.append(
                makeElement(
                    "h3",
                    "font-bold text-white text-base md:text-lg font-tech uppercase tracking-wide group-hover:text-primary transition-colors break-words",
                    board.name,
                ),
                makeElement("p", "text-xs md:text-sm text-zinc-400 font-tech mt-1", board.description),
            );
            if (board.private_posts) {
                detail.append(
                    makeElement("p", "mt-2 text-[10px] uppercase tracking-widest text-red-400 font-tech", "Private threads · author and staff only"),
                );
            }

            const count = boardPostCounts.get(board.id) ?? 0;
            const countBox = makeElement("div", "text-right shrink-0 min-w-[80px]");
            countBox.append(
                makeElement("div", "text-sm font-bold text-white font-tech", count.toLocaleString()),
                makeElement("div", "text-[10px] text-zinc-500 uppercase tracking-widest font-tech", "Posts"),
            );
            link.append(iconWrap, detail, countBox);
            row.append(link);
            if (isStaff) {
                row.append(makeDeleteButton("Delete this forum", () => deleteBoard(board)));
            }
            list.append(row);
        }
    }
}

async function loadBoards() {
    const { data, error } = await supabase
        .from("forum_boards")
        .select("id, slug, heading, name, description, icon, private_posts, created_at")
        .order("heading")
        .order("name");
    if (error) throw error;

    boards = data;
    const countResults = await Promise.all(
        boards.map((board) =>
            supabase
                .from("forum_threads")
                .select("id", { count: "exact", head: true })
                .eq("board_id", board.id),
        ),
    );
    boardPostCounts = new Map();
    countResults.forEach(({ count, error }, index) => {
        if (error) throw error;
        boardPostCounts.set(boards[index].id, count ?? 0);
    });
    renderBoardDirectory();
}

function renderRecentThreads(threads) {
    elements.recentThreadList.replaceChildren();
    if (!threads.length) {
        elements.recentThreadList.append(
            makeElement("p", "p-3 text-xs text-zinc-400 font-tech", "No recent posts yet."),
        );
        return;
    }

    for (const thread of threads) {
        const board = thread.forum_boards;
        const link = makeElement(
            "a",
            "group flex min-w-0 items-center gap-3 rounded-none border-b border-white/5 odd:bg-white/[0.02] even:bg-white/[0.08] px-3 py-2 transition-colors first:rounded-t-none last:rounded-b-3xl last:border-b-0 hover:bg-white/[0.12]",
        );
        link.href = forumUrl(board.slug, thread.id);
        link.setAttribute("aria-label", `Open ${thread.title} in ${board.name}`);
        const detail = makeElement("span", "min-w-0 flex-1");
        const title = makeElement("span", "block truncate text-sm font-semibold text-zinc-200 transition-colors group-hover:text-white font-tech", thread.title);
        title.title = `${board.name} · ${thread.title}`;
        const byline = makeElement("span", "flex min-w-0 items-center gap-2 text-[10px] leading-tight text-zinc-500 font-tech");
        byline.append(makeElement("span", "min-w-0 truncate", `by ${usernameFor(thread)}`));
        appendProfileBadges(byline, thread.forum_profiles);
        detail.append(
            title,
            byline,
        );
        const meta = makeElement("span", "flex shrink-0 items-center gap-3 text-xs text-zinc-400 font-tech");
        const time = makeElement("time", "whitespace-nowrap", relativeDate(thread.created_at));
        time.dateTime = thread.created_at;
        time.title = formattedDate(thread.created_at);
        const commentCount = makeElement("span", "inline-flex min-w-8 items-center justify-end gap-1 whitespace-nowrap");
        commentCount.append(makeElement("span", "", (recentThreadCommentCounts.get(thread.id) ?? 0).toLocaleString()));
        const commentIcon = makeElement("span", "material-symbols-outlined text-sm leading-none text-zinc-400", "mode_comment");
        commentIcon.setAttribute("aria-hidden", "true");
        commentCount.append(commentIcon);
        meta.append(time, commentCount);
        link.append(detail, meta);
        elements.recentThreadList.append(link);
    }
}

async function loadRecentThreads() {
    const { data, error } = await supabase
        .from("forum_threads")
        .select("id, title, created_at, forum_profiles(user_id, username, chess_username, is_staff, is_owner), forum_boards!inner(name, slug)")
        .order("created_at", { ascending: false })
        .limit(4);
    if (error) throw error;

    await loadStoreRankBadges(data.map((thread) => thread.forum_profiles?.user_id));
    recentThreadCommentCounts = new Map();
    if (data.length) {
        const { data: counts, error: countError } = await supabase
            .from("forum_thread_comment_counts")
            .select("thread_id, comment_count")
            .in("thread_id", data.map((thread) => thread.id));
        if (countError) throw countError;
        recentThreadCommentCounts = new Map(
            counts.map((row) => [row.thread_id, Number(row.comment_count)]),
        );
    }
    renderRecentThreads(data);
    elements.latestThread.textContent = data.length ? formattedDate(data[0].created_at) : "None yet";
}

async function loadStats() {
    const [boardResult, threadResult, commentResult, memberResult] = await Promise.all([
        supabase.from("forum_boards").select("id", { count: "exact", head: true }),
        supabase.from("forum_threads").select("id", { count: "exact", head: true }),
        supabase.from("forum_comments").select("id", { count: "exact", head: true }),
        supabase.from("forum_profiles").select("user_id", { count: "exact", head: true }),
    ]);
    const error = boardResult.error || threadResult.error || commentResult.error || memberResult.error;
    if (error) throw error;

    elements.boardCount.textContent = (boardResult.count ?? 0).toLocaleString();
    elements.threadCount.textContent = (threadResult.count ?? 0).toLocaleString();
    elements.commentCount.textContent = (commentResult.count ?? 0).toLocaleString();
    elements.memberCount.textContent = (memberResult.count ?? 0).toLocaleString();
    elements.statsStatus.textContent = "";
}

function threadCountFor(threadId) {
    return threadCommentCounts.get(threadId) ?? 0;
}

function renderBoardThreads() {
    const searchTerm = elements.search.value.trim().toLocaleLowerCase();
    const visibleThreads = currentThreads.filter((thread) =>
        `${thread.title} ${thread.subtitle} ${thread.body} ${usernameFor(thread)}`
            .toLocaleLowerCase()
            .includes(searchTerm),
    );

    elements.boardThreadList.replaceChildren();
    if (!visibleThreads.length) {
        const message = searchTerm
            ? "No posts match your search."
            : (isStaff || isOwner ? "No posts here yet. Be the first to publish one!" : "No posts here yet.");
        elements.boardThreadList.append(
            makeElement("p", "p-6 text-sm text-zinc-400 font-tech", message),
        );
        return;
    }

    for (const thread of visibleThreads) {
        const row = makeElement("article", "group flex min-w-0 items-center gap-3 rounded-none odd:bg-white/[0.02] even:bg-white/[0.08] px-2 py-2 transition-colors first:rounded-t-none last:rounded-b-3xl hover:bg-white/[0.12]");
        const link = makeElement(
            "a",
            "flex min-w-0 flex-1 items-center gap-3 rounded-sm px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
        );
        link.href = forumUrl(currentBoard.slug, thread.id);
        link.setAttribute("aria-label", `Open post: ${thread.title}`);
        const detail = makeElement("span", "min-w-0 flex-1");
        detail.append(makeElement("span", "block truncate text-sm font-semibold text-zinc-200 transition-colors group-hover:text-white font-tech", thread.title));
        const byline = makeElement("span", "flex min-w-0 items-center gap-2 text-[10px] leading-tight text-zinc-500 font-tech");
        byline.append(makeElement("span", "min-w-0 truncate", `by ${usernameFor(thread)}`));
        appendProfileBadges(byline, thread.forum_profiles);
        detail.append(byline);
        link.append(detail);
        const meta = makeElement("span", "flex shrink-0 items-center gap-2 text-xs text-zinc-400 font-tech sm:gap-4");
        const time = makeElement("time", "whitespace-nowrap", relativeDate(thread.created_at));
        time.dateTime = thread.created_at;
        time.title = formattedDate(thread.created_at);
        meta.append(time);
        const commentCount = makeElement("span", "inline-flex min-w-8 items-center justify-end gap-1 whitespace-nowrap");
        commentCount.append(makeElement("span", "", threadCountFor(thread.id).toLocaleString()));
        const commentIcon = makeElement("span", "material-symbols-outlined text-sm leading-none text-zinc-400", "mode_comment");
        commentIcon.setAttribute("aria-hidden", "true");
        commentCount.append(commentIcon);
        meta.append(commentCount);
        link.append(meta);
        row.append(link);
        if (isStaff) {
            const actions = makeElement("div", "ml-2 flex shrink-0 items-center");
            actions.append(makeDeleteButton("Delete this post", () => deleteThread(thread), { solid: true }));
            row.append(actions);
        }
        elements.boardThreadList.append(row);
    }
}

function commentCountLabel(count) {
    return `${count.toLocaleString()} ${count === 1 ? "comment" : "comments"}`;
}

function renderComments(comments) {
    elements.commentList.replaceChildren();
    elements.threadCommentCount.textContent = commentCountLabel(comments.length);
    if (!comments.length) {
        elements.commentList.append(
            makeElement("p", "text-sm text-zinc-400 font-tech", "Nothing here! Be the first to say it!"),
        );
        return;
    }

    for (const comment of comments) {
        const item = makeElement("article", "rounded-xl border border-white/5 bg-white/[0.03] p-4");
        const meta = makeElement("div", "mb-2 flex min-w-0 items-center justify-between gap-3");
        const authorMeta = makeElement("div", "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-widest text-zinc-500 font-tech");
        appendAuthorName(authorMeta, comment, "text-zinc-300");
        authorMeta.append(makeElement("time", "whitespace-nowrap", formattedDate(comment.created_at)));
        meta.append(authorMeta);
        if (isStaff) {
            const deleteButton = makeElement(
                "button",
                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60",
            );
            deleteButton.type = "button";
            deleteButton.setAttribute("aria-label", "Delete this comment");
            deleteButton.title = "Delete this comment";
            const deleteIcon = makeElement("span", "material-symbols-outlined text-xl leading-none", "delete");
            deleteIcon.setAttribute("aria-hidden", "true");
            deleteButton.append(deleteIcon);
            deleteButton.addEventListener("click", () => deleteComment(comment));
            meta.append(deleteButton);
        }
        item.append(
            meta,
            makeElement("p", "text-sm text-zinc-200 font-tech whitespace-pre-wrap break-words", comment.body),
        );
        elements.commentList.append(item);
    }
}

async function loadComments(threadId) {
    const { data, error, count } = await supabase
        .from("forum_comments")
        .select("id, body, created_at, forum_profiles(user_id, username, chess_username, avatar_url, is_staff, is_owner)", { count: "exact" })
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true })
        .limit(500);
    if (error) throw error;

    if (currentThread?.id === threadId) {
        await loadStoreRankBadges(data.map((comment) => comment.forum_profiles?.user_id));
        renderComments(data);
        elements.threadCommentCount.textContent = commentCountLabel(Number(count ?? data.length));
    }
}

async function loadBoardThreadCounts(threads) {
    threadCommentCounts = new Map();
    if (!threads.length) return;

    const batchSize = 500;
    for (let offset = 0; offset < threads.length; offset += batchSize) {
        const batch = threads.slice(offset, offset + batchSize);
        const { data, error } = await supabase
            .from("forum_thread_comment_counts")
            .select("thread_id, comment_count")
            .in("thread_id", batch.map((thread) => thread.id));
        if (error) throw error;
        for (const row of data) {
            threadCommentCounts.set(row.thread_id, Number(row.comment_count));
        }
    }
}

function renderBoardRoute() {
    const params = new URLSearchParams(window.location.search);
    const boardSlug = params.get("board");
    const threadId = params.get("thread");
    const category = params.get("category");
    currentBoard = boards.find((board) => board.slug === boardSlug) || null;

    elements.boardDirectory.classList.toggle("hidden", Boolean(boardSlug));
    elements.boardView.classList.toggle("hidden", !boardSlug);
    elements.threadView.classList.toggle("hidden", !threadId);
    elements.boardThreadList.classList.toggle("hidden", Boolean(threadId));
    elements.createThreadForm.classList.add("hidden");
    elements.boardBreadcrumbBoardSeparator.classList.toggle("hidden", !currentBoard);
    elements.boardBreadcrumbBoard.classList.toggle("hidden", !currentBoard);
    elements.boardBreadcrumbThreadSeparator.classList.add("hidden");
    elements.boardBreadcrumbThread.classList.add("hidden");

    if (!boardSlug) return;
    if (!currentBoard) {
        elements.boardTitle.textContent = "Forum not found";
        elements.boardHeading.textContent = "";
        elements.deleteBoardButton.classList.add("hidden");
        elements.boardThreadList.classList.remove("hidden");
        elements.boardThreadList.replaceChildren(
            makeElement("p", "p-6 text-sm text-zinc-400 font-tech", "This forum does not exist or is unavailable."),
        );
        elements.createThreadForm.classList.add("hidden");
        return;
    }

    elements.boardIcon.textContent = currentBoard.icon;
    applyBoardIconStyle(elements.boardIcon, currentBoard.icon, false);
    elements.boardHeading.textContent = headings[currentBoard.heading];
    elements.boardTitle.textContent = currentBoard.name;
    elements.boardCreatePostLink.textContent = "New Post";
    elements.boardCreatePostLink.classList.toggle(
        "hidden",
        Boolean(threadId) || !currentUser || !currentProfile?.chess_username,
    );
    elements.boardCategoryLink.textContent = headings[currentBoard.heading];
    elements.boardCategoryLink.href = categoryUrl(currentBoard.heading);
    elements.boardBreadcrumbBoard.textContent = currentBoard.name;
    elements.boardBreadcrumbBoard.href = forumUrl(currentBoard.slug);
    elements.boardBreadcrumbThreadSeparator.classList.toggle("hidden", !threadId);
    elements.boardBreadcrumbThread.classList.toggle("hidden", !threadId);
    elements.boardBreadcrumbThread.textContent = threadId ? "Post" : "";
    elements.deleteBoardButton.classList.toggle("hidden", !isStaff);
    elements.boardAccessNote.textContent = currentBoard.private_posts
        ? "Forums here are private. Only the author and authorized staff can view or comment."
        : currentBoard.description;
    elements.backToBoard.href = forumUrl(currentBoard.slug);
    setStatus(
        elements.threadFormStatus,
        currentBoard.private_posts
            ? "Only you and authorized staff will be able to view posts in this forum."
            : isStaff || isOwner
                ? "You can create posts here."
                : "Posts are created by staff and the owner.",
    );
}

async function loadBoardPage() {
    renderBoardRoute();
    if (!currentBoard) return;

    currentThread = null;
    const params = new URLSearchParams(window.location.search);
    const threadId = params.get("thread");
    elements.boardViewStatus.textContent = "";
    if (threadId) {
        elements.createThreadForm.classList.add("hidden");
        elements.boardThreadList.classList.add("hidden");
        elements.threadView.classList.remove("hidden");

        const { data: thread, error } = await supabase
            .from("forum_threads")
            .select("id, title, subtitle, body, user_id, created_at, forum_profiles(user_id, username, chess_username, avatar_url, is_staff, is_owner)")
            .eq("id", threadId)
            .eq("board_id", currentBoard.id)
            .maybeSingle();
        if (error) throw error;
        if (!thread) {
            elements.threadView.classList.add("hidden");
            elements.boardViewStatus.textContent = "This post is unavailable or you do not have access.";
            elements.boardThreadList.classList.remove("hidden");
            elements.boardThreadList.replaceChildren(
                makeElement("p", "p-6 text-sm text-zinc-400 font-tech", "This post is unavailable or you do not have access."),
            );
            elements.commentList.replaceChildren();
            return;
        }

        currentThread = thread;
        await loadStoreRankBadges([thread.forum_profiles?.user_id]);
        elements.threadViewTitle.textContent = thread.title;
        elements.threadViewSubtitle.textContent = thread.subtitle || "";
        elements.threadViewSubtitle.classList.toggle("hidden", !thread.subtitle);
        elements.boardBreadcrumbThread.textContent = thread.title;
        elements.threadViewAuthor.replaceChildren();
        appendAuthorName(elements.threadViewAuthor, thread);
        elements.threadViewAuthor.append(makeElement("span", "", ` · ${formattedDate(thread.created_at)}`));
        elements.deleteThreadButton.classList.toggle("hidden", !isStaff);
        elements.threadViewBody.textContent = thread.body;
        setStatus(
            elements.commentStatus,
            currentUser ? "Posting as a signed-in member." : "Sign in to comment.",
        );
        await loadComments(thread.id);
        return;
    }

    currentThread = null;
    elements.threadView.classList.add("hidden");
    elements.deleteThreadButton.classList.add("hidden");
    elements.boardThreadList.classList.remove("hidden");
    elements.boardThreadList.replaceChildren(
        makeElement("p", "p-6 text-sm text-zinc-400 font-tech", "Loading posts..."),
    );
    const threads = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase
            .from("forum_threads")
            .select("id, title, subtitle, body, user_id, created_at, forum_profiles(user_id, username, chess_username, avatar_url, is_staff, is_owner)")
            .eq("board_id", currentBoard.id)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(offset, offset + pageSize - 1);
        if (error) throw error;
        threads.push(...data);
        if (data.length < pageSize) break;
    }
    currentThreads = threads;
    await loadStoreRankBadges(currentThreads.map((thread) => thread.forum_profiles?.user_id));
    await loadBoardThreadCounts(currentThreads);
    renderBoardThreads();
}

async function refreshForumData() {
    storeRankByUserId = new Map();
    storeRankBadgesLoadedFor = new Set();
    storeRankBadgeLoadFailed = false;
    await loadStaffStatus();
    await loadBoards();
    await loadBoardPage();
    await Promise.all([loadRecentThreads(), loadStats()]);
    forumDataReady = true;
    setStatus(
        elements.connectionStatus,
        storeRankBadgeLoadFailed
            ? "Forums loaded, but purchased rank badges could not be loaded."
            : realtimeConnected ? "Live forums connected." : "Forums loaded.",
        storeRankBadgeLoadFailed,
    );
}

async function loadStaffStatus() {
    if (!currentUser) {
        currentProfile = null;
        isStaff = false;
        isOwner = false;
        updateAuthUI();
        return;
    }

    const [staffResult, profileResult] = await Promise.all([
        supabase.rpc("is_forum_staff"),
        supabase
            .from("forum_profiles")
            .select("is_owner, chess_username, avatar_url")
            .eq("user_id", currentUser.id)
            .single(),
    ]);
    if (staffResult.error) throw staffResult.error;
    if (profileResult.error) throw profileResult.error;
    currentProfile = profileResult.data;
    isStaff = staffResult.data === true;
    isOwner = currentProfile.is_owner === true;
    updateAuthUI();
}

function renderCurrentSearch() {
    if (currentBoard && !new URLSearchParams(window.location.search).has("thread")) {
        renderBoardThreads();
    } else if (!new URLSearchParams(window.location.search).has("board")) {
        renderBoardDirectory();
    }
}

function handleForumError(error) {
    forumDataReady = false;
    const rawMessage = error?.message || "Forum data could not be loaded.";
    const message = rawMessage.includes("forum_boards") && rawMessage.includes("schema cache")
        ? "Forum database setup is incomplete. Run supabase/forums.sql in the Supabase SQL Editor."
        : rawMessage;
    setStatus(elements.connectionStatus, message, true);
    if (currentBoard) setStatus(elements.boardViewStatus, message, true);
    elements.statsStatus.textContent = message;
    elements.recentThreadList.replaceChildren(
        makeElement("p", "p-3 text-xs text-red-400 font-tech", "Could not load recent posts."),
    );
    for (const list of Object.values(boardLists)) {
        list.replaceChildren(makeElement("p", "p-5 text-sm text-red-400 font-tech", message));
    }
}

async function deleteBoard(board) {
    if (!isStaff || !window.confirm(`Delete "${board.name}" and all its discussions and comments?`)) return;
    try {
        const { error } = await supabase.from("forum_boards").delete().eq("id", board.id);
        if (error) throw error;
        window.location.assign(forumUrl());
    } catch (error) {
        setStatus(
            currentBoard ? elements.boardViewStatus : elements.connectionStatus,
            error.message || "Could not delete the forum.",
            true,
        );
    }
}

async function deleteThread(thread) {
    if (!isStaff || !window.confirm(`Delete the post "${thread.title}" and all its comments?`)) return;
    try {
        const { error } = await supabase.from("forum_threads").delete().eq("id", thread.id);
        if (error) throw error;
        if (currentThread?.id === thread.id && currentBoard) {
            window.location.assign(forumUrl(currentBoard.slug));
        } else {
            await refreshForumData();
        }
    } catch (error) {
        setStatus(elements.boardViewStatus, error.message || "Could not delete the post.", true);
    }
}

async function deleteComment(comment) {
    if (!isStaff || !window.confirm("Delete this comment?")) return;
    try {
        const { error } = await supabase.from("forum_comments").delete().eq("id", comment.id);
        if (error) throw error;
        if (currentThread) await loadComments(currentThread.id);
        await Promise.all([loadBoards(), loadRecentThreads(), loadStats()]);
    } catch (error) {
        setStatus(elements.commentStatus, error.message || "Could not delete the comment.", true);
    }
}

elements.authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    elements.authSubmit.disabled = true;
    setStatus(
        elements.authStatus,
        isSigningUp ? "Verifying PurpleChess membership..." : "Signing in...",
    );

    try {
        const email = document.getElementById("auth-email").value.trim();
        const password = document.getElementById("auth-password").value;
        const chessProfile = isSigningUp
            ? await verifyPurpleChessAccount(elements.authChessUsername.value)
            : null;
        if (isSigningUp) setStatus(elements.authStatus, "Creating your account...");
        const result = isSigningUp
            ? await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        username: chessProfile.username,
                        chess_username: chessProfile.username,
                        avatar_url: chessProfile.avatarUrl,
                    },
                    emailRedirectTo: window.location.href.split("#")[0],
                },
            })
            : await supabase.auth.signInWithPassword({ email, password });

        if (result.error) throw result.error;
        if (isSigningUp && !result.data.session) {
            setAuthMode(false);
            setStatus(elements.authStatus, "Account created. Check your email to confirm it, then sign in.");
        } else {
            setStatus(elements.authStatus, isSigningUp ? "Account created and signed in." : "Signed in.");
        }
    } catch (error) {
        setStatus(elements.authStatus, error.message || "Authentication failed.", true);
    } finally {
        elements.authSubmit.disabled = false;
    }
});

elements.chessProfileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser) {
        setStatus(elements.profileChessStatus, "Sign in before linking a Chess.com account.", true);
        return;
    }

    elements.profileChessSubmit.disabled = true;
    setStatus(elements.profileChessStatus, "Verifying PurpleChess membership...");
    try {
        const chessProfile = await verifyPurpleChessAccount(elements.profileChessUsername.value);
        setStatus(elements.profileChessStatus, "Saving your Chess.com profile...");
        const { data, error } = await supabase
            .from("forum_profiles")
            .update({
                chess_username: chessProfile.username,
                avatar_url: chessProfile.avatarUrl,
            })
            .eq("user_id", currentUser.id)
            .select("chess_username, avatar_url, is_owner")
            .single();
        if (error) throw error;

        currentProfile = data;
        await refreshForumData();
        setStatus(elements.connectionStatus, `Chess.com account linked: ${chessProfile.username}.`);
    } catch (error) {
        setStatus(
            currentProfile?.chess_username ? elements.connectionStatus : elements.profileChessStatus,
            error.message || "Could not link your Chess.com account.",
            true,
        );
    } finally {
        elements.profileChessSubmit.disabled = false;
    }
});

elements.authToggle.addEventListener("click", () => setAuthMode(!isSigningUp));

elements.authSignout.addEventListener("click", async () => {
    elements.authSignout.disabled = true;
    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        setStatus(elements.authStatus, "You have signed out.");
    } catch (error) {
        setStatus(elements.authStatus, error.message || "Could not sign out.", true);
    } finally {
        elements.authSignout.disabled = false;
    }
});

elements.deleteBoardButton.addEventListener("click", () => {
    if (currentBoard) deleteBoard(currentBoard);
});

elements.deleteThreadButton.addEventListener("click", () => {
    if (currentThread) deleteThread(currentThread);
});

elements.createBoardToggle.addEventListener("click", () => {
    elements.createBoardForm.classList.toggle("hidden");
});

elements.newBoardIcon.addEventListener("change", updateBoardIconPreview);
updateBoardIconPreview();

elements.createBoardForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!isStaff && !isOwner) {
        setStatus(elements.createBoardStatus, "Only staff and the owner can create section forums.", true);
        return;
    }

    elements.createBoardSubmit.disabled = true;
    setStatus(elements.createBoardStatus, "Creating forum...");
    try {
        const name = elements.newBoardName.value.trim();
        const description = elements.newBoardDescription.value.trim();
        if (!description) throw new Error("Enter a subheading for this forum.");
        const baseSlug = name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const slug = `${baseSlug || "forum"}-${crypto.randomUUID().slice(0, 8)}`;
        const { data, error } = await supabase
            .from("forum_boards")
            .insert({
                slug,
                heading: elements.newBoardHeading.value,
                name,
                description,
                icon: elements.newBoardIcon.value,
                created_by: currentUser.id,
            })
            .select("slug")
            .single();
        if (error) throw error;
        window.location.assign(forumUrl(data.slug));
    } catch (error) {
        setStatus(elements.createBoardStatus, error.message || "Could not create the forum.", true);
    } finally {
        elements.createBoardSubmit.disabled = !(isStaff || isOwner);
    }
});

elements.boardCreatePostLink.addEventListener("click", () => {
    elements.createThreadForm.classList.remove("hidden");
    elements.createThreadForm.scrollIntoView({ behavior: "smooth", block: "start" });
    elements.threadTitle.focus({ preventScroll: true });
});

elements.threadCancel.addEventListener("click", () => {
    elements.createThreadForm.reset();
    elements.createThreadForm.classList.add("hidden");
});

elements.createThreadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser || !currentProfile?.chess_username || !currentBoard) {
        setStatus(elements.threadFormStatus, "Sign in and link your Chess.com account to create a post.", true);
        return;
    }

    elements.threadSubmit.disabled = true;
    setStatus(elements.threadFormStatus, "Publishing post...");
    try {
        const { data, error } = await supabase
            .from("forum_threads")
            .insert({
                board_id: currentBoard.id,
                title: elements.threadTitle.value.trim(),
                subtitle: elements.threadSubtitle.value.trim(),
                body: elements.threadBody.value.trim(),
            })
            .select("id")
            .single();
        if (error) throw error;
        elements.createThreadForm.reset();
        setStatus(elements.threadFormStatus, "Post published. Opening it...");
        window.location.assign(forumUrl(currentBoard.slug, data.id));
    } catch (error) {
        setStatus(elements.threadFormStatus, error.message || "Could not publish the post.", true);
    } finally {
        elements.threadSubmit.disabled = !currentUser || !currentProfile?.chess_username;
    }
});

elements.commentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser || !currentProfile?.chess_username || !currentThread) {
        setStatus(elements.commentStatus, "Sign in and link a verified Chess.com account before commenting.", true);
        return;
    }

    elements.commentSubmit.disabled = true;
    setStatus(elements.commentStatus, "Publishing comment...");
    try {
        const { error } = await supabase.from("forum_comments").insert({
            thread_id: currentThread.id,
            body: elements.commentBody.value.trim(),
        });
        if (error) throw error;
        elements.commentForm.reset();
        setStatus(elements.commentStatus, "Comment posted.");
        await loadComments(currentThread.id).catch((refreshError) => {
            setStatus(elements.commentStatus, `Comment posted, but the list could not refresh: ${refreshError.message}`, true);
        });
        await Promise.all([loadBoards(), loadRecentThreads(), loadStats()]).catch((refreshError) => {
            elements.statsStatus.textContent = `Comment posted, but the post counts could not refresh: ${refreshError.message}`;
        });
    } catch (error) {
        setStatus(elements.commentStatus, error.message || "Could not publish the comment.", true);
    } finally {
        elements.commentSubmit.disabled = !currentUser || !currentProfile?.chess_username;
    }
});

elements.search.addEventListener("input", renderCurrentSearch);
elements.searchButton.addEventListener("click", () => {
    const target = currentBoard ? elements.boardThreadList : elements.boardDirectory;
    target.scrollIntoView({ behavior: "smooth" });
    renderCurrentSearch();
});

window.addEventListener("popstate", () => {
    refreshForumData().catch(handleForumError);
});

supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    currentProfile = null;
    isStaff = false;
    isOwner = false;
    updateAuthUI();
    window.setTimeout(() => refreshForumData().catch(handleForumError), 0);
});

setAuthMode(false);
clearStaticBoardRows();
supabase.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    currentUser = data.session?.user || null;
    updateAuthUI();
    return refreshForumData();
}).catch(handleForumError);

supabase
    .channel("purplechess-forums")
    .on("postgres_changes", { event: "*", schema: "public", table: "forum_boards" }, () => {
        refreshForumData().catch(handleForumError);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "forum_threads" }, () => {
        refreshForumData().catch(handleForumError);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "forum_comments" }, (payload) => {
        const changedThreadId = payload.new?.thread_id || payload.old?.thread_id;
        refreshForumData().catch(handleForumError);
        if (currentThread && currentThread.id === changedThreadId) {
            loadComments(currentThread.id).catch(handleForumError);
        }
    })
    .subscribe((status) => {
        if (status === "SUBSCRIBED") {
            realtimeConnected = true;
            if (forumDataReady) setStatus(elements.connectionStatus, "Live forums connected.");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            realtimeConnected = false;
            setStatus(elements.connectionStatus, `Live updates unavailable (${status}).`, true);
        }
    });
