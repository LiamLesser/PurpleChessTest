import { supabase } from "../auth/supabase.js";

const COMMUNITY_RANKS = new Set(["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"]);
const RANK_TERM_PRICES = Object.freeze({
    "VIP Rank": { "6 Months": 500, "1 Year": 1000, "1 Year 6 Months": 1500, "2 Years": 2000 },
    "MVP Rank": { "6 Months": 1200, "1 Year": 2400, "1 Year 6 Months": 3600, "2 Years": 4800 },
    "Titan Rank": { "6 Months": 2600, "1 Year": 5200, "1 Year 6 Months": 7800, "2 Years": 10400 },
    "Legend Rank": { "6 Months": 5250, "1 Year": 10500, "1 Year 6 Months": 15750, "2 Years": 21000 },
});
const RANK_TERMS = ["6 Months", "1 Year", "1 Year 6 Months", "2 Years"];
const OWNER_KEY_TYPES = ["rare", "epic", "ultimate", "legend"];
const OWNER_KEY_AMOUNT_CHOICES = [1, 5, 10, 25, 50, 100];
const OWNER_PURPLECOIN_AMOUNT_CHOICES = [100, 500, 1000, 5000, 10000];
const RANK_PURCHASE_ITEMS = new Set(
    Object.entries(RANK_TERM_PRICES).flatMap(([rank, prices]) =>
        Object.keys(prices).map((term) => `${rank} (${term})`)),
);
const KEY_PURCHASE_ITEMS = new Set([
    "5x Rare Keys",
    "5x Epic Keys",
    "5x Ultimate Keys",
    "5x Legend Keys",
]);
const STORE_PURCHASE_ITEMS = new Set([...RANK_PURCHASE_ITEMS, ...KEY_PURCHASE_ITEMS]);
const LEGACY_LIFETIME_RANK_ITEMS = new Set(
    [...COMMUNITY_RANKS].map((rank) => `${rank} (Lifetime)`),
);
const RANK_ACTIVITY_ITEMS = new Set([
    ...COMMUNITY_RANKS,
    ...RANK_PURCHASE_ITEMS,
    ...LEGACY_LIFETIME_RANK_ITEMS,
]);
const STORE_CATALOG = Object.freeze({
    ...Object.fromEntries(Object.entries(RANK_TERM_PRICES).flatMap(([rank, prices]) =>
        Object.entries(prices).map(([term, price]) => [`${rank} (${term})`, price]))),
    "5x Rare Keys": 500,
    "5x Epic Keys": 1000,
    "5x Ultimate Keys": 2000,
    "5x Legend Keys": 3500,
    "500 Coins": 200,
    "1200 Coins": 1000,
    "3500 Coins": 2500,
    "7500 Coins": 4500,
    "Starter Bundle": 1300,
    "Builder Bundle": 2000,
    "Season Pass": 3000,
    "Ultimate Bundle": 5000,
});
const OWNER_COMMAND_SUGGESTIONS = [
    { command: "/balance", syntax: "/balance", description: "Show this account's balance", operation: "balance" },
    { command: "/pay", syntax: "/pay <amount>", description: "Add PurpleCoin (shortcut for /give pc)", operation: "pay", continueAutocomplete: true },
    { command: "/give", syntax: "/give", inputValue: "/give ", description: "Choose what to grant", continueAutocomplete: true },
    { command: "/keys", syntax: "/keys [key type]", description: "Show this account's key inventory", continueAutocomplete: true },
    { command: "/givekeys", syntax: "/givekeys <key type> <amount>", description: "Add keys (shortcut for /give key)", continueAutocomplete: true },
    { command: "/takekeys", syntax: "/takekeys <key type> <amount>", description: "Remove keys from this account", continueAutocomplete: true },
    { command: "/setkeys", syntax: "/setkeys <key type> <amount>", description: "Set this account's key count", continueAutocomplete: true },
    { command: "/take", syntax: "/take <amount>", description: "Remove PurpleCoin from this account", operation: "take", continueAutocomplete: true },
    { command: "/setbalance", syntax: "/setbalance <amount>", description: "Set the balance to an exact amount", operation: "setbalance", continueAutocomplete: true },
    { command: "/clear", syntax: "/clear", description: "Set this account's balance to zero", operation: "setbalance" },
    { command: "/whois", syntax: "/whois", description: "Show account details" },
    { command: "/refresh", syntax: "/refresh", description: "Recalculate balance from Chess.com games" },
    { command: "/history", syntax: "/history", description: "Reload account command and purchase history" },
    { command: "/help", syntax: "/help", description: "Show command formats" },
];
const OWNER_GIVE_TYPE_SUGGESTIONS = [
    { command: "/give", syntax: "key", inputValue: "/give key ", description: "Grant Server Keys", continueAutocomplete: true },
    { command: "/give", syntax: "pc", inputValue: "/give pc ", description: "Grant PurpleCoins", continueAutocomplete: true },
    { command: "/give", syntax: "rank", inputValue: "/give rank ", description: "Grant a rank for a duration", continueAutocomplete: true },
];
const OWNER_RANK_ALIASES = new Map([
    ["vip", "VIP Rank"],
    ["vip rank", "VIP Rank"],
    ["mvp", "MVP Rank"],
    ["mvp rank", "MVP Rank"],
    ["titan", "Titan Rank"],
    ["titan rank", "Titan Rank"],
    ["legend", "Legend Rank"],
    ["legend rank", "Legend Rank"],
]);
const OWNER_RANK_ALIAS_ENTRIES = [...OWNER_RANK_ALIASES]
    .sort(([left], [right]) => right.length - left.length);
const OWNER_RANK_DURATION_CHOICES = [
    "1 minute",
    "1 hour",
    "1 day",
    "1 week",
    "1 month",
    "3 months",
    "6 months",
    "1 year",
    "1 year 6 months",
    "2 years",
    "lifetime",
];
const OWNER_RANK_SUGGESTIONS = [...COMMUNITY_RANKS].map((rank) => ({
    rank,
    command: `/give rank "${rank}" `,
    syntax: `/give rank "${rank}"`,
    description: "Choose rank, then enter its duration",
    continueAutocomplete: true,
}));
const OWNER_COMMAND_OPERATIONS = Object.fromEntries(
    OWNER_COMMAND_SUGGESTIONS
        .filter((suggestion) => suggestion.operation)
        .map(({ command, operation }) => [command, operation]),
);

const CART_STORAGE_KEY = "purplechess-store-cart";
const elements = {
    accountName: document.getElementById("store-account-name"),
    accountLinkState: document.getElementById("store-account-link-state"),
    PurpleCoinBalance: document.getElementById("store-PurpleCoin-balance"),
    accountAvatar: document.getElementById("store-account-avatar"),
    accountAvatarFallback: document.getElementById("store-account-avatar-fallback"),
    ownerRefill: document.getElementById("store-owner-refill"),
    ownerAccountsToggle: document.getElementById("store-owner-accounts-toggle"),
    ownerAccountsPanel: document.getElementById("owner-accounts-panel"),
    ownerAccountsClose: document.getElementById("owner-accounts-close"),
    ownerAccountsStatus: document.getElementById("owner-accounts-status"),
    ownerAccountSearch: document.getElementById("owner-account-search"),
    ownerAccountCount: document.getElementById("owner-account-count"),
    ownerAccountList: document.getElementById("owner-account-list"),
    ownerSelectedAvatar: document.getElementById("owner-selected-avatar"),
    ownerSelectedAvatarFallback: document.getElementById("owner-selected-avatar-fallback"),
    ownerSelectedName: document.getElementById("owner-selected-name"),
    ownerSelectedChess: document.getElementById("owner-selected-chess"),
    ownerSelectedBalance: document.getElementById("owner-selected-balance"),
    ownerBalanceStatus: document.getElementById("owner-balance-status"),
    ownerRefreshBalance: document.getElementById("owner-refresh-balance"),
    ownerCommandHelp: document.getElementById("owner-command-help"),
    ownerCommandForm: document.getElementById("owner-command-form"),
    ownerCommandInput: document.getElementById("owner-command-input"),
    ownerCommandSuggestions: document.getElementById("owner-command-suggestions"),
    ownerCommandSubmit: document.getElementById("owner-command-submit"),
    ownerCommandLog: document.getElementById("owner-command-log"),
    rankPurchaseRestriction: document.getElementById("rank-purchase-restriction"),
    saleError: document.getElementById("store-sale-load-error"),
    saleBanner: document.getElementById("store-sale-banner"),
    saleBannerFrame: document.getElementById("sale-banner-frame"),
    saleBannerGlow: document.getElementById("sale-banner-glow"),
    saleBannerOrb: document.getElementById("sale-banner-orb"),
    saleIconWrap: document.getElementById("sale-icon-wrap"),
    saleIcon: document.getElementById("sale-icon"),
    saleBadge: document.getElementById("sale-badge"),
    saleTitle: document.getElementById("sale-title"),
    saleDescription: document.getElementById("sale-description"),
    saleSchedule: document.getElementById("sale-schedule"),
    saleDiscount: document.getElementById("sale-discount"),
    saleSideLabel: document.getElementById("sale-side-label"),
    saleCountdown: document.getElementById("sale-countdown"),
    promotionPanel: document.getElementById("owner-promotion-panel"),
    promotionHeader: document.getElementById("owner-promotion-header"),
    promotionDescription: document.getElementById("owner-promotion-description"),
    promotionToggle: document.getElementById("owner-promotion-toggle"),
    promotionToggleIcon: document.getElementById("owner-promotion-toggle-icon"),
    promotionForm: document.getElementById("owner-promotion-form"),
    promotionStatus: document.getElementById("owner-promotion-status"),
    promotionEnabled: document.getElementById("promotion-enabled"),
    promotionTitle: document.getElementById("promotion-title"),
    promotionBadge: document.getElementById("promotion-badge"),
    promotionDescription: document.getElementById("promotion-description"),
    promotionSideLabel: document.getElementById("promotion-side-label"),
    promotionIcon: document.getElementById("promotion-icon"),
    promotionColor: document.getElementById("promotion-color"),
    promotionDiscount: document.getElementById("promotion-discount"),
    promotionStartsAt: document.getElementById("promotion-starts-at"),
    promotionEndsAt: document.getElementById("promotion-ends-at"),
    promotionDelete: document.getElementById("promotion-delete"),
    promotionSave: document.getElementById("promotion-save"),
    accountStatus: document.getElementById("store-account-status"),
    purchaseHistoryHeader: document.getElementById("store-purchase-history-header"),
    purchaseHistoryToggle: document.getElementById("store-purchase-history-toggle"),
    purchaseHistoryToggleIcon: document.getElementById("store-purchase-history-toggle-icon"),
    purchaseHistory: document.getElementById("store-purchase-history"),
    desktopItems: document.getElementById("cart-items"),
    cartCount: document.getElementById("cart-count"),
    cartItemCount: document.getElementById("cart-item-count"),
    cartTotal: document.getElementById("cart-total"),
    cartTotalAmount: document.getElementById("cart-total-amount"),
    cartGrandTotal: document.getElementById("cart-grand-total"),
    checkoutButton: document.getElementById("checkout-button"),
    mobileFab: document.getElementById("mobile-cart-fab"),
    mobileCount: document.getElementById("mobile-cart-count"),
    mobileItems: document.getElementById("mobile-cart-items-list"),
    mobileGrandTotal: document.getElementById("mobile-cart-grand-total"),
    mobileCheckoutButton: document.getElementById("mobile-checkout-btn"),
    drawer: document.getElementById("mobile-cart-drawer"),
    backdrop: document.getElementById("cart-backdrop"),
    drawerContent: document.getElementById("drawer-content"),
    toast: document.getElementById("copy-toast"),
    toastMessage: document.getElementById("toast-message"),
    toastTimeout: document.getElementById("timeout"),
};

let currentSession = null;
let currentAccount = null;
let currentPromotion = null;
let ownerPromotion = null;
let canManagePromotions = false;
let checkoutInProgress = false;
let refillInProgress = false;
let promotionSaveInProgress = false;
let promotionDeleteInProgress = false;
let authStateReady = false;
let accountRequestId = 0;
let ownerAccountsRequestId = 0;
let ownerSelectionRequestId = 0;
let ownerBalanceRequestId = 0;
let ownerAccounts = [];
let ownerSelectedAccount = null;
let ownerSelectedRankPurchases = [];
let ownerBalanceLoading = false;
let ownerCommandInProgress = false;
let ownerRankRemovalInProgress = false;
let ownerCommandSuggestionMatches = [];
let ownerActiveCommandSuggestion = -1;
let accountLoadingUserId = null;
let toastTimeoutId = null;
let renderedPriceMode = "";
let selectedRankTerm = "6 Months";
let rankPurchasesUnavailable = false;
let saleLoadFailed = false;
let serverTimeOffsetMs = 0;

function formatPurpleCoin(value) {
    return `${Number(value).toLocaleString(undefined, {
        maximumFractionDigits: 0,
    })} PurpleCoin`;
}

function normalizePromotion(value) {
    if (value === null) return null;
    if (!value || typeof value !== "object"
        || typeof value.enabled !== "boolean"
        || typeof value.title !== "string"
        || typeof value.badgeText !== "string"
        || typeof value.description !== "string"
        || typeof value.sideLabel !== "string"
        || typeof value.icon !== "string"
        || typeof value.color !== "string"
        || !Number.isInteger(Number(value.discountPercent))
        || typeof value.startsAt !== "string"
        || typeof value.endsAt !== "string") {
        throw new Error("The store returned invalid sale settings.");
    }

    const promotion = {
        enabled: value.enabled,
        title: value.title,
        badgeText: value.badgeText,
        description: value.description,
        sideLabel: value.sideLabel,
        icon: value.icon,
        color: value.color,
        discountPercent: Number(value.discountPercent),
        startsAt: new Date(value.startsAt).toISOString(),
        endsAt: new Date(value.endsAt).toISOString(),
    };
    if (promotion.title.length < 1 || promotion.title.length > 80
        || promotion.badgeText.length < 1 || promotion.badgeText.length > 40
        || promotion.description.length < 1 || promotion.description.length > 240
        || promotion.sideLabel.length < 1 || promotion.sideLabel.length > 40
        || !/^[A-Za-z0-9_]{1,40}$/.test(promotion.icon)
        || !/^#[0-9A-Fa-f]{6}$/.test(promotion.color)
        || promotion.discountPercent < 1 || promotion.discountPercent > 90
        || new Date(promotion.endsAt) <= new Date(promotion.startsAt)) {
        throw new Error("The store returned invalid sale settings.");
    }
    return promotion;
}

