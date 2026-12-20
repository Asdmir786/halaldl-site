import type { GuideArticle } from "@/lib/guides/types";

const hubCta = { label: "Paste a link", href: "/fetch", eventCta: "open_web_fetch" as const };
const youtubeCta = { label: "Open the YouTube downloader", href: "/fetch/youtube", eventCta: "open_web_fetch" as const };
const instagramCta = { label: "Open the Instagram downloader", href: "/fetch/instagram", eventCta: "open_web_fetch" as const };
const tiktokCta = { label: "Open the TikTok downloader", href: "/fetch/tiktok", eventCta: "open_web_fetch" as const };
const facebookCta = { label: "Open the Facebook downloader", href: "/fetch/facebook", eventCta: "open_web_fetch" as const };
const otherCta = { label: "Paste a link", href: "/fetch", eventCta: "open_web_fetch" as const };

export const webFetchArticle: GuideArticle = {
  slug: "web-fetch",
  faqs: [
    { question: "Do I install anything?", answer: "No. /fetch runs in the browser. The Windows app is a separate download for people who want the file saved on their own PC." },
    { question: "How many links can I paste?", answer: "15 confirmed saves a day with no account, one at a time. A Google sign-in raises that to 45 a day and up to three links at a time." },
  ],
  blocks: [
    { type: "paragraph", text: "Paste one public link into /fetch, then choose a video quality or original audio format. Some sources may have temporary issues; try again later if a download fails. Completed files expire after six hours." },
    { type: "heading", level: 2, id: "steps", text: "Three steps" },
    { type: "list", ordered: true, items: ["Copy a public video or post link.", "Paste it, confirm you can save it, and pass the check.", "Pick the resolution. The highest one is already selected. Then save the file."] },
    { type: "heading", level: 2, id: "which-link", text: "Which links work" },
    { type: "paragraph", text: "You can try public links from YouTube, Instagram, TikTok, Facebook, X, Reddit, Vimeo, Dailymotion and SoundCloud. Results depend on the source and may vary. Playlists, channels, profiles and Stories are not supported. Public Instagram carousels download as a ZIP." },
    { type: "cta", cta: hubCta },
  ],
};

export const youtubeFetchArticle: GuideArticle = {
  slug: "save-public-youtube-video",
  faqs: [
    { question: "Can I paste a playlist?", answer: "No. Paste the watch link, the Shorts link, or the youtu.be link for one video. A playlist or channel URL is refused." },
    { question: "Can I try YouTube in the web tool?", answer: "Yes, but YouTube often blocks cloud downloads with a bot check. If that happens, use the Windows app for a local save—it usually handles YouTube better." },
  ],
  blocks: [
    { type: "paragraph", text: "Paste one public YouTube video link into /fetch. Cloud YouTube often hits a source bot check, so the request may not finish. If it fails, use the Windows app for a local save. Only save media you have permission to download." },
    { type: "heading", level: 2, id: "copy", text: "Copy the single video" },
    { type: "list", items: ["On a normal video, the link contains watch?v=.", "On a Short, the link contains /shorts/.", "A youtu.be link is also one video.", "If the link is /playlist or a channel page, it will be refused."] },
    { type: "heading", level: 2, id: "save", text: "Save it" },
    { type: "paragraph", text: "Paste the public link into the YouTube downloader, confirm that you have the right to save it, and choose a quality. Prefer the Windows app when cloud YouTube fails a bot check." },
    { type: "cta", cta: youtubeCta },
  ],
};

export const instagramFetchArticle: GuideArticle = {
  slug: "save-public-instagram-post",
  faqs: [
    { question: "Does a carousel count as one link?", answer: "Yes. Paste the public post once. Public carousel items are packed into one ZIP download." },
    { question: "What about a story?", answer: "Only supported public links are available. Stories, private posts, and login-protected media are not supported." },
  ],
  blocks: [
    { type: "paragraph", text: "Try one public Instagram Reel, video post, or carousel in /fetch. Carousels download as a ZIP. Private posts and Stories are not supported by the web tool." },
    { type: "heading", level: 2, id: "copy", text: "Copy the post, not the profile" },
    { type: "list", items: ["Open the post or Reel.", "Use Share, then Copy link.", "The link should contain /p/ or /reel/.", "A profile URL, a highlight tray, or a /stories/ link is not this job."] },
    { type: "heading", level: 2, id: "carousel", text: "Carousels" },
    { type: "paragraph", text: "Paste the public post link. When Instagram returns several public items, /fetch prepares one ZIP with all of them within the daily item limit." },
    { type: "cta", cta: instagramCta },
  ],
};

export const tiktokFetchArticle: GuideArticle = {
  slug: "save-public-tiktok",
  faqs: [
    { question: "Can I paste a profile?", answer: "No. Paste one video link. A profile or a sound page is refused." },
    { question: "Can I try TikTok in the web tool?", answer: "Yes. Paste one public video link into /fetch. Some sources may have temporary issues, so try again later if the download fails." },
  ],
  blocks: [
    { type: "paragraph", text: "Copy one public TikTok video link and try it in /fetch. Some links may have download issues. Only save media you have permission to download." },
    { type: "heading", level: 2, id: "copy", text: "Copy one video" },
    { type: "list", ordered: true, items: ["Open the public video.", "Tap Share, then Copy link.", "Paste the link into the TikTok downloader.", "Choose a quality and prepare the file."] },
    { type: "heading", level: 2, id: "phone", text: "On a phone" },
    { type: "paragraph", text: "Open /fetch in your phone browser and paste the public video link. If the source has issues, keep the link and try again later." },
    { type: "cta", cta: tiktokCta },
  ],
};

export const facebookFetchArticle: GuideArticle = {
  slug: "save-public-facebook-video",
  faqs: [
    { question: "Which Facebook link?", answer: "One public video or fb.watch link. Private posts and groups that require membership are not supported." },
  ],
  blocks: [
    { type: "paragraph", text: "Try one public Facebook video in /fetch. Some links may have download or verification issues. Only save media you have permission to download." },
    { type: "list", ordered: true, items: ["Open the single public video.", "Copy its video link.", "Paste it into the Facebook downloader and choose a quality."] },
    { type: "cta", cta: facebookCta },
  ],
};

export const otherFetchArticle: GuideArticle = {
  slug: "save-public-x-reddit-vimeo",
  faqs: [
    { question: "Which sources can I try?", answer: "You can try public links from X, Reddit, Vimeo, Dailymotion and SoundCloud. Some sources may have temporary issues. Check Supported links and limits on /fetch for accepted link types." },
  ],
  blocks: [
    { type: "paragraph", text: "Paste one public video or original audio link into /fetch. You can try X, Reddit, Vimeo, Dailymotion and SoundCloud. Some sources may have temporary issues; try again later if a request fails." },
    { type: "heading", level: 2, id: "examples", text: "What to copy" },
    { type: "list", items: ["X: one post permalink.", "Reddit: one post, including a v.redd.it link.", "Vimeo: one video, not a showcase.", "Dailymotion: one video or a dai.ly link.", "SoundCloud: one track."] },
    { type: "cta", cta: otherCta },
  ],
};
