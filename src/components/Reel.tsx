import Image from 'next/image'
import type { CSSProperties } from 'react'
import { REEL, type ReelAsset } from '@/lib/reel'
import styles from './reel.module.css'
import { ReelVideo } from './ReelVideo'

function Media({ asset }: { asset: ReelAsset }) {
  if (asset.kind === 'video') {
    return (
      <ReelVideo
        className={styles.media}
        src={asset.src}
        poster={asset.poster}
        width={asset.width}
        height={asset.height}
        label={asset.alt}
      />
    )
  }
  return (
    <Image
      className={styles.media}
      src={asset.src}
      alt={asset.alt}
      width={asset.width}
      height={asset.height}
      sizes="(max-width: 640px) 85vw, 36rem"
    />
  )
}

/** A horizontally scrolling reel of product screenshots, outputs and short muted loops. */
export function Reel({ label = 'Work reel' }: { label?: string }) {
  const slides = REEL.flatMap((item) =>
    item.assets.map((asset, index) => ({ item, asset, first: index === 0 }))
  )
  return (
    <div className={styles.reel}>
      <ul className={styles.track} aria-label={label} tabIndex={0}>
        {slides.map(({ item, asset, first }) => (
          <li
            key={asset.src}
            className={styles.slide}
            style={{ '--ratio': asset.width / asset.height } as CSSProperties}
          >
            <figure className={styles.figure}>
              <div className={styles.frame}>
                <Media asset={asset} />
              </div>
              <figcaption className={styles.caption}>
                <span className={styles.product}>
                  {item.product}
                  {first && item.link && (
                    <a href={item.link.href} target="_blank" rel="noopener" className={styles.link}>
                      {item.link.label}
                      <span className="sr-only"> for {item.product} (opens in a new tab)</span>
                    </a>
                  )}
                </span>
                <span>{asset.caption}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </div>
  )
}