function isPromotionActive(promotion, now = currentTime()) {
    return Boolean(promotion?.enabled
        && Date.parse(promotion.startsAt) <= now
        && Date.parse(promotion.endsAt) > now);
}

function updateServerClock(value) {
    const serverTime = Date.parse(value);
    if (!Number.isFinite(serverTime)) {
        throw new Error("The store returned an invalid server time.");
    }
    serverTimeOffsetMs = serverTime - Date.now();
}

function currentTime() {
    return Date.now() + serverTimeOffsetMs;
}

function getSalePrice(itemName) {
    const basePrice = STORE_CATALOG[itemName];
    if (!isPromotionActive(currentPromotion)) return basePrice;
    const percentRemaining = 100 - currentPromotion.discountPercent;
    return Math.max(1, Math.floor((basePrice * percentRemaining + 50) / 100));
}

function formatLocalDateTime(value) {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

function formatCountdown(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const time = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
    return days > 0 ? `${days}d ${time}` : time;
}

function setAccountStatus(message, isError = false) {
    elements.accountStatus.textContent = message;
    elements.accountStatus.classList.toggle("text-red-400", isError);
    elements.accountStatus.classList.toggle("text-zinc-400", !isError);
}

function setPromotionStatus(message, isError = false) {
    elements.promotionStatus.textContent = message;
    elements.promotionStatus.classList.toggle("text-red-400", isError);
    elements.promotionStatus.classList.toggle("text-zinc-400", !isError);
}

function colorWithAlpha(hex, alpha) {
    const red = Number.parseInt(hex.slice(1, 3), 16);
    const green = Number.parseInt(hex.slice(3, 5), 16);
    const blue = Number.parseInt(hex.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function renderProductPrices() {
    const active = isPromotionActive(currentPromotion);
    const mode = `${selectedRankTerm}:${active ? `${currentPromotion.discountPercent}:${currentPromotion.color}` : "regular"}`;
    if (mode === renderedPriceMode) return;
    renderedPriceMode = mode;

    document.querySelectorAll("[data-store-price]").forEach((element) => {
        const itemName = element.dataset.storePrice;
        const basePrice = STORE_CATALOG[itemName];
        if (basePrice === undefined) {
            console.error(`Store price markup references an unknown item: ${itemName}`);
            return;
        }

        element.replaceChildren();
        const originalPrice = document.createElement("span");
        originalPrice.className = "text-zinc-500 line-through text-sm font-tech";
        originalPrice.textContent = formatPurpleCoin(basePrice);
        originalPrice.classList.toggle("hidden", !active);

        const currentPrice = document.createElement("span");
        currentPrice.textContent = formatPurpleCoin(getSalePrice(itemName));
        if (itemName.startsWith("Legend Rank (")) {
            currentPrice.className =
                "text-xl font-bold text-white font-minecraft drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]";
        } else if (["VIP Rank", "MVP Rank", "Titan Rank"].some((rank) => itemName.startsWith(`${rank} (`))) {
            currentPrice.className = "text-xl font-bold text-primary font-minecraft";
        }
        if (active) currentPrice.style.color = currentPromotion.color;

        element.append(originalPrice, currentPrice);
    });
    renderCart();
}

function renderPromotion() {
    const now = currentTime();
    const promotion = currentPromotion;
    const visible = Boolean(promotion?.enabled && Date.parse(promotion.endsAt) > now);
    elements.saleBanner.classList.toggle("hidden", !visible);
    elements.saleError.classList.toggle("hidden", !saleLoadFailed);
    renderProductPrices();

    if (!visible) return;

    const color = promotion.color;
    const startsAt = Date.parse(promotion.startsAt);
    const active = startsAt <= now;
    elements.saleIcon.textContent = promotion.icon;
    elements.saleBadge.textContent = promotion.badgeText;
    elements.saleTitle.textContent = promotion.title;
    elements.saleDescription.textContent = promotion.description;
    elements.saleSchedule.textContent =
        `Starts ${formatLocalDateTime(promotion.startsAt)} · Ends ${formatLocalDateTime(promotion.endsAt)} (local time)`;
    elements.saleDiscount.textContent = `-${promotion.discountPercent}%`;
    elements.saleSideLabel.textContent = promotion.sideLabel;
    const countdownTarget = active ? Date.parse(promotion.endsAt) : startsAt;
    elements.saleCountdown.textContent =
        `${active ? "Ends in" : "Starts in"} ${formatCountdown(countdownTarget - now)}`;

    elements.saleBannerFrame.style.borderColor = colorWithAlpha(color, 0.65);
    elements.saleBannerGlow.style.backgroundImage =
        `linear-gradient(90deg, ${colorWithAlpha(color, 0.18)}, ${colorWithAlpha(color, 0.08)}, transparent)`;
    elements.saleBannerOrb.style.backgroundColor = colorWithAlpha(color, 0.18);
    elements.saleIconWrap.style.background =
        `linear-gradient(135deg, ${colorWithAlpha(color, 0.95)}, ${colorWithAlpha(color, 0.62)})`;
    elements.saleIconWrap.style.boxShadow = `0 0 20px ${colorWithAlpha(color, 0.4)}`;
    elements.saleBadge.style.color = color;
    elements.saleBadge.style.backgroundColor = colorWithAlpha(color, 0.18);
    elements.saleBadge.style.borderColor = colorWithAlpha(color, 0.55);
    elements.saleDiscount.style.color = color;
    elements.saleSideLabel.style.color = colorWithAlpha(color, 0.9);
}

function dateToLocalInput(value) {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function setPromotionForm(promotion) {
    const startsAt = new Date();
    startsAt.setSeconds(0, 0);
    const endsAt = new Date(startsAt.getTime() + 24 * 60 * 60 * 1000);
    const icon = promotion?.icon ?? "local_fire_department";
    if (![...elements.promotionIcon.options].some((option) => option.value === icon)) {
        const savedIcon = document.createElement("option");
        savedIcon.value = icon;
        savedIcon.textContent = `Saved icon (${icon})`;
        elements.promotionIcon.add(savedIcon, 0);
    }
    elements.promotionEnabled.checked = promotion?.enabled ?? false;
    elements.promotionTitle.value = promotion?.title ?? "Flash Sale";
    elements.promotionBadge.value = promotion?.badgeText ?? "Limited Time";
    elements.promotionDescription.value =
        promotion?.description ?? "Enjoy a limited-time discount on every store item.";
    elements.promotionSideLabel.value = promotion?.sideLabel ?? "Automatically applied to all items";
    elements.promotionIcon.value = icon;
    elements.promotionColor.value = promotion?.color ?? "#ef4444";
    elements.promotionDiscount.value = String(promotion?.discountPercent ?? 30);
    elements.promotionStartsAt.value = dateToLocalInput(promotion?.startsAt ?? startsAt.toISOString());
    elements.promotionEndsAt.value = dateToLocalInput(promotion?.endsAt ?? endsAt.toISOString());
}

function updatePromotionDeleteButton() {
    const canDelete = Boolean(ownerPromotion?.enabled);
    elements.promotionDelete.classList.toggle("hidden", !canDelete);
    elements.promotionDelete.classList.toggle("inline-flex", canDelete);
    elements.promotionDelete.disabled =
        !canDelete || promotionSaveInProgress || promotionDeleteInProgress;
}

async function loadPublicPromotion() {
    try {
        const data = await invokeStoreData({ action: "sale" });
        if (!data || typeof data !== "object" || !("sale" in data)) {
            throw new Error("The store returned invalid sale information.");
        }
        updateServerClock(data.serverNow);
        currentPromotion = normalizePromotion(data.sale);
        saleLoadFailed = false;
        renderPromotion();
        return true;
    } catch (error) {
        console.error("Could not load active store sale.", error);
        currentPromotion = null;
        renderedPriceMode = "";
        saleLoadFailed = true;
        renderPromotion();
        elements.saleError.textContent =
            "Sale pricing could not be checked. Please refresh before purchasing.";
        elements.saleError.classList.remove("hidden");
        return false;
    }
}

async function loadOwnerPromotion(requestId) {
    elements.promotionSave.disabled = true;
    setPromotionStatus("Loading saved sale settings...");
    try {
        const data = await invokeStoreData({ action: "promotion" });
        if (requestId !== accountRequestId) return;
        if (!data || typeof data !== "object" || !("promotion" in data)) {
            throw new Error("The store returned invalid sale settings.");
        }
        updateServerClock(data.serverNow);
        ownerPromotion = normalizePromotion(data.promotion);
        canManagePromotions = true;
        elements.promotionPanel.classList.remove("hidden");
        setPromotionForm(ownerPromotion);
        updatePromotionDeleteButton();
        if (!ownerPromotion) {
            setPromotionStatus("No sale has been saved yet.");
        } else if (!ownerPromotion.enabled) {
            setPromotionStatus("Sale is disabled.");
        } else if (Date.parse(ownerPromotion.endsAt) <= currentTime()) {
            setPromotionStatus("Sale expired. Set a future end time and save to show it again.", true);
        } else if (Date.parse(ownerPromotion.startsAt) > currentTime()) {
            setPromotionStatus(`Sale scheduled to start ${formatLocalDateTime(ownerPromotion.startsAt)}.`);
        } else {
            setPromotionStatus("Sale is live. Banner and discounted prices are active.");
        }
        elements.promotionSave.disabled = false;
    } catch (error) {
        if (requestId !== accountRequestId) return;
        console.error("Could not load owner sale settings.", error);
        canManagePromotions = Boolean(currentAccount?.isOwner);
        if (!canManagePromotions) {
            elements.promotionPanel.classList.add("hidden");
        }
        setPromotionStatus(error.message || "Sale settings could not be loaded.", true);
    }
}

async function saveOwnerPromotion(event) {
    event.preventDefault();
    if (!canManagePromotions || promotionSaveInProgress || promotionDeleteInProgress) return;
    if (!elements.promotionForm.reportValidity()) return;

    const startsAt = new Date(elements.promotionStartsAt.value);
    const endsAt = new Date(elements.promotionEndsAt.value);
    if (!Number.isFinite(startsAt.getTime())
        || !Number.isFinite(endsAt.getTime())
        || endsAt <= startsAt) {
        setPromotionStatus("The sale end time must be after its start time.", true);
        return;
    }
    if (elements.promotionEnabled.checked && endsAt.getTime() <= currentTime()) {
        setPromotionStatus("Choose an end time in the future to show this sale.", true);
        return;
    }

    const promotion = {
        enabled: elements.promotionEnabled.checked,
        title: elements.promotionTitle.value,
        badgeText: elements.promotionBadge.value,
        description: elements.promotionDescription.value,
        sideLabel: elements.promotionSideLabel.value,
        icon: elements.promotionIcon.value,
        color: elements.promotionColor.value,
        discountPercent: Number(elements.promotionDiscount.value),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
    };

    promotionSaveInProgress = true;
    elements.promotionSave.disabled = true;
    elements.promotionDelete.disabled = true;
    renderCart();
    setPromotionStatus("Saving sale settings...");
    try {
        const data = await invokeStoreData({ action: "savePromotion", promotion });
        if (!data || typeof data !== "object" || !("promotion" in data)) {
            throw new Error("The store returned invalid sale settings.");
        }
        updateServerClock(data.serverNow);
        ownerPromotion = normalizePromotion(data.promotion);
        currentPromotion = ownerPromotion.enabled && Date.parse(ownerPromotion.endsAt) > currentTime()
            ? ownerPromotion
            : null;
        setPromotionForm(ownerPromotion);
        updatePromotionDeleteButton();
        renderPromotion();
        if (!ownerPromotion.enabled) {
            setPromotionStatus("Sale disabled. Product prices have returned to normal.");
        } else if (Date.parse(ownerPromotion.startsAt) > currentTime()) {
            setPromotionStatus(`Sale scheduled to start ${formatLocalDateTime(ownerPromotion.startsAt)}.`);
        } else {
            setPromotionStatus("Sale is live. Banner and discounted prices are active.");
        }
        showNotification("Sale settings saved.");
    } catch (error) {
        setPromotionStatus(error.message || "Sale settings could not be saved.", true);
        showNotification(error.message || "Sale settings could not be saved.");
    } finally {
        promotionSaveInProgress = false;
        elements.promotionSave.disabled = false;
        updatePromotionDeleteButton();
        renderCart();
    }
}

async function deleteOwnerPromotion() {
    if (!canManagePromotions || !ownerPromotion?.enabled
        || promotionDeleteInProgress || promotionSaveInProgress) return;
    if (!window.confirm("Delete this sale? The banner will be removed and all prices will return to normal.")) {
        return;
    }

    promotionDeleteInProgress = true;
    elements.promotionDelete.disabled = true;
    elements.promotionSave.disabled = true;
    renderCart();
    setPromotionStatus("Deleting sale...");
    try {
        const data = await invokeStoreData({ action: "deletePromotion" });
        if (!data || typeof data !== "object" || !("promotion" in data) || data.promotion !== null) {
            throw new Error("The store did not confirm sale deletion.");
        }
        updateServerClock(data.serverNow);
        ownerPromotion = null;
        currentPromotion = null;
        renderedPriceMode = "";
        setPromotionForm(null);
        updatePromotionDeleteButton();
        elements.promotionSave.disabled = false;
        renderPromotion();
        setPromotionStatus("Sale deleted. Product prices have returned to normal.");
        showNotification("Sale deleted.");
    } catch (error) {
        setPromotionStatus(error.message || "The sale could not be deleted.", true);
        showNotification(error.message || "The sale could not be deleted.");
    } finally {
        promotionDeleteInProgress = false;
        elements.promotionSave.disabled = false;
        updatePromotionDeleteButton();
        renderCart();
    }
}

function showNotification(message) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.remove("translate-y-20", "hidden", "pointer-events-none");
    elements.toast.classList.add("translate-y-0", "opacity-100");
    elements.toastTimeout.style.animation = "none";
    void elements.toastTimeout.offsetHeight;
    elements.toastTimeout.style.animation = "progress 3s linear forwards";

    if (toastTimeoutId !== null) window.clearTimeout(toastTimeoutId);
    toastTimeoutId = window.setTimeout(() => {
        elements.toast.classList.add("translate-y-20", "hidden", "pointer-events-none");
        elements.toast.classList.remove("translate-y-0", "opacity-100");
        toastTimeoutId = null;
    }, 3000);
}

function loadCart() {
    let savedCart;
    try {
        const saved = sessionStorage.getItem(CART_STORAGE_KEY);
        if (saved === null) return [];
        savedCart = JSON.parse(saved);
    } catch (error) {
        console.error("Could not read the saved store cart.", error);
        setAccountStatus("Your saved cart could not be read. You can still add items again.", true);
        return [];
    }

    if (!Array.isArray(savedCart)) {
        try {
            sessionStorage.removeItem(CART_STORAGE_KEY);
        } catch (error) {
            console.error("Could not clear the invalid store cart.", error);
        }
        setAccountStatus("Your saved cart was invalid and has been cleared.", true);
        return [];
    }

    const validItems = savedCart.filter((name) =>
        typeof name === "string" && STORE_PURCHASE_ITEMS.has(name),
    );
    if (validItems.length !== savedCart.length) {
        setAccountStatus("Unavailable cart items were removed. Please review your cart before checkout.", true);
        try {
            sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(validItems));
        } catch (error) {
            console.error("Could not repair the saved store cart.", error);
        }
    }
    return validItems;
}

let cart = loadCart();

function saveCart() {
    try {
        sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
        console.error("Could not save the store cart.", error);
        setAccountStatus("The cart could not be saved in this tab. Keep it open until checkout.", true);
    }
}

function makeCartItem(name, index) {
    const item = document.createElement("li");
    item.className = "flex items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 border border-white/10";

    const details = document.createElement("div");
    const title = document.createElement("p");
    title.className = "text-sm font-bold text-white font-tech";
    title.textContent = name;

    const price = document.createElement("p");
    price.className = "text-xs text-zinc-400 font-tech";
    price.textContent = formatPurpleCoin(getSalePrice(name));
    details.append(title, price);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "text-xs uppercase tracking-widest text-primary font-bold font-tech hover:text-white";
    removeButton.textContent = "Remove";
    removeButton.disabled = checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress;
    removeButton.addEventListener("click", () => removeFromCart(index));

    item.append(details, removeButton);
    return item;
}

function renderCart() {
    const total = cart.reduce((sum, name) => sum + getSalePrice(name), 0);
    const totalText = formatPurpleCoin(total);
    elements.cartCount.textContent = String(cart.length);
    elements.mobileCount.textContent = String(cart.length);
    elements.cartItemCount.textContent = `${cart.length} item${cart.length === 1 ? "" : "s"} in cart`;
    elements.cartTotal.textContent = totalText;
    elements.cartTotalAmount.textContent = totalText;
    elements.cartGrandTotal.textContent = totalText;
    elements.mobileGrandTotal.textContent = totalText;
    const hasRestrictedRank = rankPurchasesUnavailable
        && cart.some((name) => RANK_PURCHASE_ITEMS.has(name));
    elements.checkoutButton.disabled =
        cart.length === 0 || checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress || hasRestrictedRank;
    elements.mobileCheckoutButton.disabled =
        cart.length === 0 || checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress || hasRestrictedRank;

    const makeEmptyMessage = () => Object.assign(document.createElement("li"), {
        className: "text-sm text-zinc-400 font-tech text-center py-10",
        textContent: "Your cart is empty.",
    });
    elements.desktopItems.replaceChildren(
        ...(cart.length > 0 ? cart.map(makeCartItem) : [makeEmptyMessage()]),
    );
    elements.mobileItems.replaceChildren(
        ...(cart.length > 0 ? cart.map(makeCartItem) : [makeEmptyMessage()]),
    );

    if (cart.length > 0) {
        elements.mobileFab.classList.remove("hidden");
    } else {
        elements.mobileFab.classList.add("hidden");
        toggleMobileCart(false);
    }
}

function renderSignedOut() {
    currentAccount = null;
    rankPurchasesUnavailable = false;
    elements.rankPurchaseRestriction.classList.add("hidden");
    document.querySelectorAll("[data-rank-purchase-action]").forEach((button) => {
        button.classList.remove("hidden");
        button.disabled = false;
    });
    ownerPromotion = null;
    canManagePromotions = false;
    ownerAccountsRequestId += 1;
    ownerSelectionRequestId += 1;
    ownerBalanceRequestId += 1;
    ownerAccounts = [];
    ownerSelectedAccount = null;
    ownerSelectedRankPurchases = [];
    ownerBalanceLoading = false;
    ownerRankRemovalInProgress = false;
    elements.ownerAccountsToggle.classList.add("hidden");
    elements.ownerAccountsToggle.style.display = "none";
    elements.ownerAccountsToggle.setAttribute("aria-expanded", "false");
    elements.ownerAccountsPanel.classList.add("hidden");
    document.body.style.overflow = "";
    elements.accountName.textContent = "Not signed in";
    elements.accountLinkState.textContent = "Sign in to view your account";
    elements.PurpleCoinBalance.textContent = "PurpleCoin balance: —";
    elements.accountAvatar.removeAttribute("src");
    elements.accountAvatar.classList.add("hidden");
    elements.accountAvatarFallback.classList.remove("hidden");
    elements.ownerRefill.classList.add("hidden");
    elements.promotionPanel.classList.add("hidden");
    elements.promotionDelete.classList.add("hidden");
    elements.promotionDelete.classList.remove("inline-flex");
    elements.promotionDelete.disabled = true;
    elements.promotionSave.disabled = true;
    setAccountStatus("Sign in to view your PurpleCoin balance and purchases.");

    const message = document.createElement("li");
    message.className = "text-sm text-zinc-400 font-tech";
    message.textContent = "Sign in to view your purchases.";
    elements.purchaseHistory.replaceChildren(message);
    renderCart();
}

function normalizeAccount(data) {
    if (!data || typeof data !== "object"
        || typeof data.username !== "string"
        || typeof data.chessUsername !== "string"
        || typeof data.isOwner !== "boolean"
        || typeof data.isStaff !== "boolean"
        || !Number.isFinite(Number(data.balancePurpleCoin))
        || !Number.isFinite(Number(data.earnedPurpleCoin))
        || !Number.isFinite(Number(data.spentPurpleCoin))
        || !Number.isFinite(Number(data.regularGames))
        || !Number.isFinite(Number(data.tournamentGames))
        || !Number.isFinite(Number(data.totalGames))
        || !Array.isArray(data.purchases)) {
        throw new Error("The store returned an invalid account summary.");
    }

    const purchases = data.purchases.map((purchase) => {
        if (!purchase
            || typeof purchase.item_name !== "string"
            || !Number.isFinite(Number(purchase.price_PurpleCoin))
            || typeof purchase.purchased_at !== "string"
            || (purchase.expires_at !== null && typeof purchase.expires_at !== "string")
            || (purchase.granted_by !== null && typeof purchase.granted_by !== "string")
            || typeof purchase.gifted !== "boolean") {
            throw new Error("The store returned an invalid purchase record.");
        }
        return {
            itemName: purchase.item_name,
            pricePurpleCoin: Number(purchase.price_PurpleCoin),
            purchasedAt: purchase.purchased_at,
            expiresAt: purchase.expires_at,
            grantedBy: purchase.granted_by,
            gifted: purchase.gifted,
        };
    });

    return {
        username: data.username,
        chessUsername: data.chessUsername,
        isOwner: data.isOwner,
        isStaff: data.isStaff,
        regularGames: Number(data.regularGames),
        tournamentGames: Number(data.tournamentGames),
        totalGames: Number(data.totalGames),
        earnedPurpleCoin: Number(data.earnedPurpleCoin),
        spentPurpleCoin: Number(data.spentPurpleCoin),
        balancePurpleCoin: Number(data.balancePurpleCoin),
        purchases,
    };
}

function updateRankPurchaseAvailability() {
    rankPurchasesUnavailable = Boolean(currentAccount?.isOwner || currentAccount?.isStaff);
    elements.rankPurchaseRestriction.classList.toggle("hidden", !rankPurchasesUnavailable);
    document.querySelectorAll("[data-rank-purchase-action]").forEach((button) => {
        button.classList.toggle("hidden", rankPurchasesUnavailable);
        button.disabled = rankPurchasesUnavailable;
    });
    if (rankPurchasesUnavailable && cart.some((name) => RANK_PURCHASE_ITEMS.has(name))) {
        cart = cart.filter((name) => !RANK_PURCHASE_ITEMS.has(name));
        saveCart();
    }
    renderCart();
}

function renderAccount() {
    if (!currentAccount) return;

    updateRankPurchaseAvailability();
    elements.accountName.textContent = currentAccount.chessUsername || currentAccount.username;
    elements.accountLinkState.textContent = currentAccount.chessUsername
        ? "Chess.com account linked"
        : "PurpleChess account";
    elements.PurpleCoinBalance.textContent = `${formatPurpleCoin(currentAccount.balancePurpleCoin)} available`;
    elements.ownerRefill.classList.toggle("hidden", !currentAccount.isOwner);
    elements.ownerAccountsToggle.classList.toggle("hidden", !currentAccount.isOwner);
    elements.ownerAccountsToggle.style.display = currentAccount.isOwner ? "inline-flex" : "none";
    setAccountStatus(currentAccount.isOwner
        ? "Owner wallet. Refill resets the balance to 5,000,000 PurpleCoin. Community Ranks are restricted; Server Keys remain available."
        : rankPurchasesUnavailable
            ? "Community Ranks are restricted for staff; Server Keys remain available."
            : `${currentAccount.totalGames.toLocaleString()} eligible games · ${formatPurpleCoin(currentAccount.earnedPurpleCoin)} earned · ${formatPurpleCoin(currentAccount.spentPurpleCoin)} spent`);

    if (currentAccount.purchases.length === 0) {
        const empty = document.createElement("li");
        empty.className = "text-sm text-zinc-400 font-tech";
        empty.textContent = "No purchases yet.";
        elements.purchaseHistory.replaceChildren(empty);
        return;
    }

    const rows = currentAccount.purchases.map((purchase) => {
        const purchasedAt = new Date(purchase.purchasedAt);
        if (Number.isNaN(purchasedAt.getTime())) {
            throw new Error("A purchase record has an invalid date.");
        }
        const row = document.createElement("li");
        row.className = "flex items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 border border-white/10";

        const name = document.createElement("span");
        name.className = "text-sm font-bold text-white font-tech";
        name.textContent = purchase.itemName;

        const details = document.createElement("span");
        details.className = "text-xs text-zinc-400 font-tech text-right";
        const expiry = purchase.expiresAt
            ? ` · expires ${new Date(purchase.expiresAt).toLocaleDateString()}`
            : "";
        details.textContent = purchase.gifted
            ? `Received as a gift · ${purchasedAt.toLocaleString()}${expiry}`
            : purchase.grantedBy
            ? `Granted by owner · ${purchasedAt.toLocaleString()}`
            : purchase.pricePurpleCoin === 0 && purchase.expiresAt !== null
                ? `Won from a chest · ${purchasedAt.toLocaleString()}${expiry}`
            : rankPurchasesUnavailable
                ? `Not applied to staff/owner accounts · ${purchasedAt.toLocaleString()}`
            : `${formatPurpleCoin(purchase.pricePurpleCoin)} · ${purchasedAt.toLocaleString()}${expiry}`;

        row.append(name, details);
        return row;
    });
    elements.purchaseHistory.replaceChildren(...rows);
}

async function invokeStoreData(body) {
    const { data, error } = await supabase.functions.invoke("store", { body });
    if (error) {
        const context = error.context;
        if (context instanceof Response) {
            let responseBody;
            try {
                responseBody = await context.clone().json();
            } catch {
                responseBody = null;
            }
            if (responseBody && typeof responseBody.error === "string") {
                throw new Error(responseBody.error);
            }
        }
        throw new Error(error.message || "The store request failed.");
    }
    return data;
}

function setOwnerAccountsStatus(message, isError = false) {
    elements.ownerAccountsStatus.textContent = message;
    elements.ownerAccountsStatus.classList.toggle("text-red-400", isError);
    elements.ownerAccountsStatus.classList.toggle("text-zinc-400", !isError);
}

function setOwnerBalanceStatus(message, isError = false) {
    elements.ownerBalanceStatus.textContent = message;
    elements.ownerBalanceStatus.classList.toggle("text-red-400", isError);
    elements.ownerBalanceStatus.classList.toggle("text-zinc-400", !isError);
}

function showOwnerSystemMessage(message, isError = false) {
    const item = document.createElement("li");
    item.className = `mx-auto max-w-xl px-3 py-2 text-center text-xs ${
        isError
            ? "text-red-300"
            : "text-[#949ba4]"
    }`;
    item.textContent = message;
    elements.ownerCommandLog.append(item);
    elements.ownerCommandLog.scrollTop = elements.ownerCommandLog.scrollHeight;
}

function formatOwnerActivityTimestamp(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Time unavailable"
        : date.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
        });
}

