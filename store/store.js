import { supabase } from "../auth/supabase.js";

const STORE_CATALOG = Object.freeze({
    "VIP Rank": 1000,
    "MVP Rank": 2400,
    "Titan Rank": 5200,
    "Legend Rank": 10500,
    "5x Rare Keys": 500,
    "5x Epic Keys": 1000,
    "5x Legend Keys": 2000,
    "10x Ultimate Keys": 3500,
    "500 Coins": 200,
    "1200 Coins": 1000,
    "3500 Coins": 2500,
    "7500 Coins": 4500,
    "Starter Bundle": 1300,
    "Builder Bundle": 2000,
    "Season Pass": 3000,
    "Ultimate Bundle": 5000,
});
const COMMUNITY_RANKS = new Set(["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"]);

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
    ownerAccountsRows: document.getElementById("owner-account-rows"),
    ownerAccountsPrevious: document.getElementById("owner-accounts-previous"),
    ownerAccountsNext: document.getElementById("owner-accounts-next"),
    ownerAccountsPage: document.getElementById("owner-accounts-page"),
    ownerCommandForm: document.getElementById("owner-command-form"),
    ownerCommandInput: document.getElementById("owner-command-input"),
    ownerCommandSubmit: document.getElementById("owner-command-submit"),
    ownerCommandLog: document.getElementById("owner-command-log"),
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
let ownerAccountsCurrentPage = 1;
let ownerAccountsPageCount = 1;
let ownerCommandInProgress = false;
let accountLoadingUserId = null;
let toastTimeoutId = null;
let renderedPriceMode = "";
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
    const mode = active ? `${currentPromotion.discountPercent}:${currentPromotion.color}` : "regular";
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
        if (itemName === "Legend Rank") {
            currentPrice.className =
                "text-xl font-bold text-white font-minecraft drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]";
        } else if (["VIP Rank", "MVP Rank", "Titan Rank"].includes(itemName)) {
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
        typeof name === "string" && COMMUNITY_RANKS.has(name),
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
    elements.checkoutButton.disabled =
        cart.length === 0 || checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress;
    elements.mobileCheckoutButton.disabled =
        cart.length === 0 || checkoutInProgress || refillInProgress
        || promotionSaveInProgress || promotionDeleteInProgress;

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
    ownerPromotion = null;
    canManagePromotions = false;
    ownerAccountsRequestId += 1;
    elements.ownerAccountsToggle.classList.add("hidden");
    elements.ownerAccountsToggle.setAttribute("aria-expanded", "false");
    elements.ownerAccountsPanel.classList.add("hidden");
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
}

function normalizeAccount(data) {
    if (!data || typeof data !== "object"
        || typeof data.username !== "string"
        || typeof data.chessUsername !== "string"
        || typeof data.isOwner !== "boolean"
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
            || typeof purchase.purchased_at !== "string") {
            throw new Error("The store returned an invalid purchase record.");
        }
        return {
            itemName: purchase.item_name,
            pricePurpleCoin: Number(purchase.price_PurpleCoin),
            purchasedAt: purchase.purchased_at,
        };
    });

    return {
        username: data.username,
        chessUsername: data.chessUsername,
        isOwner: data.isOwner,
        regularGames: Number(data.regularGames),
        tournamentGames: Number(data.tournamentGames),
        totalGames: Number(data.totalGames),
        earnedPurpleCoin: Number(data.earnedPurpleCoin),
        spentPurpleCoin: Number(data.spentPurpleCoin),
        balancePurpleCoin: Number(data.balancePurpleCoin),
        purchases,
    };
}

