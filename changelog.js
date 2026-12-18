import { supabase } from "./auth/supabase.js";

const adminPanel = document.getElementById("changelog-admin");
const createToggle = document.getElementById("changelog-create-toggle");
const createForm = document.getElementById("changelog-create-form");
const titleInput = document.getElementById("changelog-title-input");
const bodyInput = document.getElementById("changelog-body-input");
const cancelButton = document.getElementById("changelog-cancel");
const submitButton = document.getElementById("changelog-submit");
const adminStatus = document.getElementById("changelog-admin-status");
const accessStatus = document.getElementById("changelog-access-status");
const loadStatus = document.getElementById("changelog-load-status");
const entriesContainer = document.getElementById("dynamic-changelog-entries");

const DEFAULT_AVATAR = "./user-image.007dad08.svg";
const ENTRY_SELECT =
  "id,title,body,entry_date,created_at,created_by,legacy_key,author_name,author_avatar_url,author_is_owner,creator:forum_profiles!changelog_entries_created_by_fkey(username,chess_username,avatar_url,is_owner,is_staff)";
const dateFormatter = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
  day: "numeric",
});

let currentUser = null;
let currentProfile = null;
let hasCreateAccess = false;
let entriesReady = false;
let authCheckVersion = 0;
let savedEntries = [];

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle("error", isError);
}

function safeAvatarUrl(value) {
  if (typeof value !== "string") return DEFAULT_AVATAR;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "images.chesscomfiles.com"
      ? url.href
      : DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

function formatAuthorName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  return name.toLowerCase() === "dasnoopz" ? "Dasnoopz" : name;
}

function makeTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function createOwnerBadge() {
  const badge = makeTextElement("span", "owner-badge", "");
  const icon = document.createElement("img");
  icon.className = "owner-badge__icon";
  icon.src = "./PurpleChess - Staff_files/yellow-staff-D5iQacFY.png";
  icon.alt = "";
  icon.setAttribute("aria-hidden", "true");
  badge.append(icon, makeTextElement("span", "owner-badge__label", "OWNER"));
  badge.setAttribute("aria-label", "PurpleChess owner");
  badge.title = "PurpleChess owner";
  return badge;
}

function createStaffBadge() {
  const badge = makeTextElement("span", "sidebar-auth-tag", "STAFF");
  badge.setAttribute("aria-label", "PurpleChess staff");
  badge.title = "PurpleChess staff";
  return badge;
}

function appendBody(content, body) {
  let list = null;

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      list = null;
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("• ")) {
      if (!list) {
        list = document.createElement("ul");
        content.append(list);
      }
      list.append(makeTextElement("li", "", line.slice(2).trim()));
      continue;
    }

    list = null;
    content.append(makeTextElement("p", "", line));
  }
}

function createTrashIcon() {
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("fill", "none");
  icon.setAttribute("aria-hidden", "true");

  for (const pathData of [
    "M3 6h18",
    "M8 6V4h8v2",
    "M19 6l-1 14H6L5 6",
    "M10 11v5M14 11v5",
  ]) {
    const path = document.createElementNS(namespace, "path");
    path.setAttribute("d", pathData);
    icon.append(path);
  }
  return icon;
}

function renderEntry(entry) {
  const timeline = document.createElement("div");
  timeline.className = "changelog-timeline";

  const card = document.createElement("article");
  card.className = "changelog-entry animate-float-in delay-3";

  const entryDate = new Date(`${entry.entry_date}T00:00:00Z`);
  const formattedDate = Number.isNaN(entryDate.getTime())
    ? "Date unavailable"
    : dateFormatter.format(entryDate);
  card.append(makeTextElement("div", "changelog-date", formattedDate));

  const creator = Array.isArray(entry.creator)
    ? entry.creator[0]
    : entry.creator;
  const authorName = formatAuthorName(
    entry.author_name || creator?.chess_username || creator?.username,
  ) || "PurpleChess member";
  const author = document.createElement("div");
  author.className = "changelog-author";

  const avatar = document.createElement("img");
  avatar.src = safeAvatarUrl(entry.author_avatar_url || creator?.avatar_url);
  avatar.alt = `${authorName}'s Chess.com profile picture`;
  avatar.loading = "lazy";
  avatar.referrerPolicy = "no-referrer";
  avatar.addEventListener("error", () => {
    avatar.src = DEFAULT_AVATAR;
  }, { once: true });

  author.append(avatar, makeTextElement("span", "changelog-author-name", authorName));
  const isOwner =
    entry.author_is_owner === true ||
    creator?.is_owner === true ||
    authorName.toLowerCase() === "dasnoopz";
  if (isOwner) author.append(createOwnerBadge());
  else if (creator?.is_staff === true) author.append(createStaffBadge());
  card.append(author);

  const content = document.createElement("div");
  content.className = "changelog-content";
  content.append(makeTextElement("h2", "", entry.title));
  appendBody(content, entry.body);
  card.append(content);

  if (hasCreateAccess) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "changelog-delete-button";
    deleteButton.type = "button";
    deleteButton.title = "Delete card";
    deleteButton.setAttribute("aria-label", `Delete card: ${entry.title}`);
    deleteButton.append(createTrashIcon());
    deleteButton.addEventListener("click", () => {
      void deleteEntry(entry, deleteButton);
    });
    card.append(deleteButton);
  }

  timeline.append(card);
  return timeline;
}

function renderSavedEntries() {
  entriesContainer.replaceChildren(...savedEntries.map(renderEntry));
  document.dispatchEvent(new Event("changelog:updated"));
}

