import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CHESS_API_URL = "https://api.chess.com/pub";
const CLUB_ID = "purplechess";
const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,25}$/;
const OWNER_WALLET_INITIAL_BALANCE = 5_000_000;
const WALLET_BALANCE_MIN = -2_147_483_648;
const WALLET_BALANCE_MAX = 2_147_483_647;
const COMMUNITY_RANKS = new Set(["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"]);
const RANK_TERMS = ["6 Months", "1 Year", "1 Year 6 Months", "2 Years"];
const RANK_TERM_ITEM_TO_RANK = new Map(
    [...COMMUNITY_RANKS].flatMap((rank) =>
        RANK_TERMS.map((term) => [`${rank} (${term})`, rank] as const)),
);
const LEGACY_LIFETIME_RANK_ITEMS = new Map(
    [...COMMUNITY_RANKS].map((rank) => [`${rank} (Lifetime)`, rank] as const),
);
const RANK_ITEM_TO_RANK = new Map([...RANK_TERM_ITEM_TO_RANK, ...LEGACY_LIFETIME_RANK_ITEMS]);
const RANK_PURCHASE_ITEMS = new Set(RANK_TERM_ITEM_TO_RANK.keys());
const RANK_ACTIVITY_ITEMS = new Set([...COMMUNITY_RANKS, ...RANK_ITEM_TO_RANK.keys()]);
const KEY_PURCHASE_ITEMS = new Map([
    ["5x Rare Keys", { keyType: "rare", amount: 5 }],
    ["5x Epic Keys", { keyType: "epic", amount: 5 }],
    ["5x Ultimate Keys", { keyType: "ultimate", amount: 5 }],
    ["5x Legend Keys", { keyType: "legend", amount: 5 }],
]);
const KEY_TYPES = ["rare", "epic", "ultimate", "legend"] as const;
const STORE_RANK_PRIORITY = new Map([
    ["VIP Rank", 1],
    ["MVP Rank", 2],
    ["Titan Rank", 3],
    ["Legend Rank", 4],
]);
const USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_RANK_BADGE_USER_IDS = 500;
const EMPTY_GAME_SUMMARY: GameSummary = {
    regularGames: 0,
    tournamentGames: 0,
    totalGames: 0,
    earnedPurpleCoin: 0,
};
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type JsonRecord = Record<string, unknown>;
type StoreProfile = {
    username: string;
    chess_username: string;
    is_owner: boolean;
    is_staff: boolean;
};
type GameSummary = {
    regularGames: number;
    tournamentGames: number;
    totalGames: number;
    earnedPurpleCoin: number;
};
type Purchase = {
    id: string;
    item_name: string;
    price_PurpleCoin: number;
    catalog_price_PurpleCoin: number | null;
    discount_percent: number | null;
    purchased_at: string;
    expires_at: string | null;
    granted_by: string | null;
    gifted: boolean;
};
type StorePurchaseRow = {
    id: string;
    item_name: string;
    price_gold: number;
    catalog_price_gold: number | null;
    discount_percent: number | null;
    purchased_at: string;
    expires_at: string | null;
    granted_by?: string | null;
    gifted_to?: string | null;
};
type Promotion = {
    enabled: boolean;
    title: string;
    badgeText: string;
    description: string;
    sideLabel: string;
    icon: string;
    color: string;
    discountPercent: number;
    startsAt: string;
    endsAt: string;
};
type PromotionInput = Omit<Promotion, "startsAt" | "endsAt"> & {
    startsAt: string;
    endsAt: string;
};

class StoreError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}

function jsonResponse(body: JsonRecord, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
}

function isRecord(value: unknown): value is JsonRecord {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUserId(value: unknown): value is string {
    return typeof value === "string" && USER_ID_PATTERN.test(value);
}

function isKeyType(value: unknown): value is (typeof KEY_TYPES)[number] {
    return typeof value === "string" && KEY_TYPES.some((keyType) => keyType === value);
}

function addUtcCalendarMonths(value: Date, months: number): Date {
    const result = new Date(value);
    const originalDay = result.getUTCDate();
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + months);
    const finalDayOfMonth = new Date(Date.UTC(
        result.getUTCFullYear(),
        result.getUTCMonth() + 1,
        0,
    )).getUTCDate();
    result.setUTCDate(Math.min(originalDay, finalDayOfMonth));
    return result;
}

function parseRankGrantDuration(value: unknown) {
    const input = value === undefined || value === null
        ? "lifetime"
        : typeof value === "string" ? value.trim().toLowerCase() : "";
    if (input === "lifetime") {
        return { grantDuration: "lifetime", expiresAt: null };
    }

    const invalidDurationMessage =
        "Use lifetime or a positive duration such as 30 minutes, 1 day, or 1 year 6 months.";
    if (!input || input.length > 120) {
        throw new StoreError(invalidDurationMessage, 400);
    }

    const parts: { amount: number; unit: string }[] = [];
    const durationToken = /(\d+)\s*(minutes?|hours?|days?|weeks?|months?|years?)/gi;
    let cursor = 0;
    for (const match of input.matchAll(durationToken)) {
        const separator = input.slice(cursor, match.index);
        const amount = Number(match[1]);
        if ((separator && !/^[\s,]+$/.test(separator))
            || !Number.isSafeInteger(amount)
            || amount < 1) {
            throw new StoreError(invalidDurationMessage, 400);
        }
        parts.push({ amount, unit: match[2].toLowerCase().replace(/s$/, "") });
        cursor = match.index + match[0].length;
    }
    if (parts.length === 0 || input.slice(cursor).trim()) {
        throw new StoreError(invalidDurationMessage, 400);
    }

    let expiresAt = new Date();
    const grantDuration = parts.map(({ amount, unit }) =>
        `${amount} ${unit}${amount === 1 ? "" : "s"}`).join(" ");
    for (const { amount, unit } of parts) {
        if (unit === "minute" || unit === "hour" || unit === "day" || unit === "week") {
            const minutesPerUnit = unit === "minute"
                ? 1
                : unit === "hour" ? 60 : unit === "day" ? 1_440 : 10_080;
            const minutes = amount * minutesPerUnit;
            if (!Number.isSafeInteger(minutes)) {
                throw new StoreError("That duration is too long to represent.", 400);
            }
            expiresAt.setUTCMinutes(expiresAt.getUTCMinutes() + minutes);
        } else {
            const months = amount * (unit === "year" ? 12 : 1);
            if (!Number.isSafeInteger(months)) {
                throw new StoreError("That duration is too long to represent.", 400);
            }
            expiresAt = addUtcCalendarMonths(expiresAt, months);
        }
        if (!Number.isFinite(expiresAt.getTime())) {
            throw new StoreError("That duration is too long to represent.", 400);
        }
    }

    return { grantDuration, expiresAt: expiresAt.toISOString() };
}

async function getPublicRankBadges(
    adminClient: ReturnType<typeof createClient>,
    requestedUserIds: string[],
) {
    if (requestedUserIds.length === 0) return { ranks: [] };

    const { data: profiles, error: profileError } = await adminClient
        .from("forum_profiles")
        .select("user_id, is_owner, is_staff")
        .in("user_id", requestedUserIds);
    if (profileError) {
        console.error("Could not validate public rank badge accounts.", profileError.message);
        throw new StoreError("Purchased rank badges could not be loaded.", 500);
    }

    const profileById = new Map<string, { isOwner: boolean; isStaff: boolean }>(
        (profiles ?? []).map((profile) => [
            String(profile.user_id),
            { isOwner: Boolean(profile.is_owner), isStaff: Boolean(profile.is_staff) },
        ] as const),
    );
    const userIds = [...profileById.keys()];
    if (userIds.length === 0) return { ranks: [] };

    const purchases: {
        user_id: string;
        gifted_to: string | null;
        item_name: string;
        expires_at: string | null;
        granted_by: string | null;
    }[] = [];
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await adminClient
            .from("store_purchases")
            .select("id, user_id, gifted_to, item_name, expires_at, granted_by")
            .in("user_id", userIds)
            .in("item_name", [...RANK_ACTIVITY_ITEMS])
            .is("revoked_at", null)
            .order("user_id")
            .order("item_name")
            .order("id")
            .range(offset, offset + 999);
        if (error) {
            console.error("Could not load public purchased rank badges.", error.message);
            throw new StoreError("Purchased rank badges could not be loaded.", 500);
        }
        const batch = data ?? [];
        purchases.push(...batch);
        if (batch.length < 1000) break;
    }
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await adminClient
            .from("store_purchases")
            .select("id, user_id, gifted_to, item_name, expires_at, granted_by")
            .in("gifted_to", userIds)
            .in("item_name", [...RANK_ACTIVITY_ITEMS])
            .is("revoked_at", null)
            .order("gifted_to")
            .order("item_name")
            .order("id")
            .range(offset, offset + 999);
        if (error) {
            console.error("Could not load public gifted rank badges.", error.message);
            throw new StoreError("Purchased rank badges could not be loaded.", 500);
        }
        const batch = data ?? [];
        purchases.push(...batch);
        if (batch.length < 1000) break;
    }

    const highestRankByUser = new Map<string, {
        rank: string;
        priority: number;
        grantedByOwner: boolean;
    }>();
    for (const purchase of purchases ?? []) {
        const rank = RANK_ITEM_TO_RANK.get(purchase.item_name) ?? purchase.item_name;
        const priority = STORE_RANK_PRIORITY.get(rank);
        const expiry = purchase.expires_at === null ? null : Date.parse(purchase.expires_at);
        const badgeUserId = typeof purchase.gifted_to === "string"
            ? purchase.gifted_to
            : purchase.user_id;
        if (typeof badgeUserId !== "string"
            || priority === undefined
            || (expiry !== null && (!Number.isFinite(expiry) || expiry <= Date.now()))) continue;
        const profile = profileById.get(badgeUserId);
        if (!profile || ((profile.isOwner || profile.isStaff) && purchase.granted_by === null)) continue;
        const current = highestRankByUser.get(badgeUserId);
        if (!current || priority > current.priority) {
            highestRankByUser.set(badgeUserId, {
                rank,
                priority,
                grantedByOwner: typeof purchase.granted_by === "string",
            });
        } else if (priority === current.priority && typeof purchase.granted_by === "string") {
            current.grantedByOwner = true;
        }
    }

    return {
        ranks: [...highestRankByUser].map(([userId, { rank, grantedByOwner }]) => ({
            userId,
            rank,
            grantedByOwner,
        })),
    };
}

function isStorePurchaseRow(value: unknown): value is StorePurchaseRow {
    return isRecord(value)
        && typeof value.id === "string"
        && typeof value.item_name === "string"
        && Number.isFinite(Number(value.price_gold))
        && (value.catalog_price_gold === null
            || Number.isFinite(Number(value.catalog_price_gold)))
        && (value.discount_percent === null
            || (Number.isInteger(Number(value.discount_percent))
                && Number(value.discount_percent) >= 0
                && Number(value.discount_percent) <= 90))
        && ((value.catalog_price_gold === null) === (value.discount_percent === null))
        && (value.expires_at === null || typeof value.expires_at === "string")
        && typeof value.purchased_at === "string";
}

