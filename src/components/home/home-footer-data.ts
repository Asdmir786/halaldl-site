import { SITE_LINKS } from "@/lib/site";

export type FooterLink = {
  label: string;
  href: string;
  external?: boolean;
};

export type FooterLinkGroup = {
  label: string;
  links: FooterLink[];
};

export const HOME_FOOTER_GROUPS: FooterLinkGroup[] = [
  {
    label: "Product",
    links: [
      { label: "Windows app", href: "/download" },
      { label: "Full vs Lite", href: "/compare/full-vs-lite" },
      { label: "Release notes", href: "/changelog" },
    ],
  },
  {
    label: "Online downloader",
    links: [
      { label: "All sites", href: "/fetch" },
      { label: "YouTube", href: "/fetch/youtube" },
      { label: "TikTok", href: "/fetch/tiktok" },
      { label: "Instagram", href: "/fetch/instagram" },
      { label: "Facebook", href: "/fetch/facebook" },
      { label: "X", href: "/fetch/x" },
      { label: "Reddit", href: "/fetch/reddit" },
      { label: "Vimeo", href: "/fetch/vimeo" },
      { label: "Dailymotion", href: "/fetch/dailymotion" },
      { label: "SoundCloud", href: "/fetch/soundcloud" },
    ],
  },
  {
    label: "Learn",
    links: [
      { label: "Windows install", href: "/install/windows" },
      { label: "Verify SHA256", href: "/trust/verify-checksum" },
      { label: "Guides", href: "/guides" },
    ],
  },
  {
    label: "Project",
    links: [
      { label: "GitHub", href: SITE_LINKS.repoUrl, external: true },
      { label: "Issues", href: SITE_LINKS.issuesUrl, external: true },
      { label: "Support", href: SITE_LINKS.supportUrl, external: true },
    ],
  },
  {
    label: "Legal",
    links: [
      { label: "Terms", href: "/legal/terms" },
      { label: "Privacy", href: "/legal/privacy" },
      { label: "Acceptable use", href: "/legal/acceptable-use" },
      { label: "Copyright", href: "/legal/copyright" },
    ],
  },
];