function setOwnerAvatar(image, fallback, avatarUrl) {
    image.classList.add("hidden");
    image.removeAttribute("src");
    fallback.classList.remove("hidden");
    if (typeof avatarUrl !== "string" || !avatarUrl) return;

    let url;
    try {
        url = new URL(avatarUrl);
    } catch {
        return;
    }
    if (url.protocol !== "https:" || url.hostname !== "images.chesscomfiles.com") return;

    image.onload = () => {
        image.classList.remove("hidden");
        fallback.classList.add("hidden");
    };
    image.onerror = () => {
        image.classList.add("hidden");
        fallback.classList.remove("hidden");
    };
    image.src = url.href;
}

function renderOwnerAccountList() {
    const search = elements.ownerAccountSearch.value.trim().toLowerCase();
    const filteredAccounts = ownerAccounts.filter((account) =>
        !search
        || account.username.toLowerCase().includes(search)
        || account.chessUsername.toLowerCase().includes(search),
    );
    elements.ownerAccountCount.textContent = String(ownerAccounts.length);
    elements.ownerAccountList.replaceChildren();

    if (filteredAccounts.length === 0) {
        const empty = document.createElement("p");
        empty.className = "px-3 py-3 text-sm text-[#949ba4]";
        empty.textContent = search ? "No matching accounts." : "No accounts found.";
        elements.ownerAccountList.append(empty);
        return;
    }

    for (const account of filteredAccounts) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "owner-terminal-account flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-3 text-left transition-colors hover:bg-[#35373c]";
        if (ownerSelectedAccount?.userId === account.userId) {
            button.classList.add("border-[#404249]", "bg-[#404249]");
        }
        button.setAttribute("aria-current", String(ownerSelectedAccount?.userId === account.userId));

        const avatar = document.createElement("span");
        avatar.className = "relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#1e1f22] text-sm font-bold text-[#dbdee1]";
        const avatarFallback = document.createElement("span");
        avatarFallback.textContent = account.username.slice(0, 1).toUpperCase();
        const avatarImage = document.createElement("img");
        avatarImage.className = "hidden absolute inset-0 h-full w-full object-cover";
        avatarImage.alt = "";
        avatar.append(avatarFallback, avatarImage);
        setOwnerAvatar(avatarImage, avatarFallback, account.avatarUrl);
        const identity = document.createElement("span");
        identity.className = "min-w-0 flex-1";
        const name = document.createElement("span");
        name.className = "owner-terminal-accent block truncate text-sm font-medium";
        name.textContent = account.isOwner ? `${account.username} (owner)` : account.username;
        const meta = document.createElement("span");
        meta.className = "block truncate text-xs text-[#b5bac1]";
        meta.textContent = account.balancePurpleCoin === null
            ? "Balance not calculated"
            : formatPurpleCoin(account.balancePurpleCoin);
        identity.append(name, meta);
        button.append(avatar, identity);
        button.addEventListener("click", () => void selectOwnerAccount(account));
        elements.ownerAccountList.append(button);
    }
}

