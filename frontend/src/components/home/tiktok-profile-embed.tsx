"use client";

import * as React from "react";
import Script from "next/script";

interface TikTokProfileEmbedProps {
  username: string;
  profileUrl: string;
}

export function TikTokProfileEmbed({
  username,
  profileUrl,
}: TikTokProfileEmbedProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [shouldLoadEmbed, setShouldLoadEmbed] = React.useState(false);
  const [embedLoadFailed, setEmbedLoadFailed] = React.useState(false);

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
      aria-label={`Pratinjau profil TikTok @${username}`}
      className="aspect-[6/7] w-full min-w-0 overflow-hidden lg:aspect-auto lg:h-full"
    >
      {shouldLoadEmbed ? (
        <>
          <blockquote
            className="tiktok-embed"
            cite={profileUrl}
            data-unique-id={username}
            data-embed-type="creator"
            style={{ maxWidth: 800, minWidth: "min(288px, 100%)", margin: "0 auto" }}
          >
            <section>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={`${profileUrl}?refer=creator_embed`}
              >
                @{username}
              </a>
            </section>
          </blockquote>
          <Script
            src="https://www.tiktok.com/embed.js"
            strategy="afterInteractive"
            onError={() => setEmbedLoadFailed(true)}
          />
          {embedLoadFailed && (
            <p role="status" className="text-sm text-muted-foreground">
              Pratinjau TikTok tidak tersedia.{" "}
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                Buka profil
              </a>
            </p>
          )}
        </>
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full animate-pulse bg-muted/40"
        />
      )}
    </div>
  );
}
