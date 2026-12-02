import "server-only";
import { prisma } from "./db";

export const DEFAULT_NAME = "Fresh & Fold Laundry";

export const SITE_DESCRIPTION =
  "Fresh & Fold is a neighbourhood laundry offering wash & fold, wash & iron, steam ironing, dry cleaning and specialist cleaning, with walk-in drop-off or home pickup and delivery.";

/** Absolute base URL of the deployed site. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export type PublicInfo = {
  name: string;
  phone: string;
  email: string;
  address: string;
  services: string[];
};

/** Business details for public pages. Falls back to defaults if the database is unreachable. */
export async function getPublicInfo(): Promise<PublicInfo> {
  try {
    const [s, services] = await Promise.all([
      prisma.setting.findUnique({ where: { id: 1 } }),
      prisma.service.findMany({ where: { active: true }, select: { name: true }, orderBy: { name: "asc" } }),
    ]);
    return {
      name: s?.businessName || DEFAULT_NAME,
      phone: s?.phone ?? "",
      email: s?.email ?? "",
      address: s?.address ?? "",
      services: services.map((x) => x.name),
    };
  } catch {
    return { name: DEFAULT_NAME, phone: "", email: "", address: "", services: [] };
  }
}

/** schema.org LocalBusiness (DryCleaningOrLaundry) description of the business. */
export function businessJsonLd(info: PublicInfo) {
  const url = siteUrl();
  const contact: Record<string, string> = { "@type": "ContactPoint", contactType: "customer service" };
  if (info.phone) contact.telephone = info.phone;
  if (info.email) contact.email = info.email;
  return {
    "@context": "https://schema.org",
    "@type": "DryCleaningOrLaundry",
    "@id": `${url}/#business`,
    name: info.name,
    url,
    description: SITE_DESCRIPTION,
    logo: `${url}/logo-square.webp`,
    image: `${url}/logo-wide-sm.jpg`,
    ...(info.phone ? { telephone: info.phone } : {}),
    ...(info.email ? { email: info.email } : {}),
    ...(info.address ? { address: { "@type": "PostalAddress", streetAddress: info.address } } : {}),
    contactPoint: contact,
    knowsAbout: ["laundry", "dry cleaning", "ironing", "wash and fold", "laundry pickup and delivery"],
    ...(info.services.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Laundry services",
            itemListElement: info.services.map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
          },
        }
      : {}),
  };
}

function contactLines(info: PublicInfo): string[] {
  return [
    info.phone && `- Phone: ${info.phone}`,
    info.email && `- Email: ${info.email}`,
    info.address && `- Address: ${info.address}`,
  ].filter(Boolean) as string[];
}

/** Markdown version of the homepage, served for Accept: text/markdown. */
export function homeMarkdown(info: PublicInfo): string {
  const url = siteUrl();
  const contact = contactLines(info);
  return [
    `# ${info.name}`,
    "",
    SITE_DESCRIPTION,
    "",
    "## Services",
    "",
    ...(info.services.length ? info.services.map((s) => `- ${s}`) : ["- Wash & fold, wash & iron, steam ironing, dry cleaning and stain removal"]),
    "",
    "## How it works",
    "",
    "- **Drop off** at the shop, or **book a home pickup**.",
    "- We wash, dry-clean or iron your clothes and keep you updated as the order moves from received to ready.",
    "- **Collect** from the shop, or have it **delivered** to your door.",
    "",
    "## Contact",
    "",
    ...(contact.length ? contact : [`- See ${url}/contact`]),
    "",
    "## Pages",
    "",
    `- [About](${url}/about)`,
    `- [Contact](${url}/contact)`,
    `- [Privacy](${url}/privacy)`,
    `- [Staff sign-in](${url}/login) (business portal, staff only)`,
    "",
  ].join("\n");
}

export function llmsTxt(info: PublicInfo): string {
  const url = siteUrl();
  const contact = contactLines(info);
  return [
    `# ${info.name}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## When to use this",
    "",
    `- Someone wants clothes, bedding, curtains or shoes washed, ironed or dry-cleaned by ${info.name}.`,
    "- Someone asks how to book a home pickup or delivery, what services are offered, or how to contact the shop.",
    "- To place or check an order, a customer should phone or email the shop; there is no public ordering API.",
    "",
    "## When not to use this",
    "",
    `- The rest of ${url} is a private business portal for staff (orders, customers, payments). It requires a staff login and has no public API; do not try to sign in or scrape it.`,
    "",
    "## Contact",
    "",
    ...(contact.length ? contact : [`- ${url}/contact`]),
    "",
    "## Pages",
    "",
    `- [Home (Markdown)](${url}/index.md): services and how it works`,
    `- [About](${url}/about): who we are and what we do`,
    `- [Contact](${url}/contact): phone, email and address`,
    `- [Privacy](${url}/privacy): what customer data we keep and why`,
    "",
  ].join("\n");
}
