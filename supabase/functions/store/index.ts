import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CHESS_API_URL = "https://api.chess.com/pub";
const CLUB_ID = "purplechess";
const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,25}$/;
const OWNER_WALLET_MAX = 5_000_000;
const COMMUNITY_RANKS = new Set(["VIP Rank", "MVP Rank", "Titan Rank", "Legend Rank"]);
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
    purchased_at: string;
};
type StorePurchaseRow = {
    id: string;
    item_name: string;
    price_gold: number;
    purchased_at: string;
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

function isStorePurchaseRow(value: unknown): value is StorePurchaseRow {
    return isRecord(value)
        && typeof value.id === "string"
        && typeof value.item_name === "string"
        && Number.isFinite(Number(value.price_gold))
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

async function getMembership(chessUsername: string) {
    if (!USERNAME_PATTERN.test(chessUsername)) {
        throw new StoreError("Your profile does not have a valid Chess.com username.", 409);
    }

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

    const member = memberGroups
        .flat()
        .find((entry): entry is { username: string; joined: unknown } =>
            isClubMember(entry)
            && entry.username.toLowerCase() === chessUsername.toLowerCase(),
        );
    if (!member) {
        throw new StoreError("Your linked Chess.com account is not a current PurpleChess member.", 403);
    }

    const joinedAt = Number(member.joined);
    if (!Number.isFinite(joinedAt) || joinedAt <= 0) {
        throw new StoreError("Chess.com did not provide a valid club join date.", 502);
    }

    return { username: member.username, joinedAt };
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
    const { data, error } = await adminClient
        .from("store_purchases")
        .select("id, item_name, price_gold, purchased_at")
        .eq("user_id", userId)
        .order("purchased_at", { ascending: false });

    if (error) {
        console.error("Could not load store purchase history.", error.message);
        throw new StoreError("Your purchase history could not be loaded.", 500);
    }

    return (data ?? []).map((row) => ({
        id: String(row.id),
        item_name: String(row.item_name),
        price_PurpleCoin: Number(row.price_gold),
        purchased_at: String(row.purchased_at),
    }));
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
    if (!Number.isInteger(balance) || balance < 0 || balance > OWNER_WALLET_MAX) {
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

async function getRecentBuyer(adminClient: ReturnType<typeof createClient>) {
    const { data: purchase, error: purchaseError } = await adminClient
        .from("store_purchases")
        .select("user_id, item_name, purchased_at")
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
    const purchases = await getPurchases(adminClient, userId);
    const spentPurpleCoin = purchases.reduce((total, purchase) => total + purchase.price_PurpleCoin, 0);
    const balancePurpleCoin = profile.is_owner
        ? await getOwnerWallet(adminClient, userId)
        : Math.max(0, Math.round((games.earnedPurpleCoin - spentPurpleCoin) * 100) / 100);

    return {
        username: profile.username,
        chessUsername: profile.chess_username,
        isOwner: profile.is_owner,
        ...games,
        spentPurpleCoin: Math.round(spentPurpleCoin),
        balancePurpleCoin,
        purchases,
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
                && body.action !== "promotion"
                && body.action !== "savePromotion"
                && body.action !== "deletePromotion")) {
            throw new StoreError("The store request is invalid.", 400);
        }

        const adminClient = createClient(supabaseUrl, serviceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
        });
        if (body.action === "sale") {
            return jsonResponse({
                sale: await getStorePromotion(adminClient, false),
                serverNow: new Date().toISOString(),
            });
        }
        if (body.action === "recentBuyer") {
            return jsonResponse(await getRecentBuyer(adminClient));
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
            .select("username, chess_username, is_owner")
            .eq("user_id", authData.user.id)
            .maybeSingle();

        if (profileError) {
            console.error("Could not load the signed-in store profile.", profileError.message);
            throw new StoreError("Your account profile could not be loaded.", 500);
        }
        if (!profile
            || typeof profile.username !== "string"
            || typeof profile.is_owner !== "boolean") {
            throw new StoreError("No linked account profile was found.", 409);
        }
        if (!profile.is_owner
            && (typeof profile.chess_username !== "string" || !profile.chess_username)) {
            throw new StoreError("Link a verified Chess.com username to your account before using the store.", 409);
        }

        const storeProfile: StoreProfile = {
            username: profile.username,
            chess_username: typeof profile.chess_username === "string" ? profile.chess_username : "",
            is_owner: profile.is_owner,
        };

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
        if (!storeProfile.is_owner) {
            const membership = await getMembership(storeProfile.chess_username);
            games = await getGameSummary(membership.username, membership.joinedAt);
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
            if (Number(refilledBalance) !== OWNER_WALLET_MAX) {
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
                || !body.itemNames.every((item) => typeof item === "string" && COMMUNITY_RANKS.has(item))) {
                throw new StoreError("Choose one or more available Community Ranks.", 400);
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
                purchased_at: purchase.purchased_at,
            }));
            return jsonResponse({
                username: storeProfile.username,
                chessUsername: storeProfile.chess_username,
                isOwner: storeProfile.is_owner,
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