async function loadEntries() {
  const { data, error } = await supabase
    .from("changelog_entries")
    .select(ENTRY_SELECT)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load changelog entries:", error);
    showStatus(loadStatus, "Saved changelog cards could not be loaded.", true);
    return;
  }

  loadStatus.hidden = true;
  entriesReady = true;
  document.querySelectorAll(".changelog-static-fallback").forEach((entry) => entry.remove());
  savedEntries = data;
  adminPanel.hidden = !hasCreateAccess;
  renderSavedEntries();
}

async function deleteEntry(entry, button) {
  if (!hasCreateAccess || !entriesReady || !currentUser) {
    showStatus(adminStatus, "Your account is not permitted to delete cards.", true);
    return;
  }

  const entryIndex = savedEntries.findIndex(
    (savedEntry) => String(savedEntry.id) === String(entry.id),
  );
  if (entryIndex < 0) return;
  button.disabled = true;
  savedEntries.splice(entryIndex, 1);
  renderSavedEntries();
  showStatus(adminStatus, "Deleting changelog card...");
  try {
    const { count, error } = await supabase
      .from("changelog_entries")
    .delete({ count: "exact" })
    .eq("id", entry.id);

    if (error) throw error;
    if (count !== 1) throw new Error("No changelog card was deleted.");

    showStatus(adminStatus, "Changelog card deleted.");
  } catch (error) {
    console.error("Could not delete changelog card:", error);
    savedEntries.splice(Math.min(entryIndex, savedEntries.length), 0, entry);
    renderSavedEntries();
    createForm.hidden = false;
    createToggle.setAttribute("aria-expanded", "true");
    const message = error?.code === "42501"
      ? "Delete access is not enabled yet. Run the latest changelog.sql migration in Supabase."
      : "The changelog card could not be deleted. Please try again.";
    showStatus(adminStatus, message, true);
  } finally {
    button.disabled = false;
  }
}

async function syncAuthorization(session) {
  const checkVersion = ++authCheckVersion;
  currentUser = session?.user ?? null;
  currentProfile = null;
  hasCreateAccess = false;
  adminPanel.hidden = true;
  accessStatus.hidden = true;
  renderSavedEntries();

  if (!currentUser) return;

  let staffResult;
  let profileResult;
  try {
    [staffResult, profileResult] = await Promise.all([
      supabase.rpc("is_forum_staff"),
      supabase
        .from("forum_profiles")
        .select("username, chess_username, avatar_url, is_owner")
        .eq("user_id", currentUser.id)
        .maybeSingle(),
    ]);
  } catch (error) {
    if (checkVersion !== authCheckVersion) return;
    throw error;
  }
  if (checkVersion !== authCheckVersion) return;
  if (staffResult.error) throw staffResult.error;
  if (profileResult.error) throw profileResult.error;

  currentProfile = profileResult.data;
  hasCreateAccess =
    staffResult.data === true || currentProfile?.is_owner === true;
  adminPanel.hidden = !hasCreateAccess || !entriesReady;
  renderSavedEntries();
}

function reportAuthorizationError(error) {
  console.error("Could not verify changelog permissions:", error);
  adminPanel.hidden = true;
  showStatus(
    accessStatus,
    "Your changelog permissions could not be verified. Please reload the page.",
    true,
  );
}

createToggle.addEventListener("click", () => {
  createForm.hidden = !createForm.hidden;
  createToggle.setAttribute("aria-expanded", String(!createForm.hidden));
  if (!createForm.hidden) {
    showStatus(adminStatus, "");
    titleInput.focus();
  }
});

document.addEventListener("click", (event) => {
  if (createForm.hidden) return;
  const target = event.target;
  if (
    target instanceof Node
    && (createForm.contains(target) || createToggle.contains(target))
  ) {
    return;
  }
  createForm.hidden = true;
  createToggle.setAttribute("aria-expanded", "false");
});

cancelButton.addEventListener("click", () => {
  createForm.reset();
  createForm.hidden = true;
  createToggle.setAttribute("aria-expanded", "false");
  showStatus(adminStatus, "");
});

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasCreateAccess || !entriesReady || !currentUser || !currentProfile) {
    showStatus(adminStatus, "Your account is not permitted to create cards.", true);
    return;
  }

  const title = titleInput.value.trim();
  const body = bodyInput.value.trim();
  if (!title || !body) {
    showStatus(adminStatus, "Enter both a title and details.", true);
    return;
  }

  submitButton.disabled = true;
  showStatus(adminStatus, "Publishing changelog card...");
  try {
    const { data, error } = await supabase
      .from("changelog_entries")
      .insert({
        title,
        body,
        created_by: currentUser.id,
      })
      .select(ENTRY_SELECT)
      .single();

    if (error) throw error;

    savedEntries.unshift(data);
    renderSavedEntries();
    createForm.reset();
    showStatus(adminStatus, "Changelog card published.");
    document.getElementById("changelog-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
    console.error("Could not publish changelog card:", error);
    showStatus(
      adminStatus,
      "The changelog card could not be published. Please try again.",
      true,
    );
  } finally {
    submitButton.disabled = false;
  }
});

supabase.auth.onAuthStateChange((_event, session) => {
  queueMicrotask(() => {
    syncAuthorization(session).catch(reportAuthorizationError);
  });
});

void loadEntries().catch((error) => {
  console.error("Could not load changelog entries:", error);
  showStatus(loadStatus, "Saved changelog cards could not be loaded.", true);
});
void supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    reportAuthorizationError(error);
    return;
  }
  return syncAuthorization(data.session).catch(reportAuthorizationError);
});
