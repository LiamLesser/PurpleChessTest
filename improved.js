document.addEventListener("DOMContentLoaded", () => {
  const memberGrid = document.getElementById("improvedMembers");
  if (!memberGrid) return;

  const status = document.getElementById("improvedStatus");
  const apiBase = "https://api.chess.com/pub";
  const ratingModes = [
    { label: "Bullet", stat: "chess_bullet", timeClass: "bullet", rules: "chess" },
    { label: "Blitz", stat: "chess_blitz", timeClass: "blitz", rules: "chess" },
    { label: "Rapid", stat: "chess_rapid", timeClass: "rapid", rules: "chess" },
    { label: "Daily", stat: "chess_daily", timeClass: "daily", rules: "chess" },
    { label: "Chess960 Daily", stat: "chess960_daily", timeClass: "daily", rules: "chess960" }
  ];
  let loadPromise;

  function monthParts(date) {
    return {
      year: date.getUTCFullYear(),
      month: String(date.getUTCMonth() + 1).padStart(2, "0")
    };
  }

  function monthArchiveUrl(username, date) {
    const { year, month } = monthParts(date);
    return `${apiBase}/player/${encodeURIComponent(username)}/games/${year}/${month}`;
  }

  function setStatus(message) {
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  function showMessage(message, isError = false) {
    memberGrid.replaceChildren();
    const notice = document.createElement("p");
    notice.className = "improved-status";
    notice.textContent = message;
    memberGrid.append(notice);

    if (isError) {
      const retry = document.createElement("button");
      retry.className = "faq-discord-btn";
      retry.type = "button";
      retry.textContent = "Try again";
      retry.addEventListener("click", loadLeaderboard, { once: true });
      memberGrid.append(retry);
    }
  }

  async function fetchJson(url) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let response;
      try {
        response = await fetch(url, { cache: "no-cache", signal: controller.signal });
      } catch (error) {
        if (attempt === 3) {
          throw new Error(error.name === "AbortError" ? "Chess.com API request timed out" : error.message);
        }
        await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
        continue;
      } finally {
        clearTimeout(timeout);
      }

      if (response.ok) return response.json();
      if ((response.status === 429 || response.status >= 500) && attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
        continue;
      }
      throw new Error(`Chess.com API returned HTTP ${response.status}`);
    }
    throw new Error("Chess.com API request failed after retries");
  }

  function latestRatedRatings(archive, username) {
    const normalizedUsername = username.toLowerCase();
    const latestByMode = new Map();
    for (const game of archive.games ?? []) {
      if (game.rated !== true) continue;
      const mode = ratingModes.find(item =>
        item.timeClass === game.time_class && item.rules === (game.rules || "chess"));
      if (!mode) continue;
      const player = [game.white, game.black].find(
        side => side?.username?.toLowerCase() === normalizedUsername
      );
      const rating = Number(player?.rating);
      const endTime = Number(game.end_time);
      if (!Number.isFinite(rating) || !Number.isFinite(endTime)) continue;
      const latest = latestByMode.get(mode.stat);
      if (!latest || endTime > latest.endTime) latestByMode.set(mode.stat, { rating, endTime });
    }
    return Object.fromEntries([...latestByMode].map(([mode, record]) => [mode, record.rating]));
  }

  function renderLeaderboard(entries, periodLabel) {
    memberGrid.replaceChildren();
    if (!entries.length) {
      showMessage(`No positive rapid-rating gains were found for ${periodLabel}. Members need rated rapid games in both that month and the preceding month.`);
      return;
    }

    for (const [index, member] of entries.slice(0, 3).entries()) {
      const card = document.createElement("a");
      card.className = "media-creator-card media-creator-card-link improved-member-card";
      card.href = `https://www.chess.com/member/${encodeURIComponent(member.username)}`;
      card.target = "_blank";
      card.rel = "noopener";
      card.setAttribute("aria-label", `${member.username}, gained ${member.gain} rapid rating points`);

      const rank = document.createElement("span");
      rank.className = "improved-rank";
      rank.textContent = `#${index + 1}`;

      const header = document.createElement("div");
      header.className = "improved-member-header";
      const details = document.createElement("div");
      details.className = "media-creator-info improved-member-summary";

      const name = document.createElement("h3");
      name.textContent = member.username;
      const gain = document.createElement("span");
      gain.className = "improved-gain";
      gain.textContent = `+${member.gain.toLocaleString("en-US")} rapid points`;

      details.append(name, gain);
      header.append(rank, details);

      const meta = document.createElement("div");
      meta.className = "improved-member-meta";
      const metaValues = [
        ["Games last month", member.gamesPlayed.toLocaleString("en-US")],
        ["Chess.com league", member.league || "No league"]
      ];
      for (const [labelText, valueText] of metaValues) {
        const item = document.createElement("div");
        item.className = "improved-meta-item";
        const label = document.createElement("span");
        label.className = "improved-meta-label";
        label.textContent = labelText;
        const value = document.createElement("strong");
        value.className = "improved-meta-value";
        value.textContent = valueText;
        item.append(label, value);
        meta.append(item);
      }

      const ratings = document.createElement("div");
      ratings.className = "improved-mode-stats";
      ratings.setAttribute("aria-label", "Ratings by game mode");
      const modeHeader = document.createElement("div");
      modeHeader.className = "improved-mode-header";
      for (const labelText of ["Mode", "Rating", "Change"]) {
        const label = document.createElement("span");
        label.textContent = labelText;
        modeHeader.append(label);
      }
      ratings.append(modeHeader);
      for (const mode of ratingModes) {
        const row = document.createElement("div");
        row.className = "improved-mode-stat";
        const label = document.createElement("span");
        label.className = "improved-mode-label";
        label.textContent = mode.label;
        const value = document.createElement("span");
        value.className = "improved-mode-rating";
        const rawRating = member.stats?.[mode.stat]?.last?.rating;
        const numericRating = Number(rawRating);
        value.textContent = rawRating == null || !Number.isFinite(numericRating)
          ? "—"
          : numericRating.toLocaleString("en-US");

        const change = document.createElement("span");
        change.className = "improved-mode-change";
        const previousRating = member.previousRatings[mode.stat];
        const periodRating = member.periodRatings[mode.stat];
        if (previousRating == null || periodRating == null) {
          change.textContent = "—";
          change.dataset.direction = "unknown";
        } else {
          const difference = periodRating - previousRating;
          change.textContent = `${difference > 0 ? "+" : ""}${difference.toLocaleString("en-US")}`;
          change.dataset.direction = difference > 0 ? "up" : difference < 0 ? "down" : "flat";
        }
        row.append(label, value, change);
        ratings.append(row);
      }

      card.append(header, meta, ratings);
      if (member.statsError || member.profileError) {
        const error = document.createElement("p");
        error.className = "improved-ratings-error";
        error.textContent = "Some Chess.com member details could not be loaded.";
        card.append(error);
      }
      memberGrid.append(card);
    }
  }

  async function loadLeaderboard() {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      memberGrid.replaceChildren();
      showMessage("Loading the latest completed month's PurpleChess rapid-rating gains…");
      setStatus("Connecting to Chess.com…");

      try {
        const roster = await fetchJson(`${apiBase}/club/purplechess/members`);
        const usernames = new Map();
        for (const member of [...(roster.weekly ?? []), ...(roster.monthly ?? [])]) {
          if (typeof member.username === "string" && member.username.trim()) {
            usernames.set(member.username.toLowerCase(), member.username);
          }
        }
        const activeMembers = [...usernames.values()];
        if (!activeMembers.length) {
          throw new Error("Chess.com returned no weekly or monthly PurpleChess club members");
        }

        const now = new Date();
        const improvementMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
        const baselineMonth = new Date(Date.UTC(improvementMonth.getUTCFullYear(), improvementMonth.getUTCMonth() - 1, 1));
        const periodLabel = improvementMonth.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
        const results = [];
        let completed = 0;
        let failures = 0;
        let next = 0;

        setStatus(`Checking ${periodLabel} rapid ratings for ${activeMembers.length.toLocaleString("en-US")} active members…`);
        const workers = Array.from({ length: Math.min(2, activeMembers.length) }, async () => {
          while (next < activeMembers.length) {
            const username = activeMembers[next++];
            try {
              const baselineArchive = await fetchJson(monthArchiveUrl(username, baselineMonth));
              const baselineRatings = latestRatedRatings(baselineArchive, username);
              const improvementArchive = await fetchJson(monthArchiveUrl(username, improvementMonth));
              const periodRatings = latestRatedRatings(improvementArchive, username);
              const baselineRapid = baselineRatings.chess_rapid;
              const periodRapid = periodRatings.chess_rapid;
              if (baselineRapid != null && periodRapid != null && periodRapid > baselineRapid) {
                results.push({
                  username,
                  rating: periodRapid,
                  gain: periodRapid - baselineRapid,
                  previousRatings: baselineRatings,
                  periodRatings,
                  gamesPlayed: Array.isArray(improvementArchive.games) ? improvementArchive.games.length : 0
                });
              }
            } catch (error) {
              failures++;
              console.warn(`Could not calculate rapid improvement for ${username}:`, error);
            } finally {
              completed++;
              setStatus(`Checking rapid ratings (${completed}/${activeMembers.length})…`);
            }
          }
        });
        await Promise.all(workers);

        results.sort((a, b) => b.gain - a.gain || b.rating - a.rating || a.username.localeCompare(b.username));
        const leaders = results.slice(0, 3);
        for (const member of leaders) {
          try {
            setStatus(`Loading game-mode ratings for ${member.username}…`);
            member.stats = await fetchJson(`${apiBase}/player/${encodeURIComponent(member.username)}/stats`);
          } catch (error) {
            failures++;
            member.statsError = error.message;
            console.warn(`Could not load game-mode ratings for ${member.username}:`, error);
          }
          try {
            const profile = await fetchJson(`${apiBase}/player/${encodeURIComponent(member.username)}`);
            const league = profile.league;
            member.league = typeof league === "string" && league.trim()
              ? league.replace(/[_-]+/g, " ").replace(/\b\w/g, character => character.toUpperCase())
              : "";
          } catch (error) {
            failures++;
            member.profileError = error.message;
            console.warn(`Could not load Chess.com league for ${member.username}:`, error);
          }
        }
        renderLeaderboard(leaders, periodLabel);
        setStatus("");
      } catch (error) {
        console.error("Could not load the PurpleChess improved leaderboard:", error);
        setStatus("Chess.com club data could not be loaded.");
        showMessage(`Unable to load the PurpleChess leaderboard: ${error.message}`, true);
      } finally {
        loadPromise = null;
      }
    })();
    return loadPromise;
  }

  loadLeaderboard();
});
