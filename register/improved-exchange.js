import { supabase } from "./auth/supabase.js";

(() => {
    const CHESS_API_URL = "https://api.chess.com/pub";
    const MEMBER_LIST_LIMIT = 40;
    const SUGGESTION_LIMIT = 8;
    const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,25}$/;
    const elements = {
        balance: document.getElementById("exchangeBalance"),
        refresh: document.getElementById("exchangeRefresh"),
        form: document.getElementById("exchangeForm"),
        recipient: document.getElementById("exchangeRecipient"),
        suggestions: document.getElementById("recipientSuggestions"),
        amount: document.getElementById("exchangeAmount"),
        rankItem: document.getElementById("exchangeRankItem"),
        transferFields: document.getElementById("exchangeTransferFields"),
        giftFields: document.getElementById("exchangeGiftFields"),
        giftCost: document.getElementById("exchangeGiftCost"),
        submit: document.getElementById("exchangeSubmit"),
        status: document.getElementById("exchangeStatus"),
        history: document.getElementById("exchangeHistory"),
        memberList: document.getElementById("paymentMemberList"),
        keyInventory: document.getElementById("bankKeyInventory"),
        crateGrid: document.getElementById("bankCrateGrid"),
        crateEligibility: document.getElementById("bankCrateEligibility"),
        crateStatus: document.getElementById("bankCrateStatus"),
        recurringForm: document.getElementById("bankRecurringForm"),
        recurringPanel: document.getElementById("bankRecurringFields"),
        keyTransferPanel: document.getElementById("bankKeyTransferFields"),
        keyTransferForm: document.getElementById("bankKeyTransferForm"),
        keyTransferRecipient: document.getElementById("bankKeyTransferRecipient"),
        keyTransferType: document.getElementById("bankKeyTransferType"),
        keyTransferAmount: document.getElementById("bankKeyTransferAmount"),
        keyTransferAvailable: document.getElementById("bankKeyTransferAvailable"),
        keyTransferSubmit: document.getElementById("bankKeyTransferSubmit"),
        keyTransferStatus: document.getElementById("bankKeyTransferStatus"),
        recurringRecipient: document.getElementById("bankRecurringRecipient"),
        recurringType: document.getElementById("bankRecurringTransferType"),
        recurringAmountField: document.getElementById("bankRecurringAmountField"),
        recurringAmount: document.getElementById("bankRecurringAmount"),
        recurringKeyTypeField: document.getElementById("bankRecurringKeyTypeField"),
        recurringKeyType: document.getElementById("bankRecurringKeyType"),
        recurringKeyAvailable: document.getElementById("bankRecurringKeyAvailable"),
        recurringKeyAmountField: document.getElementById("bankRecurringKeyAmountField"),
        recurringKeyAmount: document.getElementById("bankRecurringKeyAmount"),
        recurringFrequency: document.getElementById("bankRecurringFrequency"),
        recurringSubmit: document.getElementById("bankRecurringSubmit"),
        recurringStatus: document.getElementById("bankRecurringStatus"),
        recurringList: document.getElementById("bankRecurringList"),
        memberUsernames: document.getElementById("bankMemberUsernames"),
        crateReveal: document.getElementById("bankCrateReveal"),
        crateRevealCard: document.getElementById("bankCrateRevealCard"),
        crateRevealType: document.getElementById("bankCrateRevealType"),
        crateRevealTitle: document.getElementById("bankCrateRevealTitle"),
        crateRevealStage: document.getElementById("bankCrateRevealStage"),
        crateRevealOrbit: document.getElementById("bankCrateRevealOrbit"),
        crateRevealWinner: document.getElementById("bankCrateRevealWinner"),
        crateRevealWinnerVisual: document.getElementById("bankCrateRevealWinnerVisual"),
        crateRevealMessage: document.getElementById("bankCrateRevealMessage"),
        crateRevealClose: document.getElementById("bankCrateRevealClose"),
        chestDetails: document.getElementById("bankChestDetails"),
        chestDetailsCard: document.getElementById("bankChestDetailsCard"),
        chestDetailsType: document.getElementById("bankChestDetailsType"),
        chestDetailsTitle: document.getElementById("bankChestDetailsTitle"),
        chestDetailsIntro: document.getElementById("bankChestDetailsIntro"),
        chestRewardGrid: document.getElementById("bankChestRewardGrid"),
        chestDetailsNote: document.getElementById("bankChestDetailsNote"),
        chestDetailsClose: document.getElementById("bankChestDetailsClose"),
        chestRewardDetails: document.getElementById("bankChestRewardDetails"),
        chestRewardDetailsCard: document.getElementById("bankChestRewardDetailsCard"),
        chestRewardDetailsTitle: document.getElementById("bankChestRewardDetailsTitle"),
        chestRewardDetailsIcon: document.getElementById("bankChestRewardDetailsIcon"),
        chestRewardDetailsAmount: document.getElementById("bankChestRewardDetailsAmount"),
        chestRewardDetailsChance: document.getElementById("bankChestRewardDetailsChance"),
        chestRewardDetailsExplanation: document.getElementById("bankChestRewardDetailsExplanation"),
        chestRewardDetailsClose: document.getElementById("bankChestRewardDetailsClose"),
        tabs: [...document.querySelectorAll("[data-exchange-mode]")],
    };
    if (Object.entries(elements).some(([key, value]) => key !== "memberList" && value === null)) return;

    let sessionUserId = null;
    let account = null;
    let rankOptions = [];
    let mode = "transfer";
    let operationInProgress = false;
    let authRequestId = 0;
    let accountRequestId = 0;
    let optionsLoadFailed = false;
    let clubMembers = [];
    let suggestionMembers = [];
    let activeSuggestionIndex = -1;
    let memberLoadPromise = null;
    let historyTransactions = [];
    let historyOffset = 0;
    let historyHasMore = false;
    let historyCanUndo = false;
    let historyLoading = false;
    let historyLoadError = "";
    let undoInProgressId = null;
    let bankOperationInProgress = false;
    let bankCancelInProgressId = null;
    let activeRewardSpinFrame = null;
    let crateOrbitCancelSettlement = null;
    let crateStreamItems = [];
    let crateStreamOffset = 0;
    let crateStreamStartX = 0;
    let crateLastTickIndex = -1;
    let crateStreamLastFrame = 0;
    let crateSpinStartedAt = null;
    let crateClickAudioPool = [];
    let crateClickAudioCursor = 0;
    let crateClickAudioWarningShown = false;
    let crateOpenAudioWarningShown = false;
    let crateCloseAudioWarningShown = false;
    let crateOutcomeAudio = null;
    let crateOutcomeAudioWarningShown = false;
    let lastCrateTrigger = null;
    let lastChestDetailsTrigger = null;
    let lastChestRewardDetailsTrigger = null;
    let crateSpinRewardIcons = [];
    const KEY_TYPES = ["rare", "epic", "ultimate", "legend"];
    const REWARD_ASSET_PATH = "./assets/bank-rewards/";
    const BAD_CRATE_SOUNDS = [
        "the-undertaker-bell.mp3",
        "windows-xp-error.mp3",
        "roblox-oof.mp3",
        "instagram-thud.mp3",
        "bruh-sound-effect.mp3",
    ];
    const GOOD_CRATE_SOUNDS = [
        "rizz-sound-effect.mp3",
        "rizz-sound-effect.mp3",
        "minecraft-villager-sound.mp3",
        "minecraft-villager-sound.mp3",
        "meme-mp3.mp3",
    ];
    const JACKPOT_CRATE_SOUND = "anime-wow.mp3";
    const CRATE_OPEN_SOUND = "minecraft-chest-open.wav";
    const CRATE_CLOSE_SOUND = "minecraft-chest-close.wav";
    const crateOpenAudio = new Audio(`${REWARD_ASSET_PATH}${CRATE_OPEN_SOUND}`);
    crateOpenAudio.preload = "auto";
    crateOpenAudio.volume = 1;
    crateOpenAudio.load();
    const crateCloseAudio = new Audio(`${REWARD_ASSET_PATH}${CRATE_CLOSE_SOUND}`);
    crateCloseAudio.preload = "auto";
    crateCloseAudio.volume = 1;
    crateCloseAudio.load();
    const CRATE_STREAM_ITEM_SPACING = 76;
    const CRATE_STREAM_SPEED = .85;
    const CRATE_STREAM_SPIN_DURATION_MS = 6_000;
    const CRATE_STREAM_TARGET_INDEX = 34;
    const CRATE_STREAM_INITIAL_ITEMS = 64;
    const CRATE_CLICK_AUDIO_POOL_SIZE = 12;
    const CRATE_REWARD_CONFIG = {
        rare: {
            coinMin: 50,
            coinMax: 150,
            rankChance: .15,
            ranks: [{ name: "VIP Rank", weight: 50 }],
            lossMin: 10,
            lossMax: 100,
            lossChanceMin: .25,
            lossChanceMax: .25,
            jackpotChance: 0,
            keyChance: .05,
            keyRewardType: "epic",
        },
        epic: {
            coinMin: 100,
            coinMax: 300,
            rankChance: .25,
            ranks: [{ name: "VIP Rank", weight: 50 }, { name: "MVP Rank", weight: 30 }],
            lossMin: 25,
            lossMax: 250,
            lossChanceMin: .25,
            lossChanceMax: .25,
            jackpotChance: 0,
            keyChance: .10,
            keyRewardType: "ultimate",
        },
        ultimate: {
            coinMin: 200,
            coinMax: 600,
            rankChance: .35,
            ranks: [
                { name: "VIP Rank", weight: 50 },
                { name: "MVP Rank", weight: 30 },
                { name: "Titan Rank", weight: 15 },
            ],
            lossMin: 50,
            lossMax: 500,
            lossChanceMin: .25,
            lossChanceMax: .25,
            jackpotChance: 0,
            keyChance: .15,
            keyRewardType: "legend",
        },
        legend: {
            coinMin: 250,
            coinMax: 750,
            rankChance: .45,
            ranks: [
                { name: "VIP Rank", weight: 50 },
                { name: "MVP Rank", weight: 30 },
                { name: "Titan Rank", weight: 15 },
                { name: "Legend Rank", weight: 5 },
            ],
            lossMin: 100,
            lossMax: 1000,
            lossChanceMin: .25,
            lossChanceMax: .25,
            jackpotChance: .0025,
            keyChance: .20,
            keyRewardType: "legend",
        },
    };
    const MONEY_REWARD_ICONS = [
        { file: "dollar.png", title: "Dollar" },
        { file: "coin.png", title: "Coin" },
        { file: "coins.png", title: "Coins" },
        { file: "coin-sack.png", title: "Coin sack" },
    ];
    const LOSS_REWARD_ICONS = [{ file: "thief-svgrepo-com.png", loss: true }];
    const CRATE_OPENING_MESSAGES = [
        { title: "The first seal breaks", message: "Violet light slips through the seams. Something inside is stirring." },
        { title: "A signal from within", message: "The lock answers with a low chime, then begins to turn." },
        { title: "The chest remembers", message: "Dust lifts from the lid as old magic gathers around the key." },
        { title: "The final ward fades", message: "A pulse of light races across the carvings and disappears." },
        { title: "The hinges wake", message: "The chest shudders once. A glimmer circles just beneath the lid." },
        { title: "The lock gives way", message: "The key warms in your hand as the last rune goes dark." },
    ];
    let lastCrateOpeningMessageIndex = -1;

    function formatPurpleCoin(value) {
        return `${Number(value).toLocaleString("en-US", {
            maximumFractionDigits: 2,
        })} PurpleCoin`;
    }

    function formatKeyType(keyType) {
        return keyType[0].toUpperCase() + keyType.slice(1);
    }

    function formatChance(value) {
        return `${(Number(value) * 100).toFixed(2).replace(/\.?0+$/, "")}%`;
    }

    function formatAccountBalance(balance, debt = 0) {
        return `${formatPurpleCoin(balance)}${debt > 0
            ? ` · ${formatPurpleCoin(debt)} debt`
            : ""}`;
    }

    function setStatus(message, kind = "") {
        elements.status.textContent = message;
        elements.status.dataset.kind = kind;
    }

    function safeChessAvatarUrl(value) {
        try {
            const url = new URL(value);
            return url.protocol === "https:" && url.hostname === "images.chesscomfiles.com"
                ? url.href
                : null;
        } catch {
            return null;
        }
    }

    async function fetchChessJson(url) {
        for (let attempt = 0; attempt < 3; attempt++) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 12000);
            let response;
            try {
                response = await fetch(url, {
                    headers: { Accept: "application/json" },
                    signal: controller.signal,
                });
            } catch (error) {
                if (attempt === 2) {
                    throw new Error(error.name === "AbortError"
                        ? "Chess.com took too long to respond."
                        : "Chess.com member data could not be reached.");
                }
                await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
                continue;
            } finally {
                clearTimeout(timeout);
            }
            if (response.ok) return response.json();
            if ((response.status === 429 || response.status >= 500) && attempt < 2) {
                await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
                continue;
            }
            throw new Error(`Chess.com member data returned HTTP ${response.status}.`);
        }
        throw new Error("Chess.com member data could not be loaded.");
    }

    function createAvatar(username, avatarUrl, className) {
        const fallback = document.createElement("span");
        fallback.className = className;
        fallback.setAttribute("aria-hidden", "true");
        fallback.textContent = username.slice(0, 1).toUpperCase();
        const safeUrl = safeChessAvatarUrl(avatarUrl);
        if (!safeUrl) return fallback;

        const image = document.createElement("img");
        image.className = className;
        image.src = safeUrl;
        image.alt = "";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
        return image;
    }

    function formatLastOnline(lastOnline, activityTier) {
        if (!Number.isFinite(lastOnline) || lastOnline <= 0) {
            return activityTier >= 3 ? "Active this week" : activityTier >= 2 ? "Active this month" : "Club member";
        }
        const elapsedSeconds = Math.max(0, Math.floor(Date.now() / 1000 - lastOnline));
        if (elapsedSeconds < 60) return "Online just now";
        const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
        if (elapsedSeconds < 3600) return relative.format(-Math.floor(elapsedSeconds / 60), "minute");
        if (elapsedSeconds < 86400) return relative.format(-Math.floor(elapsedSeconds / 3600), "hour");
        return relative.format(-Math.floor(elapsedSeconds / 86400), "day");
    }

    function renderMemberList() {
        elements.memberUsernames.replaceChildren(...clubMembers.map(member => {
            const option = document.createElement("option");
            option.value = member.username;
            return option;
        }));
        if (!elements.memberList) return;
        if (!clubMembers.length) {
            showMemberListMessage("No PurpleChess accounts linked to club members were found.");
            return;
        }
        const members = clubMembers.slice(0, MEMBER_LIST_LIMIT);
        const cards = members.map(member => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "payment-member-card";
            card.title = `Send PurpleCoin or gift a rank to ${member.username}`;
            card.addEventListener("click", () => selectRecipient(member));
            const avatar = createAvatar(member.username, member.avatarUrl, "payment-member-avatar");
            const info = document.createElement("span");
            info.className = "payment-member-info";
            const name = document.createElement("span");
            name.className = "payment-member-name";
            name.textContent = member.username;
            const online = document.createElement("span");
            online.className = "payment-member-online";
            online.textContent = formatLastOnline(member.lastOnline, member.activityTier);
            info.append(name, online);
            card.append(avatar, info);
            return card;
        });
        elements.memberList.replaceChildren(...cards);
        elements.memberList.setAttribute("aria-busy", "false");
    }

    function showMemberListMessage(message, isError = false) {
        if (!elements.memberList) return;
        const notice = document.createElement("p");
        notice.className = "payment-member-status";
        notice.textContent = message;
        if (isError) {
            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "improved-exchange-refresh";
            retry.textContent = "Try again";
            retry.addEventListener("click", () => void loadMemberDirectory(), { once: true });
            elements.memberList.replaceChildren(notice, retry);
        } else {
            elements.memberList.replaceChildren(notice);
        }
        elements.memberList.setAttribute("aria-busy", "false");
    }

    function selectRecipient(member) {
        elements.recipient.value = member.username;
        closeSuggestions();
        updateControls();
        elements.recipient.focus();
    }

    function closeSuggestions() {
        activeSuggestionIndex = -1;
        suggestionMembers = [];
        elements.suggestions.replaceChildren();
        elements.suggestions.hidden = true;
        elements.recipient.setAttribute("aria-expanded", "false");
        elements.recipient.setAttribute("aria-activedescendant", "");
    }

    function updateActiveSuggestion() {
        const options = [...elements.suggestions.querySelectorAll('[role="option"]')];
        options.forEach((option, index) => {
            const selected = index === activeSuggestionIndex;
            option.setAttribute("aria-selected", String(selected));
            if (selected) {
                elements.recipient.setAttribute("aria-activedescendant", option.id);
            }
        });
        if (activeSuggestionIndex < 0) {
            elements.recipient.setAttribute("aria-activedescendant", "");
        }
    }

    function renderSuggestions() {
        const query = elements.recipient.value.trim().toLowerCase();
        if (query.length < 2 || !clubMembers.length) {
            closeSuggestions();
            return;
        }
        suggestionMembers = clubMembers
            .filter(member => member.username.toLowerCase().includes(query))
            .slice(0, SUGGESTION_LIMIT);
        if (!suggestionMembers.length) {
            closeSuggestions();
            return;
        }

        const options = suggestionMembers.map((member, index) => {
            const option = document.createElement("button");
            option.type = "button";
            option.id = `recipient-suggestion-${index}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            option.className = "exchange-suggestion";
            option.addEventListener("mouseenter", () => {
                activeSuggestionIndex = index;
                updateActiveSuggestion();
            });
            option.addEventListener("click", () => selectRecipient(member));
            const avatar = createAvatar(member.username, member.avatarUrl, "exchange-suggestion-avatar");
            const name = document.createElement("span");
            name.className = "exchange-suggestion-name";
            name.textContent = member.username;
            option.append(avatar, name);
            return option;
        });
        elements.suggestions.replaceChildren(...options);
        elements.suggestions.hidden = false;
        elements.recipient.setAttribute("aria-expanded", "true");
        activeSuggestionIndex = 0;
        updateActiveSuggestion();
    }

    async function loadMemberDirectory() {
        if (memberLoadPromise) return memberLoadPromise;
        memberLoadPromise = (async () => {
            if (elements.memberList) {
                elements.memberList.replaceChildren();
                elements.memberList.setAttribute("aria-busy", "true");
            }
            showMemberListMessage("Loading the latest active PurpleChess members…");
            if (elements.memberList) elements.memberList.setAttribute("aria-busy", "true");
            try {
                const directory = await invokeStore({ action: "exchangeMembers" });
                if (!directory || !Array.isArray(directory.members)
                    || !directory.members.every(member => member
                        && typeof member.username === "string"
                        && USERNAME_PATTERN.test(member.username)
                        && typeof member.chessUsername === "string"
                        && typeof member.avatarUrl === "string")) {
                    throw new Error("The PurpleChess account directory returned invalid data.");
                }
                const accountsByChessUsername = new Map(
                    directory.members
                        .filter(member => member.chessUsername)
                        .map(member => [member.chessUsername.toLowerCase(), member]),
                );
                const roster = await fetchChessJson(`${CHESS_API_URL}/club/purplechess/members`);
                if (!roster || !["weekly", "monthly", "all_time"].some(group => Array.isArray(roster[group]))) {
                    throw new Error("Chess.com returned an invalid club member list.");
                }
                const uniqueMembers = new Map();
                for (const { group, activityTier } of [
                    { group: "weekly", activityTier: 3 },
                    { group: "monthly", activityTier: 2 },
                    { group: "all_time", activityTier: 1 },
                ]) {
                    for (const entry of Array.isArray(roster[group]) ? roster[group] : []) {
                        if (!entry || typeof entry.username !== "string"
                            || !USERNAME_PATTERN.test(entry.username.trim())) continue;
                        const chessUsername = entry.username.trim();
                        const accountMember = accountsByChessUsername.get(chessUsername.toLowerCase());
                        if (!accountMember) continue;
                        const member = {
                            username: accountMember.username,
                            chessUsername,
                            activityTier,
                            lastOnline: 0,
                            avatarUrl: safeChessAvatarUrl(accountMember.avatarUrl),
                        };
                        const key = accountMember.username.toLowerCase();
                        const existing = uniqueMembers.get(key);
                        if (!existing || member.activityTier > existing.activityTier) {
                            uniqueMembers.set(key, member);
                        }
                    }
                }
                clubMembers = [...uniqueMembers.values()]
                    .sort((left, right) =>
                        right.activityTier - left.activityTier
                        || left.username.localeCompare(right.username)
                    );
                if (!clubMembers.length) {
                    showMemberListMessage("No PurpleChess accounts linked to club members were found.");
                    return;
                }

                renderMemberList();
                renderSuggestions();
                let nextProfile = 0;
                const workers = Array.from({ length: Math.min(3, clubMembers.length) }, async () => {
                    while (nextProfile < clubMembers.length) {
                        const member = clubMembers[nextProfile++];
                        try {
                            const profile = await fetchChessJson(
                                `${CHESS_API_URL}/player/${encodeURIComponent(member.chessUsername)}`,
                            );
                            if (typeof profile?.username === "string"
                                && profile.username.toLowerCase() === member.chessUsername.toLowerCase()) {
                                const lastOnline = Number(profile.last_online);
                                if (Number.isFinite(lastOnline)) member.lastOnline = lastOnline;
                                if (typeof profile.avatar === "string") {
                                    member.avatarUrl = safeChessAvatarUrl(profile.avatar);
                                }
                            }
                        } catch (error) {
                            console.warn(`Could not load Chess.com profile picture for ${member.username}.`, error);
                        }
                    }
                });
                await Promise.all(workers);
                clubMembers.sort((left, right) =>
                    right.lastOnline - left.lastOnline
                    || right.activityTier - left.activityTier
                    || left.username.localeCompare(right.username)
                );
                renderMemberList();
                renderSuggestions();
            } catch (error) {
                console.error("Could not load the recent PurpleChess members.", error);
                showMemberListMessage(
                    error instanceof Error ? error.message : "The member list could not be loaded.",
                    true,
                );
            } finally {
                memberLoadPromise = null;
            }
        })();
        return memberLoadPromise;
    }

    function selectedRankOption() {
        return rankOptions.find(option => option.itemName === elements.rankItem.value) ?? null;
    }

    function renderSelectedRankPrice() {
        const option = selectedRankOption();
        elements.giftCost.textContent = option
            ? `Gift cost: ${formatPurpleCoin(option.pricePurpleCoin)}${option.discountPercent
                ? ` · ${option.discountPercent}% off`
                : ""}`
            : optionsLoadFailed
                ? "Current rank prices could not be loaded."
                : "Loading current rank prices…";
    }

    function setBankStatus(element, message, kind = "") {
        element.textContent = message;
        element.dataset.kind = kind;
    }

    function showBankListMessage(element, message) {
        const notice = document.createElement("p");
        notice.className = "improved-exchange-empty";
        notice.textContent = message;
        element.replaceChildren(notice);
    }

    function renderBankOverview(bank) {
        if (!bank || !Array.isArray(bank.recurringTransfers)
            || !bank.keyInventory
            || !KEY_TYPES.every(keyType => Number.isInteger(Number(bank.keyInventory[keyType]))
                && Number(bank.keyInventory[keyType]) >= 0)) {
            throw new Error("The Bank returned invalid account information.");
        }

        elements.keyInventory.replaceChildren();
        for (const keyType of KEY_TYPES) {
            const count = Number(bank.keyInventory[keyType]);
            const item = document.createElement("div");
            item.className = "bank-key-count";
            item.setAttribute("role", "group");
            item.setAttribute("aria-label", `${keyType} keys: ${count.toLocaleString("en-US")}`);
            const icon = document.createElement("span");
            icon.className = `material-symbols-outlined bank-key-icon bank-key-icon--${keyType}`;
            icon.setAttribute("aria-hidden", "true");
            icon.textContent = keyType === "legend" ? "vpn_key" : "key";
            const value = document.createElement("strong");
            value.textContent = count.toLocaleString("en-US");
            item.append(icon, value);
            elements.keyInventory.append(item);
        }
        elements.keyInventory.setAttribute("aria-busy", "false");
        elements.crateEligibility.hidden = !(account?.isOwner || account?.isStaff);
        elements.crateEligibility.textContent = elements.crateEligibility.hidden
            ? ""
            : "Staff and owner accounts cannot receive Community Ranks; PurpleCoin wins and losses still apply.";
        elements.crateGrid.querySelectorAll("button[data-crate-type]").forEach(button => {
            const keyType = button.dataset.crateType;
            button.disabled = !sessionUserId
                || !account
                || bankOperationInProgress
                || !Number.isInteger(Number(bank.keyInventory[keyType]))
                || Number(bank.keyInventory[keyType]) < 1;
        });

        const schedules = bank.recurringTransfers.filter(schedule => schedule?.active).map(schedule => {
            const isKeyTransfer = schedule?.transferType === "server_key";
            const amount = Number(isKeyTransfer ? schedule.keyAmount : schedule.amountPurpleCoin);
            if (!schedule
                || typeof schedule.id !== "string"
                || typeof schedule.recipientUsername !== "string"
                || !["purplecoin", "server_key"].includes(schedule.transferType)
                || !Number.isInteger(amount)
                || amount < 1
                || amount > 1_000_000
                || (isKeyTransfer
                    ? !KEY_TYPES.includes(schedule.keyType)
                        || schedule.amountPurpleCoin !== null
                    : schedule.keyType !== null || schedule.keyAmount !== null)
                || !["daily", "weekly", "monthly"].includes(schedule.frequency)
                || typeof schedule.nextRunAt !== "string"
                || !Number.isFinite(Date.parse(schedule.nextRunAt))
                || typeof schedule.active !== "boolean"
                || (schedule.lastRunAt !== null && typeof schedule.lastRunAt !== "string")
                || (schedule.lastStatus !== null
                    && !["sent", "skipped_insufficient_funds", "skipped_insufficient_keys"].includes(schedule.lastStatus))) {
                throw new Error("The Bank returned invalid recurring transfer information.");
            }
            const row = document.createElement("article");
            row.className = "bank-recurring-item";
            const copy = document.createElement("div");
            copy.className = "bank-recurring-copy";
            const kind = document.createElement("span");
            kind.className = `bank-recurring-kind${isKeyTransfer ? " bank-recurring-kind--key" : ""}`;
            kind.textContent = isKeyTransfer ? `${formatKeyType(schedule.keyType)} keys` : "PurpleCoin";
            const title = document.createElement("span");
            title.className = "bank-recurring-title";
            title.textContent = isKeyTransfer
                ? `${amount.toLocaleString("en-US")} ${formatKeyType(schedule.keyType)} key${amount === 1 ? "" : "s"} ${schedule.frequency} to ${schedule.recipientUsername}`
                : `${formatPurpleCoin(amount)} ${schedule.frequency} to ${schedule.recipientUsername}`;
            const meta = document.createElement("span");
            meta.className = "bank-recurring-meta";
            meta.textContent = schedule.active
                ? `Next ${isKeyTransfer ? "transfer" : "payment"} ${new Date(schedule.nextRunAt).toLocaleString()}`
                : "Schedule cancelled";
            if (schedule.lastStatus === "skipped_insufficient_funds") {
                meta.textContent += " · Last payment skipped for insufficient funds";
            } else if (schedule.lastStatus === "skipped_insufficient_keys") {
                meta.textContent += " · Last key transfer skipped for insufficient keys";
            } else if (schedule.lastStatus === "sent") {
                meta.textContent += ` · Last ${isKeyTransfer ? "key transfer" : "payment"} sent`;
            }
            copy.append(kind, title, meta);
            row.append(copy);
            if (schedule.active) {
                const cancel = document.createElement("button");
                cancel.type = "button";
                cancel.className = "bank-recurring-cancel";
                cancel.disabled = Boolean(bankCancelInProgressId);
                cancel.textContent = bankCancelInProgressId === schedule.id ? "Cancelling…" : "Cancel";
                cancel.addEventListener("click", () => void cancelRecurringTransfer(schedule));
                row.append(cancel);
            }
            return row;
        });
        if (schedules.length) elements.recurringList.replaceChildren(...schedules);
        else showBankListMessage(elements.recurringList, "You have no active scheduled transfers.");
        updateControls();
    }

    async function loadBankOverview(userId, requestId) {
        try {
            const data = await invokeStore({ action: "bankOverview" });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (account) account.bank = data;
            renderBankOverview(data);
            setBankStatus(elements.recurringStatus, "Automatic payments are ready to manage.");
            setBankStatus(elements.keyTransferStatus, "Choose a recipient, key type, and amount.");
            elements.crateStatus.textContent = sessionUserId
                ? "Choose a chest to use one matching key."
                : "Sign in to open chests.";
            return true;
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not load scheduled Bank transfers.", error);
            showBankListMessage(elements.recurringList, "Scheduled transfers could not be loaded. Try refreshing.");
            setBankStatus(elements.recurringStatus, "Scheduled transfers could not be loaded. Try refreshing.", "error");
            setBankStatus(elements.keyTransferStatus, "Your key inventory could not be loaded. Try refreshing.", "error");
            elements.keyInventory.setAttribute("aria-busy", "false");
            const notice = document.createElement("p");
            notice.className = "improved-exchange-empty";
            notice.textContent = "Your key inventory could not be loaded. Try refreshing.";
            elements.keyInventory.replaceChildren(notice);
            elements.crateStatus.textContent = "Key inventory could not be loaded.";
            elements.crateStatus.dataset.kind = "error";
            return false;
        }
    }

    function renderKeyInventoryMessage(message) {
        const notice = document.createElement("p");
        notice.className = "improved-exchange-empty";
        notice.textContent = message;
        elements.keyInventory.replaceChildren(notice);
        elements.keyInventory.setAttribute("aria-busy", "false");
        elements.crateGrid.querySelectorAll("button[data-crate-type]").forEach(button => {
            button.disabled = true;
        });
    }

    function setCrateOrbitIcon(element, icon, keyIconClass = "bank-key-reward-icon--stream") {
        element.replaceChildren();
        element.classList.add("bank-reward-visual");
        element.classList.remove(
            "bank-key-reward-icon",
            "bank-key-reward-icon--grid",
            "bank-key-reward-icon--detail",
            "bank-key-reward-icon--stream",
            "bank-key-reward-icon--winner",
        );
        element.removeAttribute("data-key-type");
        element.removeAttribute("data-key-count");
        element.removeAttribute("data-rank");
        element.removeAttribute("data-loss");

        if (icon.keyType) {
            element.classList.add("bank-key-reward-icon", keyIconClass);
            element.dataset.keyType = icon.keyType;
            element.dataset.keyCount = String(icon.keyCount ?? icon.keyCountDisplay ?? 1);
            const glyph = document.createElement("span");
            glyph.className = "material-symbols-outlined bank-key-reward-glyph";
            glyph.textContent = icon.keyType === "legend" ? "vpn_key" : "key";
            if (element.dataset.keyCount === "2") {
                glyph.classList.add(
                    "bank-key-reward-glyph--pair",
                    "bank-key-reward-glyph--pair-first",
                );
                const secondGlyph = document.createElement("span");
                secondGlyph.className = [
                    "material-symbols-outlined",
                    "bank-key-reward-glyph",
                    "bank-key-reward-glyph--pair",
                    "bank-key-reward-glyph--pair-second",
                ].join(" ");
                secondGlyph.textContent = glyph.textContent;
                element.append(glyph, secondGlyph);
            } else {
                element.append(glyph);
            }
            if (element.dataset.keyCount !== "1" && element.dataset.keyCount !== "2") {
                const count = document.createElement("span");
                count.className = "bank-key-reward-count";
                count.textContent = element.dataset.keyCount;
                element.append(count);
            }
            return;
        }

        if (icon.rank) element.dataset.rank = icon.rank;
        if (icon.loss) element.dataset.loss = "true";
        const image = document.createElement("img");
        image.src = `${REWARD_ASSET_PATH}${icon.file}`;
        image.alt = "";
        image.setAttribute("aria-hidden", "true");
        element.append(image);
    }

    function createCrateClickAudio() {
        const audio = new Audio(`${REWARD_ASSET_PATH}minecraft-click.mp3`);
        audio.preload = "auto";
        audio.volume = .3;
        audio.load();
        crateClickAudioPool.push(audio);
        return audio;
    }

    function playCrateOpenSound() {
        crateOpenAudio.pause();
        crateOpenAudio.currentTime = 0;
        void crateOpenAudio.play().catch(error => {
            if (error?.name !== "AbortError" && !crateOpenAudioWarningShown) {
                crateOpenAudioWarningShown = true;
                console.warn("Could not play the chest opening sound.", error);
            }
        });
    }

    function stopCrateOpenSound() {
        crateOpenAudio.pause();
        crateOpenAudio.currentTime = 0;
    }

    function playCrateCloseSound() {
        crateCloseAudio.pause();
        crateCloseAudio.currentTime = 0;
        void crateCloseAudio.play().catch(error => {
            if (error?.name !== "AbortError" && !crateCloseAudioWarningShown) {
                crateCloseAudioWarningShown = true;
                console.warn("Could not play the chest closing sound.", error);
            }
        });
    }

    function stopCrateOutcomeSound() {
        if (!crateOutcomeAudio) return;
        crateOutcomeAudio.pause();
        crateOutcomeAudio.currentTime = 0;
        crateOutcomeAudio = null;
    }

    function playCrateOutcomeSound(result) {
        stopCrateOutcomeSound();
        stopCrateOpenSound();
        stopCrateClickSounds();

        let soundFile;
        const rewardPurpleCoin = Number(result.rewardPurpleCoin);
        if (result.rewardType === "purplecoin" && rewardPurpleCoin >= 10000) {
            soundFile = JACKPOT_CRATE_SOUND;
        } else if (result.rewardType === "key") {
            soundFile = "bruh-sound-effect.mp3";
        } else if (result.rewardType === "loss") {
            soundFile = rewardPurpleCoin > 0
                ? "minecraft-villager-death.mp3"
                : BAD_CRATE_SOUNDS[Math.floor(Math.random() * BAD_CRATE_SOUNDS.length)];
        } else if (["purplecoin", "rank"].includes(result.rewardType)) {
            soundFile = GOOD_CRATE_SOUNDS[Math.floor(Math.random() * GOOD_CRATE_SOUNDS.length)];
        }
        if (!soundFile) return;

        crateOutcomeAudio = new Audio(`${REWARD_ASSET_PATH}${soundFile}`);
        crateOutcomeAudio.preload = "auto";
        crateOutcomeAudio.volume = soundFile === "roblox-oof.mp3" ? 1 : .7;
        void crateOutcomeAudio.play().catch(error => {
            if (error?.name !== "AbortError" && !crateOutcomeAudioWarningShown) {
                crateOutcomeAudioWarningShown = true;
                console.warn("Could not play the chest outcome sound.", error);
            }
        });
    }

    function playCrateClickSound() {
        let audio = crateClickAudioPool.find(item => item.paused || item.ended);
        if (!audio && crateClickAudioPool.length < CRATE_CLICK_AUDIO_POOL_SIZE) {
            audio = createCrateClickAudio();
        }
        if (!audio) {
            audio = crateClickAudioPool[crateClickAudioCursor % crateClickAudioPool.length];
            crateClickAudioCursor += 1;
            audio.pause();
        }
        audio.currentTime = 0;
        void audio.play().catch(error => {
            if (error?.name !== "AbortError" && !crateClickAudioWarningShown) {
                crateClickAudioWarningShown = true;
                console.warn("Could not play the crate spin click.", error);
            }
        });
    }

    function stopCrateClickSounds() {
        crateClickAudioPool.forEach(audio => {
            audio.pause();
            audio.currentTime = 0;
        });
    }

    function playCratePassedIcons(offset) {
        const width = elements.crateRevealOrbit.clientWidth;
        if (!width) return;
        const lastPassedIndex = Math.floor(
            (offset + width / 2 - crateStreamStartX) / CRATE_STREAM_ITEM_SPACING,
        );
        for (let index = crateLastTickIndex + 1; index <= lastPassedIndex; index += 1) {
            playCrateClickSound();
        }
        crateLastTickIndex = Math.max(crateLastTickIndex, lastPassedIndex);
    }

    function renderCrateOrbit() {
        if (!crateStreamItems.length) return;

        const width = elements.crateRevealOrbit.clientWidth;
        const fadeWidth = Math.min(96, width * .24);
        crateStreamItems.forEach((icon, index) => {
            const x = crateStreamStartX + index * CRATE_STREAM_ITEM_SPACING - crateStreamOffset;
            const visible = x > -fadeWidth && x < width + fadeWidth;
            if (!visible) {
                if (icon.style.visibility !== "hidden") {
                    icon.style.opacity = "0";
                    icon.style.visibility = "hidden";
                    icon.style.willChange = "auto";
                }
                return;
            }

            const fadeIn = Math.max(0, Math.min(1, (x + fadeWidth) / fadeWidth));
            const fadeOut = Math.max(0, Math.min(1, (width + fadeWidth - x) / fadeWidth));
            const opacity = fadeIn * fadeOut;

            icon.style.opacity = String(opacity);
            if (icon.style.visibility !== "visible") icon.style.visibility = "visible";
            if (icon.style.willChange !== "transform, opacity") {
                icon.style.willChange = "transform, opacity";
            }
            icon.style.zIndex = "3";
            icon.style.transform =
                `translate3d(${x}px, -50%, 0) translateX(-50%) scale(${.8 + opacity * .2})`;
        });
    }

    function createCrateStreamIcon(index) {
        const iconType = crateSpinRewardIcons[index % crateSpinRewardIcons.length];
        const icon = document.createElement("span");
        icon.className = "bank-reveal-orbit-icon";
        icon.setAttribute("aria-hidden", "true");
        setCrateOrbitIcon(icon, iconType);
        return icon;
    }

    function getCrateSpinRewardIcons(keyType) {
        const config = CRATE_REWARD_CONFIG[keyType];
        if (!config) throw new Error("The chest type is not supported.");
        const icons = MONEY_REWARD_ICONS.map(({ file }) => ({ file }));
        config.ranks.forEach(rank => {
            icons.push({
                file: "crown.png",
                rank: rank.name.toLowerCase().replace(" rank", ""),
            });
        });
        if (config.jackpotChance > 0) icons.push({ file: "debit-card.png" });
        icons.push(
            { keyType: config.keyRewardType, keyCount: 1 },
            { keyType: config.keyRewardType, keyCount: 2 },
        );
        icons.push(LOSS_REWARD_ICONS[0]);
        return icons;
    }

    function buildCrateOrbit(keyType) {
        crateSpinRewardIcons = getCrateSpinRewardIcons(keyType);
        const fragment = document.createDocumentFragment();
        crateStreamItems = Array.from({ length: CRATE_STREAM_INITIAL_ITEMS }, (_, index) => {
            const icon = createCrateStreamIcon(index);
            fragment.append(icon);
            return icon;
        });
        elements.crateRevealOrbit.replaceChildren(fragment);
        crateStreamStartX = -2 * CRATE_STREAM_ITEM_SPACING;
        crateStreamOffset = 0;
        renderCrateOrbit();
        crateLastTickIndex = Math.floor(
            (crateStreamOffset + elements.crateRevealOrbit.clientWidth / 2 - crateStreamStartX)
                / CRATE_STREAM_ITEM_SPACING,
        );
    }

    function stopCrateRewardSpin() {
        if (activeRewardSpinFrame !== null) {
            window.cancelAnimationFrame(activeRewardSpinFrame);
            activeRewardSpinFrame = null;
        }
        if (crateOrbitCancelSettlement) {
            const cancelSettlement = crateOrbitCancelSettlement;
            crateOrbitCancelSettlement = null;
            cancelSettlement();
        }
        crateStreamLastFrame = 0;
        crateSpinStartedAt = null;
    }

    function startCrateRewardSpin() {
        stopCrateRewardSpin();
        crateSpinStartedAt = performance.now();
        renderCrateOrbit();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        function spinFrame(timestamp) {
            if (activeRewardSpinFrame === null) return;
            if (!crateStreamLastFrame) crateStreamLastFrame = timestamp;
            const elapsed = Math.min(timestamp - crateStreamLastFrame, 50);
            crateStreamLastFrame = timestamp;
            crateStreamOffset += elapsed * CRATE_STREAM_SPEED;
            playCratePassedIcons(crateStreamOffset);
            renderCrateOrbit();
            activeRewardSpinFrame = window.requestAnimationFrame(spinFrame);
        }

        activeRewardSpinFrame = window.requestAnimationFrame(spinFrame);
    }

    function settleCrateOrbit(rewardIcon, keyType) {
        if (!crateStreamItems.length) buildCrateOrbit(keyType);
        const width = elements.crateRevealOrbit.clientWidth;
        const spinElapsed = performance.now() - (crateSpinStartedAt ?? performance.now());
        const duration = Math.max(0, CRATE_STREAM_SPIN_DURATION_MS - spinElapsed);
        const desiredOffset = crateStreamOffset + CRATE_STREAM_SPEED * duration / 3;
        const targetPosition = desiredOffset + width / 2;
        const winnerIndex = Math.max(
            CRATE_STREAM_TARGET_INDEX,
            Math.ceil((targetPosition - crateStreamStartX) / CRATE_STREAM_ITEM_SPACING),
        );
        while (crateStreamItems.length <= winnerIndex) {
            const icon = createCrateStreamIcon(crateStreamItems.length);
            crateStreamItems.push(icon);
            elements.crateRevealOrbit.append(icon);
        }
        setCrateOrbitIcon(crateStreamItems[winnerIndex], rewardIcon);
        const targetOffset = crateStreamStartX
            + winnerIndex * CRATE_STREAM_ITEM_SPACING
            - width / 2;
        const startOffset = crateStreamOffset;
        const travel = targetOffset - startOffset;
        stopCrateRewardSpin();

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            crateStreamOffset = targetOffset;
            renderCrateOrbit();
            return Promise.resolve();
        }
        if (duration === 0) {
            crateStreamOffset = targetOffset;
            renderCrateOrbit();
            return Promise.resolve();
        }

        return new Promise(resolve => {
            let startedAt = null;

            function finish() {
                if (crateOrbitCancelSettlement === finish) crateOrbitCancelSettlement = null;
                activeRewardSpinFrame = null;
                resolve();
            }

            crateOrbitCancelSettlement = finish;
            function settleFrame(timestamp) {
                if (startedAt === null) startedAt = timestamp;
                const progress = Math.min((timestamp - startedAt) / duration, 1);
                const easedProgress = 1 - Math.pow(1 - progress, 3);
                crateStreamOffset = startOffset + travel * easedProgress;

                playCratePassedIcons(crateStreamOffset);
                renderCrateOrbit();

                if (progress < 1) {
                    activeRewardSpinFrame = window.requestAnimationFrame(settleFrame);
                    return;
                }
                renderCrateOrbit();
                finish();
            }

            activeRewardSpinFrame = window.requestAnimationFrame(settleFrame);
        });
    }

    function closeCrateReveal(force = false) {
        if (bankOperationInProgress && !force) return;
        stopCrateRewardSpin();
        stopCrateClickSounds();
        stopCrateOpenSound();
        stopCrateOutcomeSound();
        elements.crateRevealStage.classList.remove("is-spinning");
        elements.crateRevealStage.classList.remove("is-revealed");
        elements.crateRevealWinner.hidden = true;
        elements.crateReveal.hidden = true;
        document.body.classList.remove("bank-reveal-active");
        if (lastCrateTrigger?.isConnected) lastCrateTrigger.focus();
        lastCrateTrigger = null;
    }

    function closeCrateRevealFromUser() {
        const wasVisible = !elements.crateReveal.hidden;
        closeCrateReveal();
        if (wasVisible && elements.crateReveal.hidden) playCrateCloseSound();
    }

    function showCrateReveal(keyType, trigger) {
        lastCrateTrigger = trigger;
        elements.crateReveal.hidden = false;
        elements.crateRevealCard.dataset.keyType = keyType;
        elements.crateRevealType.textContent = `${keyType} key chest`;
        const openingMessageOptions = CRATE_OPENING_MESSAGES
            .map((message, index) => ({ message, index }))
            .filter(({ index }) => index !== lastCrateOpeningMessageIndex);
        const openingMessage = openingMessageOptions[
            Math.floor(Math.random() * openingMessageOptions.length)
        ];
        lastCrateOpeningMessageIndex = openingMessage.index;
        elements.crateRevealTitle.textContent = openingMessage.message.title;
        elements.crateRevealMessage.textContent = openingMessage.message.message;
        elements.crateRevealOrbit.hidden = false;
        elements.crateRevealWinner.hidden = true;
        elements.crateRevealClose.hidden = true;
        elements.crateRevealStage.classList.remove("is-opening", "is-spinning", "is-revealed");
        elements.crateRevealStage.classList.add("is-shaking", "is-spinning");
        document.body.classList.add("bank-reveal-active");
        elements.crateRevealCard.focus();
        if (!crateClickAudioPool.length) createCrateClickAudio();
        playCrateClickSound();
        buildCrateOrbit(keyType);
        startCrateRewardSpin();
    }

    function waitForAnimation(element, fallbackMs) {
        return new Promise(resolve => {
            let settled = false;
            const timeout = window.setTimeout(finish, fallbackMs);

            function finish(event) {
                if (event && event.target !== element) return;
                if (settled) return;
                settled = true;
                window.clearTimeout(timeout);
                element.removeEventListener("animationend", finish);
                resolve();
            }

            element.addEventListener("animationend", finish);
        });
    }

    function crateRewardVisual(result) {
        if (result.rewardType === "key") {
            return {
                keyType: result.rewardKeyType,
                keyCount: result.rewardKeyCount,
            };
        }
        if (result.rewardType === "loss") return { ...LOSS_REWARD_ICONS[0] };
        if (result.rewardType === "rank") {
            const rank = {
                "VIP Rank": "vip",
                "MVP Rank": "mvp",
                "Titan Rank": "titan",
                "Legend Rank": "legend",
            }[result.rewardRank];
            if (!rank) throw new Error("The chest returned an unsupported rank reward.");
            return { file: "crown.png", rank };
        }

        const rewardAmount = Number(result.rewardPurpleCoin);
        if (rewardAmount >= 10000) return { file: "debit-card.png" };
        const config = CRATE_REWARD_CONFIG[result.crateType];
        const payoutBand = config && getCoinPayoutBands(config)
            .find(band => rewardAmount >= band.min && rewardAmount <= band.max);
        if (!payoutBand) throw new Error("The chest returned an unsupported PurpleCoin amount.");
        return { file: payoutBand.file };
    }

    function getCoinPayoutBands(config) {
        const outcomeCount = config.coinMax - config.coinMin + 1;
        const baseBandSize = Math.floor(outcomeCount / MONEY_REWARD_ICONS.length);
        const extraOutcomes = outcomeCount % MONEY_REWARD_ICONS.length;
        let nextAmount = config.coinMin;

        return MONEY_REWARD_ICONS.map((icon, index) => {
            const count = baseBandSize + (index < extraOutcomes ? 1 : 0);
            const band = {
                ...icon,
                min: nextAmount,
                max: nextAmount + count - 1,
                count,
                chanceShare: count / outcomeCount,
            };
            nextAmount = band.max + 1;
            return band;
        });
    }

    function appendChestReward(iconDetails, title, detail, chance, explanation) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "bank-chest-reward";
        card.setAttribute("aria-pressed", "false");
        card.setAttribute("aria-label", `${title}: ${detail}; ${chance}. Show details.`);

        const icon = document.createElement("span");
        icon.className = "bank-chest-reward-icon";
        icon.setAttribute("aria-hidden", "true");
        setCrateOrbitIcon(icon, iconDetails, "bank-key-reward-icon--grid");

        const copy = document.createElement("div");
        copy.className = "bank-chest-reward-copy";
        const heading = document.createElement("span");
        heading.className = "bank-chest-reward-title";
        heading.textContent = title;
        const description = document.createElement("span");
        description.className = "bank-chest-reward-detail";
        description.textContent = detail;
        const odds = document.createElement("span");
        odds.className = "bank-chest-reward-chance";
        odds.textContent = chance;
        copy.append(heading, description, odds);
        card.append(icon, copy);
        card.addEventListener("click", () => {
            elements.chestRewardGrid.querySelectorAll(".bank-chest-reward").forEach(reward => {
                reward.setAttribute("aria-pressed", String(reward === card));
            });
            showChestRewardDetails(iconDetails, title, detail, chance, explanation, card);
        });
        elements.chestRewardGrid.append(card);
    }

    function showChestRewardDetails(iconDetails, title, amount, chance, explanation, trigger) {
        lastChestRewardDetailsTrigger = trigger;
        elements.chestRewardDetailsCard.dataset.keyType = elements.chestDetailsCard.dataset.keyType;
        elements.chestRewardDetailsTitle.textContent = title;
        setCrateOrbitIcon(
            elements.chestRewardDetailsIcon,
            iconDetails,
            "bank-key-reward-icon--detail",
        );
        elements.chestRewardDetailsAmount.textContent = amount;
        elements.chestRewardDetailsChance.textContent = chance;
        elements.chestRewardDetailsExplanation.textContent = explanation;
        elements.chestRewardDetails.hidden = false;
        elements.chestRewardDetailsClose.focus();
        elements.chestDetailsCard.inert = true;
        elements.chestDetailsCard.setAttribute("aria-hidden", "true");
    }

    function closeChestRewardDetails(restoreFocus = true) {
        if (elements.chestRewardDetails.hidden) return;
        elements.chestRewardDetails.hidden = true;
        elements.chestDetailsCard.inert = false;
        elements.chestDetailsCard.removeAttribute("aria-hidden");
        if (restoreFocus && lastChestRewardDetailsTrigger?.isConnected) {
            lastChestRewardDetailsTrigger.focus();
        }
        lastChestRewardDetailsTrigger = null;
    }

    function showChestDetails(keyType, trigger) {
        const config = CRATE_REWARD_CONFIG[keyType];
        if (!config || bankOperationInProgress) return;

        closeChestRewardDetails(false);
        const chestName = `${keyType[0].toUpperCase()}${keyType.slice(1)}`;
        lastChestDetailsTrigger = trigger;
        elements.chestDetailsCard.dataset.keyType = keyType;
        elements.chestDetailsType.textContent = `${chestName} key chest`;
        elements.chestDetailsTitle.textContent = `Inside the ${chestName} Chest`;
        elements.chestDetailsIntro.textContent =
            "One matching key opens this chest. Select any icon to inspect its payout, odds, or rank duration.";
        elements.chestRewardGrid.replaceChildren();

        const lossChanceMax = Math.min(
            config.lossChanceMax,
            1 - config.rankChance - config.jackpotChance - config.keyChance,
        );
        const coinChanceMin =
            1 - config.rankChance - config.jackpotChance - config.keyChance - lossChanceMax;
        const coinChanceMax =
            1 - config.rankChance - config.jackpotChance - config.keyChance - config.lossChanceMin;
        getCoinPayoutBands(config).forEach(band => {
            const bandChanceMin = coinChanceMin * band.chanceShare;
            const bandChanceMax = coinChanceMax * band.chanceShare;
            appendChestReward(
                band,
                band.title,
                `${band.min.toLocaleString()}–${band.max.toLocaleString()} PurpleCoin`,
                `${formatChance(bandChanceMin)}–${formatChance(bandChanceMax)} chance`,
                `PurpleCoin amounts are chosen uniformly from ${band.min.toLocaleString()} to ${band.max.toLocaleString()}. This icon marks that payout band.`,
            );
        });

        const rankWeightTotal = config.ranks.reduce((total, rank) => total + rank.weight, 0);
        config.ranks.forEach(rank => {
            const rankKey = rank.name.toLowerCase().replace(" rank", "");
            const rankChance = config.rankChance * rank.weight / rankWeightTotal;
            appendChestReward(
                { file: "crown.png", rank: rankKey },
                rank.name,
                "Random 1 week–1 month",
                `${formatChance(rankChance)} chance`,
                `This chest can award ${rank.name} for 1, 2, or 3 weeks, or 1 month.`,
            );
        });

        if (config.jackpotChance > 0) {
            appendChestReward(
                { file: "debit-card.png" },
                "Jackpot",
                "10,000 PurpleCoin",
                `${formatChance(config.jackpotChance)} chance`,
                "The rare jackpot awards exactly 10,000 PurpleCoin.",
            );
        }

        const keyRewardName = `${config.keyRewardType[0].toUpperCase()}${config.keyRewardType.slice(1)}`;
        [1, 2].forEach(keyCount => {
            const keyWord = keyCount === 1 ? "key" : "keys";
            appendChestReward(
                {
                    keyType: config.keyRewardType,
                    keyCount,
                },
                `${keyRewardName} ${keyWord}`,
                `${keyCount} ${keyWord}`,
                `${formatChance(config.keyChance / 2)} chance`,
                `This outcome awards ${keyCount} ${keyRewardName} ${keyWord}. Each key opens a ${keyRewardName} chest.`,
            );
        });

        appendChestReward(
            LOSS_REWARD_ICONS[0],
            "The thief",
            `Lose ${config.lossMin.toLocaleString()}–${config.lossMax.toLocaleString()} PurpleCoin`,
            `${formatChance(config.lossChanceMin)} chance per opening`,
            `Despite his appearance, he's not the Monopoly Man or Santa. Don't talk to strangers, lol. He takes ${config.lossMin.toLocaleString()}–${config.lossMax.toLocaleString()} PurpleCoin, capped at your available balance.`,
        );
        elements.chestDetailsNote.textContent =
            "Odds shown are for regular members. Every opening has a fixed 25% loss chance; key rewards become more likely in rarer chests. PurpleCoin odds adjust to keep the total at 100%. Staff and owner accounts cannot win ranks, so their coin odds are higher.";
        elements.chestDetails.hidden = false;
        document.body.classList.add("bank-reveal-active");
        elements.chestDetailsClose.focus();
    }

    function closeChestDetails() {
        closeChestRewardDetails(false);
        elements.chestDetails.hidden = true;
        elements.chestDetailsCard.inert = false;
        elements.chestDetailsCard.removeAttribute("aria-hidden");
        if (elements.crateReveal.hidden) document.body.classList.remove("bank-reveal-active");
        if (lastChestDetailsTrigger?.isConnected) lastChestDetailsTrigger.focus();
        lastChestDetailsTrigger = null;
    }

    async function settleCrateReveal(result, keyType, rewardText) {
        elements.crateRevealStage.classList.remove("is-shaking");
        elements.crateRevealStage.classList.add("is-opening");
        elements.crateRevealTitle.textContent = "Something glimmers inside…";
        elements.crateRevealMessage.textContent = "The seal breaks. Color surges around the reward.";

        elements.crateRevealOrbit.hidden = false;
        const rewardIcon = crateRewardVisual(result);
        await settleCrateOrbit(rewardIcon, keyType);
        elements.crateRevealOrbit.hidden = true;
        setCrateOrbitIcon(
            elements.crateRevealWinnerVisual,
            rewardIcon,
            "bank-key-reward-icon--winner",
        );
        elements.crateRevealWinner.hidden = false;
        playCrateOutcomeSound(result);
        elements.crateRevealTitle.textContent = "The reward is revealed…";
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const revealAnimation = reducedMotion
            ? Promise.resolve()
            : waitForAnimation(elements.crateRevealWinnerVisual, 900);
        elements.crateRevealStage.classList.add("is-revealed");
        await revealAnimation;
        elements.crateRevealStage.classList.remove("is-opening", "is-spinning");
        let revealTitle;
        if (result.rewardType === "rank") {
            revealTitle = `${result.rewardRank} revealed!`;
        } else if (result.rewardType === "loss") {
            revealTitle = "Don't talk to strangers!";
        } else if (result.rewardType === "key") {
            const keyTypeName = `${result.rewardKeyType[0].toUpperCase()}${result.rewardKeyType.slice(1)}`;
            revealTitle = `${result.rewardKeyCount} ${keyTypeName} key${Number(result.rewardKeyCount) === 1 ? "" : "s"} found!`;
        } else if (Number(result.rewardPurpleCoin) >= 10000) {
            revealTitle = "A 10,000 PurpleCoin jackpot!";
        } else if (Number(result.rewardPurpleCoin) >= 500) {
            revealTitle = "A PurpleCoin fortune!";
        } else {
            revealTitle = "A PurpleCoin stash!";
        }
        elements.crateRevealTitle.textContent = revealTitle;
        elements.crateRevealMessage.textContent = `${rewardText} One ${keyType} key was used.`;
        elements.crateRevealClose.hidden = false;
        elements.crateRevealClose.focus();
    }

    function showCrateRevealError(message) {
        stopCrateRewardSpin();
        stopCrateClickSounds();
        stopCrateOpenSound();
        stopCrateOutcomeSound();
        elements.crateRevealStage.classList.remove("is-shaking", "is-opening", "is-spinning");
        elements.crateRevealOrbit.hidden = true;
        elements.crateRevealWinner.hidden = true;
        elements.crateRevealStage.classList.remove("is-revealed");
        elements.crateRevealTitle.textContent = "The chest remains locked";
        elements.crateRevealMessage.textContent = message;
        elements.crateRevealClose.hidden = false;
        elements.crateRevealClose.focus();
    }

    async function openCrate(event) {
        const button = event.target.closest("button[data-crate-type]");
        const keyType = button?.dataset.crateType;
        if (!button || !KEY_TYPES.includes(keyType)
            || !sessionUserId || !account || bankOperationInProgress) return;

        const userId = sessionUserId;
        const requestId = authRequestId;
        playCrateOpenSound();
        bankOperationInProgress = true;
        updateControls();
        showCrateReveal(keyType, button);
        setBankStatus(elements.crateStatus, `Opening the ${keyType} chest…`);
        try {
            const [result] = await Promise.all([
                invokeStore({ action: "crateOpen", keyType }),
                new Promise(resolve => window.setTimeout(resolve, 1_100)),
            ]);
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!result
                || result.crateType !== keyType
                || !["purplecoin", "rank", "loss", "key"].includes(result.rewardType)
                || !Number.isInteger(Number(result.keyCount))
                || Number(result.keyCount) < 0
                || !Number.isFinite(Number(result.lossChance))
                || Number(result.lossChance) < 0
                || Number(result.lossChance) > 1
                || !Number.isFinite(Number(result.balancePurpleCoin))
                || !Number.isFinite(Number(result.debtPurpleCoin))
                || Number(result.debtPurpleCoin) < 0
                || !result.keyInventory
                || !KEY_TYPES.every(type => Number.isInteger(Number(result.keyInventory[type]))
                    && Number(result.keyInventory[type]) >= 0)
                || (result.rewardType === "purplecoin"
                    ? !Number.isInteger(Number(result.rewardPurpleCoin))
                        || Number(result.rewardPurpleCoin) < 1
                    : result.rewardType === "loss"
                        ? !Number.isInteger(Number(result.rewardPurpleCoin))
                            || Number(result.rewardPurpleCoin) < 0
                            || Number(result.rewardPurpleCoin) > 1000
                        : result.rewardType === "key"
                            ? !KEY_TYPES.includes(result.rewardKeyType)
                                || !Number.isInteger(Number(result.rewardKeyCount))
                                || Number(result.rewardKeyCount) < 1
                                || Number(result.rewardKeyCount) > 2
                            : typeof result.rewardRank !== "string"
                            || !["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"].includes(result.rewardRank)
                            || typeof result.rewardDuration !== "string")) {
                throw new Error("The chest returned an invalid reward.");
            }
            if (Number.isFinite(Number(result.balancePurpleCoin))) {
                account.balancePurpleCoin = Number(result.balancePurpleCoin);
                account.debtPurpleCoin = Number(result.debtPurpleCoin);
                elements.balance.textContent = formatAccountBalance(
                    account.balancePurpleCoin,
                    account.debtPurpleCoin,
                );
            }
            if (account.bank?.keyInventory) {
                account.bank.keyInventory = { ...result.keyInventory };
                renderBankOverview(account.bank);
            }
            const rewardDescription = result.rewardType === "purplecoin"
                ? `You won ${formatPurpleCoin(Number(result.rewardPurpleCoin))}.`
                : result.rewardType === "key"
                    ? `You found ${Number(result.rewardKeyCount)} ${result.rewardKeyType[0].toUpperCase()}${result.rewardKeyType.slice(1)} key${Number(result.rewardKeyCount) === 1 ? "" : "s"}. They were added to your inventory.`
                    : result.rewardType === "loss"
                        ? Number(result.rewardPurpleCoin) > 0
                            ? `Despite his appearance, he's not the Monopoly Man or Santa. Don't talk to strangers, lol. He took ${formatPurpleCoin(Number(result.rewardPurpleCoin))}.`
                            : "Despite his appearance, he's not the Monopoly Man or Santa. Don't talk to strangers, lol. Luckily, you had no PurpleCoin to lose."
                        : `You won ${result.rewardRank} for ${result.rewardDuration}.`;
            const rewardText = `${rewardDescription} This opening's loss chance was ${formatChance(result.lossChance)}.`;
            await settleCrateReveal(result, keyType, rewardText);
            setBankStatus(elements.crateStatus, `${rewardText} One ${keyType} key was used.`, "success");
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not open a Server chest.", error);
            showCrateRevealError(error instanceof Error ? error.message : "The chest could not be opened.");
            setBankStatus(
                elements.crateStatus,
                error instanceof Error ? error.message : "The chest could not be opened.",
                "error",
            );
        } finally {
            if (requestId === authRequestId && sessionUserId === userId) {
                bankOperationInProgress = false;
                updateControls();
                if (account?.bank) renderBankOverview(account.bank);
            }
        }
    }

    function updateKeyCountHints() {
        const keyTransferType = elements.keyTransferType.value;
        const recurringKeyType = elements.recurringKeyType.value;
        const keyTransferCount = Number(account?.bank?.keyInventory?.[keyTransferType] ?? 0);
        const recurringKeyCount = Number(account?.bank?.keyInventory?.[recurringKeyType] ?? 0);
        elements.keyTransferAvailable.textContent = !sessionUserId
            ? "Sign in to view your available keys."
            : !account?.bank
                ? "Loading your key inventory…"
                : `Available: ${keyTransferCount.toLocaleString("en-US")} ${keyTransferType} keys`;
        elements.recurringKeyAvailable.textContent = !sessionUserId
            ? "Sign in to view your available keys."
            : !account?.bank
                ? "Loading your key inventory…"
                : `Available now: ${recurringKeyCount.toLocaleString("en-US")} ${recurringKeyType} keys`;
        elements.keyTransferAmount.max = String(Math.min(keyTransferCount, 1_000_000));
        elements.recurringKeyAmount.max = String(Math.min(recurringKeyCount, 1_000_000));
    }

    function updateRecurringTransferFields() {
        const isKeyTransfer = elements.recurringType.value === "server_key";
        elements.recurringAmountField.hidden = isKeyTransfer;
        elements.recurringKeyTypeField.hidden = !isKeyTransfer;
        elements.recurringKeyAmountField.hidden = !isKeyTransfer;
        elements.recurringAmount.required = !isKeyTransfer;
        elements.recurringKeyType.required = isKeyTransfer;
        elements.recurringKeyAmount.required = isKeyTransfer;
        updateKeyCountHints();
    }

    function updateControls() {
        updateKeyCountHints();
        const signedIn = Boolean(sessionUserId);
        const hasRecipient = elements.recipient.value.trim().length >= 3;
        const amount = Number(elements.amount.value);
        const canTransfer = mode !== "transfer"
            || (Number.isInteger(amount) && amount >= 1 && amount <= 1_000_000);
        const canGift = mode !== "gift" || Boolean(selectedRankOption());
        const hasDebt = Number(account?.debtPurpleCoin ?? 0) > 0;
        const keyTransferAmount = Number(elements.keyTransferAmount.value);
        const keyTransferCount = Number(account?.bank?.keyInventory?.[elements.keyTransferType.value] ?? 0);
        const canSendKeys = USERNAME_PATTERN.test(elements.keyTransferRecipient.value.trim())
            && Number.isInteger(keyTransferAmount)
            && keyTransferAmount >= 1
            && keyTransferAmount <= keyTransferCount
            && keyTransferAmount <= 1_000_000;
        const recurringIsKeyTransfer = elements.recurringType.value === "server_key";
        const recurringAmount = Number(
            recurringIsKeyTransfer ? elements.recurringKeyAmount.value : elements.recurringAmount.value,
        );
        const recurringKeyCount = Number(account?.bank?.keyInventory?.[elements.recurringKeyType.value] ?? 0);
        const canScheduleAmount = recurringIsKeyTransfer
            ? KEY_TYPES.includes(elements.recurringKeyType.value)
                && Number.isInteger(recurringAmount)
                && recurringAmount >= 1
                && recurringAmount <= recurringKeyCount
                && recurringAmount <= 1_000_000
            : Number.isInteger(recurringAmount)
                && recurringAmount >= 1
                && recurringAmount <= 1_000_000;
        elements.refresh.disabled = !signedIn || operationInProgress;
        elements.submit.disabled = !signedIn
            || !account
            || mode === "recurring"
            || mode === "keyTransfer"
            || hasDebt
            || operationInProgress
            || !hasRecipient
            || !canTransfer
            || !canGift;
        elements.submit.textContent = !signedIn
            ? "Sign in to continue"
            : !account
                ? "Loading your balance…"
                : hasDebt
                    ? "Repay balance debt first"
                    : operationInProgress
                        ? "Processing securely…"
                        : mode === "transfer" ? "Send PurpleCoin"
                            : mode === "gift" ? "Gift this rank"
                                : "Choose an exchange action";
        elements.keyTransferSubmit.disabled = !signedIn
            || !account
            || !account.bank
            || operationInProgress
            || bankOperationInProgress
            || !canSendKeys;
        elements.recurringSubmit.disabled = !signedIn
            || !account
            || !account.bank
            || operationInProgress
            || bankOperationInProgress
            || !USERNAME_PATTERN.test(elements.recurringRecipient.value.trim())
            || !canScheduleAmount
            || !["daily", "weekly", "monthly"].includes(elements.recurringFrequency.value);
        elements.crateGrid.querySelectorAll("button[data-crate-type]").forEach(button => {
            const keyType = button.dataset.crateType;
            const count = Number(account?.bank?.keyInventory?.[keyType] ?? 0);
            button.disabled = !signedIn || !account || bankOperationInProgress || count < 1;
        });
        elements.crateGrid.querySelectorAll("button[data-view-crate]").forEach(button => {
            button.disabled = bankOperationInProgress;
        });
    }

    async function invokeStore(body) {
        const { data, error } = await supabase.functions.invoke("store", { body });
        if (error) {
            const context = error.context;
            if (context instanceof Response) {
                try {
                    const responseBody = await context.clone().json();
                    if (typeof responseBody?.error === "string") {
                        throw new Error(responseBody.error);
                    }
                } catch (parseError) {
                    if (parseError instanceof Error && parseError.message !== "Unexpected end of JSON input") {
                        throw parseError;
                    }
                }
            }
            throw error;
        }
        if (data && typeof data.error === "string") throw new Error(data.error);
        return data;
    }

    function showHistoryMessage(message) {
        const notice = document.createElement("p");
        notice.className = "improved-exchange-empty";
        notice.textContent = message;
        elements.history.replaceChildren(notice);
    }

    function renderHistory() {
        if (!historyTransactions.length) {
            showHistoryMessage("No transfers or gifts yet. Your activity will show up here.");
            return;
        }

        const rows = historyTransactions.map(transaction => {
            const row = document.createElement("article");
            row.className = "improved-exchange-history-item";
            const main = document.createElement("div");
            main.className = "improved-exchange-history-main";
            const description = document.createElement("span");
            description.textContent = `${transaction.senderUsername} → ${transaction.recipientUsername}`;
            const amount = document.createElement("span");
            amount.className = "improved-exchange-history-amount";
            amount.textContent = `${formatPurpleCoin(transaction.amountPurpleCoin)}${
                transaction.kind === "rank_gift" && transaction.itemName
                    ? ` · ${transaction.itemName}`
                    : ""
            }`;
            main.append(description, amount);
            const date = document.createElement("time");
            date.className = "improved-exchange-history-meta";
            date.dateTime = transaction.createdAt;
            date.textContent = new Date(transaction.createdAt).toLocaleString();
            row.append(main, date);
            if (transaction.undoneAt) {
                const undone = document.createElement("span");
                undone.className = "improved-exchange-history-undone";
                undone.textContent = `Undone ${new Date(transaction.undoneAt).toLocaleString()}`;
                row.append(undone);
            } else if (historyCanUndo) {
                const undo = document.createElement("button");
                undo.type = "button";
                undo.className = "improved-exchange-history-undo";
                undo.disabled = Boolean(undoInProgressId);
                undo.textContent = undoInProgressId === transaction.id ? "Undoing…" : "Undo";
                undo.addEventListener("click", () => void undoTransaction(transaction));
                row.append(undo);
            }
            return row;
        });
        if (historyLoadError) {
            const error = document.createElement("p");
            error.className = "improved-exchange-empty";
            error.textContent = historyLoadError;
            rows.push(error);
        }
        if (historyHasMore) {
            const more = document.createElement("button");
            more.type = "button";
            more.className = "improved-exchange-history-more";
            more.disabled = historyLoading;
            more.textContent = historyLoading ? "Loading…" : "Load older transactions";
            more.addEventListener("click", () => {
                if (sessionUserId) void loadHistory(sessionUserId, authRequestId, true);
            });
            rows.push(more);
        }
        elements.history.replaceChildren(...rows);
    }

    async function loadHistory(userId, requestId, append = false) {
        if (historyLoading) return;
        if (!append) {
            historyTransactions = [];
            historyOffset = 0;
            historyHasMore = false;
            historyCanUndo = false;
            historyLoadError = "";
            showHistoryMessage("Loading recent activity…");
        } else {
            historyLoadError = "";
            renderHistory();
        }
        historyLoading = true;
        try {
            const data = await invokeStore({ action: "peerHistory", offset: historyOffset });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!data || !Array.isArray(data.transactions)
                || typeof data.canUndo !== "boolean"
                || typeof data.hasMore !== "boolean"
                || !Number.isInteger(data.nextOffset)
                || !data.transactions.every(transaction => transaction
                    && typeof transaction.id === "string"
                    && (transaction.kind === "transfer" || transaction.kind === "rank_gift")
                    && typeof transaction.senderUsername === "string"
                    && typeof transaction.recipientUsername === "string"
                    && Number.isFinite(Number(transaction.amountPurpleCoin))
                    && typeof transaction.createdAt === "string"
                    && (transaction.itemName === null || typeof transaction.itemName === "string")
                    && (transaction.undoneAt === null || typeof transaction.undoneAt === "string"))) {
                throw new Error("The exchange returned invalid activity data.");
            }
            historyCanUndo = data.canUndo;
            const existingIds = new Set(historyTransactions.map(transaction => transaction.id));
            historyTransactions.push(...data.transactions.filter(transaction => !existingIds.has(transaction.id)));
            historyOffset = data.nextOffset;
            historyHasMore = data.hasMore;
            historyLoadError = "";
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not load recent exchange activity.", error);
            if (append) {
                historyLoadError = "Older activity could not be loaded. Try again.";
            } else {
                showHistoryMessage("Recent activity could not be loaded. Try refreshing the page.");
            }
        } finally {
            historyLoading = false;
            if (requestId === authRequestId && sessionUserId === userId && historyTransactions.length) {
                renderHistory();
            }
        }
    }

    async function undoTransaction(transaction) {
        if (!historyCanUndo || undoInProgressId || !sessionUserId) return;
        const confirmation = transaction.kind === "rank_gift"
            ? `Undo ${transaction.senderUsername} → ${transaction.recipientUsername} (${transaction.itemName})? The gifted rank will be removed and its original price refunded.`
            : `Undo ${transaction.senderUsername} → ${transaction.recipientUsername} (${formatPurpleCoin(transaction.amountPurpleCoin)})? The amount will be removed from ${transaction.recipientUsername}; their balance may become debt that future game earnings must repay.`;
        if (!window.confirm(confirmation)) return;

        const userId = sessionUserId;
        const requestId = authRequestId;
        undoInProgressId = transaction.id;
        operationInProgress = true;
        updateControls();
        renderHistory();
        setStatus("Undoing the transaction securely…");
        try {
            const result = await invokeStore({ action: "peerUndo", transactionId: transaction.id });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!result || result.transactionId !== transaction.id || typeof result.undoneAt !== "string") {
                throw new Error("The transaction undo returned an invalid receipt.");
            }
            const currentTransaction = historyTransactions.find(item => item.id === transaction.id);
            if (currentTransaction) currentTransaction.undoneAt = result.undoneAt;
            renderHistory();
            await loadAccount(userId, requestId);
            setStatus("The transaction was undone.", "success");
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not undo the community transaction.", error);
            setStatus(error instanceof Error ? error.message : "The transaction could not be undone.", "error");
        } finally {
            if (requestId === authRequestId && sessionUserId === userId) {
                undoInProgressId = null;
                operationInProgress = false;
                updateControls();
                renderHistory();
            }
        }
    }

    async function loadAccount(userId, requestId) {
        const currentAccountRequestId = ++accountRequestId;
        account = null;
        elements.balance.textContent = "Loading…";
        updateControls();
        setStatus("Loading your Bank account…");

        try {
            const data = await invokeStore({ action: "account" });
            if (requestId !== authRequestId || currentAccountRequestId !== accountRequestId
                || sessionUserId !== userId) return;
            if (!data || !Number.isFinite(Number(data.balancePurpleCoin))
                || typeof data.username !== "string"
                || typeof data.isOwner !== "boolean"
                || typeof data.isStaff !== "boolean") {
                throw new Error("The Store returned invalid account information.");
            }
            const debtPurpleCoin = Number(data.debtPurpleCoin ?? 0);
            if (!Number.isFinite(debtPurpleCoin) || debtPurpleCoin < 0) {
                throw new Error("The Store returned invalid account debt information.");
            }
            account = { ...data, debtPurpleCoin };
            elements.balance.textContent = formatAccountBalance(
                Number(data.balancePurpleCoin),
                debtPurpleCoin,
            );
            setStatus(debtPurpleCoin > 0
                ? account.isOwner
                    ? `Your wallet has ${formatPurpleCoin(debtPurpleCoin)} in reversal debt. Refill your wallet to clear it.`
                    : `Your balance has ${formatPurpleCoin(debtPurpleCoin)} in reversal debt; future game earnings or incoming transfers will pay it down.`
                : "Ready to send PurpleCoin or keys, gift a rank, or schedule a transfer.");
            updateControls();
            await Promise.all([
                loadHistory(userId, requestId),
                loadBankOverview(userId, requestId),
            ]);
        } catch (error) {
            if (requestId !== authRequestId || currentAccountRequestId !== accountRequestId
                || sessionUserId !== userId) return;
            console.error("Could not load the Improved page wallet.", error);
            elements.balance.textContent = "Balance unavailable";
            setStatus(error instanceof Error ? error.message : "Your balance could not be loaded.", "error");
            setBankStatus(elements.recurringStatus, "Your Bank account could not be loaded. Try refreshing.", "error");
            setBankStatus(elements.keyTransferStatus, "Your Bank account could not be loaded. Try refreshing.", "error");
            updateControls();
        }
    }

    async function syncSession(session) {
        const requestId = ++authRequestId;
        const nextUserId = session?.user?.id ?? null;
        if (nextUserId !== sessionUserId && !elements.crateReveal.hidden) {
            closeCrateReveal(true);
        }
        sessionUserId = nextUserId;
        account = null;
        historyTransactions = [];
        historyOffset = 0;
        historyHasMore = false;
        historyCanUndo = false;
        historyLoading = false;
        historyLoadError = "";
        undoInProgressId = null;
        operationInProgress = false;
        bankOperationInProgress = false;
        bankCancelInProgressId = null;
        if (!sessionUserId) {
            elements.balance.textContent = "Sign in to view";
            setStatus("Sign in with a linked PurpleChess account to use the Bank.");
            showHistoryMessage("Sign in to view your recent transfers and gifts.");
            showBankListMessage(elements.recurringList, "Sign in to view scheduled transfers.");
            setBankStatus(elements.recurringStatus, "Sign in to set up recurring transfers.");
            setBankStatus(elements.keyTransferStatus, "Sign in to send keys.");
            renderKeyInventoryMessage("Sign in to view your keys.");
            setBankStatus(elements.crateStatus, "Sign in to open chests.");
            updateControls();
            return;
        }
        setBankStatus(elements.recurringStatus, "Loading your automatic payments…");
        setBankStatus(elements.keyTransferStatus, "Loading your key inventory…");
        await loadAccount(sessionUserId, requestId);
    }

    async function loadRankOptions() {
        try {
            const data = await invokeStore({ action: "exchangeOptions" });
            if (!data || !Array.isArray(data.rankGifts)
                || !data.rankGifts.every(option => option
                    && typeof option.itemName === "string"
                    && Number.isInteger(Number(option.pricePurpleCoin))
                    && Number(option.pricePurpleCoin) > 0
                    && Number.isInteger(Number(option.catalogPricePurpleCoin))
                    && Number.isInteger(Number(option.discountPercent)))) {
                throw new Error("The Store returned invalid rank gift options.");
            }
            rankOptions = data.rankGifts.map(option => ({
                itemName: option.itemName,
                pricePurpleCoin: Number(option.pricePurpleCoin),
                catalogPricePurpleCoin: Number(option.catalogPricePurpleCoin),
                discountPercent: Number(option.discountPercent),
            }));
            elements.rankItem.replaceChildren(...rankOptions.map(option => {
                const item = document.createElement("option");
                item.value = option.itemName;
                item.textContent = `${option.itemName} · ${formatPurpleCoin(option.pricePurpleCoin)}`;
                return item;
            }));
            optionsLoadFailed = false;
            renderSelectedRankPrice();
        } catch (error) {
            optionsLoadFailed = true;
            console.error("Could not load rank gift prices.", error);
            renderSelectedRankPrice();
            setStatus("Current rank gift prices could not be loaded. Please try again later.", "error");
        } finally {
            updateControls();
        }
    }

    function selectMode(nextMode) {
        if (!["transfer", "gift", "keyTransfer", "recurring"].includes(nextMode)) return;
        mode = nextMode;
        for (const tab of elements.tabs) {
            const selected = tab.dataset.exchangeMode === mode;
            tab.setAttribute("aria-selected", String(selected));
            tab.tabIndex = selected ? 0 : -1;
        }
        elements.form.hidden = mode === "recurring" || mode === "keyTransfer";
        elements.recurringPanel.hidden = mode !== "recurring";
        elements.keyTransferPanel.hidden = mode !== "keyTransfer";
        const selectedTab = elements.tabs.find(tab => tab.dataset.exchangeMode === mode);
        elements.form.setAttribute("aria-labelledby", selectedTab?.id ?? "exchangeTransferTab");
        const isGift = mode === "gift";
        elements.transferFields.hidden = mode !== "transfer";
        elements.giftFields.hidden = !isGift;
        elements.amount.required = mode === "transfer";
        updateControls();
        if (mode === "recurring") {
            if (account) setBankStatus(elements.recurringStatus, "Manage your automatic payments.");
        } else if (mode === "keyTransfer") {
            if (account) setBankStatus(elements.keyTransferStatus, "Choose a recipient, key type, and amount.");
        } else if (isGift && optionsLoadFailed) {
            setStatus("Current rank gift prices could not be loaded. Please try again later.", "error");
        } else if (account) {
            setStatus(isGift
                ? "Choose a rank and duration to gift."
                : "Ready to send PurpleCoin.");
        }
    }

    async function submitExchange(event) {
        event.preventDefault();
        if (mode === "recurring" || !sessionUserId || !account || operationInProgress) return;

        const recipientUsername = elements.recipient.value.trim();
        if (!USERNAME_PATTERN.test(recipientUsername)) {
            setStatus("Enter a valid PurpleChess username.", "error");
            return;
        }

        const action = mode === "transfer" ? "peerTransfer" : "giftRank";
        const requestBody = {
            action,
            recipientUsername,
            ...(mode === "transfer"
                ? { amount: Number(elements.amount.value) }
                : {
                    itemName: elements.rankItem.value,
                    expectedPricePurpleCoin: selectedRankOption()?.pricePurpleCoin,
                }),
        };
        if (mode === "transfer"
            && (!Number.isInteger(requestBody.amount)
                || requestBody.amount < 1
                || requestBody.amount > 1_000_000)) {
            setStatus("Enter a whole-number amount between 1 and 1,000,000 PurpleCoin.", "error");
            return;
        }

        const confirmation = mode === "transfer"
            ? `Send ${formatPurpleCoin(requestBody.amount)} to ${recipientUsername}? Staff or the owner can undo the transfer at any time, even if it puts the recipient in debt.`
            : `Gift ${requestBody.itemName} to ${recipientUsername} for ${formatPurpleCoin(selectedRankOption()?.pricePurpleCoin ?? 0)}? The rank activates immediately.`;
        if (!window.confirm(confirmation)) return;

        operationInProgress = true;
        updateControls();
        setStatus(mode === "transfer" ? "Sending PurpleCoin securely…" : "Purchasing and activating the rank gift…");
        const sendingUserId = sessionUserId;
        try {
            const data = await invokeStore(requestBody);
            if (sessionUserId !== sendingUserId) return;
            if (!data
                || typeof data.transactionId !== "string"
                || typeof data.recipientUsername !== "string"
                || !Number.isFinite(Number(data.balancePurpleCoin))) {
                throw new Error("The exchange returned an invalid transaction receipt.");
            }
            account.balancePurpleCoin = Number(data.balancePurpleCoin);
            elements.balance.textContent = formatAccountBalance(
                account.balancePurpleCoin,
                Number(account.debtPurpleCoin ?? 0),
            );
            elements.form.reset();
            closeSuggestions();
            elements.recipient.value = "";
            setStatus(
                mode === "transfer"
                    ? `Sent ${formatPurpleCoin(Number(data.amountPurpleCoin))} to ${data.recipientUsername}.`
                    : `Gifted ${data.itemName} to ${data.recipientUsername}.`,
                "success",
            );
            await loadHistory(sendingUserId, authRequestId);
            await loadBankOverview(sendingUserId, authRequestId);
        } catch (error) {
            if (sessionUserId !== sendingUserId) return;
            console.error("Could not complete the community exchange.", error);
            setStatus(error instanceof Error ? error.message : "The exchange could not be completed.", "error");
        } finally {
            operationInProgress = false;
            updateControls();
        }
    }

    async function submitRecurringTransfer(event) {
        event.preventDefault();
        if (!sessionUserId || !account?.bank || operationInProgress || bankOperationInProgress) return;
        const recipientUsername = elements.recurringRecipient.value.trim();
        const transferType = elements.recurringType.value;
        const isKeyTransfer = transferType === "server_key";
        const keyType = isKeyTransfer ? elements.recurringKeyType.value : null;
        const amount = Number(
            isKeyTransfer ? elements.recurringKeyAmount.value : elements.recurringAmount.value,
        );
        const availableKeys = isKeyTransfer
            ? Number(account.bank?.keyInventory?.[keyType] ?? 0)
            : 0;
        const frequency = elements.recurringFrequency.value;
        if (!USERNAME_PATTERN.test(recipientUsername)) {
            setBankStatus(elements.recurringStatus, "Enter a valid PurpleChess username.", "error");
            return;
        }
        if (transferType !== "purplecoin" && transferType !== "server_key") {
            setBankStatus(elements.recurringStatus, "Choose PurpleCoin or a Server Key transfer.", "error");
            return;
        }
        if (isKeyTransfer && !KEY_TYPES.includes(keyType)) {
            setBankStatus(elements.recurringStatus, "Choose a valid Server Key type.", "error");
            return;
        }
        if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) {
            setBankStatus(
                elements.recurringStatus,
                `Enter a whole-number ${isKeyTransfer ? "key" : "PurpleCoin"} amount between 1 and 1,000,000.`,
                "error",
            );
            return;
        }
        if (isKeyTransfer && amount > availableKeys) {
            setBankStatus(
                elements.recurringStatus,
                `You only have ${availableKeys.toLocaleString("en-US")} ${keyType} keys available right now.`,
                "error",
            );
            return;
        }
        if (!["daily", "weekly", "monthly"].includes(frequency)) {
            setBankStatus(elements.recurringStatus, "Choose a daily, weekly, or monthly schedule.", "error");
            return;
        }
        const transferDescription = isKeyTransfer
            ? `${amount.toLocaleString("en-US")} ${formatKeyType(keyType)} key${amount === 1 ? "" : "s"}`
            : formatPurpleCoin(amount);
        const timeDescription = frequency === "daily" ? "day" : frequency === "weekly" ? "week" : "month";
        const skipDescription = isKeyTransfer
            ? `The transfer will be skipped if you do not have enough ${formatKeyType(keyType)} keys when it runs.`
            : "Payments are skipped when your available balance is too low.";
        if (!window.confirm(`Schedule ${transferDescription} to ${recipientUsername} ${frequency}? The first transfer will be due after one ${timeDescription}. ${skipDescription}`)) {
            return;
        }

        const userId = sessionUserId;
        const requestId = authRequestId;
        bankOperationInProgress = true;
        updateControls();
        setBankStatus(elements.recurringStatus, "Creating your recurring transfer securely…");
        try {
            const data = await invokeStore({
                action: "bankRecurringCreate",
                recipientUsername,
                transferType,
                ...(isKeyTransfer ? { keyType, keyAmount: amount } : { amount }),
                frequency,
            });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!data
                || typeof data.scheduleId !== "string"
                || typeof data.recipientUsername !== "string"
                || data.transferType !== transferType
                || (isKeyTransfer
                    ? data.keyType !== keyType || Number(data.keyAmount) !== amount
                    : Number(data.amountPurpleCoin) !== amount)
                || data.frequency !== frequency) {
                throw new Error("The Bank returned an invalid recurring transfer receipt.");
            }
            elements.recurringForm.reset();
            updateRecurringTransferFields();
            const listLoaded = await loadBankOverview(userId, requestId);
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            setBankStatus(
                elements.recurringStatus,
                listLoaded
                    ? `Scheduled ${transferDescription} ${frequency} to ${data.recipientUsername}.`
                    : `Scheduled ${transferDescription} to ${data.recipientUsername}, but the schedule list could not be refreshed.`,
                listLoaded ? "success" : "error",
            );
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not create a recurring transfer.", error);
            setBankStatus(
                elements.recurringStatus,
                error instanceof Error ? error.message : "The recurring transfer could not be created.",
                "error",
            );
        } finally {
            if (requestId === authRequestId && sessionUserId === userId) {
                bankOperationInProgress = false;
                updateControls();
            }
        }
    }

    async function submitKeyTransfer(event) {
        event.preventDefault();
        if (!sessionUserId || !account?.bank || operationInProgress || bankOperationInProgress) return;
        const recipientUsername = elements.keyTransferRecipient.value.trim();
        const keyType = elements.keyTransferType.value;
        const keyAmount = Number(elements.keyTransferAmount.value);
        const availableKeys = Number(account.bank.keyInventory[keyType] ?? 0);
        if (!USERNAME_PATTERN.test(recipientUsername)) {
            setBankStatus(elements.keyTransferStatus, "Enter a valid PurpleChess username.", "error");
            return;
        }
        if (!KEY_TYPES.includes(keyType)) {
            setBankStatus(elements.keyTransferStatus, "Choose a valid Server Key type.", "error");
            return;
        }
        if (!Number.isInteger(keyAmount) || keyAmount < 1 || keyAmount > 1_000_000) {
            setBankStatus(elements.keyTransferStatus, "Enter a whole-number key amount between 1 and 1,000,000.", "error");
            return;
        }
        if (keyAmount > availableKeys) {
            setBankStatus(
                elements.keyTransferStatus,
                `You only have ${availableKeys.toLocaleString("en-US")} ${keyType} keys available.`,
                "error",
            );
            return;
        }
        const keyDescription = `${keyAmount.toLocaleString("en-US")} ${formatKeyType(keyType)} key${keyAmount === 1 ? "" : "s"}`;
        if (!window.confirm(`Send ${keyDescription} to ${recipientUsername}? The keys will be removed from your inventory and added to theirs.`)) {
            return;
        }

        const userId = sessionUserId;
        const requestId = authRequestId;
        bankOperationInProgress = true;
        updateControls();
        setBankStatus(elements.keyTransferStatus, "Sending your keys securely…");
        try {
            const data = await invokeStore({
                action: "keyTransfer",
                recipientUsername,
                keyType,
                keyAmount,
            });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!data
                || typeof data.recipientUsername !== "string"
                || data.keyType !== keyType
                || Number(data.keyAmount) !== keyAmount
                || !data.keyInventory
                || !KEY_TYPES.every(type => Number.isInteger(Number(data.keyInventory[type]))
                    && Number(data.keyInventory[type]) >= 0)) {
                throw new Error("The Bank returned an invalid key-transfer receipt.");
            }
            account.bank.keyInventory = data.keyInventory;
            renderBankOverview(account.bank);
            elements.keyTransferForm.reset();
            setBankStatus(
                elements.keyTransferStatus,
                `Sent ${keyDescription} to ${data.recipientUsername}.`,
                "success",
            );
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not send Server Keys.", error);
            setBankStatus(
                elements.keyTransferStatus,
                error instanceof Error ? error.message : "The key transfer could not be completed.",
                "error",
            );
        } finally {
            if (requestId === authRequestId && sessionUserId === userId) {
                bankOperationInProgress = false;
                updateControls();
            }
        }
    }

    async function cancelRecurringTransfer(schedule) {
        if (!schedule.active
            || !sessionUserId
            || operationInProgress
            || bankOperationInProgress) return;
        const transferDescription = schedule.transferType === "server_key"
            ? `${Number(schedule.keyAmount).toLocaleString("en-US")} ${formatKeyType(schedule.keyType)} key${Number(schedule.keyAmount) === 1 ? "" : "s"}`
            : formatPurpleCoin(schedule.amountPurpleCoin);
        if (!window.confirm(`Cancel the ${schedule.frequency} transfer of ${transferDescription} to ${schedule.recipientUsername}?`)) {
            return;
        }

        const userId = sessionUserId;
        const requestId = authRequestId;
        bankCancelInProgressId = schedule.id;
        bankOperationInProgress = true;
        updateControls();
        if (account?.bank) renderBankOverview(account.bank);
        setBankStatus(elements.recurringStatus, "Cancelling the recurring transfer…");
        try {
            const data = await invokeStore({
                action: "bankRecurringCancel",
                scheduleId: schedule.id,
            });
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            if (!data || data.scheduleId !== schedule.id || typeof data.cancelledAt !== "string") {
                throw new Error("The Bank returned an invalid cancellation receipt.");
            }
            const listLoaded = await loadBankOverview(userId, requestId);
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            setBankStatus(
                elements.recurringStatus,
                listLoaded
                    ? "Recurring transfer cancelled."
                    : "Recurring transfer cancelled, but the schedule list could not be refreshed.",
                listLoaded ? "success" : "error",
            );
        } catch (error) {
            if (requestId !== authRequestId || sessionUserId !== userId) return;
            console.error("Could not cancel a recurring transfer.", error);
            setBankStatus(
                elements.recurringStatus,
                error instanceof Error ? error.message : "The recurring transfer could not be cancelled.",
                "error",
            );
        } finally {
            if (requestId === authRequestId && sessionUserId === userId) {
                bankCancelInProgressId = null;
                bankOperationInProgress = false;
                updateControls();
                if (account?.bank) renderBankOverview(account.bank);
            }
        }
    }

    elements.tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => selectMode(tab.dataset.exchangeMode));
        tab.addEventListener("keydown", event => {
            const nextIndex = event.key === "ArrowRight"
                ? (index + 1) % elements.tabs.length
                : event.key === "ArrowLeft"
                    ? (index - 1 + elements.tabs.length) % elements.tabs.length
                    : event.key === "Home"
                        ? 0
                        : event.key === "End"
                            ? elements.tabs.length - 1
                            : -1;
            if (nextIndex < 0) return;
            event.preventDefault();
            const nextTab = elements.tabs[nextIndex];
            selectMode(nextTab.dataset.exchangeMode);
            nextTab.focus();
        });
    });
    elements.suggestions.addEventListener("mousedown", event => event.preventDefault());
    elements.recipient.addEventListener("input", () => {
        renderSuggestions();
        updateControls();
    });
    elements.recipient.addEventListener("keydown", event => {
        if (elements.suggestions.hidden || !suggestionMembers.length) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const direction = event.key === "ArrowDown" ? 1 : -1;
            activeSuggestionIndex = (
                activeSuggestionIndex + direction + suggestionMembers.length
            ) % suggestionMembers.length;
            updateActiveSuggestion();
        } else if (event.key === "Enter") {
            event.preventDefault();
            selectRecipient(suggestionMembers[activeSuggestionIndex]);
        } else if (event.key === "Tab" && activeSuggestionIndex >= 0) {
            event.preventDefault();
            selectRecipient(suggestionMembers[activeSuggestionIndex]);
        } else if (event.key === "Escape") {
            closeSuggestions();
        }
    });
    elements.recipient.addEventListener("blur", () => {
        setTimeout(() => {
            if (!elements.suggestions.matches(":hover")) closeSuggestions();
        }, 120);
    });
    elements.rankItem.addEventListener("change", renderSelectedRankPrice);
    elements.amount.addEventListener("input", updateControls);
    elements.form.addEventListener("submit", submitExchange);
    elements.recurringForm.addEventListener("submit", submitRecurringTransfer);
    elements.keyTransferForm.addEventListener("submit", submitKeyTransfer);
    elements.keyTransferRecipient.addEventListener("input", updateControls);
    elements.keyTransferType.addEventListener("change", updateControls);
    elements.keyTransferAmount.addEventListener("input", updateControls);
    elements.recurringRecipient.addEventListener("input", updateControls);
    elements.recurringType.addEventListener("change", () => {
        updateRecurringTransferFields();
        updateControls();
    });
    elements.recurringAmount.addEventListener("input", updateControls);
    elements.recurringKeyType.addEventListener("change", updateControls);
    elements.recurringKeyAmount.addEventListener("input", updateControls);
    elements.recurringFrequency.addEventListener("change", updateControls);
    elements.crateGrid.addEventListener("click", event => {
        const viewButton = event.target.closest("button[data-view-crate]");
        if (viewButton) {
            showChestDetails(viewButton.dataset.viewCrate, viewButton);
            return;
        }
        void openCrate(event);
    });
    elements.crateRevealClose.addEventListener("click", closeCrateRevealFromUser);
    elements.crateReveal.addEventListener("click", event => {
        if (event.target !== elements.crateReveal) return;
        closeCrateRevealFromUser();
    });
    elements.crateRevealCard.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeCrateRevealFromUser();
        } else if (event.key === "Tab") {
            event.preventDefault();
            if (!elements.crateRevealClose.hidden) elements.crateRevealClose.focus();
            else elements.crateRevealCard.focus();
        }
    });
    elements.chestDetailsClose.addEventListener("click", closeChestDetails);
    elements.chestDetails.addEventListener("click", event => {
        if (event.target === elements.chestDetails) closeChestDetails();
    });
    elements.chestDetailsCard.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeChestDetails();
        } else if (event.key === "Tab") {
            event.preventDefault();
            elements.chestDetailsClose.focus();
        }
    });
    elements.chestRewardDetailsClose.addEventListener("click", () => closeChestRewardDetails());
    elements.chestRewardDetails.addEventListener("click", event => {
        if (event.target === elements.chestRewardDetails) closeChestRewardDetails();
    });
    elements.chestRewardDetailsCard.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeChestRewardDetails();
        } else if (event.key === "Tab") {
            event.preventDefault();
            elements.chestRewardDetailsClose.focus();
        }
    });
    elements.refresh.addEventListener("click", () => {
        if (sessionUserId) void loadAccount(sessionUserId, authRequestId);
    });

    supabase.auth.onAuthStateChange((_event, session) => {
        const userId = session?.user?.id ?? null;
        queueMicrotask(() => {
            if (userId !== sessionUserId) void syncSession(session);
        });
    });
    window.addEventListener("purplechess:auth-state", event => {
        const userId = typeof event.detail?.userId === "string" ? event.detail.userId : null;
        queueMicrotask(() => {
            if (userId !== sessionUserId) {
                void syncSession(userId ? { user: { id: userId } } : null);
            }
        });
    });
    void loadRankOptions();
    void loadMemberDirectory();
    void supabase.auth.getSession().then(({ data, error }) => {
        if (error) throw error;
        return syncSession(data.session);
    }).catch(error => {
        console.error("Could not determine exchange sign-in state.", error);
        setStatus("Your sign-in state could not be loaded. Refresh the page and try again.", "error");
        updateControls();
    });
    selectMode("transfer");
})();