function updateOwnerAccountBalance(userId, balancePurpleCoin, balanceCalculatedAt) {
    ownerAccounts = ownerAccounts.map((account) =>
        account.userId === userId
            ? { ...account, balancePurpleCoin, balanceCalculatedAt }
            : account,
    );
    if (ownerSelectedAccount?.userId === userId) {
        ownerSelectedAccount = { ...ownerSelectedAccount, balancePurpleCoin, balanceCalculatedAt };
    }
    renderOwnerAccountList();
}

function renderOwnerBalanceCommand(entry) {
    const item = document.createElement("li");
    item.className = "flex w-full items-start gap-3 rounded-xl border border-l-4 border-[#3f4147] border-l-[#5865f2] bg-[#2b2d31] px-4 py-3";
    const avatar = document.createElement("span");
    avatar.className = "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#404249] text-[#b5bac1]";
    const icon = document.createElement("span");
    icon.className = "material-symbols-outlined text-lg";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "terminal";
    avatar.append(icon);

    const message = document.createElement("div");
    message.className = "min-w-0 flex-1";
    const heading = document.createElement("div");
    heading.className = "flex flex-wrap items-baseline gap-x-2 gap-y-0.5";
    const author = document.createElement("span");
    author.className = "text-sm font-semibold text-[#f2f3f5]";
    author.textContent = "Owner";
    const timestamp = document.createElement("time");
    timestamp.className = "owner-terminal-message-time text-[11px]";
    timestamp.dateTime = entry.createdAt;
    timestamp.textContent = formatOwnerActivityTimestamp(entry.createdAt);
    heading.append(author, timestamp);

    const command = document.createElement("p");
    command.className = "mt-0.5 font-mono text-sm font-medium text-[#d8dcff]";
    command.textContent = entry.operation === "balance"
        ? "/balance"
        : entry.operation === "setbalance"
            ? `/setbalance ${entry.amount}`
            : `/${entry.operation} ${entry.amount}`;
    const result = document.createElement("p");
    result.className = "text-xs text-[#949ba4]";
    result.textContent = `Balance: ${formatPurpleCoin(entry.balanceAfter)}`;
    message.append(heading, command, result);
    item.append(avatar, message);
    return item;
}

function renderOwnerRankPurchaseMessage(purchase) {
    const item = document.createElement("li");
    const isOwnerGrant = purchase.grantedBy !== null;
    const isGift = purchase.giftedTo !== null;
    const isCrateReward = !isOwnerGrant
        && !isGift
        && purchase.pricePurpleCoin === 0
        && purchase.grantDuration !== null;
    const purchasedRankNotApplied = !isOwnerGrant
        && !isCrateReward
        && (ownerSelectedAccount?.isOwner || ownerSelectedAccount?.isStaff);
    item.className = `flex w-full items-start gap-3 rounded-xl border border-l-4 border-[#3f4147] ${
        isOwnerGrant ? "border-l-[#5865f2]" : "border-l-[#43b581]"
    } bg-[#2b2d31] px-4 py-3`;

    const avatar = document.createElement("span");
    avatar.className = "relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#1e1f22] text-sm font-semibold text-[#dbdee1]";
    const avatarFallback = document.createElement("span");
    avatarFallback.textContent = ownerSelectedAccount?.username.slice(0, 1).toUpperCase() ?? "?";
    const avatarImage = document.createElement("img");
    avatarImage.className = "hidden absolute inset-0 h-full w-full object-cover";
    avatarImage.alt = "";
    avatar.append(avatarFallback, avatarImage);
    setOwnerAvatar(avatarImage, avatarFallback, ownerSelectedAccount?.avatarUrl);

    const message = document.createElement("div");
    message.className = "min-w-0 flex-1 font-sans";
    const heading = document.createElement("div");
    heading.className = "flex flex-wrap items-baseline gap-x-2 gap-y-1";
    const author = document.createElement("span");
    author.className = "text-sm font-semibold text-[#f2f3f5]";
    author.textContent = isOwnerGrant ? "Owner" : ownerSelectedAccount?.username ?? "Member";
    const timestamp = document.createElement("time");
    timestamp.className = "owner-terminal-message-time text-[11px]";
    timestamp.dateTime = purchase.purchasedAt;
    timestamp.textContent = formatOwnerActivityTimestamp(purchase.purchasedAt);
    heading.append(author, timestamp);

    const content = document.createElement("p");
    content.className = "mt-1 text-sm text-[#dbdee1]";
    content.textContent = isOwnerGrant
        ? `Granted ${purchase.itemName} to ${ownerSelectedAccount?.username ?? "this account"} for ${purchase.grantDuration ?? "lifetime"}.`
        : isGift
            ? `Received ${purchase.itemName} as a gift · sender paid ${formatPurpleCoin(purchase.pricePurpleCoin)}.`
            : isCrateReward
                ? `Won ${purchase.itemName} from a chest for ${purchase.grantDuration}.`
            : `Purchased ${purchase.itemName} for ${formatPurpleCoin(purchase.pricePurpleCoin)}.`;
    message.append(heading, content);

    if (purchase.expiresAt !== null) {
        const expiry = document.createElement("p");
        expiry.className = "mt-1 text-xs text-[#949ba4]";
        expiry.textContent = `Rank expires ${formatOwnerActivityTimestamp(purchase.expiresAt)}.`;
        message.append(expiry);
    }

    if (isOwnerGrant) {
        const grantDetails = document.createElement("p");
        grantDetails.className = "mt-1 text-xs text-[#949ba4]";
        grantDetails.textContent = "Owner grant · no PurpleCoin charged";
        message.append(grantDetails);
    } else if (isCrateReward) {
        const rewardDetails = document.createElement("p");
        rewardDetails.className = "mt-1 text-xs text-[#949ba4]";
        rewardDetails.textContent = "Chest reward · no PurpleCoin charged";
        message.append(rewardDetails);
    } else if (purchasedRankNotApplied) {
        const rankDetails = document.createElement("p");
        rankDetails.className = "mt-1 text-xs text-[#949ba4]";
        rankDetails.textContent = "Purchased ranks do not apply to staff or owner accounts.";
        message.append(rankDetails);
    } else if (purchase.discountPercent === null || purchase.catalogPricePurpleCoin === null) {
        const saleDetails = document.createElement("p");
        saleDetails.className = "mt-1 text-xs text-[#949ba4]";
        saleDetails.textContent = "Sale details unavailable for this older purchase.";
        message.append(saleDetails);
    } else if (purchase.discountPercent > 0) {
        const saleDetails = document.createElement("p");
        saleDetails.className = "mt-1 text-xs font-medium text-[#aeb5ff]";
        const savings = purchase.catalogPricePurpleCoin - purchase.pricePurpleCoin;
        saleDetails.textContent = `Sale: ${purchase.discountPercent}% off · `
            + `${formatPurpleCoin(purchase.catalogPricePurpleCoin)} → `
            + `${formatPurpleCoin(purchase.pricePurpleCoin)}`
            + (savings > 0 ? ` · saved ${formatPurpleCoin(savings)}` : "");
        message.append(saleDetails);
    }

    if (purchase.revokedAt !== null) {
        const revoked = document.createElement("p");
        revoked.className = "mt-1 text-xs text-[#949ba4]";
        const revokedAt = formatOwnerActivityTimestamp(purchase.revokedAt);
        revoked.textContent = purchase.refundedAt === null
            ? `Revoked ${revokedAt} · no refund`
            : `Revoked ${revokedAt} · refunded`;
        message.append(revoked);
    } else if (!ownerSelectedAccount?.isOwner || isOwnerGrant) {
        const actions = document.createElement("div");
        actions.className = "mt-3 flex flex-wrap gap-2 border-t border-[#3f4147] pt-3";
        const availableActions = isOwnerGrant
            ? [{ refund: false, label: "Remove grant" }]
            : [
                { refund: false, label: "Revoke without refund" },
                { refund: true, label: isGift ? "Refund sender + revoke" : "Refund + revoke" },
            ];
        for (const action of availableActions) {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.ownerRankAction = action.refund ? "refund" : "revoke";
            button.className = action.refund
                ? "rounded-md bg-[#5865f2] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50"
                : "rounded-md border border-[#4e5058] bg-[#383a40] px-3 py-1.5 text-xs font-semibold text-[#dbdee1] transition-colors hover:bg-[#404249] disabled:cursor-not-allowed disabled:opacity-50";
            button.textContent = action.label;
            button.setAttribute(
                "aria-label",
                `${action.refund ? "Refund and revoke" : "Revoke without refund"} ${purchase.itemName}`,
            );
            button.disabled = ownerRankRemovalInProgress;
            button.addEventListener("click", () => void revokeOwnerRankPurchase(purchase, action.refund));
            actions.append(button);
        }
        message.append(actions);
    }

    item.append(avatar, message);
    return item;
}

