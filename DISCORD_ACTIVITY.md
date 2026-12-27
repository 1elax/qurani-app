# Discord Activity — بِيُسر

Uses the existing recitations room, reciter library, verse viewer, player, queue, settings and sleep timer. Each participant controls their own listening. This does not transmit audio into the voice channel, and does not synchronize playback between participants. No OAuth token is needed for this personal listening mode; the SDK confirms the iframe handshake. The ordinary browser preview is available at /activity.

## Configure the Discord Developer Portal
1. Create/select the same application used by the Discord bot. Set its public application ID in the deployed web build as NEXT_PUBLIC_DISCORD_ACTIVITY_CLIENT_ID (never use the token or client secret here).
2. Enable Activities for the app. Set the HTTPS URL mappings (replace example.com with the public Biyusr site):
   - /activity-media/timings → api.mp3quran.net
   - /activity-media → cdn.mp3quran.net
   - / → example.com (last, so specific mappings take precedence)
   For the temporary testing gateway, only the root mapping is necessary: it exposes only the known recitations at /activity-media/audio/ and /activity-media/timings/v4/ (no arbitrary upstream targets). Production must provide an equivalently restricted route or map these paths. Discord launches / with frame_id, instance_id and platform; the web app redirects that request to /activity while preserving the query.
3. Permit the Discord iframe in any hosting-level frame-ancestors CSP setting, following Discord's official documentation. Do not send a conflicting X-Frame-Options header.
4. Test the default Launch entry point in an authorized voice channel through Discord desktop/web, then mobile. Verify audio plays after a user click, seeking works, the current verse loads, and switching reader does not exit the Activity.
5. The existing Quran audio and timing data come from MP3Quran (https://www.mp3quran.net/), preserving the website's existing source. No audio files are stored or re-hosted by this project.
   
Official documentation: https://docs.discord.com/developers/activities/how-activities-work and https://docs.discord.com/developers/activities/development-guides/networking

Local preview: npm run dev then http://localhost:3000/activity. Discord handshake is not simulated in the standalone preview. Real embedded launch needs a configured public HTTPS deployment and the Developer Portal configuration above.