function parsePromotion(value: unknown): Promotion | null {
    if (value === null) return null;
    if (!isRecord(value)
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
        throw new StoreError("The store returned invalid sale settings.", 500);
    }

    const discountPercent = Number(value.discountPercent);
    const startsAt = new Date(value.startsAt);
    const endsAt = new Date(value.endsAt);
    if (value.title.length < 1 || value.title.length > 80
        || value.badgeText.length < 1 || value.badgeText.length > 40
        || value.description.length < 1 || value.description.length > 240
        || value.sideLabel.length < 1 || value.sideLabel.length > 40
        || !/^[A-Za-z0-9_]{1,40}$/.test(value.icon)
        || !/^#[0-9A-Fa-f]{6}$/.test(value.color)
        || discountPercent < 1 || discountPercent > 90
        || !Number.isFinite(startsAt.getTime())
        || !Number.isFinite(endsAt.getTime())
        || endsAt <= startsAt) {
        throw new StoreError("The store returned invalid sale settings.", 500);
    }

    return {
        enabled: value.enabled,
        title: value.title,
        badgeText: value.badgeText,
        description: value.description,
        sideLabel: value.sideLabel,
        icon: value.icon,
        color: value.color,
        discountPercent,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
    };
}

function parsePromotionInput(value: unknown): PromotionInput {
    if (!isRecord(value)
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
        throw new StoreError("Enter complete sale settings before saving.", 400);
    }

    const promotion = {
        enabled: value.enabled,
        title: value.title.trim(),
        badgeText: value.badgeText.trim(),
        description: value.description.trim(),
        sideLabel: value.sideLabel.trim(),
        icon: value.icon.trim(),
        color: value.color,
        discountPercent: Number(value.discountPercent),
        startsAt: new Date(value.startsAt),
        endsAt: new Date(value.endsAt),
    };
    if (promotion.title.length < 1 || promotion.title.length > 80
        || promotion.badgeText.length < 1 || promotion.badgeText.length > 40
        || promotion.description.length < 1 || promotion.description.length > 240
        || promotion.sideLabel.length < 1 || promotion.sideLabel.length > 40
        || !/^[A-Za-z0-9_]{1,40}$/.test(promotion.icon)
        || !/^#[0-9A-Fa-f]{6}$/.test(promotion.color)
        || promotion.discountPercent < 1 || promotion.discountPercent > 90
        || !Number.isFinite(promotion.startsAt.getTime())
        || !Number.isFinite(promotion.endsAt.getTime())
        || promotion.endsAt <= promotion.startsAt) {
        throw new StoreError("Check the sale text, discount, icon, color, and start/end times.", 400);
    }

    return {
        ...promotion,
        startsAt: promotion.startsAt.toISOString(),
        endsAt: promotion.endsAt.toISOString(),
    };
}

async function fetchChessJson(url: string, description: string): Promise<JsonRecord> {
    let response: Response;
    try {
        response = await fetch(url, {
            headers: {
                Accept: "application/json",
                "User-Agent": "PurpleChessNetworkStore/1.0",
            },
            signal: AbortSignal.timeout(20000),
        });
    } catch (error) {
        const detail = error instanceof Error ? ` ${error.message}` : "";
        throw new StoreError(`${description} could not be reached.${detail}`, 502);
    }

    if (!response.ok) {
        throw new StoreError(`${description} returned HTTP ${response.status}.`, 502);
    }

    let payload: unknown;
    try {
        payload = await response.json();
    } catch {
        throw new StoreError(`${description} returned invalid JSON.`, 502);
    }
    if (!isRecord(payload)) {
        throw new StoreError(`${description} returned an invalid response.`, 502);
    }
    return payload;
}

function isClubMember(value: unknown): value is { username: string; joined: unknown } {
    return isRecord(value)
        && typeof value.username === "string"
        && "joined" in value;
}

async function getClubMemberships(): Promise<Map<string, { username: string; joinedAt: number }>> {
    const [club, members] = await Promise.all([
        fetchChessJson(`${CHESS_API_URL}/club/${CLUB_ID}`, "The PurpleChess club profile"),
        fetchChessJson(`${CHESS_API_URL}/club/${CLUB_ID}/members`, "The PurpleChess member list"),
    ]);

    if (typeof club.name !== "string" || club.name.toLowerCase() !== "purplechess") {
        throw new StoreError("Chess.com returned an unexpected club profile.", 502);
    }

    const memberGroups = ["weekly", "monthly", "all_time"]
        .map((group) => members[group])
        .filter(Array.isArray);
    if (memberGroups.length === 0) {
        throw new StoreError("Chess.com returned an invalid PurpleChess member list.", 502);
    }

    const memberships = new Map<string, { username: string; joinedAt: number }>();
    for (const group of memberGroups) {
        for (const entry of group) {
            if (!isClubMember(entry)) continue;
            const joinedAt = Number(entry.joined);
            if (Number.isFinite(joinedAt) && joinedAt > 0) {
                memberships.set(entry.username.toLowerCase(), {
                    username: entry.username,
                    joinedAt,
                });
            }
        }
    }
    return memberships;
}

async function getMembership(
    chessUsername: string,
    knownMemberships?: Map<string, { username: string; joinedAt: number }>,
) {
    if (!USERNAME_PATTERN.test(chessUsername)) {
        throw new StoreError("Your profile does not have a valid Chess.com username.", 409);
    }

    const memberships = knownMemberships ?? await getClubMemberships();
    const member = memberships.get(chessUsername.toLowerCase());
    if (!member) {
        throw new StoreError("Your linked Chess.com account is not a current PurpleChess member.", 403);
    }
    return member;
}

async function getGameSummary(username: string, joinedAt: number): Promise<GameSummary> {
    const archiveData = await fetchChessJson(
        `${CHESS_API_URL}/player/${encodeURIComponent(username)}/games/archives`,
        "Chess.com game archives",
    );
    if (!Array.isArray(archiveData.archives)
        || !archiveData.archives.every((url) => typeof url === "string")) {
        throw new StoreError("Chess.com returned an invalid game archive list.", 502);
    }

    const archives = archiveData.archives.filter((url) => {
        const match = url.match(/\/(\d{4})\/(\d{2})$/);
        if (!match) return false;
        const year = Number(match[1]);
        const month = Number(match[2]);
        if (month < 1 || month > 12) return false;
        const monthEnd = Date.UTC(year, month, 0, 23, 59, 59) / 1000;
        return monthEnd >= joinedAt;
    });

    const pending = [...archives];
    const games: JsonRecord[] = [];
    const failures: Error[] = [];

    async function worker() {
        while (pending.length > 0 && failures.length === 0) {
            const archiveUrl = pending.shift();
            if (!archiveUrl) return;

            try {
                const archive = await fetchChessJson(archiveUrl, "A Chess.com monthly game archive");
                if (!Array.isArray(archive.games) || !archive.games.every(isRecord)) {
                    throw new StoreError("Chess.com returned an invalid monthly game archive.", 502);
                }
                games.push(...archive.games);
            } catch (error) {
                failures.push(error instanceof Error ? error : new Error(String(error)));
            }
        }
    }

    await Promise.all(Array.from({ length: 3 }, worker));
    if (failures.length > 0) {
        const firstFailure = failures[0];
        throw new StoreError(firstFailure.message, 502);
    }

    const eligibleGames = games.filter((game) => Number(game.end_time) >= joinedAt);
    const tournamentGames = eligibleGames.filter((game) =>
        typeof game.tournament === "string" && game.tournament.trim().length > 0,
    ).length;
    const regularGames = eligibleGames.length - tournamentGames;

    return {
        regularGames,
        tournamentGames,
        totalGames: eligibleGames.length,
        earnedPurpleCoin: regularGames + tournamentGames * 3,
    };
}

async function getPurchases(adminClient: ReturnType<typeof createClient>, userId: string): Promise<Purchase[]> {
    const rows: StorePurchaseRow[] = [];
    for (const recipientView of [false, true]) {
        for (let offset = 0; ; offset += 1000) {
            let query = adminClient
                .from("store_purchases")
                .select("id, item_name, price_gold, catalog_price_gold, discount_percent, purchased_at, expires_at, granted_by, gifted_to")
                .is("revoked_at", null)
                .order("purchased_at", { ascending: false })
                .order("id", { ascending: true })
                .range(offset, offset + 999);
            query = recipientView
                ? query.eq("gifted_to", userId)
                : query.eq("user_id", userId).is("gifted_to", null);
            const { data, error } = await query;

            if (error) {
                console.error("Could not load store purchase history.", error.message);
                throw new StoreError("Your purchase history could not be loaded.", 500);
            }
            const batch = data ?? [];
            rows.push(...batch);
            if (batch.length < 1000) break;
        }
    }

    return rows.sort((left, right) =>
        Date.parse(right.purchased_at) - Date.parse(left.purchased_at)
    ).map((row) => ({
        id: String(row.id),
        item_name: String(row.item_name),
        price_PurpleCoin: Number(row.price_gold),
        catalog_price_PurpleCoin: row.catalog_price_gold === null
            ? null
            : Number(row.catalog_price_gold),
        discount_percent: row.discount_percent === null
            ? null
            : Number(row.discount_percent),
        purchased_at: String(row.purchased_at),
        expires_at: row.expires_at ?? null,
        granted_by: typeof row.granted_by === "string" ? row.granted_by : null,
        gifted: typeof row.gifted_to === "string",
    }));
}

async function getPurchaseSpend(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
): Promise<number> {
    let totalSpent = 0;
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await adminClient
            .from("store_purchases")
            .select("price_gold")
            .eq("user_id", userId)
            .is("refunded_at", null)
            .order("purchased_at", { ascending: true })
            .order("id", { ascending: true })
            .range(offset, offset + 999);

        if (error) {
            console.error("Could not calculate store purchase spending.", error.message);
            throw new StoreError("The PurpleCoin balance could not be loaded.", 500);
        }
        const batch = data ?? [];
        for (const purchase of batch) {
            const price = Number(purchase.price_gold);
            if (!Number.isInteger(price) || price < 0) {
                throw new StoreError("The store returned an invalid purchase amount.", 500);
            }
            totalSpent += price;
        }
        if (batch.length < 1000) break;
    }

    return totalSpent;
}

async function getBalanceAdjustment(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
): Promise<number> {
    const { data, error } = await adminClient
        .from("store_balance_adjustments")
        .select("adjustment_gold")
        .eq("user_id", userId)
        .maybeSingle();
    if (error) {
        console.error("Could not load a store balance adjustment.", error.message);
        throw new StoreError("The PurpleCoin balance could not be loaded.", 500);
    }

    const adjustment = Number(data?.adjustment_gold ?? 0);
    if (!Number.isInteger(adjustment)) {
        throw new StoreError("The store returned an invalid balance adjustment.", 500);
    }
    return adjustment;
}

async function saveStoreBalanceCache(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
    balance: number,
    earnedPurpleCoin: number,
): Promise<string> {
    const { data, error } = await adminClient.rpc("save_store_balance_cache", {
        p_user_id: userId,
        p_balance_gold: balance,
        p_earned_gold: earnedPurpleCoin,
    });
    if (error || typeof data !== "string") {
        console.error("Could not save a store balance snapshot.", error?.message);
        throw new StoreError("The PurpleCoin balance snapshot could not be saved.", 500);
    }
    return data;
}

async function getOwnerWallet(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
): Promise<number> {
    const { data, error } = await adminClient.rpc("get_store_owner_wallet", {
        p_user_id: userId,
    });
    if (error) {
        console.error("Could not load the owner store wallet.", error.message);
        throw new StoreError("Your owner PurpleCoin balance could not be loaded.", 500);
    }

    const balance = Number(data);
    if (!Number.isInteger(balance) || balance < WALLET_BALANCE_MIN || balance > WALLET_BALANCE_MAX) {
        throw new StoreError("The owner wallet returned an invalid balance.", 500);
    }
    return balance;
}

async function getStorePromotion(
    adminClient: ReturnType<typeof createClient>,
    includeExpired: boolean,
): Promise<Promotion | null> {
    const { data, error } = await adminClient.rpc("get_store_promotion", {
        p_include_expired: includeExpired,
    });
    if (error) {
        console.error("Could not load store sale settings.", error.message);
        throw new StoreError("Store sale settings could not be loaded.", 500);
    }
    return parsePromotion(data);
}

