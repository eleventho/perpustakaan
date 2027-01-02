import { InstagramProfileEmbed } from "@/components/home/instagram-profile-embed";
import { TikTokProfileEmbed } from "@/components/home/tiktok-profile-embed";

export function SocialProfileLinks() {
  return (
    <section aria-label="Media sosial SMK TI BAZMA" className="w-full">
      <div className="mx-auto grid w-full min-w-0 items-stretch gap-4 lg:h-[476px] lg:grid-cols-[minmax(0,1.86fr)_minmax(0,1fr)]">
        <TikTokProfileEmbed
          username="smktibazmaibs"
          profileUrl="https://www.tiktok.com/@smktibazmaibs"
        />
        <InstagramProfileEmbed
          handle="@smktibazma"
          profileUrl="https://www.instagram.com/smktibazma/"
        />
      </div>
    </section>
  );
}