function renderOwnerCommandHistory(history, purchases) {
    elements.ownerCommandLog.replaceChildren();
    const activity = [
        ...history.map((entry) => ({ kind: "command", timestamp: entry.createdAt, entry })),
        ...purchases.map((purchase) => ({ kind: "purchase", timestamp: purchase.purchasedAt, purchase })),
    ].sort((left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime());
    if (activity.length === 0) {
        showOwnerSystemMessage("No balance commands or rank activity have been recorded for this account.");
        return;
    }

    for (const event of activity) {
        const item = event.kind === "command"
            ? renderOwnerBalanceCommand(event.entry)
            : renderOwnerRankPurchaseMessage(event.purchase);
        elements.ownerCommandLog.append(item);
    }
    elements.ownerCommandLog.scrollTop = elements.ownerCommandLog.scrollHeight;
}

function setOwnerRankActionButtonsDisabled(disabled) {
    elements.ownerCommandLog.querySelectorAll("[data-owner-rank-action]").forEach((button) => {
        button.disabled = disabled;
    });
}

async function loadOwnerAccountDetail(account, requestId) {
    const data = await invokeStoreData({ action: "ownerAccount", userId: account.userId });
    if (requestId !== ownerSelectionRequestId || !currentAccount?.isOwner) return;
    if (!data || !data.account || !Array.isArray(data.history) || !Array.isArray(data.ranks)
        || data.account.userId !== account.userId
        || typeof data.account.username !== "string"
        || typeof data.account.avatarUrl !== "string"
        || typeof data.account.isOwner !== "boolean"
        || typeof data.account.isStaff !== "boolean"
        || (data.account.balancePurpleCoin !== null
            && !Number.isFinite(Number(data.account.balancePurpleCoin)))) {
        throw new Error("The store returned invalid account details.");
    }
    if (!data.history.every((entry) => entry
        && typeof entry.id === "string"
        && ["pay", "take", "setbalance", "balance"].includes(entry.operation)
        && (entry.amount === null || Number.isInteger(Number(entry.amount)))
        && Number.isInteger(Number(entry.balanceAfter))
        && typeof entry.createdAt === "string")) {
        throw new Error("The store returned invalid command history.");
    }
    if (!data.ranks.every((purchase) => purchase
        && typeof purchase.purchaseId === "string"
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(purchase.purchaseId)
        && RANK_ACTIVITY_ITEMS.has(purchase.itemName)
        && Number.isInteger(Number(purchase.pricePurpleCoin))
        && Number(purchase.pricePurpleCoin) >= 0
        && (purchase.catalogPricePurpleCoin === null
            || (Number.isInteger(Number(purchase.catalogPricePurpleCoin))
                && Number(purchase.catalogPricePurpleCoin) >= 0))
        && (purchase.discountPercent === null
            || (Number.isInteger(Number(purchase.discountPercent))
                && Number(purchase.discountPercent) >= 0
                && Number(purchase.discountPercent) <= 90))
        && ((purchase.catalogPricePurpleCoin === null) === (purchase.discountPercent === null))
        && typeof purchase.purchasedAt === "string"
        && (purchase.expiresAt === null || typeof purchase.expiresAt === "string")
        && (purchase.grantDuration === null || typeof purchase.grantDuration === "string")
        && (purchase.revokedAt === null || typeof purchase.revokedAt === "string")
        && (purchase.refundedAt === null || typeof purchase.refundedAt === "string")
        && (purchase.grantedBy === null || typeof purchase.grantedBy === "string")
        && (purchase.giftedTo === null || typeof purchase.giftedTo === "string")
        && (purchase.refundedAt === null || purchase.revokedAt !== null))) {
        throw new Error("The store returned invalid rank purchases.");
    }

    ownerSelectedAccount = {
        ...account,
        ...data.account,
        balancePurpleCoin: data.account.balancePurpleCoin === null
            ? null
            : Number(data.account.balancePurpleCoin),
    };
    ownerSelectedRankPurchases = data.ranks.map((purchase) => ({
        ...purchase,
        pricePurpleCoin: Number(purchase.pricePurpleCoin),
        catalogPricePurpleCoin: purchase.catalogPricePurpleCoin === null
            ? null
            : Number(purchase.catalogPricePurpleCoin),
        discountPercent: purchase.discountPercent === null
            ? null
            : Number(purchase.discountPercent),
    }));
    ownerAccounts = ownerAccounts.map((item) =>
        item.userId === account.userId ? ownerSelectedAccount : item,
    );
    elements.ownerSelectedName.textContent = ownerSelectedAccount.isOwner
        ? `${ownerSelectedAccount.username} (owner)`
        : ownerSelectedAccount.username;
    setOwnerAvatar(elements.ownerSelectedAvatar, elements.ownerSelectedAvatarFallback, ownerSelectedAccount.avatarUrl);
    elements.ownerSelectedChess.textContent = ownerSelectedAccount.chessUsername
        ? `Chess.com · ${ownerSelectedAccount.chessUsername}`
        : "No linked Chess.com username";
    elements.ownerSelectedBalance.textContent = ownerSelectedAccount.balancePurpleCoin === null
        ? "Balance: not calculated"
        : `Balance: ${formatPurpleCoin(ownerSelectedAccount.balancePurpleCoin)}`;
    elements.ownerRefreshBalance.classList.toggle("hidden", ownerSelectedAccount.isOwner);
    elements.ownerRefreshBalance.textContent = ownerSelectedAccount.balanceCalculatedAt
        ? "Refresh balance"
        : "Calculate balance";
    const canRunCommands = Boolean(ownerSelectedAccount);
    elements.ownerCommandInput.disabled = !canRunCommands;
    elements.ownerCommandSubmit.disabled = !canRunCommands;
    elements.ownerCommandInput.placeholder = ownerSelectedAccount.isOwner
        ? "Try /give key or /keys to manage Server Keys"
        : ownerSelectedAccount.balancePurpleCoin === null
            ? "Use /give, /keys, or calculate the balance"
            : "Type /give or /help for guided commands...";
    renderOwnerAccountList();
    renderOwnerCommandHistory(data.history, ownerSelectedRankPurchases);

    if (ownerSelectedAccount.isOwner) {
        setOwnerBalanceStatus("Owner wallet");
    } else if (ownerSelectedAccount.balanceCalculatedAt) {
        setOwnerBalanceStatus(`Calculated ${new Date(ownerSelectedAccount.balanceCalculatedAt).toLocaleString()}`);
    } else {
        setOwnerBalanceStatus("Calculating this account on selection...");
        void refreshOwnerBalance();
    }
}

async function selectOwnerAccount(account) {
    if (!currentAccount?.isOwner || !account || typeof account.userId !== "string") return false;
    ownerBalanceRequestId += 1;
    ownerBalanceLoading = false;
    const requestId = ++ownerSelectionRequestId;
    ownerSelectedAccount = account;
    ownerSelectedRankPurchases = [];
    elements.ownerCommandInput.value = "";
    closeOwnerCommandSuggestions();
    renderOwnerAccountList();
    elements.ownerSelectedName.textContent = account.username;
    setOwnerAvatar(elements.ownerSelectedAvatar, elements.ownerSelectedAvatarFallback, account.avatarUrl);
    elements.ownerSelectedChess.textContent = account.chessUsername
        ? `Chess.com · ${account.chessUsername}`
        : "No linked Chess.com username";
    elements.ownerSelectedBalance.textContent = account.balancePurpleCoin === null
        ? "Balance: not calculated"
        : `Balance: ${formatPurpleCoin(account.balancePurpleCoin)}`;
    elements.ownerCommandInput.disabled = true;
    elements.ownerCommandSubmit.disabled = true;
    elements.ownerRefreshBalance.disabled = false;
    elements.ownerRefreshBalance.classList.toggle("hidden", account.isOwner);
    setOwnerBalanceStatus("Loading saved command history...");
    elements.ownerCommandLog.replaceChildren();
    showOwnerSystemMessage("Loading this account's balance and command history...");

    try {
        await loadOwnerAccountDetail(account, requestId);
        return requestId === ownerSelectionRequestId;
    } catch (error) {
        if (requestId !== ownerSelectionRequestId) return false;
        setOwnerBalanceStatus(error.message || "Account details could not be loaded.", true);
        elements.ownerCommandInput.disabled = true;
        elements.ownerCommandSubmit.disabled = true;
        elements.ownerCommandLog.replaceChildren();
        showOwnerSystemMessage(error.message || "Account details could not be loaded.", true);
        return false;
    }
}

async function revokeOwnerRankPurchase(purchase, refund) {
    if (ownerRankRemovalInProgress || !currentSession || !currentAccount?.isOwner
        || !ownerSelectedAccount || (ownerSelectedAccount.isOwner && !purchase.grantedBy)) return;

    const ownerUserId = currentSession.user.id;
    const targetUserId = ownerSelectedAccount.userId;
    const prompt = refund
        ? `Refund ${formatPurpleCoin(purchase.pricePurpleCoin)}${purchase.giftedTo ? " to the sender" : ""} and revoke ${purchase.itemName}?`
        : `Revoke ${purchase.itemName} without refunding ${formatPurpleCoin(purchase.pricePurpleCoin)}?`;
    if (!window.confirm(prompt)) return;

    ownerRankRemovalInProgress = true;
    setOwnerRankActionButtonsDisabled(true);
    try {
        const data = await invokeStoreData({
            action: "ownerRevokeRank",
            userId: targetUserId,
            purchaseId: purchase.purchaseId,
            refund,
        });
        if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
        if (!data
            || data.userId !== targetUserId
            || data.purchaseId !== purchase.purchaseId
            || data.itemName !== purchase.itemName
            || data.refund !== refund
            || Number(data.refundAmountPurpleCoin) !== (refund ? purchase.pricePurpleCoin : 0)
            || (data.balancePurpleCoin !== null
                && !Number.isFinite(Number(data.balancePurpleCoin)))
            || (data.balanceCalculatedAt !== null
                && typeof data.balanceCalculatedAt !== "string")) {
            throw new Error("The store returned an invalid rank removal result.");
        }

        if (data.balancePurpleCoin !== null) {
            updateOwnerAccountBalance(
                targetUserId,
                Number(data.balancePurpleCoin),
                data.balanceCalculatedAt,
            );
        }
        if (ownerSelectedAccount?.userId === targetUserId) {
            const refreshed = await selectOwnerAccount(
                ownerAccounts.find((account) => account.userId === targetUserId) ?? ownerSelectedAccount,
            );
            const successMessage = purchase.grantedBy
                ? `Removed the ${purchase.itemName} grant.`
                : refund
                    ? `Refunded ${formatPurpleCoin(purchase.pricePurpleCoin)} and revoked ${purchase.itemName}.`
                    : `Revoked ${purchase.itemName} without refund.`;
            if (refreshed) showOwnerSystemMessage(successMessage);
            else showNotification(successMessage);
        } else {
            showNotification(purchase.grantedBy
                ? `Removed the ${purchase.itemName} grant.`
                : refund
                    ? `Refunded ${formatPurpleCoin(purchase.pricePurpleCoin)} and revoked ${purchase.itemName}.`
                    : `Revoked ${purchase.itemName} without refund.`);
        }
    } catch (error) {
        if (ownerSelectedAccount?.userId === targetUserId) {
            showOwnerSystemMessage(error.message || "The rank could not be removed.", true);
        }
    } finally {
        ownerRankRemovalInProgress = false;
        setOwnerRankActionButtonsDisabled(false);
    }
}

async function loadOwnerAccounts() {
    if (!currentSession || !currentAccount?.isOwner) return;

    const requestId = ++ownerAccountsRequestId;
    const authRequestId = accountRequestId;
    setOwnerAccountsStatus("Loading account directory...");
    elements.ownerAccountList.replaceChildren();

    try {
        const data = await invokeStoreData({ action: "ownerAccounts" });
        if (requestId !== ownerAccountsRequestId
            || authRequestId !== accountRequestId
            || !currentAccount?.isOwner) return;
        if (!data || !Array.isArray(data.accounts) || !Number.isInteger(data.total)) {
            throw new Error("The store returned an invalid account list.");
        }

        if (!data.accounts.every((account) => account
            && typeof account.userId === "string"
            && typeof account.username === "string"
            && typeof account.chessUsername === "string"
            && typeof account.avatarUrl === "string"
            && typeof account.isOwner === "boolean"
            && typeof account.isStaff === "boolean"
            && (account.balancePurpleCoin === null
                || Number.isFinite(Number(account.balancePurpleCoin))))) {
            throw new Error("The store returned an invalid account.");
        }
        ownerAccounts = data.accounts.map((account) => ({
            ...account,
            balancePurpleCoin: account.balancePurpleCoin === null
                ? null
                : Number(account.balancePurpleCoin),
        }));
        renderOwnerAccountList();
        setOwnerAccountsStatus(`${data.total} accounts loaded. Select one to view its history and balance.`);
    } catch (error) {
        if (requestId !== ownerAccountsRequestId || authRequestId !== accountRequestId) return;
        setOwnerAccountsStatus(error.message || "The account list could not be loaded.", true);
        elements.ownerAccountList.replaceChildren();
        const message = document.createElement("p");
        message.className = "px-3 py-2 text-sm text-red-300";
        message.textContent = error.message || "The account list could not be loaded.";
        elements.ownerAccountList.append(message);
    }
}

async function refreshOwnerBalance() {
    if (!currentSession || !currentAccount?.isOwner || !ownerSelectedAccount
        || ownerSelectedAccount.isOwner || ownerBalanceLoading) return false;

    ownerBalanceLoading = true;
    const requestId = ++ownerBalanceRequestId;
    const selectionRequestId = ownerSelectionRequestId;
    const targetUserId = ownerSelectedAccount.userId;
    elements.ownerRefreshBalance.disabled = true;
    setOwnerBalanceStatus("Calculating from Chess.com game history; this can take a while...");
    try {
        const data = await invokeStoreData({
            action: "ownerRefreshBalance",
            userId: targetUserId,
        });
        if (requestId !== ownerBalanceRequestId
            || selectionRequestId !== ownerSelectionRequestId
            || !data || data.userId !== targetUserId
            || !Number.isFinite(Number(data.balancePurpleCoin))) {
            if (requestId === ownerBalanceRequestId) {
                throw new Error("The store returned an invalid balance.");
            }
            return;
        }
        updateOwnerAccountBalance(
            targetUserId,
            Number(data.balancePurpleCoin),
            typeof data.balanceCalculatedAt === "string" ? data.balanceCalculatedAt : null,
        );
        elements.ownerSelectedBalance.textContent =
            `Balance: ${formatPurpleCoin(Number(data.balancePurpleCoin))}`;
        setOwnerBalanceStatus(data.balanceCalculatedAt
            ? `Calculated ${new Date(data.balanceCalculatedAt).toLocaleString()}`
            : "Owner wallet");
        elements.ownerCommandInput.disabled = false;
        elements.ownerCommandSubmit.disabled = false;
        elements.ownerCommandInput.placeholder = "Type a command for this account...";
        return true;
    } catch (error) {
        if (requestId === ownerBalanceRequestId && selectionRequestId === ownerSelectionRequestId) {
            setOwnerBalanceStatus(error.message || "The balance could not be calculated.", true);
            showOwnerSystemMessage(error.message || "The balance could not be calculated.", true);
        }
        return false;
    } finally {
        if (requestId === ownerBalanceRequestId) {
            ownerBalanceLoading = false;
            elements.ownerRefreshBalance.disabled = false;
        }
    }
}

function closeOwnerCommandSuggestions() {
    ownerCommandSuggestionMatches = [];
    ownerActiveCommandSuggestion = -1;
    elements.ownerCommandSuggestions.replaceChildren();
    elements.ownerCommandSuggestions.classList.add("hidden");
    elements.ownerCommandInput.setAttribute("aria-expanded", "false");
    elements.ownerCommandInput.removeAttribute("aria-activedescendant");
}

function makeOwnerRankDurationSuggestion(rank, duration) {
    return {
        rank,
        command: `/give rank "${rank}" ${duration}`,
        syntax: duration,
        description: duration === "lifetime" ? "Permanent grant" : `Grant for ${duration}`,
    };
}

function getOwnerRankDurationSuggestions(rank, durationFragment) {
    const fragment = durationFragment.trim();
    const normalizedFragment = fragment.toLowerCase();
    const suggestions = new Map();
    const addSuggestion = (duration) => {
        const key = duration.toLowerCase();
        if (!suggestions.has(key)) {
            suggestions.set(key, makeOwnerRankDurationSuggestion(rank, duration));
        }
    };

    OWNER_RANK_DURATION_CHOICES
        .filter((duration) => duration.startsWith(normalizedFragment))
        .forEach(addSuggestion);

    const partialUnit = fragment.match(/(?:^|[\s,])(\d+)\s*([a-z]*)$/i);
    if (partialUnit) {
        const prefix = fragment.slice(0, fragment.length - partialUnit[0].length).trim().replace(/,$/, "");
        const amount = partialUnit[1];
        const unitFragment = partialUnit[2].toLowerCase();
        for (const unit of ["minute", "hour", "day", "week", "month", "year"]) {
            const pluralUnit = `${unit}s`;
            if (!unitFragment || unit.startsWith(unitFragment) || pluralUnit.startsWith(unitFragment)) {
                addSuggestion(`${prefix ? `${prefix} ` : ""}${amount} ${amount === "1" ? unit : pluralUnit}`);
            }
        }
    }

    if (/\s$/.test(durationFragment) && fragment && !(partialUnit && !partialUnit[2])) {
        for (const unit of ["hour", "day", "month", "year"]) {
            addSuggestion(`${fragment} 1 ${unit}`);
        }
    }

    return [...suggestions.values()].slice(0, 12);
}

function getOwnerRankSuggestions(argument) {
    const fragment = (argument ?? "").trimStart();
    const filterRanks = (value) => {
        const rankFragment = value.trim().replace(/\s+/g, " ").toLowerCase();
        return OWNER_RANK_SUGGESTIONS.filter(({ rank }) =>
            rank.toLowerCase().startsWith(rankFragment));
    };
    if (!fragment) return OWNER_RANK_SUGGESTIONS;

    if (fragment.startsWith('"') || fragment.startsWith("'")) {
        const quote = fragment[0];
        const closingQuote = fragment.indexOf(quote, 1);
        if (closingQuote < 0) return filterRanks(fragment.slice(1));

        const requestedRank = OWNER_RANK_ALIASES.get(
            fragment.slice(1, closingQuote).trim().toLowerCase().replace(/\s+/g, " "),
        );
        if (!requestedRank) return filterRanks(fragment.slice(1, closingQuote));
        const remainder = fragment.slice(closingQuote + 1);
        if (remainder && !/^\s/.test(remainder)) return [];
        return getOwnerRankDurationSuggestions(requestedRank, remainder);
    }

    const normalizedFragment = fragment.toLowerCase();
    const matchingAlias = OWNER_RANK_ALIAS_ENTRIES.find(([alias]) =>
        normalizedFragment === alias || normalizedFragment.startsWith(`${alias} `));
    if (!matchingAlias) return filterRanks(fragment);

    const remainder = fragment.slice(matchingAlias[0].length);
    return getOwnerRankDurationSuggestions(matchingAlias[1], remainder);
}

function getOwnerBalanceAmountSuggestions(command, amountFragment = "") {
    const amounts = command === "/setbalance"
        ? [0, ...OWNER_PURPLECOIN_AMOUNT_CHOICES]
        : OWNER_PURPLECOIN_AMOUNT_CHOICES;
    return amounts
        .map(String)
        .filter((amount) => amount.startsWith(amountFragment))
        .map((amount) => ({
            command,
            syntax: amount,
            inputValue: `${command} ${amount}`,
            description: command === "/pay" || command === "/give pc"
                ? `Add ${amount} PurpleCoins`
                : command === "/take"
                    ? `Remove ${amount} PurpleCoins`
                    : `Set balance to ${amount} PurpleCoins`,
        }));
}

function getOwnerGiveSuggestions(argument) {
    const fragment = (argument ?? "").trimStart();
    if (!fragment) return OWNER_GIVE_TYPE_SUGGESTIONS;

    const typeMatch = fragment.match(/^([^\s]*)([\s\S]*)$/);
    if (!typeMatch) return [];
    const type = typeMatch[1].toLowerCase();
    const remainder = typeMatch[2].trimStart();

    if (type === "key" || type === "keys") {
        return getOwnerKeyCommandSuggestions("/give key", remainder);
    }
    if (["pc", "coin", "coins", "purplecoin", "purplecoins"].includes(type)) {
        return getOwnerBalanceAmountSuggestions("/give pc", remainder);
    }
    if (type === "rank") return getOwnerRankSuggestions(remainder);

    return OWNER_GIVE_TYPE_SUGGESTIONS.filter(({ syntax }) =>
        syntax.startsWith(type));
}

function makeOwnerKeyTypeSuggestions(command, fragment = "") {
    const normalizedFragment = fragment.toLowerCase();
    const keyTypes = OWNER_KEY_TYPES
        .filter((keyType) => keyType.startsWith(normalizedFragment))
        .map((keyType) => ({
            command,
            syntax: keyType,
            inputValue: command === "/keys"
                ? `${command} ${keyType}`
                : `${command} ${keyType} `,
            description: command === "/keys"
                ? `Show ${keyType} key count`
                : command === "/give key" || command === "/givekeys"
                    ? `Grant ${keyType} keys`
                    : command === "/takekeys"
                        ? `Remove ${keyType} keys`
                        : `Set ${keyType} key count`,
            continueAutocomplete: command !== "/keys",
        }));

    if (command === "/keys" && (!normalizedFragment || "all".startsWith(normalizedFragment))) {
        keyTypes.unshift({
            command,
            syntax: "all key types",
            inputValue: command,
            description: "Show every key count",
        });
    }
    return keyTypes;
}

function getOwnerKeyAmountSuggestions(command, keyType, amountFragment = "") {
    const amounts = command === "/setkeys"
        ? [0, ...OWNER_KEY_AMOUNT_CHOICES]
        : OWNER_KEY_AMOUNT_CHOICES;
    return amounts
        .map(String)
        .filter((amount) => amount.startsWith(amountFragment))
        .map((amount) => ({
            command,
            syntax: amount,
            inputValue: `${command} ${keyType} ${amount}`,
            description: command === "/give key" || command === "/givekeys"
                ? `Add ${amount} ${keyType} key${amount === "1" ? "" : "s"}`
                : command === "/takekeys"
                    ? `Remove ${amount} ${keyType} key${amount === "1" ? "" : "s"}`
                    : `Set ${keyType} keys to ${amount}`,
        }));
}

function getOwnerKeyCommandSuggestions(command, argument) {
    if (command === "/keys") {
        const fragment = (argument ?? "").trim().toLowerCase();
        return makeOwnerKeyTypeSuggestions(command, fragment);
    }

    const match = (argument ?? "").match(/^([a-z]*)(?:\s+(\d*))?$/i);
    if (!match) return [];
    const keyTypeFragment = match[1].toLowerCase();
    const keyType = OWNER_KEY_TYPES.find((value) => value === keyTypeFragment);
    if (!keyType) return makeOwnerKeyTypeSuggestions(command, keyTypeFragment);
    return getOwnerKeyAmountSuggestions(command, keyType, match[2] ?? "");
}

function renderOwnerCommandSuggestions() {
    const commandFragment = elements.ownerCommandInput.value.trimStart().toLowerCase();
    if (!commandFragment.startsWith("/") || elements.ownerCommandInput.disabled) {
        closeOwnerCommandSuggestions();
        return;
    }

    const giveCommand = commandFragment.match(/^\/give(?:\s+(.*))?$/);
    const keyCommand = commandFragment.match(/^\/(keys|givekeys|takekeys|setkeys)(?:\s+(.*))?$/);
    const balanceCommand = commandFragment.match(/^\/(pay|take|setbalance)(?:\s+(.*))?$/);
    if (giveCommand) {
        ownerCommandSuggestionMatches = getOwnerGiveSuggestions(giveCommand[1]);
    } else if (keyCommand) {
        ownerCommandSuggestionMatches = getOwnerKeyCommandSuggestions(
            `/${keyCommand[1]}`,
            keyCommand[2],
        );
    } else if (balanceCommand) {
        ownerCommandSuggestionMatches = getOwnerBalanceAmountSuggestions(
            `/${balanceCommand[1]}`,
            (balanceCommand[2] ?? "").trim(),
        );
    } else if (/\s/.test(commandFragment)) {
        closeOwnerCommandSuggestions();
        return;
    } else {
        ownerCommandSuggestionMatches = OWNER_COMMAND_SUGGESTIONS.filter(({ command }) =>
            command.startsWith(commandFragment));
    }
    if (ownerCommandSuggestionMatches.length === 0) {
        closeOwnerCommandSuggestions();
        return;
    }
    if (ownerActiveCommandSuggestion < 0
        || ownerActiveCommandSuggestion >= ownerCommandSuggestionMatches.length) {
        ownerActiveCommandSuggestion = 0;
    }

    elements.ownerCommandSuggestions.replaceChildren();
    ownerCommandSuggestionMatches.forEach((suggestion, index) => {
        const option = document.createElement("button");
        option.id = `owner-command-option-${index}`;
        option.type = "button";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(index === ownerActiveCommandSuggestion));
        option.className = `owner-command-suggestion flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left transition-colors ${
            index === ownerActiveCommandSuggestion
                ? "bg-[#404249] text-white"
                : "text-[#dbdee1] hover:bg-[#383a40]"
        }`;

        const syntax = document.createElement("span");
        syntax.className = "font-mono text-sm font-semibold";
        syntax.textContent = suggestion.syntax;
        const description = document.createElement("span");
        description.className = "truncate text-right text-xs text-[#949ba4]";
        description.textContent = suggestion.description;
        option.append(syntax, description);
        option.addEventListener("mousedown", (event) => event.preventDefault());
        option.addEventListener("click", () => selectOwnerCommandSuggestion(index));
        elements.ownerCommandSuggestions.append(option);
    });

    elements.ownerCommandSuggestions.classList.remove("hidden");
    elements.ownerCommandInput.setAttribute("aria-expanded", "true");
    if (ownerActiveCommandSuggestion >= 0) {
        elements.ownerCommandInput.setAttribute(
            "aria-activedescendant",
            `owner-command-option-${ownerActiveCommandSuggestion}`,
        );
    } else {
        elements.ownerCommandInput.removeAttribute("aria-activedescendant");
    }
}

