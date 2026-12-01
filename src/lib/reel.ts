// The work reel: visual products that need to be seen. Every file lives in public/reel/.
// Plain descriptions only: outcomes and numbers belong in content/ with evidence (see AGENTS.md).

interface ReelMediaBase {
  /** Path under public/, starting with /reel/. */
  src: string
  alt: string
  width: number
  height: number
  /** What the viewer is looking at, in plain words. */
  caption: string
}

export interface ReelImage extends ReelMediaBase {
  kind: 'image'
}

export interface ReelVideo extends ReelMediaBase {
  kind: 'video'
  /** Still frame shown before the video plays (and instead of it with reduced motion). */
  poster: string
}

export type ReelAsset = ReelImage | ReelVideo

export interface ReelProduct {
  product: string
  /** One line on what the product does for the person using it. */
  summary: string
  link?: { label: string; href: string }
  assets: readonly ReelAsset[]
}

export const REEL: readonly ReelProduct[] = [
  {
    product: 'Komendly',
    summary: 'Ready-to-run Facebook and Instagram ads made from a local business’s website.',
    link: { label: 'komendly.com', href: 'https://www.komendly.com' },
    assets: [
      {
        kind: 'image',
        src: '/reel/komendly-roofing-ad.webp',
        width: 800,
        height: 1200,
        caption: 'A sample Facebook ad for a roofing company, made from its website.',
        alt: 'Sample Facebook ad for a demo roofing company: a crew installing shingles on a roof, with a “Get a free quote” button.',
      },
      {
        kind: 'image',
        src: '/reel/komendly-hvac-ad.webp',
        width: 800,
        height: 1200,
        caption: 'A sample Instagram ad for a heating and air company.',
        alt: 'Sample Instagram ad for a demo heating and air company: a technician testing a furnace, with a “Learn more” button.',
      },
    ],
  },
  {
    product: 'EZ Motion',
    summary: 'Animated video ads and explainers, built and rendered from code.',
    assets: [
      {
        kind: 'video',
        src: '/reel/ez-motion-ad.mp4',
        poster: '/reel/ez-motion-ad.webp',
        width: 540,
        height: 960,
        caption: 'Part of a vertical video ad for Komendly, animated frame by frame.',
        alt: 'Animated vertical ad: a website address is typed into a box, a button is pressed, and a cartoon fox mascot reads the site, surrounded by labels like “Your audience” and “Your offer”.',
      },
    ],
  },
  {
    product: 'Creative Director',
    summary:
      'Plans a YouTube video, interviews me on camera, then edits it and makes the thumbnail.',
    link: { label: 'Code', href: 'https://github.com/Gahroot/creative-director' },
    assets: [
      {
        kind: 'video',
        src: '/reel/creative-director-edit.mp4',
        poster: '/reel/creative-director-edit.webp',
        width: 960,
        height: 540,
        caption:
          'Its edit of a two-camera interview: graphics and camera cuts added automatically.',
        alt: 'Edited interview footage: an on-screen graphic of an email arriving, then Nolan talking at his desk, cutting between a side camera and a front camera.',
      },
      {
        kind: 'image',
        src: '/reel/creative-director-thumbnail.webp',
        width: 1280,
        height: 721,
        caption: 'A thumbnail it designed for one of my videos.',
        alt: 'YouTube thumbnail: Nolan holding a phone with an incoming call, next to the large words “It called me”.',
      },
    ],
  },
  {
    product: 'Media Master',
    summary: 'A desktop marketing studio that writes, designs and schedules a business’s posts.',
    assets: [
      {
        kind: 'image',
        src: '/reel/media-master-assistant.webp',
        width: 1600,
        height: 1059,
        caption: 'Ask for a campaign and the assistant builds the posts in your brand.',
        alt: 'Media Master assistant chat for a demo roofing company, listing five Instagram and LinkedIn carousels it wrote and designed, with options to publish, schedule or save as drafts.',
      },
      {
        kind: 'image',
        src: '/reel/media-master-offers.webp',
        width: 1600,
        height: 1059,
        caption: 'Offers are saved once and reused across every post and ad.',
        alt: 'Media Master offers screen for a demo roofing company with three saved offers: a free roof inspection, same-day storm response and roof financing.',
      },
    ],
  },
]
