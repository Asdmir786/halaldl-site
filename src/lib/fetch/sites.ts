import type { FetchPlatform } from "./url";

export type SiteSlug = FetchPlatform;

export type FetchFaq = {
  question: string;
  answer: string;
};

export type FetchOutput = {
  content: string;
  file: string;
  detail: string;
};

export type FetchSite = {
  slug: SiteSlug;
  name: string;
  title: string;
  description: string;
  h1: string;
  lede: string;
  placeholder: string;
  linkPatterns: string[];
  howTo: { title: string; body: string }[];
  outputs: FetchOutput[];
  faqs: FetchFaq[];
  note?: string;
  guideSlug: string;
};

export const FETCH_HUB_TITLE = "Online video downloader — HalalDL";
export const FETCH_HUB_DESCRIPTION =
  "Paste a public YouTube, TikTok, Instagram, or other supported link, choose a quality, and save the file in your browser. No install required.";
export const FETCH_HUB_H1 = "Online video downloader";
export const FETCH_HUB_LEDE =
  "Paste one public link, choose a quality, and save the file in your browser. No install, and no account required for the guest limit.";

export const FETCH_HUB_STEPS = [
  {
    title: "Copy one public link",
    body: "A single video or audio page. A playlist, channel, or profile link is refused.",
  },
  {
    title: "Paste it here",
    body: "Confirm you can save it, pass the check, and wait for the available files.",
  },
  {
    title: "Choose the file and download",
    body: "The finished file stays available for six hours, then it is removed.",
  },
];

export const FETCH_HUB_OUTPUTS: FetchOutput[] = [
  {
    content: "Video",
    file: "MP4, WEBM, MKV",
    detail: "Picture and sound in one file, in each quality that fits the current limit.",
  },
  {
    content: "Audio",
    file: "M4A, OPUS, MP3",
    detail: "The original audio track when the source has one.",
  },
  {
    content: "Video only",
    file: "MP4, WEBM",
    detail: "Picture without sound, when the source lists a silent video stream.",
  },
];

export const FETCH_HUB_FAQS: FetchFaq[] = [
  {
    question: "Do I install anything?",
    answer:
      "No. This page runs in the browser. The Windows app is a separate download for people who want the file saved on their own PC.",
  },
  {
    question: "How many links can I paste?",
    answer:
      "Guests can confirm 15 saves a day, one at a time, up to 1080p, 10 minutes, and 200 MB. A Google sign-in raises that to 45 a day, up to three links at a time, up to 4K, 30 minutes, and 800 MB.",
  },
  {
    question: "Which links work?",
    answer:
      "Public links from YouTube, Instagram, TikTok, Facebook, X, Reddit, Vimeo, Dailymotion, and SoundCloud. Playlists, channels, profiles, and Stories are refused. Public Instagram carousels download as a ZIP.",
  },
  {
    question: "Where is the file saved?",
    answer:
      "Your browser downloads it to the folder it uses for other files, usually Downloads. The prepared file stays on this page for six hours.",
  },
  {
    question: "Why did a source refuse the download?",
    answer:
      "Some hosts ask for extra verification or block the request. Try again later, or use the Windows app for the same public link.",
  },
  {
    question: "Can I paste a playlist?",
    answer: "No. Paste one public video or audio page. Playlists, channels, and profile pages are refused here.",
  },
];

export const FETCH_LIMIT_ROWS = [
  ["Daily saves", "15", "45"],
  ["Links at once", "1", "3"],
  ["Quality", "1080p", "4K"],
  ["Length", "10 minutes", "30 minutes"],
  ["File size", "200 MB", "800 MB"],
  ["File kept", "6 hours", "6 hours"],
] as const;

