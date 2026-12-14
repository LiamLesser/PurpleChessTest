const CHESS_API_URL = "https://api.chess.com/pub";
const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,25}$/;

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

export async function verifyPurpleChessMembership(input) {
    if (typeof input !== "string") {
        throw new Error("Enter a valid Chess.com username.");
    }
    const requestedUsername = input.trim();
    if (!USERNAME_PATTERN.test(requestedUsername)) {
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
            entry
            && typeof entry.username === "string"
            && entry.username.toLowerCase() === requestedUsername.toLowerCase(),
        );
    if (!member) {
        throw new Error("That Chess.com username is not a current member of PurpleChess.");
    }

    const profile = await fetchChessApiJson(
        `${CHESS_API_URL}/player/${encodeURIComponent(member.username)}`,
        "Chess.com profile lookup",
    );
    if (!profile
        || typeof profile.username !== "string"
        || profile.username.toLowerCase() !== member.username.toLowerCase()) {
        throw new Error("Chess.com returned a profile that did not match the club member.");
    }

    return {
        username: profile.username,
        avatarUrl: typeof profile.avatar === "string" ? safeChessAvatarUrl(profile.avatar) : null,
    };
}
