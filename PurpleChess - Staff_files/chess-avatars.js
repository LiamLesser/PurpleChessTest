void (async () => {
  const avatarsByUsername = new Map();
  const staffCards = document.querySelectorAll(
    ".staff-section:not(.staff-section-applications) .staff-card"
  );

  for (const card of staffCards) {
    const image = card.querySelector(".staff-avatar img");
    const username = card.querySelector(".staff-name")?.textContent.trim();

    if (!image || !username) continue;
    image.alt = username;
    if (image.dataset.staticAvatar === "true") continue;

    const images = avatarsByUsername.get(username) ?? [];
    images.push(image);
    avatarsByUsername.set(username, images);
  }

  for (const [username, images] of avatarsByUsername) {
    try {
      const response = await fetch(
        `https://api.chess.com/pub/player/${encodeURIComponent(username)}`,
        { cache: "no-cache" }
      );

      if (!response.ok) {
        console.warn(`Chess.com profile lookup for ${username} returned HTTP ${response.status}.`);
        continue;
      }

      const profile = await response.json();
      if (typeof profile.avatar !== "string" || !profile.avatar) {
        console.warn(`Chess.com profile for ${username} did not include an avatar.`);
        continue;
      }

      for (const image of images) {
        image.addEventListener("error", () => {
          image.src = "./user-image.007dad08.svg";
        }, { once: true });
        image.src = profile.avatar;
      }
    } catch (error) {
      console.warn(`Could not load Chess.com profile photo for ${username}.`, error);
    }
  }
})();