function selectOwnerCommandSuggestion(index) {
    const suggestion = ownerCommandSuggestionMatches[index];
    if (!suggestion) return;
    const continueAutocomplete = Boolean(suggestion.continueAutocomplete);

    elements.ownerCommandInput.value = suggestion.inputValue
        ?? (suggestion.rank
            ? suggestion.command
            : suggestion.command === "/give"
                ? "/give "
                : suggestion.continueAutocomplete || suggestion.syntax.includes("<")
                    ? `${suggestion.command} `
                    : suggestion.command);
    closeOwnerCommandSuggestions();
    elements.ownerCommandInput.focus();
    const cursorPosition = elements.ownerCommandInput.value.length;
    elements.ownerCommandInput.setSelectionRange(cursorPosition, cursorPosition);
    if (suggestion.command === "/give" || continueAutocomplete) renderOwnerCommandSuggestions();
}

function handleOwnerCommandInputKeydown(event) {
    if (event.key === "Escape" && ownerCommandSuggestionMatches.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        closeOwnerCommandSuggestions();
        return;
    }

    if (ownerCommandSuggestionMatches.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const count = ownerCommandSuggestionMatches.length;
        ownerActiveCommandSuggestion = ownerActiveCommandSuggestion < 0
            ? direction > 0 ? 0 : count - 1
            : (ownerActiveCommandSuggestion + direction + count) % count;
        renderOwnerCommandSuggestions();
    } else if (event.key === "Enter" && ownerActiveCommandSuggestion >= 0) {
        event.preventDefault();
        selectOwnerCommandSuggestion(ownerActiveCommandSuggestion);
    } else if (event.key === "Tab" && ownerActiveCommandSuggestion >= 0) {
        event.preventDefault();
        selectOwnerCommandSuggestion(ownerActiveCommandSuggestion);
    }
}

function parseOwnerRankGrant(rawCommand) {
    const match = rawCommand.match(/^\/give\s+rank(?:\s+([\s\S]*))?$/i);
    if (!match?.[1]) return null;

    const argument = match[1].trim();
    let itemName;
    let duration = "lifetime";
    if (argument.startsWith('"') || argument.startsWith("'")) {
        const quote = argument[0];
        const closingQuote = argument.indexOf(quote, 1);
        if (closingQuote < 0) return null;
        itemName = OWNER_RANK_ALIASES.get(
            argument.slice(1, closingQuote).trim().toLowerCase().replace(/\s+/g, " "),
        );
        const remainder = argument.slice(closingQuote + 1);
        if (remainder && !/^\s/.test(remainder)) return null;
        duration = remainder.trim() || "lifetime";
    } else {
        const normalizedArgument = argument.toLowerCase().replace(/\s+/g, " ");
        const matchingAlias = OWNER_RANK_ALIAS_ENTRIES.find(([alias]) =>
            normalizedArgument === alias || normalizedArgument.startsWith(`${alias} `));
        if (!matchingAlias) return null;
        itemName = matchingAlias[1];
        const remainder = argument.slice(matchingAlias[0].length);
        if (remainder && !/^\s/.test(remainder)) return null;
        duration = remainder.trim() || "lifetime";
    }

    return itemName ? { itemName, duration } : null;
}

async function grantSelectedOwnerRank(itemName, duration, targetAccount, ownerUserId) {
    ownerCommandInProgress = true;
    elements.ownerCommandSubmit.disabled = true;
    try {
        const data = await invokeStoreData({
            action: "ownerGrantRank",
            userId: targetAccount.userId,
            itemName,
            duration,
        });
        if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
        if (!data
            || data.userId !== targetAccount.userId
            || data.itemName !== itemName
            || typeof data.purchaseId !== "string"
            || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.purchaseId)
            || typeof data.grantedAt !== "string"
            || typeof data.grantDuration !== "string"
            || (data.expiresAt !== null && typeof data.expiresAt !== "string")) {
            throw new Error("The store returned an invalid rank grant.");
        }

        elements.ownerCommandInput.value = "";
        if (ownerSelectedAccount?.userId === targetAccount.userId) {
            const refreshed = await selectOwnerAccount(
                ownerAccounts.find((account) => account.userId === targetAccount.userId) ?? targetAccount,
            );
            if (!refreshed) {
                showOwnerSystemMessage(
                    `${itemName} was granted, but account activity could not be refreshed.`,
                    true,
                );
            }
        } else {
            showNotification(
                `${itemName} granted to ${targetAccount.username} for ${data.grantDuration}.`,
            );
        }
    } catch (error) {
        if (ownerSelectedAccount?.userId === targetAccount.userId) {
            showOwnerSystemMessage(error.message || "The rank could not be granted.", true);
        } else {
            showNotification(error.message || "The rank could not be granted.");
        }
    } finally {
        ownerCommandInProgress = false;
        const canRunCommands = Boolean(ownerSelectedAccount);
        elements.ownerCommandInput.disabled = !canRunCommands;
        elements.ownerCommandSubmit.disabled = !canRunCommands;
    }
}

function normalizeOwnerCommand(command) {
    const keyGrant = command.match(/^\/give\s+keys?\s+(rare|epic|ultimate|legend)\s+(\d+)$/i);
    if (keyGrant) return `/givekeys ${keyGrant[1]} ${keyGrant[2]}`;

    const purpleCoinGrant = command.match(/^\/give\s+(?:pc|coins?|purplecoins?)\s+(\d+)$/i);
    if (purpleCoinGrant) return `/pay ${purpleCoinGrant[1]}`;

    return command;
}

