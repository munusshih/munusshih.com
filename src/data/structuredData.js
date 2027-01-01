import { SITE_TITLE } from "@/consts";
import { englishBio } from "@/data/about.js";
import { canonicalUrl } from "@/utils/seo.js";

const stripLinks = (text) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
const aboutUrl = canonicalUrl("/about");
const pratt = {
  "@type": "EducationalOrganization",
  name: "Pratt Institute",
  url: "https://www.pratt.edu/",
};

const contributor = {
  "@type": "Person",
  "@id": aboutUrl + "#person",
  name: SITE_TITLE,
};

export const person = {
  ...contributor,
  description: stripLinks(englishBio.split(/\n\s*\n/)[0]),
  alternateName: "木那斯",
  url: aboutUrl,
  image: canonicalUrl("/assets/about/m-station.webp"),
  jobTitle: "Assistant Professor",
  affiliation: pratt,
  worksFor: pratt,
  alumniOf: {
    "@type": "EducationalOrganization",
    name: "Parsons School of Design",
    url: "https://www.newschool.edu/parsons/",
  },
  knowsAbout: [
    "Creative Coding",
    "Generative Art",
    "Data Visualization",
    "Creative Technology",
    "Open-source publishing",
    "Design Cooperatives",
    "Cooperative Ownership",
  ],
  // Individual profiles linked from About or corroborated by the GitHub profile.
  sameAs: [
    "https://www.pratt.edu/people/munus-shih/",
    "https://platform.coop/people/munus-shih/",
    "https://github.com/munusshih",
    "https://orcid.org/0009-0002-7314-1587",
    "https://www.instagram.com/munusshih/",
    "https://linkedin.com/in/munusshih",
  ],
};

const profileAlias = import.meta.env.ABOUT_PROFILE_ALIAS?.trim();

export const profilePage = {
  "@type": "ProfilePage",
  "@id": aboutUrl + "#profile",
  url: aboutUrl,
  inLanguage: ["en", "zh-Hant"],
  // Additional name is restricted to About's JSON-LD. Never add it to shared Person data.
  mainEntity: profileAlias && profileAlias !== person.alternateName
    ? { ...person, alternateName: [person.alternateName, profileAlias] }
    : person,
};

// Contribution does not imply sole authorship of a collaborative project.
export function projectData(name, url) {
  return { "@type": "CreativeWork", name, url, contributor };
}

export function researchData(projects) {
  return {
    "@type": "ItemList",
    itemListElement: projects.map(({ id, data }, index) => {
      const item = projectData(data.title, canonicalUrl("/research") + "#" + id);
      if (data.credit) item.creditText = stripLinks(data.credit);
      const source = data.linkLabel === "Source code"
        ? data.link
        : data.links.find(({ label }) => label === "Source code")?.url;
      if (source) {
        item["@type"] = "SoftwareSourceCode";
        item.codeRepository = source;
      }
      return { "@type": "ListItem", position: index + 1, item };
    }),
  };
}
