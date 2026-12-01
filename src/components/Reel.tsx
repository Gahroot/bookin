'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { REEL, type ReelAsset } from '@/lib/reel'
import styles from './reel.module.css'
import { ReelVideo } from './ReelVideo'

function Media({ asset, eager }: { asset: ReelAsset; eager: boolean }) {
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
      sizes="(max-width: 640px) 85vw, 45rem"
      loading={eager ? 'eager' : 'lazy'}
    />
  )
}

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" data-flip={flip}>
      <path
        d="M8 4.5 13.5 10 8 15.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** A horizontally scrolling reel of product screenshots, outputs and short muted loops. */
export function Reel({ label = 'Work reel' }: { label?: string }) {
  const track = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const slides = REEL.flatMap((item) =>
    item.assets.map((asset, index) => ({ item, asset, first: index === 0 }))
  )

  const measure = useCallback(() => {
    const el = track.current
    if (!el) return
    const start = el.scrollLeft <= 4
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])

  useEffect(() => {
    const el = track.current
    if (!el) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [measure])

  const page = (direction: 1 | -1) => {
    const el = track.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8 })
  }

  return (
    <div className={styles.reel} data-start={edges.start} data-end={edges.end}>
      <ul ref={track} className={styles.track} aria-label={label} tabIndex={0} onScroll={measure}>
        {slides.map(({ item, asset, first }, index) => (
          <li
            key={asset.src}
            className={styles.slide}
            style={{ '--ratio': asset.width / asset.height } as CSSProperties}
          >
            <figure className={styles.figure}>
              <div className={styles.frame}>
                {/* The first tiles are on screen as soon as the reel is: never leave them blank while lazy. */}
                <Media asset={asset} eager={index < 3} />
              </div>
              <figcaption className={styles.caption}>
                <span className={styles.product}>
                  {item.product}
                  {first && item.link && (
                    <a href={item.link.href} target="_blank" rel="noopener" className={styles.link}>
                      {item.link.label}
                      <span aria-hidden="true"> ↗</span>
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
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.nav}
          data-dir="prev"
          aria-label="Scroll the reel back"
          disabled={edges.start}
          onClick={() => {
            page(-1)
          }}
        >
          <Arrow flip />
        </button>
        <button
          type="button"
          className={styles.nav}
          data-dir="next"
          aria-label="Scroll the reel forward"
          disabled={edges.end}
          onClick={() => {
            page(1)
          }}
        >
          <Arrow />
        </button>
      </div>
    </div>
  )
}