async function getExchangeOptions(adminClient: ReturnType<typeof createClient>) {
    const [catalogResult, promotion] = await Promise.all([
        adminClient
            .from("store_catalog")
            .select("item_name, price_gold")
            .in("item_name", [...RANK_PURCHASE_ITEMS])
            .order("price_gold"),
        getStorePromotion(adminClient, false),
    ]);
    if (catalogResult.error) {
        console.error("Could not load rank gift prices.", catalogResult.error.message);
        throw new StoreError("Current rank gift prices could not be loaded.", 500);
    }

    const discountPercent = promotion?.discountPercent ?? 0;
    return {
        rankGifts: (catalogResult.data ?? []).map((row) => {
            const catalogPricePurpleCoin = Number(row.price_gold);
            return {
                itemName: String(row.item_name),
                catalogPricePurpleCoin,
                discountPercent,
                pricePurpleCoin: discountPercent
                    ? Math.max(1, Math.floor(
                        (catalogPricePurpleCoin * (100 - discountPercent) + 50) / 100,
                    ))
                    : catalogPricePurpleCoin,
            };
        }),
    };
}

async function getExchangeMembers(adminClient: ReturnType<typeof createClient>) {
    const members: {
        username: string;
        chessUsername: string;
        avatarUrl: string;
    }[] = [];
    for (let offset = 0; ; offset += 500) {
        const { data, error } = await adminClient
            .from("forum_profiles")
            .select("username, chess_username, avatar_url")
            .order("username")
            .order("user_id")
            .range(offset, offset + 499);
        if (error) {
            console.error("Could not load PurpleChess payment recipients.", error.message);
            throw new StoreError("PurpleChess accounts could not be loaded.", 500);
        }
        const batch = data ?? [];
        members.push(...batch.flatMap((profile) =>
            typeof profile.username === "string" && USERNAME_PATTERN.test(profile.username)
                ? [{
                    username: profile.username,
                    chessUsername: typeof profile.chess_username === "string"
                        ? profile.chess_username
                        : "",
                    avatarUrl: typeof profile.avatar_url === "string"
                        ? profile.avatar_url
                        : "",
                }]
                : []
        ));
        if (batch.length < 500) break;
    }
    return { members };
}

async function resolveExchangeRecipient(
    adminClient: ReturnType<typeof createClient>,
    requestedUsername: string,
) {
    if (!USERNAME_PATTERN.test(requestedUsername)) {
        throw new StoreError("Enter a valid PurpleChess username.", 400);
    }
    const escapedUsername = requestedUsername.replace(/[\\%_]/g, "\\$&");
    const { data: profiles, error } = await adminClient
        .from("forum_profiles")
        .select("user_id, username, chess_username, is_owner, is_staff")
        .ilike("username", escapedUsername)
        .limit(10);
    if (error) {
        console.error("Could not resolve the exchange recipient.", error.message);
        throw new StoreError("The recipient account could not be loaded.", 500);
    }
    const matches = new Map((profiles ?? [])
        .filter((profile) =>
            typeof profile.username === "string"
            && profile.username.toLowerCase() === requestedUsername.toLowerCase()
        )
        .map((profile) => [String(profile.user_id), profile] as const));
    if (matches.size === 0) {
        throw new StoreError("No PurpleChess account matches that username.", 404);
    }
    if (matches.size > 1) {
        throw new StoreError("That username matches more than one account. Use a unique PurpleChess username.", 409);
    }

    const profile = matches.values().next().value;
    if (!profile || typeof profile.username !== "string") {
        throw new StoreError("The recipient account could not be loaded.", 500);
    }
    return {
        userId: String(profile.user_id),
        username: profile.username,
        chessUsername: typeof profile.chess_username === "string" ? profile.chess_username : "",
        isOwner: Boolean(profile.is_owner),
        isStaff: Boolean(profile.is_staff),
    };
}

async function getCachedEarnedGold(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
): Promise<number> {
    const { data, error } = await adminClient
        .from("store_account_balance_cache")
        .select("earned_gold")
        .eq("user_id", userId)
        .maybeSingle();
    if (error) {
        console.error("Could not load a staff account's stored game earnings.", error.message);
        throw new StoreError("The account balance could not be loaded.", 500);
    }
    const earnedGold = data ? Number(data.earned_gold) : 0;
    if (!Number.isFinite(earnedGold) || earnedGold < 0) {
        throw new StoreError("The account balance returned invalid game earnings.", 500);
    }
    return earnedGold;
}

async function getStaffEarnedGold(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
    chessUsername: string,
): Promise<number> {
    if (!chessUsername) return await getCachedEarnedGold(adminClient, userId);
    try {
        const membership = await getMembership(chessUsername);
        const games = await getGameSummary(membership.username, membership.joinedAt);
        return games.earnedPurpleCoin;
    } catch (error) {
        if (!(error instanceof StoreError) || error.status !== 403) throw error;
        // Staff may not be club members; keep their last server-calculated earnings in that case.
        return await getCachedEarnedGold(adminClient, userId);
    }
}

async function getProfileEarnedGold(
    adminClient: ReturnType<typeof createClient>,
    profile: {
        userId: string;
        isOwner: boolean;
        isStaff: boolean;
        chessUsername: string;
    },
): Promise<number> {
    if (profile.isOwner) return 0;
    if (profile.isStaff) {
        return await getStaffEarnedGold(adminClient, profile.userId, profile.chessUsername);
    }
    if (!profile.chessUsername) return 0;
    const membership = await getMembership(profile.chessUsername);
    const games = await getGameSummary(membership.username, membership.joinedAt);
    return games.earnedPurpleCoin;
}