export const FETCH_SITES: FetchSite[] = [
  {
    slug: "youtube",
    name: "YouTube",
    title: "YouTube video downloader — HalalDL",
    description:
      "Paste a public YouTube watch, Shorts, or youtu.be link, choose a quality, and save the file in your browser. Playlists and channels are refused.",
    h1: "YouTube video downloader",
    lede: "Paste one public YouTube video link. Shorts and youtu.be links work. Playlists and channel pages do not.",
    placeholder: "Paste a public YouTube link",
    linkPatterns: [
      "A normal video uses youtube.com/watch?v=…",
      "A Short uses youtube.com/shorts/…",
      "A youtu.be/… link is also one video",
      "A /playlist or channel URL is refused",
    ],
    howTo: [
      { title: "Copy the watch link", body: "Open the single public video. Copy the address, the Share link, or the youtu.be short link." },
      { title: "Paste it on this page", body: "Confirm you can save it, then wait while the available qualities are listed." },
      { title: "Pick a quality and download", body: "Choose an MP4 with sound, audio on its own, or a silent video file. Save it before it expires in six hours." },
    ],
    outputs: [
      { content: "Videos", file: "MP4, WEBM, MKV", detail: "Picture and sound in each quality that fits the guest or signed-in limit, usually up to 1080p as a guest." },
      { content: "Shorts", file: "MP4", detail: "The vertical clip from a /shorts/ link, with sound when YouTube provides it." },
      { content: "Audio", file: "M4A, OPUS", detail: "The original audio track when YouTube lists one." },
    ],
    faqs: [
      {
        question: "Can I paste a YouTube playlist?",
        answer: "No. Paste the watch link, the Shorts link, or the youtu.be link for one video. A playlist or channel URL is refused.",
      },
      {
        question: "Do Shorts work?",
        answer: "Yes. A public youtube.com/shorts/ link is treated as one video.",
      },
      {
        question: "Why did YouTube ask for verification?",
        answer:
          "YouTube often blocks cloud downloads with a bot check. Try again later, or use the Windows app for a local save on the same public link.",
      },
      {
        question: "What quality can I save?",
        answer: "Guests can save up to 1080p within the size and length limits. A signed-in session can request up to 4K when YouTube offers it and the file still fits.",
      },
    ],
    note: "YouTube may refuse some public videos or ask for verification. That is a source check, not a missing button on this page.",
    guideSlug: "save-public-youtube-video",
  },
  {
    slug: "tiktok",
    name: "TikTok",
    title: "TikTok video downloader — HalalDL",
    description:
      "Paste one public TikTok video link, choose a quality, and save the file in your browser. Profile and sound pages are refused.",
    h1: "TikTok video downloader",
    lede: "Paste one public TikTok video. Profile pages, sounds, and collections are refused.",
    placeholder: "Paste a public TikTok link",
    linkPatterns: [
      "A public video looks like tiktok.com/@name/video/…",
      "A short vm.tiktok.com or vt.tiktok.com share link also works",
      "A profile page or a sound page is refused",
    ],
    howTo: [
      { title: "Copy one video", body: "Open the public video. Use Share, then Copy link." },
      { title: "Paste it here", body: "Confirm you can save it. The page lists the files TikTok makes available for that video." },
      { title: "Save the file", body: "Choose a quality and download it. Prepared files expire after six hours." },
    ],
    outputs: [
      { content: "Videos", file: "MP4", detail: "The public clip with its sound, in the qualities that fit the current limit." },
      { content: "Audio", file: "M4A, MP3", detail: "The sound track on its own when TikTok lists one." },
    ],
    faqs: [
      {
        question: "Can I paste a TikTok profile?",
        answer: "No. Paste one video link. A profile or a sound page is refused.",
      },
      {
        question: "Do short share links work?",
        answer: "Yes. A public vm.tiktok.com, vt.tiktok.com, or /t/ share link for one video is accepted.",
      },
      {
        question: "Can I try TikTok on a phone?",
        answer: "Yes. Open this page in your phone browser, paste the public video link, and save the file to the device Downloads folder.",
      },
      {
        question: "What if the download fails?",
        answer: "Some TikTok links have temporary issues. Keep the link and try again later, or use the Windows app.",
      },
    ],
    guideSlug: "save-public-tiktok",
  },
  {
    slug: "instagram",
    name: "Instagram",
    title: "Instagram video downloader — HalalDL",
    description:
      "Paste a public Instagram Reel, video post, or carousel, then save it in your browser. Carousels download as a ZIP. Stories and private posts are not supported.",
    h1: "Instagram video downloader",
    lede: "Paste one public Instagram Reel, video post, or carousel. Carousels come as a ZIP. Stories, highlights, and private posts are refused.",
    placeholder: "Paste a public Instagram link",
    linkPatterns: [
      "A post uses instagram.com/p/…",
      "A Reel uses instagram.com/reel/…",
      "Copy the link from Share on the post itself",
      "A profile, /stories/, or highlight tray is refused",
    ],
    howTo: [
      { title: "Open the Reel or post", body: "Use Share, then Copy link. The address should contain /p/ or /reel/." },
      { title: "Paste the public link", body: "Confirm you can save it. Public carousels are supported and download as one ZIP." },
      { title: "Choose the file", body: "Pick the prepared file (or ZIP) and download. Files last six hours." },
    ],
    outputs: [
      { content: "Reels and video posts", file: "MP4", detail: "One public video with its sound when the source allows it." },
      { content: "Photo posts and carousels", file: "JPG / ZIP", detail: "A single image, or a ZIP of every public carousel item." },
      { content: "Audio", file: "M4A", detail: "Original audio from a video post when you choose audio-only." },
    ],
    faqs: [
      {
        question: "Does a carousel count as one link?",
        answer: "Yes. Paste the public post link once. The tool prepares every public item into one ZIP download.",
      },
      {
        question: "What about a story?",
        answer: "Stories, private posts, and login-protected media are not supported.",
      },
      {
        question: "Can I paste a profile?",
        answer: "No. Copy the Reel or post link. A profile URL is refused.",
      },
      {
        question: "Why did Instagram refuse the file?",
        answer: "Some public posts still fail a source check. Try again later, or use the Windows app.",
      },
    ],
    guideSlug: "save-public-instagram-post",
  },
  {
    slug: "facebook",
    name: "Facebook",
    title: "Facebook video downloader — HalalDL",
    description:
      "Paste one public Facebook video or fb.watch link, choose a quality, and save the file in your browser. Private posts and membership groups are not supported.",
    h1: "Facebook video downloader",
    lede: "Paste one public Facebook video or fb.watch link. Private posts and membership groups are refused.",
    placeholder: "Paste a public Facebook link",
    linkPatterns: [
      "A public video page, including /videos/… or /reel/…",
      "A facebook.com/watch/?v=… link",
      "An fb.watch/… short link",
      "A private post or a group that requires membership is refused",
    ],
    howTo: [
      { title: "Open the public video", body: "Copy the video link, not the page, group, or profile around it." },
      { title: "Paste it here", body: "Confirm you can save it. Only public videos are accepted." },
      { title: "Download the file", body: "Choose a quality. Save it before the six-hour expiry." },
    ],
    outputs: [
      { content: "Public videos", file: "MP4", detail: "Picture and sound in the qualities Facebook lists for that public video." },
      { content: "Reels", file: "MP4", detail: "A public /reel/ link is treated as one video." },
    ],
    faqs: [
      {
        question: "Which Facebook link works?",
        answer: "One public video or fb.watch link. Private posts and groups that require membership are not supported.",
      },
      {
        question: "Do Facebook Reels work?",
        answer: "A public /reel/ video link can be tried. Photo posts are refused.",
      },
      {
        question: "Why did the source refuse this video?",
        answer: "Facebook often limits which public videos a third-party tool can read. Try again later or use the Windows app.",
      },
    ],
    guideSlug: "save-public-facebook-video",
  },
  {
    slug: "x",
    name: "X",
    title: "X video downloader — HalalDL",
    description:
      "Paste one public X post permalink that contains a video, choose a quality, and save the file in your browser. Profile pages are refused.",
    h1: "X video downloader",
    lede: "Paste one public post permalink that contains a video. Profile pages and search URLs are refused.",
    placeholder: "Paste a public X post link",
    linkPatterns: [
      "A post permalink looks like x.com/name/status/…",
      "A twitter.com/name/status/… link is the same job",
      "A profile or search page is refused",
    ],
    howTo: [
      { title: "Copy the post permalink", body: "Open the public post that contains the video and copy its address." },
      { title: "Paste the status link", body: "Confirm you can save it. Only a single public post is accepted." },
      { title: "Save the video", body: "Choose a quality and download the file within six hours." },
    ],
    outputs: [
      { content: "Post videos", file: "MP4", detail: "The video attached to one public post, in the qualities that fit the limit." },
    ],
    faqs: [
      {
        question: "Can I paste a profile?",
        answer: "No. Paste one public post permalink that contains the video.",
      },
      {
        question: "Do twitter.com links still work?",
        answer: "Yes. A public twitter.com/name/status/… link is treated the same as x.com.",
      },
      {
        question: "What if the post has several videos?",
        answer: "This page saves one public file. If the post is treated as a collection, it is refused.",
      },
    ],
    guideSlug: "save-public-x-reddit-vimeo",
  },
  {
    slug: "reddit",
    name: "Reddit",
    title: "Reddit video downloader — HalalDL",
    description:
      "Paste one public Reddit post or v.redd.it link, choose a quality, and save the file in your browser. Subreddit and user pages are refused.",
    h1: "Reddit video downloader",
    lede: "Paste one public Reddit post, including a v.redd.it link. Subreddit and profile pages are refused.",
    placeholder: "Paste a public Reddit link",
    linkPatterns: [
      "A comments link: reddit.com/r/…/comments/…",
      "A short redd.it/… or v.redd.it/… link",
      "A subreddit home or user profile is refused",
    ],
    howTo: [
      { title: "Open the post", body: "Copy the comments link or the v.redd.it address for that one video." },
      { title: "Paste it here", body: "Confirm you can save it. Gallery and image posts are refused." },
      { title: "Download the video", body: "Choose a quality. The prepared file expires after six hours." },
    ],
    outputs: [
      { content: "Hosted videos", file: "MP4", detail: "A public v.redd.it clip with sound when Reddit provides it." },
    ],
    faqs: [
      {
        question: "Does a v.redd.it link work?",
        answer: "Yes. A public v.redd.it or redd.it link for one video is accepted.",
      },
      {
        question: "Can I paste a subreddit?",
        answer: "No. Paste one post. A subreddit home, wiki, or user page is refused.",
      },
      {
        question: "What about image galleries?",
        answer: "Photo posts and galleries are not supported. Use a single public video post.",
      },
    ],
    guideSlug: "save-public-x-reddit-vimeo",
  },
  {
    slug: "vimeo",
    name: "Vimeo",
    title: "Vimeo video downloader — HalalDL",
    description:
      "Paste one public Vimeo video link, choose a quality, and save the file in your browser. Showcases and private videos are refused.",
    h1: "Vimeo video downloader",
    lede: "Paste one public Vimeo video. Showcases, folders, and password-protected videos are refused.",
    placeholder: "Paste a public Vimeo link",
    linkPatterns: [
      "A public video looks like vimeo.com/123456789",
      "A review-hash link vimeo.com/123456789/abcdef is still one video",
      "A showcase, folder, or user page is refused",
    ],
    howTo: [
      { title: "Copy the video address", body: "Open the public Vimeo video and copy the numeric video link." },
      { title: "Paste it on this page", body: "Confirm you can save it. Password-protected videos are refused." },
      { title: "Choose a quality", body: "Vimeo often lists several MP4 sizes. Download before the file expires." },
    ],
    outputs: [
      { content: "Public videos", file: "MP4", detail: "Picture and sound in the progressive qualities Vimeo lists for that video." },
    ],
    faqs: [
      {
        question: "Can I paste a showcase?",
        answer: "No. Paste one public video, not a showcase, folder, or user page.",
      },
      {
        question: "Do private Vimeo videos work?",
        answer: "No. Password-protected and unlisted videos that require a login are not supported.",
      },
      {
        question: "Why was this public video blocked?",
        answer: "Some Vimeo owners disable downloads at the source. Try again later or use the Windows app.",
      },
    ],
    guideSlug: "save-public-x-reddit-vimeo",
  },
  {
    slug: "dailymotion",
    name: "Dailymotion",
    title: "Dailymotion video downloader — HalalDL",
    description:
      "Paste one public Dailymotion or dai.ly video link, choose a quality, and save the file in your browser. Channel pages are refused.",
    h1: "Dailymotion video downloader",
    lede: "Paste one public Dailymotion video or a dai.ly short link. Channel pages are refused.",
    placeholder: "Paste a public Dailymotion link",
    linkPatterns: [
      "A video uses dailymotion.com/video/…",
      "A dai.ly/… short link is the same video",
      "A channel or playlist page is refused",
    ],
    howTo: [
      { title: "Copy the video link", body: "Open the public video and copy the /video/ address or the dai.ly short link." },
      { title: "Paste it here", body: "Confirm you can save it and wait for the listed qualities." },
      { title: "Download the file", body: "Choose a quality. The prepared file is removed after six hours." },
    ],
    outputs: [
      { content: "Public videos", file: "MP4", detail: "Picture and sound in the qualities Dailymotion lists for that public video." },
    ],
    faqs: [
      {
        question: "Does dai.ly work?",
        answer: "Yes. A public dai.ly short link is treated as one Dailymotion video.",
      },
      {
        question: "Can I paste a channel?",
        answer: "No. Paste one /video/ link. Channel and playlist pages are refused.",
      },
      {
        question: "What if the request fails?",
        answer: "Some Dailymotion videos are region-limited or temporarily blocked. Try again later or use the Windows app.",
      },
    ],
    guideSlug: "save-public-x-reddit-vimeo",
  },
  {
    slug: "soundcloud",
    name: "SoundCloud",
    title: "SoundCloud audio downloader — HalalDL",
    description:
      "Paste one public SoundCloud track, choose the original audio format, and save the file in your browser. Sets and profile pages are refused.",
    h1: "SoundCloud audio downloader",
    lede: "Paste one public SoundCloud track. Sets, playlists, and profile pages are refused.",
    placeholder: "Paste a public SoundCloud track",
    linkPatterns: [
      "A track looks like soundcloud.com/artist/track-name",
      "A set or playlist uses /sets/ and is refused",
      "An artist profile with no track slug is refused",
    ],
    howTo: [
      { title: "Copy the track link", body: "Open the public track and copy its address, not the artist profile or a set." },
      { title: "Paste it here", body: "Confirm you can save it. Only a single public track is accepted." },
      { title: "Save the audio", body: "Choose the original audio format and download it before it expires." },
    ],
    outputs: [
      { content: "Tracks", file: "M4A, MP3, OPUS", detail: "The original audio in the format SoundCloud stores for that public track." },
    ],
    faqs: [
      {
        question: "Can I paste a playlist?",
        answer: "No. SoundCloud sets and playlists are refused. Paste one track.",
      },
      {
        question: "Do artist pages work?",
        answer: "No. The link must include the artist and the track slug.",
      },
      {
        question: "Is video available?",
        answer: "SoundCloud is audio. This page lists the original audio formats for the track.",
      },
    ],
    guideSlug: "save-public-x-reddit-vimeo",
  },
];

export const FETCH_SITE_BY_SLUG: Record<SiteSlug, FetchSite> = Object.fromEntries(
  FETCH_SITES.map((site) => [site.slug, site]),
) as Record<SiteSlug, FetchSite>;

export function isSiteSlug(value: string): value is SiteSlug {
  return value in FETCH_SITE_BY_SLUG;
}

export const SITE_DISPLAY_NAMES: Record<string, string> = Object.fromEntries(
  FETCH_SITES.map((site) => [site.slug, site.name]),
);