function renderAccount() {
    if (!currentAccount) return;

    elements.accountName.textContent = currentAccount.chessUsername || currentAccount.username;
    elements.accountLinkState.textContent = currentAccount.chessUsername
        ? "Chess.com account linked"
        : "PurpleChess account";
    elements.PurpleCoinBalance.textContent = `${formatPurpleCoin(currentAccount.balancePurpleCoin)} available`;
    elements.ownerRefill.classList.toggle("hidden", !currentAccount.isOwner);
    elements.ownerAccountsToggle.classList.toggle("hidden", !currentAccount.isOwner);
    setAccountStatus(currentAccount.isOwner
        ? "Owner wallet. Refill resets the balance to 5,000,000 PurpleCoin."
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
        details.textContent = `${formatPurpleCoin(purchase.pricePurpleCoin)} · ${purchasedAt.toLocaleString()}`;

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

function addOwnerCommandLog(message, isError = false) {
    const entry = document.createElement("li");
    entry.className = isError ? "text-red-400" : "text-zinc-300";
    entry.textContent = message;
    elements.ownerCommandLog.append(entry);
    while (elements.ownerCommandLog.children.length > 50) {
        elements.ownerCommandLog.firstElementChild.remove();
    }
    elements.ownerCommandLog.scrollTop = elements.ownerCommandLog.scrollHeight;
}

function setOwnerAccountsStatus(message, isError = false) {
    elements.ownerAccountsStatus.textContent = message;
    elements.ownerAccountsStatus.classList.toggle("text-red-400", isError);
    elements.ownerAccountsStatus.classList.toggle("text-zinc-400", !isError);
}

async function loadOwnerAccounts(page = 1) {
    if (!currentSession || !currentAccount?.isOwner) return;

    const requestId = ++ownerAccountsRequestId;
    const authRequestId = accountRequestId;
    setOwnerAccountsStatus("Loading accounts and calculating current balances...");
    elements.ownerAccountsRows.replaceChildren();

    try {
        const data = await invokeStoreData({ action: "ownerAccounts", page });
        if (requestId !== ownerAccountsRequestId
            || authRequestId !== accountRequestId
            || !currentAccount?.isOwner) return;
        if (!data || !Array.isArray(data.accounts)
            || !Number.isInteger(data.page)
            || !Number.isInteger(data.pageCount)
            || !Number.isInteger(data.pageSize)
            || !Number.isInteger(data.total)) {
            throw new Error("The store returned an invalid account list.");
        }

        let unavailableCount = 0;
        const rows = data.accounts.map((account) => {
            if (!account || typeof account.username !== "string"
                || typeof account.chessUsername !== "string"
                || typeof account.isOwner !== "boolean"
                || (account.balancePurpleCoin !== null
                    && !Number.isFinite(Number(account.balancePurpleCoin)))) {
                throw new Error("The store returned an invalid account balance.");
            }

            const row = document.createElement("tr");
            row.className = "text-sm text-zinc-300 font-tech";
            const forumName = document.createElement("td");
            forumName.className = "px-4 py-3 font-bold text-white";
            forumName.textContent = account.isOwner ? `${account.username} (owner)` : account.username;
            const chessName = document.createElement("td");
            chessName.className = "px-4 py-3";
            chessName.textContent = account.chessUsername || "Not linked";
            const balance = document.createElement("td");
            balance.className = "px-4 py-3 text-right font-bold text-primary";
            if (account.balancePurpleCoin === null) {
                balance.textContent = "Unavailable";
                if (typeof account.balanceError === "string") balance.title = account.balanceError;
                unavailableCount += 1;
            } else {
                balance.textContent = formatPurpleCoin(Number(account.balancePurpleCoin));
            }
            row.append(forumName, chessName, balance);
            return row;
        });

        if (rows.length === 0) {
            const emptyRow = document.createElement("tr");
            const emptyCell = document.createElement("td");
            emptyCell.colSpan = 3;
            emptyCell.className = "px-4 py-4 text-sm text-zinc-400 font-tech";
            emptyCell.textContent = "No accounts found.";
            emptyRow.append(emptyCell);
            rows.push(emptyRow);
        }
        elements.ownerAccountsRows.replaceChildren(...rows);
        ownerAccountsCurrentPage = data.page;
        ownerAccountsPageCount = data.pageCount;
        elements.ownerAccountsPage.textContent = `Page ${data.page} of ${data.pageCount}`;
        elements.ownerAccountsPrevious.disabled = data.page <= 1;
        elements.ownerAccountsNext.disabled = data.page >= data.pageCount;
        const firstAccount = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
        const lastAccount = Math.min(data.page * data.pageSize, data.total);
        setOwnerAccountsStatus(
            `Showing ${firstAccount}–${lastAccount} of ${data.total} accounts.`
                + (unavailableCount > 0
                    ? ` ${unavailableCount} balance${unavailableCount === 1 ? " is" : "s are"} unavailable; hover over it for details.`
                    : ""),
            unavailableCount > 0,
        );
    } catch (error) {
        if (requestId !== ownerAccountsRequestId || authRequestId !== accountRequestId) return;
        setOwnerAccountsStatus(error.message || "The account list could not be loaded.", true);
        const row = document.createElement("tr");
        const message = document.createElement("td");
        message.colSpan = 3;
        message.className = "px-4 py-4 text-sm text-red-400 font-tech";
        message.textContent = error.message || "The account list could not be loaded.";
        row.append(message);
        elements.ownerAccountsRows.replaceChildren(row);
    }
}

async function runOwnerCommand(event) {
    event.preventDefault();
    if (ownerCommandInProgress || !currentSession || !currentAccount?.isOwner) return;

    const rawCommand = elements.ownerCommandInput.value.trim();
    const ownerUserId = currentSession.user.id;
    const parts = rawCommand.split(/\s+/);
    const command = parts[0]?.toLowerCase();
    if (command === "/help" && parts.length === 1) {
        addOwnerCommandLog("Commands: /balance username · /pay amount username · /take amount username · /setbalance amount username");
        elements.ownerCommandInput.value = "";
        return;
    }

    const expectsBalance = command === "/balance";
    const validBalanceCommand = expectsBalance && parts.length === 2;
    const validEditCommand = ["/pay", "/take", "/setbalance"].includes(command)
        && parts.length === 3;
    if (!validBalanceCommand && !validEditCommand) {
        addOwnerCommandLog("Invalid command. Enter /help to see command formats.", true);
        return;
    }

    const username = expectsBalance ? parts[1] : parts[2];
    if (!/^[A-Za-z0-9_-]{3,25}$/.test(username)) {
        addOwnerCommandLog("Enter a valid account username.", true);
        return;
    }

    let amount;
    if (validEditCommand) {
        if (!/^\d+$/.test(parts[1])) {
            addOwnerCommandLog("The amount must be a whole number.", true);
            return;
        }
        amount = Number(parts[1]);
        if (!Number.isSafeInteger(amount) || amount > 2_147_483_647
            || (command !== "/setbalance" && amount === 0)) {
            addOwnerCommandLog("Enter a supported positive amount; /setbalance may use 0.", true);
            return;
        }
    }

    ownerCommandInProgress = true;
    elements.ownerCommandSubmit.disabled = true;
    try {
        const data = await invokeStoreData({
            action: "ownerCommand",
            operation: command.slice(1),
            username,
            ...(amount === undefined ? {} : { amount }),
        });
        if (currentSession?.user.id !== ownerUserId || !currentAccount?.isOwner) return;
        if (!data || typeof data.username !== "string"
            || !Number.isFinite(Number(data.balancePurpleCoin))) {
            throw new Error("The store returned an invalid balance command result.");
        }

        const formattedBalance = formatPurpleCoin(Number(data.balancePurpleCoin));
        if (command === "/balance") {
            addOwnerCommandLog(`${data.username} has ${formattedBalance}.`);
        } else {
            addOwnerCommandLog(`${command} completed for ${data.username}. New balance: ${formattedBalance}.`);
            await loadOwnerAccounts(ownerAccountsCurrentPage);
        }
        elements.ownerCommandInput.value = "";
    } catch (error) {
        addOwnerCommandLog(error.message || "The command could not be completed.", true);
    } finally {
        ownerCommandInProgress = false;
        elements.ownerCommandSubmit.disabled = false;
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
    ownerAccountsCurrentPage = 1;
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
    elements.ownerAccountsToggle.setAttribute("aria-expanded", "false");
    elements.ownerAccountsPanel.classList.add("hidden");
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
    if (!COMMUNITY_RANKS.has(itemName)) {
        showNotification("Only Community Ranks are currently available.");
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
        const activeClasses = ["bg-primary", "text-black", "shadow-[0_0_15px_rgba(242,202,80,0.3)]"];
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
        showNotification("Purchase saved to your profile.");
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
    if (show) {
        void loadOwnerAccounts(ownerAccountsCurrentPage);
    } else {
        ownerAccountsRequestId += 1;
    }
}

function initializeStore() {
    elements.ownerRefill.addEventListener("click", refillOwnerWallet);
    elements.ownerAccountsToggle.addEventListener("click", () => {
        toggleOwnerAccounts(elements.ownerAccountsToggle.getAttribute("aria-expanded") !== "true");
    });
    elements.ownerAccountsClose.addEventListener("click", () => toggleOwnerAccounts(false));
    elements.ownerAccountsPrevious.addEventListener("click", () => {
        if (ownerAccountsCurrentPage > 1) void loadOwnerAccounts(ownerAccountsCurrentPage - 1);
    });
    elements.ownerAccountsNext.addEventListener("click", () => {
        if (ownerAccountsCurrentPage < ownerAccountsPageCount) {
            void loadOwnerAccounts(ownerAccountsCurrentPage + 1);
        }
    });
    elements.ownerCommandForm.addEventListener("submit", runOwnerCommand);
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

    document.querySelectorAll(".store-card button[onclick^='addToCart']").forEach((button) => {
        const itemName = button.getAttribute("onclick")?.match(/addToCart\('([^']+)'\)/)?.[1];
        button.addEventListener("click", (event) => {
            event.preventDefault();
            if (itemName) addToCart(itemName);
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