async function getPeerHistory(
    adminClient: ReturnType<typeof createClient>,
    offset: number,
    canUndo: boolean,
) {
    const { data, error } = await adminClient
        .from("store_peer_transactions")
        .select("id, sender_id, recipient_id, transaction_type, amount_gold, item_name, created_at, undone_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + 50);
    if (error) {
        console.error("Could not load exchange history.", error.message);
        throw new StoreError("Recent exchange activity could not be loaded.", 500);
    }

    const queriedRows = data ?? [];
    const rows = queriedRows.slice(0, 50).map((row) => ({
        id: String(row.id),
        senderId: String(row.sender_id),
        recipientId: String(row.recipient_id),
        kind: String(row.transaction_type),
        itemName: typeof row.item_name === "string" ? row.item_name : null,
        amountPurpleCoin: Number(row.amount_gold),
        createdAt: String(row.created_at),
        undoneAt: typeof row.undone_at === "string" ? row.undone_at : null,
    }));
    if (rows.some((row) =>
        (row.kind !== "transfer" && row.kind !== "rank_gift")
        || !Number.isInteger(row.amountPurpleCoin)
        || row.amountPurpleCoin < 1
        || (row.kind === "rank_gift" && !row.itemName)
    )) {
        console.error("Exchange history contains an invalid transaction.");
        throw new StoreError("Recent exchange activity could not be loaded.", 500);
    }
    const userIds = [...new Set(rows.flatMap((row) => [row.senderId, row.recipientId]))];
    const { data: profiles, error: profileError } = userIds.length
        ? await adminClient
            .from("forum_profiles")
            .select("user_id, username")
            .in("user_id", userIds)
        : { data: [], error: null };
    if (profileError) {
        console.error("Could not load exchange history usernames.", profileError.message);
        throw new StoreError("Recent exchange activity could not be loaded.", 500);
    }
    const usernames = new Map((profiles ?? []).map((profile) => [
        String(profile.user_id),
        typeof profile.username === "string" ? profile.username : "",
    ]));
    return {
        canUndo,
        hasMore: queriedRows.length > 50,
        nextOffset: offset + rows.length,
        transactions: rows.map((row) => {
            const senderUsername = usernames.get(row.senderId);
            const recipientUsername = usernames.get(row.recipientId);
            if (!senderUsername || !recipientUsername) {
                throw new StoreError("Recent exchange activity could not be loaded.", 500);
            }
            return {
                id: row.id,
                senderUsername,
                recipientUsername,
                kind: row.kind,
                itemName: row.itemName,
                amountPurpleCoin: row.amountPurpleCoin,
                createdAt: row.createdAt,
                undoneAt: row.undoneAt,
            };
        }),
    };
}

async function getBankOverview(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
) {
    const [{ data: schedules, error: schedulesError }, keyInventory] = await Promise.all([
        adminClient
            .from("store_recurring_transfers")
            .select("id, recipient_id, amount_gold, transfer_type, key_type, key_amount, frequency, next_run_at, active, last_run_at, last_status")
            .eq("sender_id", userId)
            .eq("active", true)
            .order("next_run_at", { ascending: true })
            .limit(20),
        getKeyInventory(adminClient, userId),
    ]);
    if (schedulesError) {
        console.error("Could not load scheduled Bank transfers.", schedulesError.message);
        throw new StoreError("Your scheduled transfers could not be loaded.", 500);
    }

    const recipientIds = [...new Set((schedules ?? []).map((schedule) => String(schedule.recipient_id)))];
    const { data: profiles, error: profilesError } = recipientIds.length
        ? await adminClient
            .from("forum_profiles")
            .select("user_id, username")
            .in("user_id", recipientIds)
        : { data: [], error: null };
    if (profilesError) {
        console.error("Could not load scheduled transfer usernames.", profilesError.message);
        throw new StoreError("Your scheduled transfers could not be loaded.", 500);
    }
    const usernames = new Map((profiles ?? []).map((profile) => [
        String(profile.user_id),
        typeof profile.username === "string" ? profile.username : "",
    ]));

    const recurringTransfers = (schedules ?? []).map((schedule) => {
        const recipientId = String(schedule.recipient_id);
        const recipientUsername = usernames.get(recipientId);
        const amount = Number(schedule.amount_gold);
        const transferType = String(schedule.transfer_type);
        const keyType = schedule.key_type;
        const keyAmount = schedule.key_amount === null ? null : Number(schedule.key_amount);
        const frequency = String(schedule.frequency);
        const nextRunAt = String(schedule.next_run_at);
        const lastStatus = typeof schedule.last_status === "string" ? schedule.last_status : null;
        if (!recipientUsername
            || (transferType === "purplecoin"
                ? !Number.isInteger(amount) || amount < 1 || amount > 1_000_000
                : transferType !== "server_key"
                    || !isKeyType(keyType)
                    || !Number.isInteger(keyAmount)
                    || Number(keyAmount) < 1
                    || Number(keyAmount) > 1_000_000
                    || amount !== 0)
            || !["daily", "weekly", "monthly"].includes(frequency)
            || (lastStatus !== null
                && !["sent", "skipped_insufficient_funds", "skipped_insufficient_keys"].includes(lastStatus))
            || !Number.isFinite(Date.parse(nextRunAt))) {
            throw new StoreError("The scheduled transfers returned invalid information.", 500);
        }
        return {
            id: String(schedule.id),
            recipientUsername,
            transferType,
            amountPurpleCoin: transferType === "purplecoin" ? amount : null,
            keyType: transferType === "server_key" ? keyType : null,
            keyAmount: transferType === "server_key" ? keyAmount : null,
            frequency,
            nextRunAt,
            active: Boolean(schedule.active),
            lastRunAt: typeof schedule.last_run_at === "string" ? schedule.last_run_at : null,
            lastStatus,
        };
    });

    return { recurringTransfers, keyInventory };
}

async function getKeyInventory(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
) {
    const { data, error } = await adminClient
        .from("store_key_inventory")
        .select("key_type, key_count")
        .eq("user_id", userId);
    if (error) {
        console.error("Could not load a key inventory.", error.message);
        throw new StoreError("Your key inventory could not be loaded.", 500);
    }

    const inventory: Record<(typeof KEY_TYPES)[number], number> = {
        rare: 0,
        epic: 0,
        ultimate: 0,
        legend: 0,
    };
    for (const row of data ?? []) {
        if (!isKeyType(row.key_type)
            || !Number.isInteger(Number(row.key_count))
            || Number(row.key_count) < 0) {
            throw new StoreError("The key inventory returned invalid counts.", 500);
        }
        inventory[row.key_type] = Number(row.key_count);
    }
    return inventory;
}

async function processBankRecurringTransfers(
    adminClient: ReturnType<typeof createClient>,
) {
    const now = new Date().toISOString();
    const { data: dueSavingsAccounts, error: savingsError } = await adminClient
        .from("store_bank_accounts")
        .select("user_id")
        .lte("next_interest_at", now)
        .order("next_interest_at", { ascending: true })
        .limit(100);
    if (savingsError) {
        console.error("Could not load bank accounts due for interest.", savingsError.message);
        throw new StoreError("Monthly savings interest could not be loaded.", 500);
    }
    for (const savingsAccount of dueSavingsAccounts ?? []) {
        const { error: interestError } = await adminClient.rpc(
            "get_store_bank_snapshot",
            { p_user_id: String(savingsAccount.user_id) },
        );
        if (interestError) {
            console.error("Could not credit monthly savings interest.", interestError.message);
            throw new StoreError("Monthly savings interest could not be credited.", 500);
        }
    }

    const { data: schedules, error: schedulesError } = await adminClient
        .from("store_recurring_transfers")
        .select("id, sender_id, recipient_id, transfer_type")
        .eq("active", true)
        .lte("next_run_at", now)
        .order("next_run_at", { ascending: true })
        .limit(25);
    if (schedulesError) {
        console.error("Could not load due bank transfers.", schedulesError.message);
        throw new StoreError("Due recurring transfers could not be loaded.", 500);
    }
    if (!schedules?.length) {
        return {
            interestAccountsProcessed: dueSavingsAccounts?.length ?? 0,
            processed: 0,
            sent: 0,
            skipped: 0,
        };
    }

    const profileIds = [...new Set(schedules.flatMap((schedule) => [
        String(schedule.sender_id),
        String(schedule.recipient_id),
    ]))];
    const { data: profiles, error: profilesError } = await adminClient
        .from("forum_profiles")
        .select("user_id, username, chess_username, is_owner, is_staff")
        .in("user_id", profileIds);
    if (profilesError) {
        console.error("Could not load recurring transfer account profiles.", profilesError.message);
        throw new StoreError("Due recurring transfers could not be processed.", 500);
    }
    const profilesById = new Map((profiles ?? []).map((profile) => [
        String(profile.user_id),
        {
            userId: String(profile.user_id),
            isOwner: Boolean(profile.is_owner),
            isStaff: Boolean(profile.is_staff),
            chessUsername: typeof profile.chess_username === "string" ? profile.chess_username : "",
        },
    ] as const));
    const earnings = new Map<string, Promise<number>>();
    const getEarnedBalance = (userId: string) => {
        let balance = earnings.get(userId);
        if (!balance) {
            const profile = profilesById.get(userId);
            if (!profile) throw new StoreError("A recurring transfer account could not be found.", 404);
            balance = getProfileEarnedGold(adminClient, profile);
            earnings.set(userId, balance);
        }
        return balance;
    };

    let sent = 0;
    let skipped = 0;
    for (const schedule of schedules) {
        const senderId = String(schedule.sender_id);
        const recipientId = String(schedule.recipient_id);
        const transferType = String(schedule.transfer_type);
        if (transferType !== "purplecoin" && transferType !== "server_key") {
            throw new StoreError("A recurring transfer has an unsupported transfer type.", 500);
        }
        const [senderEarned, recipientEarned] = transferType === "server_key"
            ? [0, 0]
            : await Promise.all([
                getEarnedBalance(senderId),
                getEarnedBalance(recipientId),
            ]);
        const { data: result, error: processError } = await adminClient.rpc(
            "process_store_recurring_transfer",
            {
                p_schedule_id: String(schedule.id),
                p_sender_earned_gold: senderEarned,
                p_recipient_earned_gold: recipientEarned,
            },
        );
        if (processError) {
            if (processError.code === "P0002") {
                throw new StoreError("A recurring transfer or account no longer exists.", 404);
            }
            if (processError.code === "42501") {
                throw new StoreError("Recurring transfer processing could not be authorized.", 403);
            }
            console.error("Could not process a recurring transfer.", processError.message);
            throw new StoreError("A recurring transfer could not be processed.", 500);
        }
        if (!isRecord(result) || typeof result.status !== "string") {
            throw new StoreError("A recurring transfer returned an invalid result.", 500);
        }
        if (result.status === "sent") sent += 1;
        else if (result.status === "skipped_insufficient_funds"
            || result.status === "skipped_insufficient_keys") skipped += 1;
        else if (result.status !== "not_due") {
            throw new StoreError("A recurring transfer returned an unsupported result.", 500);
        }
    }
    return {
        interestAccountsProcessed: dueSavingsAccounts?.length ?? 0,
        processed: sent + skipped,
        sent,
        skipped,
    };
}

async function undoPeerTransaction(
    adminClient: ReturnType<typeof createClient>,
    actorId: string,
    transactionId: string,
) {
    const { data: transaction, error: transactionError } = await adminClient
        .from("store_peer_transactions")
        .select("sender_id, recipient_id, transaction_type")
        .eq("id", transactionId)
        .maybeSingle();
    if (transactionError) {
        console.error("Could not load the transaction to undo.", transactionError.message);
        throw new StoreError("The transaction could not be loaded.", 500);
    }
    if (!transaction) throw new StoreError("The transaction was not found.", 404);

    const participantIds = [String(transaction.sender_id), String(transaction.recipient_id)];
    const { data: profiles, error: profilesError } = await adminClient
        .from("forum_profiles")
        .select("user_id, chess_username, is_owner, is_staff")
        .in("user_id", participantIds);
    if (profilesError) {
        console.error("Could not load transaction account balances.", profilesError.message);
        throw new StoreError("The transaction could not be undone.", 500);
    }
    const profileById = new Map((profiles ?? []).map((profile) => [
        String(profile.user_id),
        {
            userId: String(profile.user_id),
            chessUsername: typeof profile.chess_username === "string" ? profile.chess_username : "",
            isOwner: Boolean(profile.is_owner),
            isStaff: Boolean(profile.is_staff),
        },
    ] as const));
    const sender = profileById.get(String(transaction.sender_id));
    const recipient = profileById.get(String(transaction.recipient_id));
    if (!sender || !recipient) {
        throw new StoreError("A transaction account could not be found.", 404);
    }

    const [senderEarned, recipientEarned] = transaction.transaction_type === "transfer"
        ? await Promise.all([
            getProfileEarnedGold(adminClient, sender),
            getProfileEarnedGold(adminClient, recipient),
        ])
        : [0, 0];
    const { data: result, error: undoError } = await adminClient.rpc(
        "undo_store_peer_transaction",
        {
            p_actor_id: actorId,
            p_transaction_id: transactionId,
            p_sender_earned_gold: senderEarned,
            p_recipient_earned_gold: recipientEarned,
        },
    );
    if (undoError) {
        if (undoError.code === "P0002") {
            throw new StoreError("The transaction or an account no longer exists.", 404);
        }
        if (undoError.code === "P0001") {
            throw new StoreError(undoError.message, 409);
        }
        if (undoError.code === "22023") {
            throw new StoreError(undoError.message, 409);
        }
        if (undoError.code === "42501") {
            throw new StoreError("Only staff or the owner can undo transactions.", 403);
        }
        console.error("Could not undo the peer transaction.", undoError.message);
        throw new StoreError("The transaction could not be undone.", 500);
    }
    if (!isRecord(result)
        || typeof result.transaction_id !== "string"
        || result.transaction_id !== transactionId
        || typeof result.undone_at !== "string") {
        console.error("Transaction undo returned an invalid receipt.");
        throw new StoreError("The transaction was undone, but its receipt could not be loaded.", 500);
    }
    return {
        transactionId: result.transaction_id,
        undoneAt: result.undone_at,
    };
}

async function getRecentBuyer(adminClient: ReturnType<typeof createClient>) {
    const { data: purchase, error: purchaseError } = await adminClient
        .from("store_purchases")
        .select("user_id, item_name, purchased_at")
        .is("revoked_at", null)
        .is("granted_by", null)
        .order("purchased_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (purchaseError) {
        console.error("Could not load the most recent store purchase.", purchaseError.message);
        throw new StoreError("Recent buyer information could not be loaded.", 500);
    }
    if (!purchase) return { recentBuyer: null };

    const { data: profile, error: profileError } = await adminClient
        .from("forum_profiles")
        .select("username, chess_username")
        .eq("user_id", purchase.user_id)
        .maybeSingle();
    if (profileError) {
        console.error("Could not load the recent buyer's public profile.", profileError.message);
        throw new StoreError("Recent buyer information could not be loaded.", 500);
    }
    if (!profile || typeof profile.username !== "string") {
        console.error("The latest store purchase has no matching public profile.");
        throw new StoreError("Recent buyer information could not be loaded.", 500);
    }

    return {
        recentBuyer: {
            username: typeof profile.chess_username === "string" && profile.chess_username
                ? profile.chess_username
                : profile.username,
            itemName: String(purchase.item_name),
            purchasedAt: String(purchase.purchased_at),
        },
    };
}

async function getAccountSnapshot(
    adminClient: ReturnType<typeof createClient>,
    userId: string,
    profile: StoreProfile,
    games: GameSummary,
) {
    const [purchases, balanceAdjustment, spentPurpleCoin] = await Promise.all([
        getPurchases(adminClient, userId),
        profile.is_owner ? Promise.resolve(0) : getBalanceAdjustment(adminClient, userId),
        getPurchaseSpend(adminClient, userId),
    ]);
    const rawBalancePurpleCoin = profile.is_owner
        ? await getOwnerWallet(adminClient, userId)
        : Math.round(
            (games.earnedPurpleCoin + balanceAdjustment - spentPurpleCoin) * 100,
        ) / 100;
    const balancePurpleCoin = Math.max(0, rawBalancePurpleCoin);
    const debtPurpleCoin = Math.max(0, -rawBalancePurpleCoin);
    if (!profile.is_owner) {
        await saveStoreBalanceCache(adminClient, userId, balancePurpleCoin, games.earnedPurpleCoin);
    }

    return {
        username: profile.username,
        chessUsername: profile.chess_username,
        isOwner: profile.is_owner,
        isStaff: profile.is_staff,
        ...games,
        spentPurpleCoin: Math.round(spentPurpleCoin),
        balancePurpleCoin,
        debtPurpleCoin,
        purchases,
    };
}

async function getOwnerAccounts(adminClient: ReturnType<typeof createClient>) {
    const accounts: {
        userId: string;
        username: string;
        chessUsername: string;
        avatarUrl: string;
        isOwner: boolean;
        isStaff: boolean;
        balancePurpleCoin: number | null;
        balanceCalculatedAt: string | null;
    }[] = [];
    for (let offset = 0; ; offset += 500) {
        const { data: profiles, error: profilesError } = await adminClient
            .from("forum_profiles")
            .select("user_id, username, chess_username, avatar_url, is_owner, is_staff")
            .order("username")
            .order("user_id")
            .range(offset, offset + 499);
        if (profilesError) {
            console.error("Could not load store accounts.", profilesError.message);
            throw new StoreError("The account list could not be loaded.", 500);
        }

        const batch = profiles ?? [];
        if (batch.length === 0) break;

        const userIds = batch.map((profile) => String(profile.user_id));
        const [cacheResult, walletResult] = await Promise.all([
            adminClient.from("store_account_balance_cache")
                .select("user_id, balance_gold, calculated_at")
                .in("user_id", userIds),
            adminClient.from("store_owner_wallets")
                .select("user_id, balance_gold")
                .in("user_id", userIds),
        ]);
        const queryError = cacheResult.error ?? walletResult.error;
        if (queryError) {
            console.error("Could not load cached account balances.", queryError.message);
            throw new StoreError("The account list could not be loaded.", 500);
        }

        const cachedBalances = new Map<string, { balance: number; calculatedAt: string }>(
            (cacheResult.data ?? []).map((row) => [
                String(row.user_id),
                { balance: Number(row.balance_gold), calculatedAt: String(row.calculated_at) },
            ] as const),
        );
        const ownerWallets = new Map<string, number>(
            (walletResult.data ?? []).map((row) => [
                String(row.user_id),
                Number(row.balance_gold),
            ] as const),
        );

        accounts.push(...batch.map((profile) => {
            const userId = String(profile.user_id);
            const cachedBalance = cachedBalances.get(userId);
            const ownerBalance = ownerWallets.get(userId);
            return {
                userId,
                username: String(profile.username),
                chessUsername: typeof profile.chess_username === "string" ? profile.chess_username : "",
                avatarUrl: typeof profile.avatar_url === "string" ? profile.avatar_url : "",
                isOwner: Boolean(profile.is_owner),
                isStaff: Boolean(profile.is_staff),
                balancePurpleCoin: profile.is_owner
                    ? ownerBalance ?? OWNER_WALLET_INITIAL_BALANCE
                    : cachedBalance?.balance ?? null,
                balanceCalculatedAt: profile.is_owner
                    ? null
                    : cachedBalance?.calculatedAt ?? null,
            };
        }));
        if (batch.length < 500) break;
    }

    return { accounts, total: accounts.length };
}

async function getOwnerAccountDetail(
    adminClient: ReturnType<typeof createClient>,
    ownerId: string,
    targetId: string,
) {
    const { data: profile, error: profileError } = await adminClient
        .from("forum_profiles")
        .select("user_id, username, chess_username, avatar_url, is_owner, is_staff")
        .eq("user_id", targetId)
        .maybeSingle();
    if (profileError) {
        console.error("Could not load the selected store account.", profileError.message);
        throw new StoreError("The selected account could not be loaded.", 500);
    }
    if (!profile) throw new StoreError("The selected account no longer exists.", 404);

    const [cacheResult, historyResult, rankResult] = await Promise.all([
        adminClient.from("store_account_balance_cache")
            .select("balance_gold, calculated_at")
            .eq("user_id", targetId)
            .maybeSingle(),
        adminClient.from("store_balance_command_history")
            .select("id, operation, amount, balance_after, created_at")
            .eq("owner_id", ownerId)
            .eq("target_user_id", targetId)
            .order("created_at", { ascending: false })
            .limit(100),
        adminClient.from("store_purchases")
            .select("id, user_id, gifted_to, item_name, price_gold, catalog_price_gold, discount_percent, purchased_at, expires_at, grant_duration, revoked_at, refunded_at, granted_by")
            .or(`and(user_id.eq.${targetId},gifted_to.is.null),gifted_to.eq.${targetId}`)
            .in("item_name", [...RANK_ACTIVITY_ITEMS])
            .order("purchased_at", { ascending: false })
            .order("id", { ascending: true }),
    ]);
    if (cacheResult.error || historyResult.error || rankResult.error) {
        console.error(
            "Could not load the selected account's balance, command history, or ranks.",
            cacheResult.error?.message ?? historyResult.error?.message ?? rankResult.error?.message,
        );
        throw new StoreError("The selected account details could not be loaded.", 500);
    }

    const ownerBalance = profile.is_owner
        ? await getOwnerWallet(adminClient, targetId)
        : null;
    return {
        account: {
            userId: String(profile.user_id),
            username: String(profile.username),
            chessUsername: typeof profile.chess_username === "string" ? profile.chess_username : "",
            avatarUrl: typeof profile.avatar_url === "string" ? profile.avatar_url : "",
            isOwner: Boolean(profile.is_owner),
            isStaff: Boolean(profile.is_staff),
            balancePurpleCoin: ownerBalance ?? (
                cacheResult.data ? Number(cacheResult.data.balance_gold) : null
            ),
            balanceCalculatedAt: cacheResult.data?.calculated_at ?? null,
        },
        history: (historyResult.data ?? []).map((row) => ({
            id: String(row.id),
            operation: String(row.operation),
            amount: row.amount === null ? null : Number(row.amount),
            balanceAfter: Number(row.balance_after),
            createdAt: String(row.created_at),
        })),
        ranks: (rankResult.data ?? []).map((row) => ({
            purchaseId: String(row.id),
            itemName: String(row.item_name),
            pricePurpleCoin: Number(row.price_gold),
            catalogPricePurpleCoin: row.catalog_price_gold === null
                ? null
                : Number(row.catalog_price_gold),
            discountPercent: row.discount_percent === null
                ? null
                : Number(row.discount_percent),
            purchasedAt: String(row.purchased_at),
            expiresAt: row.expires_at ?? null,
            grantDuration: row.grant_duration ?? null,
            revokedAt: row.revoked_at ?? null,
            refundedAt: row.refunded_at ?? null,
            grantedBy: row.granted_by ?? null,
            giftedTo: typeof row.gifted_to === "string" ? row.gifted_to : null,
        })),
    };
}

Deno.serve(async (request) => {
    if (request.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }
    if (request.method !== "POST") {
        return jsonResponse({ error: "Only POST requests are supported." }, 405);
    }

    try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
        const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        const bankSchedulerToken = Deno.env.get("BANK_SCHEDULER_TOKEN");
        if (!supabaseUrl || !anonKey || !serviceRoleKey) {
            throw new StoreError("The store service is not configured.", 500);
        }

        const authorization = request.headers.get("Authorization");

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            throw new StoreError("The store request is invalid.", 400);
        }
        if (!isRecord(body)
            || (body.action !== "account"
                && body.action !== "purchase"
                && body.action !== "refill"
                && body.action !== "sale"
                && body.action !== "recentBuyer"
                && body.action !== "rankBadges"
                && body.action !== "promotion"
                && body.action !== "savePromotion"
                && body.action !== "deletePromotion"
                && body.action !== "ownerAccounts"
                && body.action !== "ownerAccount"
                && body.action !== "ownerRefreshBalance"
                && body.action !== "ownerCommand"
                && body.action !== "ownerGrantRank"
                && body.action !== "ownerRevokeRank"
                && body.action !== "ownerKeys"
                && body.action !== "exchangeOptions"
                && body.action !== "exchangeMembers"
                && body.action !== "peerHistory"
                && body.action !== "peerUndo"
                && body.action !== "peerTransfer"
                && body.action !== "keyTransfer"
                && body.action !== "giftRank"
                && body.action !== "bankOverview"
                && body.action !== "crateOpen"
                && body.action !== "bankSavings"
                && body.action !== "bankRecurringCreate"
                && body.action !== "bankRecurringCancel"
                && body.action !== "bankProcessScheduled")) {
            throw new StoreError("The store request is invalid.", 400);
        }

        const adminClient = createClient(supabaseUrl, serviceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
        });
        if (body.action === "bankProcessScheduled") {
            if (!bankSchedulerToken || authorization !== `Bearer ${bankSchedulerToken}`) {
                throw new StoreError("Scheduled bank processing is not authorized.", 401);
            }
            return jsonResponse(await processBankRecurringTransfers(adminClient));
        }
        if (body.action === "sale") {
            return jsonResponse({
                sale: await getStorePromotion(adminClient, false),
                serverNow: new Date().toISOString(),
            });
        }
        if (body.action === "exchangeOptions") {
            return jsonResponse(await getExchangeOptions(adminClient));
        }
        if (body.action === "exchangeMembers") {
            return jsonResponse(await getExchangeMembers(adminClient));
        }
        if (body.action === "recentBuyer") {
            return jsonResponse(await getRecentBuyer(adminClient));
        }
        if (body.action === "rankBadges") {
            if (!Array.isArray(body.userIds)
                || body.userIds.length > MAX_RANK_BADGE_USER_IDS
                || !body.userIds.every(isUserId)) {
                throw new StoreError("Select valid accounts for rank badges.", 400);
            }
            return jsonResponse(await getPublicRankBadges(
                adminClient,
                [...new Set(body.userIds)],
            ));
        }

        if (!authorization?.startsWith("Bearer ")) {
            throw new StoreError("Sign in to use the store.", 401);
        }

        const authClient = createClient(supabaseUrl, anonKey, {
            auth: { autoRefreshToken: false, persistSession: false },
            global: { headers: { Authorization: authorization } },
        });
        const { data: authData, error: authError } = await authClient.auth.getUser();
        if (authError || !authData.user) {
            throw new StoreError("Your sign-in has expired. Sign in again to continue.", 401);
        }

        const { data: profile, error: profileError } = await adminClient
            .from("forum_profiles")
            .select("username, chess_username, is_owner, is_staff")
            .eq("user_id", authData.user.id)
            .maybeSingle();

        if (profileError) {
            console.error("Could not load the signed-in store profile.", profileError.message);
            throw new StoreError("Your account profile could not be loaded.", 500);
        }
        if (!profile
            || typeof profile.username !== "string"
            || typeof profile.is_owner !== "boolean"
            || typeof profile.is_staff !== "boolean") {
            throw new StoreError("No linked account profile was found.", 409);
        }
        if (!profile.is_owner && !profile.is_staff
            && (typeof profile.chess_username !== "string" || !profile.chess_username)) {
            throw new StoreError("Link a verified Chess.com username to your account before using the store.", 409);
        }

        const storeProfile: StoreProfile = {
            username: profile.username,
            chess_username: typeof profile.chess_username === "string" ? profile.chess_username : "",
            is_owner: profile.is_owner,
            is_staff: profile.is_staff,
        };
        if (body.action === "bankOverview") {
            return jsonResponse(await getBankOverview(adminClient, authData.user.id));
        }
        if (body.action === "bankRecurringCreate") {
            if (typeof body.recipientUsername !== "string"
                || !USERNAME_PATTERN.test(body.recipientUsername.trim())) {
                throw new StoreError("Enter a valid PurpleChess username.", 400);
            }
            if (body.transferType !== "purplecoin" && body.transferType !== "server_key") {
                throw new StoreError("Choose PurpleCoin or a Server Key transfer.", 400);
            }
            if (typeof body.frequency !== "string"
                || !["daily", "weekly", "monthly"].includes(body.frequency)) {
                throw new StoreError("Choose a daily, weekly, or monthly schedule.", 400);
            }
            if (body.transferType === "purplecoin") {
                if (typeof body.amount !== "number"
                    || !Number.isInteger(body.amount)
                    || body.amount < 1
                    || body.amount > 1_000_000) {
                    throw new StoreError("Enter a whole-number amount between 1 and 1,000,000 PurpleCoin.", 400);
                }
            } else if (!isKeyType(body.keyType)
                || typeof body.keyAmount !== "number"
                || !Number.isInteger(body.keyAmount)
                || body.keyAmount < 1
                || body.keyAmount > 1_000_000) {
                throw new StoreError("Choose a key type and a whole-number amount between 1 and 1,000,000.", 400);
            }
            const recipient = await resolveExchangeRecipient(adminClient, body.recipientUsername.trim());
            if (recipient.userId === authData.user.id) {
                throw new StoreError("You cannot schedule a transfer to yourself.", 409);
            }
            const { data: schedule, error: scheduleError } = await adminClient.rpc(
                "create_store_recurring_transfer_v2",
                {
                    p_sender_id: authData.user.id,
                    p_recipient_id: recipient.userId,
                    p_transfer_type: body.transferType,
                    p_amount_gold: body.transferType === "purplecoin" ? body.amount : null,
                    p_key_type: body.transferType === "server_key" ? body.keyType : null,
                    p_key_amount: body.transferType === "server_key" ? body.keyAmount : null,
                    p_frequency: body.frequency,
                },
            );
            if (scheduleError) {
                if (scheduleError.code === "P0002") {
                    throw new StoreError("The sender or recipient account could not be found.", 404);
                }
                if (scheduleError.code === "P0001") {
                    throw new StoreError(
                        `You do not have enough ${body.transferType === "server_key" ? `${body.keyType} keys` : "PurpleCoin"} to create this schedule.`,
                        409,
                    );
                }
                if (scheduleError.code === "22023") {
                    throw new StoreError(scheduleError.message, 400);
                }
                if (scheduleError.code === "42501") {
                    throw new StoreError("The recurring transfer could not be authorized.", 403);
                }
                console.error("Could not create a recurring transfer.", scheduleError.message);
                throw new StoreError("The recurring transfer could not be created.", 500);
            }
            if (!isRecord(schedule) || typeof schedule.id !== "string") {
                throw new StoreError("The recurring transfer was created, but its receipt is invalid.", 500);
            }
            return jsonResponse({
                scheduleId: schedule.id,
                recipientUsername: recipient.username,
                transferType: body.transferType,
                amountPurpleCoin: body.transferType === "purplecoin" ? body.amount : null,
                keyType: body.transferType === "server_key" ? body.keyType : null,
                keyAmount: body.transferType === "server_key" ? body.keyAmount : null,
                frequency: body.frequency,
            });
        }
        if (body.action === "bankRecurringCancel") {
            if (typeof body.scheduleId !== "string" || !isUserId(body.scheduleId)) {
                throw new StoreError("Select a valid recurring transfer.", 400);
            }
            const { data: cancelledAt, error: cancelError } = await adminClient.rpc(
                "cancel_store_recurring_transfer",
                {
                    p_user_id: authData.user.id,
                    p_schedule_id: body.scheduleId,
                },
            );
            if (cancelError) {
                if (cancelError.code === "P0002") {
                    throw new StoreError("The active recurring transfer was not found.", 404);
                }
                if (cancelError.code === "42501") {
                    throw new StoreError("The recurring transfer could not be authorized.", 403);
                }
                console.error("Could not cancel a recurring transfer.", cancelError.message);
                throw new StoreError("The recurring transfer could not be cancelled.", 500);
            }
            if (typeof cancelledAt !== "string") {
                throw new StoreError("The recurring transfer was cancelled, but its receipt is invalid.", 500);
            }
            return jsonResponse({ scheduleId: body.scheduleId, cancelledAt });
        }
        if (body.action === "peerHistory") {
            const offset = body.offset === undefined ? 0 : body.offset;
            if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0 || offset > 100000) {
                throw new StoreError("The activity page is invalid.", 400);
            }
            return jsonResponse(await getPeerHistory(
                adminClient,
                offset,
                storeProfile.is_owner || storeProfile.is_staff,
            ));
        }
        if (body.action === "peerUndo") {
            if (!storeProfile.is_owner && !storeProfile.is_staff) {
                throw new StoreError("Only staff or the owner can undo transactions.", 403);
            }
            if (typeof body.transactionId !== "string" || !isUserId(body.transactionId)) {
                throw new StoreError("Select a valid transaction.", 400);
            }
            return jsonResponse(await undoPeerTransaction(
                adminClient,
                authData.user.id,
                body.transactionId,
            ));
        }

        if (body.action === "ownerAccounts"
            || body.action === "ownerAccount"
            || body.action === "ownerRefreshBalance"
            || body.action === "ownerCommand"
            || body.action === "ownerGrantRank"
            || body.action === "ownerRevokeRank"
            || body.action === "ownerKeys") {
            if (!storeProfile.is_owner) {
                throw new StoreError("Only the owner can view or change account balances.", 403);
            }

            if (body.action === "ownerAccounts") {
                return jsonResponse(await getOwnerAccounts(adminClient));
            }

            if (typeof body.userId !== "string"
                || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.userId)) {
                throw new StoreError("Select a valid account.", 400);
            }

            if (body.action === "ownerAccount") {
                return jsonResponse(await getOwnerAccountDetail(
                    adminClient,
                    authData.user.id,
                    body.userId,
                ));
            }

            if (body.action === "ownerKeys") {
                if (body.operation === "inventory") {
                    if (body.keyType !== undefined
                        && !isKeyType(body.keyType)) {
                        throw new StoreError("Choose a valid key type.", 400);
                    }
                    return jsonResponse({
                        userId: body.userId,
                        inventory: await getKeyInventory(adminClient, body.userId),
                    });
                }
                if (!["give", "take", "set"].includes(String(body.operation))
                    || !isKeyType(body.keyType)
                    || typeof body.amount !== "number"
                    || !Number.isInteger(body.amount)
                    || body.amount < 0
                    || body.amount > 2_147_483_647
                    || (body.operation !== "set" && body.amount === 0)) {
                    throw new StoreError("Use a valid key type and a supported whole-number amount.", 400);
                }
                const { data: result, error: keyError } = await adminClient.rpc(
                    "adjust_store_key_inventory",
                    {
                        p_owner_id: authData.user.id,
                        p_target_user_id: body.userId,
                        p_key_type: body.keyType,
                        p_operation: body.operation,
                        p_amount: body.amount,
                    },
                );
                if (keyError) {
                    if (keyError.code === "P0002") {
                        throw new StoreError("The selected account no longer exists.", 404);
                    }
                    if (keyError.code === "42501") {
                        throw new StoreError("Only the owner can change key inventories.", 403);
                    }
                    if (keyError.code === "22023") {
                        throw new StoreError(keyError.message, 409);
                    }
                    console.error("Could not change an account's key inventory.", keyError.message);
                    throw new StoreError("The key inventory could not be changed.", 500);
                }
                if (!isRecord(result)
                    || result.user_id !== body.userId
                    || result.key_type !== body.keyType
                    || !Number.isInteger(Number(result.key_count))
                    || Number(result.key_count) < 0) {
                    throw new StoreError("The key inventory changed, but its receipt is invalid.", 500);
                }
                return jsonResponse({
                    userId: body.userId,
                    keyType: result.key_type,
                    keyCount: Number(result.key_count),
                });
            }

            if (body.action === "ownerGrantRank") {
                if (typeof body.itemName !== "string" || !COMMUNITY_RANKS.has(body.itemName)) {
                    throw new StoreError("Choose a valid Community Rank.", 400);
                }
                const grantDuration = parseRankGrantDuration(body.duration);
                const { data: result, error: grantError } = await adminClient.rpc(
                    "grant_store_rank",
                    {
                        p_owner_id: authData.user.id,
                        p_target_user_id: body.userId,
                        p_item_name: body.itemName,
                        p_grant_duration: grantDuration.grantDuration,
                        p_expires_at: grantDuration.expiresAt,
                    },
                );
                if (grantError) {
                    if (grantError.code === "P0002") {
                        throw new StoreError("The selected account no longer exists.", 404);
                    }
                    if (grantError.code === "42501") {
                        throw new StoreError("Only the owner can grant Community Ranks.", 403);
                    }
                    if (grantError.code === "22023") {
                        throw new StoreError(grantError.message, 409);
                    }
                    console.error("Could not grant a Community Rank.", grantError.message);
                    throw new StoreError("The Community Rank could not be granted.", 500);
                }
                if (!isRecord(result)
                    || typeof result.purchaseId !== "string"
                    || result.userId !== body.userId
                    || result.itemName !== body.itemName
                    || typeof result.grantedAt !== "string"
                    || result.grantDuration !== grantDuration.grantDuration
                    || (grantDuration.expiresAt === null
                        ? result.expiresAt !== null
                        : typeof result.expiresAt !== "string"
                            || !Number.isFinite(Date.parse(result.expiresAt))
                            || Math.abs(
                                Date.parse(result.expiresAt) - Date.parse(grantDuration.expiresAt),
                            ) > 1000)) {
                    console.error("The rank grant returned an invalid result.");
                    throw new StoreError("The rank was granted, but its result could not be loaded.", 500);
                }
                return jsonResponse(result);
            }

            if (body.action === "ownerRevokeRank") {
                if (typeof body.purchaseId !== "string"
                    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.purchaseId)
                    || typeof body.refund !== "boolean") {
                    throw new StoreError("Select a valid rank purchase and refund option.", 400);
                }

                const { data: result, error: revokeError } = await adminClient.rpc(
                    "revoke_store_rank_purchase",
                    {
                        p_owner_id: authData.user.id,
                        p_target_user_id: body.userId,
                        p_purchase_id: body.purchaseId,
                        p_refund: body.refund,
                    },
                );
                if (revokeError) {
                    if (revokeError.code === "P0002") {
                        throw new StoreError("That rank purchase was already removed or no longer exists.", 404);
                    }
                    if (revokeError.code === "42501") {
                        throw new StoreError("Only the owner can remove purchased ranks.", 403);
                    }
                    if (revokeError.code === "22023") {
                        throw new StoreError(revokeError.message, 409);
                    }
                    console.error("Could not revoke the purchased rank.", revokeError.message);
                    throw new StoreError("The rank could not be removed.", 500);
                }
                if (!isRecord(result)
                    || result.purchaseId !== body.purchaseId
                    || typeof result.itemName !== "string"
                    || !RANK_ACTIVITY_ITEMS.has(result.itemName)
                    || result.refund !== body.refund
                    || !Number.isInteger(Number(result.refundAmountPurpleCoin))
                    || (result.balancePurpleCoin !== null
                        && !Number.isFinite(Number(result.balancePurpleCoin)))
                    || (result.balanceCalculatedAt !== null
                        && typeof result.balanceCalculatedAt !== "string")) {
                    console.error("Rank revocation returned an invalid result.");
                    throw new StoreError("The rank was removed, but its result could not be loaded.", 500);
                }
                return jsonResponse({ userId: body.userId, ...result });
            }

            if (body.action === "ownerRefreshBalance") {
                const { data: target, error: targetError } = await adminClient
                    .from("forum_profiles")
                    .select("user_id, chess_username, is_owner")
                    .eq("user_id", body.userId)
                    .maybeSingle();
                if (targetError) {
                    console.error("Could not load the account for balance calculation.", targetError.message);
                    throw new StoreError("The selected account could not be loaded.", 500);
                }
                if (!target) throw new StoreError("The selected account no longer exists.", 404);
                if (target.is_owner) {
                    return jsonResponse({
                        userId: body.userId,
                        balancePurpleCoin: await getOwnerWallet(adminClient, body.userId),
                        balanceCalculatedAt: null,
                    });
                }
                if (typeof target.chess_username !== "string" || !target.chess_username) {
                    throw new StoreError("This account has no linked Chess.com username.", 409);
                }

                const membership = await getMembership(target.chess_username);
                const games = await getGameSummary(membership.username, membership.joinedAt);
                const [spentPurpleCoin, balanceAdjustment] = await Promise.all([
                    getPurchaseSpend(adminClient, body.userId),
                    getBalanceAdjustment(adminClient, body.userId),
                ]);
                const balancePurpleCoin = Math.max(
                    0,
                    Math.round((
                        games.earnedPurpleCoin + balanceAdjustment - spentPurpleCoin
                    ) * 100) / 100,
                );
                const balanceCalculatedAt = await saveStoreBalanceCache(
                    adminClient,
                    body.userId,
                    balancePurpleCoin,
                    games.earnedPurpleCoin,
                );
                return jsonResponse({
                    userId: body.userId,
                    balancePurpleCoin,
                    balanceCalculatedAt,
                });
            }

            const operation = body.operation;
            if (typeof operation !== "string"
                || !["pay", "take", "setbalance", "balance"].includes(operation)) {
                throw new StoreError("Use /help to see available balance commands.", 400);
            }
            const { data: target, error: targetError } = await adminClient
                .from("forum_profiles")
                .select("user_id, username, chess_username, is_owner")
                .eq("user_id", body.userId)
                .maybeSingle();
            if (targetError) {
                console.error("Could not load the account for the balance command.", targetError.message);
                throw new StoreError("The selected account could not be loaded.", 500);
            }
            if (!target) throw new StoreError("The selected account no longer exists.", 404);
            if (target.is_owner) {
                throw new StoreError("The owner wallet cannot be changed with member balance commands.", 400);
            }

            const { data: balanceCache, error: balanceCacheError } = await adminClient
                .from("store_account_balance_cache")
                .select("balance_gold, earned_gold, calculated_at")
                .eq("user_id", target.user_id)
                .maybeSingle();
            if (balanceCacheError) {
                console.error("Could not load the selected account's balance snapshot.", balanceCacheError.message);
                throw new StoreError("The selected account's balance could not be loaded.", 500);
            }
            if (!balanceCache) {
                throw new StoreError("This balance has not been calculated yet. Use Calculate balance first.", 409);
            }

            if (operation === "balance") {
                const { error: logError } = await adminClient.rpc("log_store_balance_command", {
                    p_owner_id: authData.user.id,
                    p_target_user_id: target.user_id,
                    p_balance_gold: Number(balanceCache.balance_gold),
                });
                if (logError) {
                    console.error("Could not save the balance command history.", logError.message);
                    throw new StoreError("The balance was read, but its command history could not be saved.", 500);
                }
                return jsonResponse({
                    username: target.username,
                    chessUsername: target.chess_username,
                    balancePurpleCoin: Number(balanceCache.balance_gold),
                    balanceCalculatedAt: String(balanceCache.calculated_at),
                });
            }

            const amount = body.amount;
            if (typeof amount !== "number"
                || !Number.isInteger(amount)
                || amount < 0
                || amount > 2_147_483_647
                || (operation !== "setbalance" && amount === 0)) {
                throw new StoreError("Enter a whole-number amount within the supported balance range.", 400);
            }

            const { data: updatedBalance, error: adjustmentError } = await adminClient.rpc(
                "adjust_store_balance",
                {
                    p_owner_id: authData.user.id,
                    p_target_user_id: target.user_id,
                    p_operation: operation,
                    p_amount: amount,
                    p_earned_gold: Number(balanceCache.earned_gold),
                },
            );
            if (adjustmentError) {
                if (adjustmentError.code === "22023") {
                    throw new StoreError(adjustmentError.message, 409);
                }
                if (adjustmentError.code === "P0002") {
                    throw new StoreError("The target account was not found.", 404);
                }
                if (adjustmentError.code === "42501") {
                    throw new StoreError("Only the owner can adjust store balances.", 403);
                }
                console.error("Could not update a member's PurpleCoin balance.", adjustmentError.message);
                throw new StoreError("The balance could not be updated.", 500);
            }
            if (!Number.isInteger(Number(updatedBalance))) {
                console.error("The balance adjustment returned an invalid balance.");
                throw new StoreError("The balance was changed, but its updated value could not be loaded.", 500);
            }
            const { data: updatedCache, error: updatedCacheError } = await adminClient
                .from("store_account_balance_cache")
                .select("calculated_at")
                .eq("user_id", target.user_id)
                .single();
            if (updatedCacheError) {
                console.error("Could not reload the updated balance snapshot.", updatedCacheError.message);
                throw new StoreError("The balance changed, but its latest snapshot could not be loaded.", 500);
            }

            return jsonResponse({
                username: target.username,
                chessUsername: target.chess_username,
                balancePurpleCoin: Number(updatedBalance),
                balanceCalculatedAt: String(updatedCache.calculated_at),
            });
        }

        if (body.action === "refill" && !storeProfile.is_owner) {
            throw new StoreError("Only the owner can refill this wallet.", 403);
        }

        if (body.action === "promotion"
            || body.action === "savePromotion"
            || body.action === "deletePromotion") {
            if (!storeProfile.is_owner) {
                throw new StoreError("Only the owner can manage store promotions.", 403);
            }

            if (body.action === "promotion") {
                return jsonResponse({
                    promotion: await getStorePromotion(adminClient, true),
                    serverNow: new Date().toISOString(),
                });
            }

            if (body.action === "deletePromotion") {
                const { data: deleted, error: deleteError } = await adminClient.rpc(
                    "delete_store_promotion",
                    { p_user_id: authData.user.id },
                );
                if (deleteError) {
                    console.error("Could not delete store sale settings.", deleteError.message);
                    throw new StoreError("The sale could not be deleted.", 500);
                }
                if (deleted !== true) {
                    throw new StoreError("The store did not confirm sale deletion.", 500);
                }
                return jsonResponse({
                    promotion: null,
                    serverNow: new Date().toISOString(),
                });
            }

            const promotion = parsePromotionInput(body.promotion);
            const { data: savedPromotion, error: saveError } = await adminClient.rpc(
                "save_store_promotion",
                {
                    p_user_id: authData.user.id,
                    p_enabled: promotion.enabled,
                    p_title: promotion.title,
                    p_badge_text: promotion.badgeText,
                    p_description: promotion.description,
                    p_side_label: promotion.sideLabel,
                    p_icon: promotion.icon,
                    p_color: promotion.color,
                    p_discount_percent: promotion.discountPercent,
                    p_starts_at: promotion.startsAt,
                    p_ends_at: promotion.endsAt,
                },
            );
            if (saveError) {
                if (saveError.code === "22023") {
                    throw new StoreError("Check the sale settings and start/end times.", 400);
                }
                console.error("Could not save store sale settings.", saveError.message);
                throw new StoreError("The sale settings could not be saved.", 500);
            }
            return jsonResponse({
                promotion: parsePromotion(savedPromotion),
                serverNow: new Date().toISOString(),
            });
        }

        let games = EMPTY_GAME_SUMMARY;
        const peerExchangeAction = body.action === "peerTransfer"
            || body.action === "keyTransfer"
            || body.action === "giftRank"
            || body.action === "bankSavings"
            || body.action === "crateOpen";
        if (storeProfile.is_staff && (peerExchangeAction
            || body.action === "account"
            || body.action === "purchase")) {
            games.earnedPurpleCoin = await getStaffEarnedGold(
                adminClient,
                authData.user.id,
                storeProfile.chess_username,
            );
        } else if (!storeProfile.is_owner && storeProfile.chess_username) {
            const membership = await getMembership(storeProfile.chess_username);
            games = await getGameSummary(membership.username, membership.joinedAt);
        }

        if (body.action === "bankSavings") {
            if (body.direction !== "deposit" && body.direction !== "withdraw") {
                throw new StoreError("Choose whether to deposit or withdraw PurpleCoin.", 400);
            }
            if (typeof body.amount !== "number"
                || !Number.isInteger(body.amount)
                || body.amount < 1
                || body.amount > 1_000_000) {
                throw new StoreError("Enter a whole-number amount between 1 and 1,000,000 PurpleCoin.", 400);
            }
            const { data: result, error: moveError } = await adminClient.rpc(
                "move_store_bank_savings",
                {
                    p_user_id: authData.user.id,
                    p_direction: body.direction,
                    p_amount: body.amount,
                    p_earned_gold: games.earnedPurpleCoin,
                },
            );
            if (moveError) {
                if (moveError.code === "P0001") {
                    throw new StoreError(moveError.message, 409);
                }
                if (moveError.code === "P0002") {
                    throw new StoreError("Your bank account could not be found.", 404);
                }
                if (moveError.code === "22023") {
                    throw new StoreError(moveError.message, 409);
                }
                if (moveError.code === "42501") {
                    throw new StoreError("The savings transfer could not be authorized.", 403);
                }
                console.error("Could not move PurpleCoin to or from savings.", moveError.message);
                throw new StoreError("The savings transfer could not be completed.", 500);
            }
            if (!isRecord(result)
                || result.direction !== body.direction
                || Number(result.amount_gold) !== body.amount
                || !Number.isInteger(Number(result.balance_gold))
                || !Number.isInteger(Number(result.savings_balance_gold))
                || Number(result.savings_balance_gold) < 0) {
                throw new StoreError("The savings transfer returned an invalid receipt.", 500);
            }
            return jsonResponse({
                direction: result.direction,
                amountPurpleCoin: Number(result.amount_gold),
                balancePurpleCoin: Number(result.balance_gold),
                savingsBalancePurpleCoin: Number(result.savings_balance_gold),
            });
        }

        if (body.action === "crateOpen") {
            if (!isKeyType(body.keyType)) {
                throw new StoreError("Choose a valid chest and matching key.", 400);
            }
            const { data: result, error: crateError } = await adminClient.rpc(
                "open_store_crate",
                {
                    p_user_id: authData.user.id,
                    p_key_type: body.keyType,
                    p_earned_gold: games.earnedPurpleCoin,
                },
            );
            if (crateError) {
                if (crateError.code === "P0001") {
                    throw new StoreError("You do not have a key for this chest.", 409);
                }
                if (crateError.code === "P0002") {
                    throw new StoreError("Your account could not be found.", 404);
                }
                if (crateError.code === "22023") {
                    throw new StoreError(crateError.message, 409);
                }
                if (crateError.code === "42501") {
                    throw new StoreError("This chest could not be opened.", 403);
                }
                console.error("Could not open a Server chest.", crateError.message);
                throw new StoreError("The chest could not be opened.", 500);
            }
            if (!isRecord(result)
                || result.crate_type !== body.keyType
                || !["purplecoin", "rank", "loss", "key"].includes(String(result.reward_type))
                || !Number.isInteger(Number(result.key_count))
                || Number(result.key_count) < 0
                || !Number.isFinite(Number(result.loss_chance))
                || Number(result.loss_chance) < 0
                || Number(result.loss_chance) > 1
                || !Number.isInteger(Number(result.balance_purplecoin))
                || Number(result.balance_purplecoin) < 0
                || !Number.isInteger(Number(result.debt_purplecoin))
                || Number(result.debt_purplecoin) < 0
                || (result.reward_type === "purplecoin"
                    ? !Number.isInteger(Number(result.reward_purplecoin))
                        || Number(result.reward_purplecoin) < 1
                    : result.reward_type === "loss"
                        ? !Number.isInteger(Number(result.reward_purplecoin))
                            || Number(result.reward_purplecoin) < 0
                            || Number(result.reward_purplecoin) > 1000
                        : result.reward_type === "key"
                            ? !isKeyType(result.reward_key_type)
                                || !Number.isInteger(Number(result.reward_key_count))
                                || Number(result.reward_key_count) < 1
                                || Number(result.reward_key_count) > 2
                            : typeof result.reward_rank !== "string"
                            || !COMMUNITY_RANKS.has(result.reward_rank)
                            || typeof result.reward_duration !== "string"
                            || !["1 week", "2 weeks", "3 weeks", "1 month"].includes(result.reward_duration))) {
                console.error("The chest returned an invalid reward result.");
                throw new StoreError("The chest opened, but its reward could not be loaded.", 500);
            }
            return jsonResponse({
                crateType: result.crate_type,
                rewardType: result.reward_type,
                rewardPurpleCoin: result.reward_purplecoin === null
                    ? null
                    : Number(result.reward_purplecoin),
                rewardRank: result.reward_rank ?? null,
                rewardDuration: result.reward_duration ?? null,
                rewardKeyType: result.reward_key_type ?? null,
                rewardKeyCount: result.reward_key_count === null
                    ? null
                    : Number(result.reward_key_count),
                lossChance: Number(result.loss_chance),
                keyCount: Number(result.key_count),
                balancePurpleCoin: Number(result.balance_purplecoin),
                debtPurpleCoin: Number(result.debt_purplecoin),
                keyInventory: await getKeyInventory(adminClient, authData.user.id),
            });
        }

        if (body.action === "peerTransfer"
            || body.action === "keyTransfer"
            || body.action === "giftRank") {
            if (typeof body.recipientUsername !== "string") {
                throw new StoreError("Enter a valid PurpleChess username.", 400);
            }
            const recipient = await resolveExchangeRecipient(adminClient, body.recipientUsername.trim());
            if (recipient.userId === authData.user.id) {
                throw new StoreError("You cannot send a transfer or gift to yourself.", 409);
            }

            if (body.action === "keyTransfer") {
                if (!isKeyType(body.keyType)) {
                    throw new StoreError("Choose a valid Server Key type.", 400);
                }
                if (typeof body.keyAmount !== "number"
                    || !Number.isInteger(body.keyAmount)
                    || body.keyAmount < 1
                    || body.keyAmount > 1_000_000) {
                    throw new StoreError("Enter a whole-number key amount between 1 and 1,000,000.", 400);
                }
                const { data: result, error: transferError } = await adminClient.rpc(
                    "transfer_store_keys",
                    {
                        p_sender_id: authData.user.id,
                        p_recipient_id: recipient.userId,
                        p_key_type: body.keyType,
                        p_key_amount: body.keyAmount,
                    },
                );
                if (transferError) {
                    if (transferError.code === "P0002") {
                        throw new StoreError("The sender or recipient account no longer exists.", 404);
                    }
                    if (transferError.code === "P0001") {
                        throw new StoreError(`You do not have enough ${body.keyType} keys to send.`, 409);
                    }
                    if (transferError.code === "22023") {
                        throw new StoreError(transferError.message, 409);
                    }
                    if (transferError.code === "42501") {
                        throw new StoreError("This key transfer could not be authorized.", 403);
                    }
                    console.error("Could not complete the Server Key transfer.", transferError.message);
                    throw new StoreError("The key transfer could not be completed.", 500);
                }
                if (!isRecord(result)
                    || result.key_type !== body.keyType
                    || Number(result.key_amount) !== body.keyAmount
                    || !Number.isInteger(Number(result.sender_key_count))
                    || Number(result.sender_key_count) < 0) {
                    console.error("The Server Key transfer returned an invalid receipt.");
                    throw new StoreError("The key transfer completed, but its receipt could not be loaded.", 500);
                }
                return jsonResponse({
                    recipientUsername: recipient.username,
                    keyType: body.keyType,
                    keyAmount: body.keyAmount,
                    keyInventory: await getKeyInventory(adminClient, authData.user.id),
                });
            }

            if (body.action === "peerTransfer") {
                if (typeof body.amount !== "number"
                    || !Number.isInteger(body.amount)
                    || body.amount < 1
                    || body.amount > 1_000_000) {
                    throw new StoreError("Enter a whole-number amount between 1 and 1,000,000 PurpleCoin.", 400);
                }
                const recipientEarnedGold = await getProfileEarnedGold(adminClient, recipient);
                const { data: result, error: transferError } = await adminClient.rpc(
                    "transfer_store_balance",
                    {
                        p_sender_id: authData.user.id,
                        p_recipient_id: recipient.userId,
                        p_amount: body.amount,
                        p_sender_earned_gold: games.earnedPurpleCoin,
                        p_recipient_earned_gold: recipientEarnedGold,
                    },
                );
                if (transferError) {
                    if (transferError.code === "P0002") {
                        throw new StoreError("The sender or recipient account no longer exists.", 404);
                    }
                    if (transferError.code === "P0001") {
                        throw new StoreError("You do not have enough PurpleCoin for this transfer.", 409);
                    }
                    if (transferError.code === "22023") {
                        throw new StoreError(transferError.message, 409);
                    }
                    if (transferError.code === "42501") {
                        throw new StoreError("This transfer could not be authorized.", 403);
                    }
                    console.error("Could not complete the PurpleCoin transfer.", transferError.message);
                    throw new StoreError("The transfer could not be completed.", 500);
                }
                if (!isRecord(result)
                    || typeof result.transaction_id !== "string"
                    || !Number.isInteger(Number(result.sender_balance_gold))
                    || Number(result.sender_balance_gold) < 0
                    || Number(result.amount_gold) !== body.amount) {
                    console.error("The PurpleCoin transfer returned an invalid receipt.");
                    throw new StoreError("The transfer completed, but its receipt could not be loaded.", 500);
                }
                return jsonResponse({
                    transactionId: result.transaction_id,
                    recipientUsername: recipient.username,
                    amountPurpleCoin: Number(result.amount_gold),
                    balancePurpleCoin: Number(result.sender_balance_gold),
                });
            }

            if (typeof body.itemName !== "string" || !RANK_PURCHASE_ITEMS.has(body.itemName)) {
                throw new StoreError("Choose a valid Community Rank and duration to gift.", 400);
            }
            if (recipient.isOwner || recipient.isStaff || !recipient.chessUsername) {
                throw new StoreError("Rank gifts can only be sent to regular members.", 409);
            }
            await getMembership(recipient.chessUsername);
            if (typeof body.expectedPricePurpleCoin !== "number"
                || !Number.isInteger(body.expectedPricePurpleCoin)
                || body.expectedPricePurpleCoin < 1) {
                throw new StoreError("Refresh the current rank gift price and try again.", 400);
            }
            const { data: result, error: giftError } = await adminClient.rpc(
                "gift_store_rank",
                {
                    p_sender_id: authData.user.id,
                    p_recipient_id: recipient.userId,
                    p_item_name: body.itemName,
                    p_sender_earned_gold: games.earnedPurpleCoin,
                    p_expected_price: body.expectedPricePurpleCoin,
                },
            );
            if (giftError) {
                if (giftError.code === "P0002") {
                    throw new StoreError("The sender or recipient account no longer exists.", 404);
                }
                if (giftError.code === "P0001") {
                    throw new StoreError("You do not have enough PurpleCoin for this rank gift.", 409);
                }
                if (giftError.code === "22023") {
                    throw new StoreError(giftError.message, 409);
                }
                if (giftError.code === "42501") {
                    throw new StoreError("This rank gift could not be authorized.", 403);
                }
                console.error("Could not complete the rank gift.", giftError.message);
                throw new StoreError("The rank gift could not be completed.", 500);
            }
            if (!isRecord(result)
                || typeof result.transaction_id !== "string"
                || typeof result.purchase_id !== "string"
                || typeof result.item_name !== "string"
                || result.item_name !== body.itemName
                || !Number.isInteger(Number(result.sender_balance_gold))
                || Number(result.sender_balance_gold) < 0
                || !Number.isInteger(Number(result.amount_gold))
                || Number(result.amount_gold) < 1) {
                console.error("The rank gift returned an invalid receipt.");
                throw new StoreError("The rank gift completed, but its receipt could not be loaded.", 500);
            }
            return jsonResponse({
                transactionId: result.transaction_id,
                recipientUsername: recipient.username,
                amountPurpleCoin: Number(result.amount_gold),
                balancePurpleCoin: Number(result.sender_balance_gold),
                itemName: result.item_name,
            });
        }

        if (body.action === "refill") {
            const { data: refilledBalance, error: refillError } = await adminClient.rpc(
                "refill_store_owner_wallet",
                { p_user_id: authData.user.id },
            );
            if (refillError) {
                console.error("Could not refill the owner store wallet.", refillError.message);
                throw new StoreError("The owner wallet could not be refilled.", 500);
            }
            if (Number(refilledBalance) !== OWNER_WALLET_INITIAL_BALANCE) {
                throw new StoreError("The owner wallet returned an invalid refill balance.", 500);
            }

            return jsonResponse(await getAccountSnapshot(
                adminClient,
                authData.user.id,
                storeProfile,
                games,
            ));
        }

        if (body.action === "purchase") {
            if (!Array.isArray(body.itemNames)
                || body.itemNames.length < 1
                || body.itemNames.length > 50
                || !body.itemNames.every((item) => typeof item === "string"
                    && (RANK_PURCHASE_ITEMS.has(item) || KEY_PURCHASE_ITEMS.has(item)))) {
                throw new StoreError("Choose available Community Ranks or Server Keys.", 400);
            }
            if ((storeProfile.is_owner || storeProfile.is_staff)
                && body.itemNames.some((item) => typeof item === "string" && RANK_PURCHASE_ITEMS.has(item))) {
                throw new StoreError("Staff and owner accounts cannot purchase Community Ranks.", 403);
            }

            const previousPurchases = await getPurchases(adminClient, authData.user.id);
            const { data: purchaseResult, error: purchaseError } = await adminClient.rpc("purchase_store_items", {
                p_user_id: authData.user.id,
                p_item_names: body.itemNames,
                p_earned_gold: games.earnedPurpleCoin,
            });
            if (purchaseError) {
                if (purchaseError.message.includes("Not enough Gold")) {
                    throw new StoreError("You do not have enough PurpleCoin for this purchase.", 409);
                }
                if (purchaseError.code === "42501") {
                    throw new StoreError("Staff and owner accounts cannot purchase Community Ranks.", 403);
                }
                if (purchaseError.code === "22023") {
                    throw new StoreError("One or more items are no longer available.", 400);
                }
                console.error("Store purchase transaction failed.", purchaseError.message);
                throw new StoreError("The purchase could not be saved. Please try again.", 500);
            }

            if (!isRecord(purchaseResult)
                || !Number.isFinite(Number(purchaseResult.spent_gold))
                || !Number.isFinite(Number(purchaseResult.balance_gold))
                || !Array.isArray(purchaseResult.purchases)) {
                console.error("Store purchase transaction returned an invalid result.");
                throw new StoreError("The purchase was saved, but its updated balance could not be loaded.", 500);
            }

            const purchaseRows = purchaseResult.purchases;
            if (!purchaseRows.every(isStorePurchaseRow)) {
                console.error("Store purchase transaction returned invalid purchase records.");
                throw new StoreError("The purchase was saved, but its updated balance could not be loaded.", 500);
            }

            const newPurchases: Purchase[] = purchaseRows.map((purchase) => ({
                id: purchase.id,
                item_name: purchase.item_name,
                price_PurpleCoin: Number(purchase.price_gold),
                catalog_price_PurpleCoin: purchase.catalog_price_gold === null
                    ? null
                    : Number(purchase.catalog_price_gold),
                discount_percent: purchase.discount_percent === null
                    ? null
                    : Number(purchase.discount_percent),
                purchased_at: purchase.purchased_at,
                expires_at: purchase.expires_at,
                granted_by: null,
                gifted: false,
            }));
            return jsonResponse({
                username: storeProfile.username,
                chessUsername: storeProfile.chess_username,
                isOwner: storeProfile.is_owner,
                isStaff: storeProfile.is_staff,
                ...games,
                spentPurpleCoin: Number(purchaseResult.spent_gold),
                balancePurpleCoin: Number(purchaseResult.balance_gold),
                purchases: [...newPurchases.reverse(), ...previousPurchases],
            });
        }

        const account = await getAccountSnapshot(
            adminClient,
            authData.user.id,
            storeProfile,
            games,
        );
        return jsonResponse(account);
    } catch (error) {
        if (error instanceof StoreError) {
            return jsonResponse({ error: error.message }, error.status);
        }
        console.error("Unexpected store service error.", error);
        return jsonResponse({ error: "The store could not complete your request. Please try again." }, 500);
    }
});