async function runOwnerCommand(event) {
    event.preventDefault();
    closeOwnerCommandSuggestions();
    if (ownerCommandInProgress || !currentSession || !currentAccount?.isOwner
        || !ownerSelectedAccount) return;

    const enteredCommand = elements.ownerCommandInput.value.trim();
    const rawCommand = normalizeOwnerCommand(enteredCommand);
    const ownerUserId = currentSession.user.id;
    const targetUserId = ownerSelectedAccount.userId;
    const parts = rawCommand.split(/\s+/);
    const command = parts[0]?.toLowerCase();
    const helpText =
        "Commands: /balance, /give key <rare|epic|ultimate|legend> <amount>, /give pc <amount>, "
        + "/give rank <VIP|MVP|Titan|Legend> [duration], /keys [rare|epic|ultimate|legend], "
        + "/pay <amount> (same as /give pc), /givekeys <type> <amount>, "
        + "/takekeys <type> <amount>, /setkeys <type> <amount>, "
        + "for example /give rank VIP 30 minutes or /give rank Legend 1 year 6 months; "
        + "/take <amount>, /setbalance <amount>, /clear, /whois, /refresh, /history, /help.";
    if (command === "/help" && parts.length === 1) {
        showOwnerSystemMessage(helpText);
        elements.ownerCommandInput.value = "";
        return;
    }

    if (command === "/give") {
        const grant = parseOwnerRankGrant(rawCommand);
        if (!grant) {
            showOwnerSystemMessage(
                "Choose what to grant: /give key <rare|epic|ultimate|legend> <amount>, "
                    + "/give pc <amount>, or /give rank <VIP|MVP|Titan|Legend> [duration]. "
                    + "For example, /give key rare 5 or /give pc 500. Rank durations can use "
                    + "minutes, hours, days, weeks, months, or years; omit duration for lifetime.",
                true,
            );
            return;
        }
        await grantSelectedOwnerRank(
            grant.itemName,
            grant.duration,
            ownerSelectedAccount,
            currentSession.user.id,
        );
        return;
    }

    const keyInventoryCommand = rawCommand.match(/^\/keys(?:\s+(rare|epic|ultimate|legend))?$/i);
    if (keyInventoryCommand) {
        ownerCommandInProgress = true;
        elements.ownerCommandSubmit.disabled = true;
        try {
            const data = await invokeStoreData({
                action: "ownerKeys",
                operation: "inventory",
                userId: targetUserId,
                ...(keyInventoryCommand[1] ? { keyType: keyInventoryCommand[1].toLowerCase() } : {}),
            });
            if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
            if (!data || !data.inventory
                || !["rare", "epic", "ultimate", "legend"].every((keyType) =>
                    Number.isInteger(Number(data.inventory[keyType]))
                    && Number(data.inventory[keyType]) >= 0)) {
                throw new Error("The store returned an invalid key inventory.");
            }
            const keyTypes = keyInventoryCommand[1]
                ? [keyInventoryCommand[1].toLowerCase()]
                : ["rare", "epic", "ultimate", "legend"];
            showOwnerSystemMessage(keyTypes.map((keyType) =>
                `${keyType[0].toUpperCase()}${keyType.slice(1)} keys: ${Number(data.inventory[keyType]).toLocaleString()}`,
            ).join(" · "));
            elements.ownerCommandInput.value = "";
        } catch (error) {
            if (ownerSelectedAccount?.userId === targetUserId) {
                showOwnerSystemMessage(error.message || "The key inventory could not be loaded.", true);
            }
        } finally {
            ownerCommandInProgress = false;
            elements.ownerCommandInput.disabled = !ownerSelectedAccount;
            elements.ownerCommandSubmit.disabled = !ownerSelectedAccount;
        }
        return;
    }

    const keyEditCommand = rawCommand.match(/^\/(givekeys|takekeys|setkeys)\s+(rare|epic|ultimate|legend)\s+(\d+)$/i);
    if (keyEditCommand) {
        const operation = keyEditCommand[1].toLowerCase() === "givekeys"
            ? "give"
            : keyEditCommand[1].toLowerCase() === "takekeys" ? "take" : "set";
        const keyType = keyEditCommand[2].toLowerCase();
        const amount = Number(keyEditCommand[3]);
        if (!Number.isSafeInteger(amount) || amount > 2_147_483_647
            || (operation !== "set" && amount === 0)) {
            showOwnerSystemMessage("Enter a supported positive key amount; /setkeys may use 0.", true);
            return;
        }
        ownerCommandInProgress = true;
        elements.ownerCommandSubmit.disabled = true;
        try {
            const data = await invokeStoreData({
                action: "ownerKeys",
                operation,
                keyType,
                amount,
                userId: targetUserId,
            });
            if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
            if (!data || data.userId !== targetUserId
                || data.keyType !== keyType
                || !Number.isInteger(Number(data.keyCount))
                || Number(data.keyCount) < 0) {
                throw new Error("The store returned an invalid key inventory update.");
            }
            showOwnerSystemMessage(
                `${operation === "give" ? "Added" : operation === "take" ? "Removed" : "Set"} `
                + `${amount.toLocaleString()} ${keyType} key${amount === 1 ? "" : "s"}; `
                + `${ownerSelectedAccount?.username ?? "account"} now has ${Number(data.keyCount).toLocaleString()}.`,
            );
            elements.ownerCommandInput.value = "";
        } catch (error) {
            if (ownerSelectedAccount?.userId === targetUserId) {
                showOwnerSystemMessage(error.message || "The key inventory could not be changed.", true);
            }
        } finally {
            ownerCommandInProgress = false;
            elements.ownerCommandInput.disabled = !ownerSelectedAccount;
            elements.ownerCommandSubmit.disabled = !ownerSelectedAccount;
        }
        return;
    }

    if (command === "/whois" && parts.length === 1) {
        const account = ownerSelectedAccount;
        showOwnerSystemMessage(
            `Account: ${account.username}${account.isOwner ? " (owner)" : ""} · `
            + `Chess.com: ${account.chessUsername || "not linked"} · `
            + `Balance: ${account.balancePurpleCoin === null
                ? "not calculated"
                : formatPurpleCoin(account.balancePurpleCoin)}`,
        );
        elements.ownerCommandInput.value = "";
        return;
    }

    if (command === "/history" && parts.length === 1) {
        const account = ownerSelectedAccount;
        const refreshed = await selectOwnerAccount(account);
        if (refreshed) showOwnerSystemMessage(`Command history refreshed for ${account.username}.`);
        elements.ownerCommandInput.value = "";
        return;
    }

    if (command === "/refresh" && parts.length === 1) {
        if (ownerSelectedAccount.isOwner) {
            showOwnerSystemMessage("Owner wallet balances cannot be refreshed here.", true);
            return;
        }
        const refreshed = await refreshOwnerBalance();
        if (refreshed) {
            showOwnerSystemMessage(
                `Balance refreshed: ${formatPurpleCoin(ownerSelectedAccount?.balancePurpleCoin ?? 0)}.`,
            );
        }
        elements.ownerCommandInput.value = "";
        return;
    }

    const operation = OWNER_COMMAND_OPERATIONS[command];
    const isClear = command === "/clear";
    if (ownerSelectedAccount.isOwner && (operation || isClear)) {
        showOwnerSystemMessage("Owner wallet cannot be changed with balance commands.", true);
        return;
    }
    if (ownerSelectedAccount.balancePurpleCoin === null && (operation || isClear)) {
        showOwnerSystemMessage("Calculate this account's balance before using balance commands.", true);
        return;
    }
    const validBalanceCommand = operation === "balance" && parts.length === 1;
    const validClearCommand = isClear && parts.length === 1;
    const validEditCommand = operation && operation !== "balance"
        && (isClear ? parts.length === 1 : parts.length === 2);
    if (!validBalanceCommand && !validClearCommand && !validEditCommand) {
        showOwnerSystemMessage(`Unknown command or invalid arguments. ${helpText}`, true);
        return;
    }

    let amount = isClear ? 0 : undefined;
    if (validEditCommand && !isClear) {
        if (!/^\d+$/.test(parts[1])) {
            showOwnerSystemMessage("The amount must be a whole number.", true);
            return;
        }
        amount = Number(parts[1]);
        if (!Number.isSafeInteger(amount) || amount > 2_147_483_647
            || (operation !== "setbalance" && amount === 0)) {
            showOwnerSystemMessage("Enter a supported positive amount; /setbalance and /clear may use 0.", true);
            return;
        }
    }

    ownerCommandInProgress = true;
    elements.ownerCommandSubmit.disabled = true;
    try {
        const data = await invokeStoreData({
            action: "ownerCommand",
            operation,
            userId: targetUserId,
            ...(amount === undefined ? {} : { amount }),
        });
        if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
        if (!data || typeof data.username !== "string"
            || !Number.isFinite(Number(data.balancePurpleCoin))) {
            throw new Error("The store returned an invalid balance command result.");
        }

        const formattedBalance = formatPurpleCoin(Number(data.balancePurpleCoin));
        updateOwnerAccountBalance(
            targetUserId,
            Number(data.balancePurpleCoin),
            typeof data.balanceCalculatedAt === "string" ? data.balanceCalculatedAt : null,
        );
        if (ownerSelectedAccount?.userId === targetUserId) {
            elements.ownerSelectedBalance.textContent = `Balance: ${formattedBalance}`;
            setOwnerBalanceStatus(data.balanceCalculatedAt
                ? `Calculated ${new Date(data.balanceCalculatedAt).toLocaleString()}`
                : operation === "balance" ? "Balance snapshot" : "Balance updated");
            const updatedAccount = ownerAccounts.find((account) => account.userId === targetUserId);
            if (updatedAccount) await selectOwnerAccount(updatedAccount);
        }
        elements.ownerCommandInput.value = "";
    } catch (error) {
        if (ownerSelectedAccount?.userId === targetUserId) {
            showOwnerSystemMessage(error.message || "The command could not be completed.", true);
        }
    } finally {
        ownerCommandInProgress = false;
        const canRunCommands = Boolean(ownerSelectedAccount);
        elements.ownerCommandInput.disabled = !canRunCommands;
        elements.ownerCommandSubmit.disabled = !canRunCommands;
    }
}

async function invokeStore(body) {
    return normalizeAccount(await invokeStoreData(body));
}

function setAccountAvatar(value) {
    let url;
    try {
        url = new URL(value);
    } catch {
        return;
    }
    if (url.protocol !== "https:" || url.hostname !== "images.chesscomfiles.com") return;

    elements.accountAvatar.onload = () => {
        elements.accountAvatar.classList.remove("hidden");
        elements.accountAvatarFallback.classList.add("hidden");
    };
    elements.accountAvatar.onerror = () => {
        elements.accountAvatar.classList.add("hidden");
        elements.accountAvatarFallback.classList.remove("hidden");
    };
    elements.accountAvatar.src = url.href;
}

async function loadAccountAvatar(session, requestId) {
    const metadataAvatar = session.user.user_metadata?.avatar_url;
    if (typeof metadataAvatar === "string") setAccountAvatar(metadataAvatar);

    const { data, error } = await supabase
        .from("forum_profiles")
        .select("avatar_url")
        .eq("user_id", session.user.id)
        .maybeSingle();
    if (requestId !== accountRequestId) return;
    if (error) {
        console.warn("Could not load the Chess.com profile picture for the store account.", error.message);
        return;
    }
    if (typeof data?.avatar_url === "string") setAccountAvatar(data.avatar_url);
}

async function syncSession(session) {
    const previousUserId = currentSession?.user.id ?? null;
    const nextUserId = session?.user.id ?? null;
    currentSession = session;
    if (!session) {
        accountRequestId += 1;
        accountLoadingUserId = null;
        renderSignedOut();
        return;
    }
    if (nextUserId === previousUserId
        && (currentAccount || accountLoadingUserId === nextUserId)) return;

    ownerAccountsRequestId += 1;
    ownerSelectionRequestId += 1;
    ownerBalanceRequestId += 1;
    ownerAccounts = [];
    ownerSelectedAccount = null;
    ownerSelectedRankPurchases = [];
    ownerBalanceLoading = false;
    ownerRankRemovalInProgress = false;
    const requestId = ++accountRequestId;
    accountLoadingUserId = nextUserId;
    currentAccount = null;
    ownerPromotion = null;
    canManagePromotions = false;
    elements.promotionPanel.classList.add("hidden");
    elements.promotionDelete.classList.add("hidden");
    elements.promotionDelete.classList.remove("inline-flex");
    elements.promotionDelete.disabled = true;
    elements.promotionSave.disabled = true;
    elements.ownerRefill.classList.add("hidden");
    elements.ownerAccountsToggle.classList.add("hidden");
    elements.ownerAccountsToggle.style.display = "none";
    elements.ownerAccountsToggle.setAttribute("aria-expanded", "false");
    elements.ownerAccountsPanel.classList.add("hidden");
    document.body.style.overflow = "";
    elements.accountName.textContent = session.user.email || "Signed-in member";
    elements.accountAvatar.removeAttribute("src");
    elements.accountAvatar.classList.add("hidden");
    elements.accountAvatarFallback.classList.remove("hidden");
    elements.accountLinkState.textContent = "Loading linked account...";
    elements.PurpleCoinBalance.textContent = "PurpleCoin balance: loading...";
    setAccountStatus("Checking your linked Chess.com profile and game history...");
    elements.purchaseHistory.replaceChildren();
    void loadAccountAvatar(session, requestId);

    try {
        const account = await invokeStore({ action: "account" });
        if (requestId !== accountRequestId) return;
        currentAccount = account;
        renderAccount();
        if (account.isOwner) {
            canManagePromotions = true;
            elements.promotionPanel.classList.remove("hidden");
            void loadOwnerPromotion(requestId);
        }
    } catch (error) {
        if (requestId !== accountRequestId) return;
        currentAccount = null;
        elements.ownerRefill.classList.add("hidden");
        elements.ownerAccountsToggle.classList.add("hidden");
        elements.ownerAccountsToggle.style.display = "none";
        elements.ownerAccountsPanel.classList.add("hidden");
        elements.PurpleCoinBalance.textContent = "PurpleCoin balance unavailable";
        setAccountStatus(error.message || "Your PurpleCoin balance could not be loaded.", true);
        const unavailable = document.createElement("li");
        unavailable.className = "text-sm text-red-400 font-tech";
        unavailable.textContent = "Purchase history could not be loaded.";
        elements.purchaseHistory.replaceChildren(unavailable);
        void loadOwnerPromotion(requestId);
    } finally {
        if (requestId === accountRequestId) accountLoadingUserId = null;
    }
}

