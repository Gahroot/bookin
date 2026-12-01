'use client'

import { useEffect, useRef, useState } from 'react'

// Plays a muted loop only while on screen, and never on its own when the visitor prefers reduced
// motion: then it shows the poster with controls so they can choose to play it.
export function ReelVideo({
  src,
  poster,
  width,
  height,
  label,
  className,
}: {
  src: string
  poster: string
  width: number
  height: number
  label: string
  className?: string | undefined
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [reduced, setReduced] = useState(true)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReduced(query.matches)
    }
    update()
    query.addEventListener('change', update)
    return () => {
      query.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    const video = ref.current
    if (!video || reduced) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void video.play().catch(() => undefined)
      else video.pause()
    })
    observer.observe(video)
    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [reduced])

  return (
    <video
      ref={ref}
      className={className}
      src={src}
      poster={poster}
      width={width}
      height={height}
      aria-label={label}
      autoPlay={!reduced}
      controls={reduced}
      muted
      loop
      playsInline
      preload="none"
    />
  )
}
