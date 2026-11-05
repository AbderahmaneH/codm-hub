/**
 * Everything admins can edit in Dashboard → Site content. Each field's `default` is what the site
 * shows until an admin changes it, so removing a saved value goes back to this text.
 */
import { CLAN_FOCUS, LFG_MODES, RANKS, REGIONS } from "./constants";
import { DEFAULT_SLOT_NAMES } from "./builds";

export type ContentField =
  | { key: string; label: string; type: "text" | "textarea"; default: string; max?: number; hint?: string }
  | { key: string; label: string; type: "list"; default: string[]; max?: number; hint?: string };

export interface ContentGroup { id: string; title: string; description?: string; fields: ContentField[] }

const page = (id: string, name: string, eyebrow: string, title: string, intro: string): ContentGroup => ({
  id: `page.${id}`, title: `${name} page`,
  fields: [
    { key: `page.${id}.eyebrow`, label: "Small label above the title", type: "text", default: eyebrow, max: 40 },
    { key: `page.${id}.title`, label: "Title", type: "text", default: title, max: 60 },
    { key: `page.${id}.intro`, label: "Intro text", type: "textarea", default: intro, max: 400 },
  ],
});

export const CONTENT_GROUPS: ContentGroup[] = [
  {
    id: "home", title: "Home page", description: "The hero and the feature cards under it. The community name and tagline are in Site settings.",
    fields: [
      { key: "home.eyebrow", label: "Label above the big title", type: "text", default: "Call of Duty: Mobile community", max: 60 },
      { key: "home.cta_join", label: "Main button (logged out)", type: "text", default: "Join the squad", max: 30 },
      { key: "home.cta_roll", label: "Second button", type: "text", default: "Roll a loadout", max: 30 },
      { key: "home.feature1.title", label: "Card 1 title (Loadouts)", type: "text", default: "Gunsmith builds", max: 40 },
      { key: "home.feature1.text", label: "Card 1 text", type: "textarea", default: "Real screenshots of members' Gunsmith screens, ranked by upvotes.", max: 160 },
      { key: "home.feature2.title", label: "Card 2 title (Generator)", type: "text", default: "Loadout generator", max: 40 },
      { key: "home.feature2.text", label: "Card 2 text", type: "textarea", default: "Generate a random build with a shareable code, or roll a tested in-game code.", max: 160 },
      { key: "home.feature3.title", label: "Card 3 title (Posts)", type: "text", default: "Community posts", max: 40 },
      { key: "home.feature3.text", label: "Card 3 text", type: "textarea", default: "Questions, guides and meta arguments. Reply and upvote.", max: 160 },
      { key: "home.feature4.title", label: "Card 4 title (Clans)", type: "text", default: "Clans & LFG", max: 40 },
      { key: "home.feature4.text", label: "Card 4 text", type: "textarea", default: "Find a clan or teammates for ranked tonight.", max: 160 },
      { key: "home.feature5.title", label: "Card 5 title (Tournaments)", type: "text", default: "Tournaments", max: 40 },
      { key: "home.feature5.text", label: "Card 5 text", type: "textarea", default: "Sign up your team for community events.", max: 160 },
      { key: "home.top_title", label: "Top loadouts heading", type: "text", default: "Top loadouts", max: 40 },
    ],
  },
  page("loadouts", "Loadouts", "Gunsmith", "Community loadouts", "Every build is a screenshot of a member's real Gunsmith screen, so the attachments are always exact. Upvote what works for you."),
  page("generator", "Generator", "Random loadout", "Loadout generator", "Generate a random build with a shareable code, or roll a real in-game code that members shared and staff tested."),
  page("posts", "Posts", "Comms channel", "Community posts", "Ask questions, share guides, argue about the meta. Upvote the posts worth reading."),
  page("tier-list", "Tier list", "Meta report", "Weapon tier list", "Our community's ranking of the current meta. Staff update it after each balance patch."),
  page("clans", "Clans", "Recruitment", "Clan directory", "Clans looking for members. Filter by region, then reach out to the contact listed."),
  page("lfg", "LFG", "Looking for group", "Find teammates", "Posts disappear after 24 hours. Say what you need, when you play and how to reach you."),
  page("clips", "Clips", "Highlights", "Clips", "Upload a clip of up to 30 seconds or link a YouTube or TikTok video. The most upvoted clip of the last 7 days becomes Clip of the Week."),
  page("tournaments", "Tournaments", "Compete", "Tournaments", "Community tournaments and scrim nights. Register your team before sign-ups close."),
  page("polls", "Polls", "Have your say", "Polls", "One vote per person. You can change your vote while a poll is open."),
  page("players", "Players", "Roster", "Players", "Everyone in the community, sorted by rank."),
  page("team", "Team", "Command staff", "The team", "The people running the site. Follow them, catch their tournament streams on TikTok, or reach out to collab."),
  {
    id: "team", title: "Team page: creator box",
    fields: [
      { key: "team.cta_title", label: "Box title", type: "text", default: "Content creator?", max: 40 },
      { key: "team.cta_text", label: "Box text", type: "textarea", default: "We host community tournaments live on TikTok. Get in touch to co-host an event or bring your viewers.", max: 240 },
    ],
  },
  {
    id: "lists", title: "Dropdown lists", description: "One item per line. Changing an item doesn't change what people already saved.",
    fields: [
      { key: "lists.ranks", label: "Ranks (lowest first)", type: "list", default: RANKS, max: 30 },
      { key: "lists.regions", label: "Regions", type: "list", default: REGIONS, max: 30 },
      { key: "lists.lfg_modes", label: "LFG modes", type: "list", default: LFG_MODES, max: 30 },
      { key: "lists.clan_focus", label: "Clan focus", type: "list", default: CLAN_FOCUS, max: 30 },
    ],
  },
  {
    id: "generator", title: "Generator",
    fields: [
      { key: "generator.slot_names", label: "Gunsmith slot names, in code order (slot 1 to 9)", type: "list", default: DEFAULT_SLOT_NAMES, max: 20,
        hint: "Must be exactly 9 lines. Slot 1 is the first pair in a code (1A), slot 9 the last." },
    ],
  },
  {
    id: "footer", title: "Footer",
    fields: [
      { key: "footer.disclaimer", label: "Disclaimer", type: "textarea", default: "Fan-made community site. Not affiliated with or endorsed by Activision or TiMi Studio Group. Call of Duty is a trademark of Activision Publishing, Inc.", max: 400 },
    ],
  },
];

export const CONTENT_FIELDS = new Map(CONTENT_GROUPS.flatMap((g) => g.fields).map((f) => [f.key, f]));

export type ContentMap = Record<string, unknown>;

/** Saved value if it's valid for the field, else the default. */
export function readText(map: ContentMap, key: string): string {
  const f = CONTENT_FIELDS.get(key);
  const v = map[key];
  if (typeof v === "string" && v.trim()) return v;
  return f && f.type !== "list" ? f.default : "";
}

export function readList(map: ContentMap, key: string): string[] {
  const f = CONTENT_FIELDS.get(key);
  const v = map[key];
  if (Array.isArray(v) && v.length && v.every((x) => typeof x === "string")) return v as string[];
  return f && f.type === "list" ? f.default : [];
}
