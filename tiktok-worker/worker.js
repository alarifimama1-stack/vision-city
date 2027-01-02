import { TikTokLiveConnection, RouteConfig } from "tiktok-live-connector";

const SUPABASE_URL = process.env.SUPABASE_URL;
const CRON_SECRET = process.env.CRON_SECRET;
const USERNAMES = (process.env.TIKTOK_USERNAMES || "rl_w.85,abu09658")
  .split(",").map(x => x.trim().replace(/^@/, "")).filter(Boolean);

if (!SUPABASE_URL || !CRON_SECRET) {
  throw new Error("Missing SUPABASE_URL or CRON_SECRET environment variable");
}

async function sendUpdate(username, data) {
  const response = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/tiktok-sync`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "authorization": `Bearer ${CRON_SECRET}`
    },
    body: JSON.stringify({ username, ...data })
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase update failed (${response.status}): ${body}`);
}

async function checkAccount(username) {
  const connection = new TikTokLiveConnection(username);
  try {
    const isLive = await connection.fetchIsLive();
    if (!isLive) {
      await sendUpdate(username, {
        live_status: "offline",
        viewer_count: 0,
        stream_title: "",
        live_url: `https://www.tiktok.com/@${username}/live`
      });
      console.log(`@${username}: offline`);
      return;
    }

    let room = {};
    try {
      room = await RouteConfig.fetchRoomInfoFromHtml({
        webClient: connection.webClient,
        uniqueId: username
      });
    } catch (error) {
      console.warn(`Room details unavailable for @${username}:`, error.message);
    }

    const candidates = [room?.liveRoom, room?.data?.liveRoom, room?.data, room?.roomInfo, room].filter(Boolean);
    const findValue = keys => {
      for (const obj of candidates) {
        for (const key of keys) {
          if (obj[key] !== undefined && obj[key] !== null) return obj[key];
        }
      }
      return null;
    };
    const viewersRaw = findValue(["user_count", "userCount", "viewerCount", "viewer_count", "total_user"]);
    const titleRaw = findValue(["title", "roomTitle", "streamTitle"]);
    const viewers = Number(viewersRaw);

    await sendUpdate(username, {
      live_status: "live",
      viewer_count: Number.isFinite(viewers) ? viewers : null,
      stream_title: typeof titleRaw === "string" ? titleRaw : "",
      live_url: `https://www.tiktok.com/@${username}/live`
    });
    console.log(`@${username}: live; viewers=${Number.isFinite(viewers) ? viewers : "unknown"}`);
  } catch (error) {
    console.error(`Failed to check @${username}:`, error);
    await sendUpdate(username, {
      live_status: "unknown",
      viewer_count: null,
      stream_title: "",
      live_url: `https://www.tiktok.com/@${username}/live`
    }).catch(e => console.error("Could not report unknown status:", e.message));
  } finally {
    try { await connection.disconnect(); } catch {}
  }
}

for (const username of USERNAMES) {
  await checkAccount(username);
}
