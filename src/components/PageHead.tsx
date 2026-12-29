import { useEffect } from "react";

type PageHeadProps = {
  title: string;
  canonical: string;
  description?: string;
};

function upsertMeta(selector: string, attributes: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  const created = !el;
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attributes)) {
    el.setAttribute(key, value);
  }
  return { el, created };
}

const PageHead = ({ title, canonical, description }: PageHeadProps) => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;

    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const createdCanonical = !link;
    const previousHref = link?.getAttribute("href");
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.setAttribute("href", canonical);

    const previousDescription = document
      .querySelector('meta[name="description"]')
      ?.getAttribute("content");
    if (description) {
      upsertMeta('meta[name="description"]', {
        name: "description",
        content: description,
      });
      upsertMeta('meta[property="og:title"]', {
        property: "og:title",
        content: title,
      });
      upsertMeta('meta[property="og:description"]', {
        property: "og:description",
        content: description,
      });
      upsertMeta('meta[property="og:url"]', {
        property: "og:url",
        content: canonical,
      });
    }

    return () => {
      document.title = previousTitle;
      if (link) {
        if (createdCanonical) {
          link.remove();
        } else if (previousHref) {
          link.setAttribute("href", previousHref);
        }
      }
      if (description && previousDescription) {
        const meta = document.querySelector('meta[name="description"]');
        meta?.setAttribute("content", previousDescription);
      }
    };
  }, [title, canonical, description]);

  return null;
};

export default PageHead;
