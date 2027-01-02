"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const InstagramEmbed = dynamic(
  () => import("react-social-media-embed").then((module) => module.InstagramEmbed),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="aspect-video w-full animate-pulse bg-muted/40"
      />
    ),
  }
);

interface InstagramProfileEmbedProps {
  handle: string;
  profileUrl: string;
}

export function InstagramProfileEmbed({
  handle,
  profileUrl,
}: InstagramProfileEmbedProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [shouldLoadEmbed, setShouldLoadEmbed] = React.useState(false);

  React.useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    if (typeof IntersectionObserver === "undefined") {
      const timeoutId = setTimeout(() => setShouldLoadEmbed(true), 0);
      return () => clearTimeout(timeoutId);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShouldLoadEmbed(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" }
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={panelRef}
      role="group"
      aria-label={`Pratinjau profil Instagram ${handle}`}
      className="aspect-[6/7] w-full min-w-0 overflow-hidden lg:aspect-auto lg:h-full"
    >
      {shouldLoadEmbed ? (
        <InstagramEmbed
          url={profileUrl}
          width="100%"
          height="100%"
          className="mx-auto h-full w-full [&_iframe]:!h-full [&_iframe]:!w-full"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full animate-pulse bg-muted/40"
        />
      )}
    </div>
  );
}