function addToCart(itemName) {
    if (rankPurchasesUnavailable && RANK_PURCHASE_ITEMS.has(itemName)) {
        showNotification("Staff and owner accounts cannot purchase Community Ranks.");
        return;
    }
    if (!STORE_PURCHASE_ITEMS.has(itemName)) {
        showNotification("That item is not currently available.");
        return;
    }
    cart.push(itemName);
    saveCart();
    renderCart();
    showNotification(`${itemName} added to cart`);
}

function removeFromCart(index) {
    if (!Number.isInteger(index) || index < 0 || index >= cart.length) {
        showNotification("That cart item could not be removed.");
        return;
    }
    cart.splice(index, 1);
    saveCart();
    renderCart();
    showNotification("Item removed from cart");
}

function selectCategory(category) {
    document.querySelectorAll(".category-tab").forEach((button) => {
        const active = button.dataset.category === category;
        const activeClasses = ["bg-primary", "text-black", "border-transparent", "shadow-[0_0_15px_rgba(242,202,80,0.3)]"];
        const inactiveClasses = ["glass-panel", "text-zinc-400", "border-white/5", "hover:text-white"];
        button.classList.toggle("active", active);
        button.classList.toggle("glass-panel", !active);
        button.classList.toggle("text-zinc-400", !active);
        button.classList.toggle("border-white/5", !active);
        button.classList.toggle("hover:text-white", !active);
        activeClasses.forEach((className) => button.classList.toggle(className, active));
        button.setAttribute("aria-selected", String(active));
    });

    document.querySelectorAll(".category-content").forEach((section) => {
        section.classList.toggle("hidden", section.id !== category);
    });
}

function selectRankTerm(term) {
    if (!RANK_TERMS.includes(term)) return;
    selectedRankTerm = term;
    document.querySelectorAll(".rank-term-tab").forEach((button) => {
        const active = button.dataset.rankTerm === term;
        const activeClasses = ["bg-primary", "text-black", "border-transparent", "shadow-[0_0_15px_rgba(242,202,80,0.3)]"];
        const inactiveClasses = ["glass-panel", "text-zinc-400", "border-white/5", "hover:text-white"];
        activeClasses.forEach((className) => button.classList.toggle(className, active));
        inactiveClasses.forEach((className) => button.classList.toggle(className, !active));
        button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-rank-name]").forEach((element) => {
        const rank = element.dataset.rankName;
        if (!COMMUNITY_RANKS.has(rank)) return;
        const price = document.querySelector(`[data-rank-price="${rank}"]`);
        if (price) price.dataset.storePrice = `${rank} (${term})`;
        const badge = document.querySelector(`[data-rank-term-label="${rank}"]`);
        if (badge) badge.textContent = term.toUpperCase();
    });
    renderedPriceMode = "";
    renderProductPrices();
}

function toggleMobileCart(isOpen) {
    if (isOpen) {
        elements.drawer.classList.remove("pointer-events-none");
        elements.backdrop.classList.add("opacity-100");
        elements.drawerContent.classList.remove("translate-x-full");
    } else {
        elements.drawer.classList.add("pointer-events-none");
        elements.backdrop.classList.remove("opacity-100");
        elements.drawerContent.classList.add("translate-x-full");
    }
}

async function checkoutCart() {
    if (checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress) return;
    if (rankPurchasesUnavailable && cart.some((name) => RANK_PURCHASE_ITEMS.has(name))) {
        showNotification("Staff and owner accounts cannot purchase Community Ranks.");
        return;
    }
    if (cart.length === 0) {
        showNotification("No items in cart");
        return;
    }
    if (!authStateReady) {
        showNotification("Checking your sign-in status. Please try again in a moment.");
        return;
    }
    if (!currentSession) {
        showNotification("Sign in to buy items with PurpleCoin.");
        window.location.assign("login.html?returnTo=store.html");
        return;
    }
    if (!currentAccount) {
        showNotification("Your PurpleCoin balance is not ready yet.");
        return;
    }

    if (!await loadPublicPromotion()) {
        setAccountStatus("Sale pricing could not be checked. Refresh the page before purchasing.", true);
        return;
    }

    const total = cart.reduce((sum, name) => sum + getSalePrice(name), 0);
    if (currentAccount.balancePurpleCoin < total) {
        setAccountStatus(
            `You need ${formatPurpleCoin(total - currentAccount.balancePurpleCoin)} more to complete this purchase.`,
            true,
        );
        showNotification("Not enough PurpleCoin");
        return;
    }

    if (!window.confirm(`Spend ${formatPurpleCoin(total)} on ${cart.length} item${cart.length === 1 ? "" : "s"}?`)) {
        return;
    }

    checkoutInProgress = true;
    renderCart();
    setAccountStatus("Saving your purchase to your profile...");
    const purchasedKeys = cart.some((name) => KEY_PURCHASE_ITEMS.has(name));
    try {
        const account = await invokeStore({
            action: "purchase",
            itemNames: [...cart],
        });
        currentAccount = account;
        cart = [];
        saveCart();
        renderAccount();
        renderCart();
        showNotification(purchasedKeys
            ? "Purchase saved. Your keys were added to your inventory."
            : "Purchase saved to your profile.");
        toggleMobileCart(false);
    } catch (error) {
        setAccountStatus(error.message || "The purchase could not be completed.", true);
        showNotification(error.message || "The purchase could not be completed.");
    } finally {
        checkoutInProgress = false;
        renderCart();
    }
}

async function refillOwnerWallet() {
    if (refillInProgress || checkoutInProgress || !currentSession || !currentAccount?.isOwner) return;
    if (!window.confirm("Refill your owner wallet to 5,000,000 PurpleCoin? This replaces its current balance.")) {
        return;
    }

    refillInProgress = true;
    elements.ownerRefill.disabled = true;
    renderCart();
    setAccountStatus("Refilling the owner wallet...");
    try {
        currentAccount = await invokeStore({ action: "refill" });
        renderAccount();
        showNotification("Owner wallet refilled to 5,000,000 PurpleCoin.");
    } catch (error) {
        setAccountStatus(error.message || "The owner wallet could not be refilled.", true);
        showNotification(error.message || "The owner wallet could not be refilled.");
    } finally {
        refillInProgress = false;
        elements.ownerRefill.disabled = false;
        renderCart();
    }
}

const SALE_MANAGER_COLLAPSED_KEY = "aurum-store-sale-manager-collapsed";
const PURCHASE_HISTORY_COLLAPSED_KEY = "aurum-store-purchase-history-collapsed";

function setPurchaseHistoryCollapsed(collapsed, persist = true) {
    elements.purchaseHistory.classList.toggle("hidden", collapsed);
    elements.purchaseHistoryHeader.classList.toggle("mb-5", !collapsed);
    elements.purchaseHistoryToggle.setAttribute("aria-expanded", String(!collapsed));
    elements.purchaseHistoryToggle.title =
        collapsed ? "Expand Purchase History" : "Collapse Purchase History";
    elements.purchaseHistoryToggleIcon.textContent = collapsed ? "expand_more" : "expand_less";

    if (persist) {
        try {
            localStorage.setItem(PURCHASE_HISTORY_COLLAPSED_KEY, String(collapsed));
        } catch {
            // The history still works if browser storage is unavailable.
        }
    }
}

function setSaleManagerCollapsed(collapsed, persist = true) {
    elements.promotionForm.classList.toggle("hidden", collapsed);
    elements.promotionHeader.classList.toggle("mb-6", !collapsed);
    elements.promotionDescription.classList.toggle("hidden", collapsed);
    elements.promotionToggle.setAttribute("aria-expanded", String(!collapsed));
    elements.promotionToggle.title = collapsed ? "Expand Sale Manager" : "Collapse Sale Manager";
    elements.promotionToggleIcon.textContent = collapsed ? "expand_more" : "expand_less";

    if (persist) {
        try {
            localStorage.setItem(SALE_MANAGER_COLLAPSED_KEY, String(collapsed));
        } catch {
            // The manager still works if browser storage is unavailable.
        }
    }
}

function toggleOwnerAccounts(show) {
    if (!currentAccount?.isOwner) return;
    elements.ownerAccountsPanel.classList.toggle("hidden", !show);
    elements.ownerAccountsToggle.setAttribute("aria-expanded", String(show));
    document.body.style.overflow = show ? "hidden" : "";
    if (show) {
        void loadOwnerAccounts();
    } else {
        ownerAccountsRequestId += 1;
        ownerSelectionRequestId += 1;
        ownerBalanceRequestId += 1;
        ownerBalanceLoading = false;
    }
}

function initializeStore() {
    elements.ownerRefill.addEventListener("click", refillOwnerWallet);
    elements.ownerAccountsToggle.addEventListener("click", () => {
        toggleOwnerAccounts(elements.ownerAccountsToggle.getAttribute("aria-expanded") !== "true");
    });
    elements.ownerAccountsClose.addEventListener("click", () => toggleOwnerAccounts(false));
    elements.ownerAccountSearch.addEventListener("input", renderOwnerAccountList);
    elements.ownerRefreshBalance.addEventListener("click", () => void refreshOwnerBalance());
    elements.ownerCommandForm.addEventListener("submit", runOwnerCommand);
    elements.ownerCommandInput.addEventListener("input", () => {
        ownerActiveCommandSuggestion = -1;
        renderOwnerCommandSuggestions();
    });
    elements.ownerCommandInput.addEventListener("focus", renderOwnerCommandSuggestions);
    elements.ownerCommandInput.addEventListener("keydown", handleOwnerCommandInputKeydown);
    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !elements.ownerAccountsPanel.classList.contains("hidden")) {
            toggleOwnerAccounts(false);
        }
    });
    elements.purchaseHistoryToggle.addEventListener("click", () => {
        setPurchaseHistoryCollapsed(
            elements.purchaseHistoryToggle.getAttribute("aria-expanded") === "true",
        );
    });
    let purchaseHistoryCollapsed = false;
    try {
        purchaseHistoryCollapsed =
            localStorage.getItem(PURCHASE_HISTORY_COLLAPSED_KEY) === "true";
    } catch {
        purchaseHistoryCollapsed = false;
    }
    setPurchaseHistoryCollapsed(purchaseHistoryCollapsed, false);
    elements.promotionToggle.addEventListener("click", () => {
        setSaleManagerCollapsed(elements.promotionToggle.getAttribute("aria-expanded") === "true");
    });
    let saleManagerCollapsed = false;
    try {
        saleManagerCollapsed = localStorage.getItem(SALE_MANAGER_COLLAPSED_KEY) === "true";
    } catch {
        saleManagerCollapsed = false;
    }
    setSaleManagerCollapsed(saleManagerCollapsed, false);
    elements.promotionForm.addEventListener("submit", saveOwnerPromotion);
    elements.promotionDelete.addEventListener("click", deleteOwnerPromotion);
    document.querySelectorAll(".category-tab").forEach((button) => {
        button.addEventListener("click", () => selectCategory(button.dataset.category));
    });
    document.querySelectorAll(".rank-term-tab").forEach((button) => {
        button.addEventListener("click", () => selectRankTerm(button.dataset.rankTerm));
    });

    document.querySelectorAll(
        ".store-card button[onclick^='addToCart'], .store-card button[data-rank-purchase-action]",
    ).forEach((button) => {
        const rank = button.dataset.rankName;
        const itemName = button.getAttribute("onclick")?.match(/addToCart\('([^']+)'\)/)?.[1];
        button.addEventListener("click", (event) => {
            event.preventDefault();
            const purchaseItem = rank ? `${rank} (${selectedRankTerm})` : itemName;
            if (purchaseItem) addToCart(purchaseItem);
        });
        button.removeAttribute("onclick");
    });

    elements.checkoutButton.addEventListener("click", checkoutCart);
    elements.mobileCheckoutButton.addEventListener("click", checkoutCart);
    elements.mobileFab.addEventListener("click", () => toggleMobileCart(true));
    elements.backdrop.addEventListener("click", () => toggleMobileCart(false));
    const closeDrawerButton = elements.drawerContent.querySelector("button");
    closeDrawerButton.addEventListener("click", () => toggleMobileCart(false));
    [
        elements.checkoutButton,
        elements.mobileCheckoutButton,
        elements.mobileFab,
        elements.backdrop,
        closeDrawerButton,
    ].forEach((element) => element.removeAttribute("onclick"));

    document.querySelectorAll("[data-category]").forEach((button) => {
        if (button.classList.contains("category-tab")) return;
        button.addEventListener("click", () => selectCategory(button.dataset.category));
    });

    document.querySelectorAll("#cart-total, #cart-total-amount, #cart-grand-total, #mobile-cart-grand-total")
        .forEach((element) => {
            element.textContent = formatPurpleCoin(0);
        });

    selectRankTerm(selectedRankTerm);
    window.addEventListener("storage", (event) => {
        if (event.key === null || event.key.endsWith("-auth-token")) {
            void supabase.auth.getSession().then(({ data, error }) => {
                if (error) throw error;
                return syncSession(data.session);
            }).catch((error) => {
                setAccountStatus(error.message || "Your sign-in state could not be refreshed.", true);
            });
        }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
        queueMicrotask(() => {
            authStateReady = true;
            void syncSession(session);
        });
    });

    renderCart();
    const categoryFromUrl = new URLSearchParams(window.location.search).get("category");
    const validCategories = new Set(
        [...document.querySelectorAll(".category-tab")].map((button) => button.dataset.category),
    );
    selectCategory(validCategories.has(categoryFromUrl) ? categoryFromUrl : "global-ranks");
    void loadPublicPromotion();
    window.setInterval(renderPromotion, 1000);
    window.setInterval(() => {
        void loadPublicPromotion();
    }, 60 * 1000);
    void supabase.auth.getSession().then(({ data, error }) => {
        if (error) throw error;
        authStateReady = true;
        return syncSession(data.session);
    }).catch((error) => {
        authStateReady = true;
        setAccountStatus(error.message || "Your sign-in state could not be loaded.", true);
    });
}

window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.checkoutCart = checkoutCart;
window.toggleMobileCart = toggleMobileCart;

initializeStore();
