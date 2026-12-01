import Image from 'next/image'
import Link from 'next/link'
import { GITHUB_URL, OWNER_ICON } from '@/lib/site'
import { MobileMenu } from './MobileMenu'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { href: '/#how', label: 'How I work' },
  { href: '/work', label: 'Projects' },
  { href: '/#teaching', label: 'Workshops' },
  { href: '/writing', label: 'Writing' },
] as const

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 pt-3">
      <div className="rail glass flex h-16 items-center gap-3 rounded-full pr-2 pl-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-full font-semibold tracking-tight text-ink no-underline"
        >
          <Image
            src={OWNER_ICON}
            alt=""
            width={36}
            height={36}
            className="rounded-full ring-1 ring-line-strong"
            unoptimized
          />
          <span className="whitespace-nowrap">Nolan Grout</span>
        </Link>
        <nav aria-label="Primary" className="ml-auto hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-muted no-underline hover:bg-[var(--glass-hover)] hover:text-ink"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-2">
          <ThemeToggle />
          <a href={GITHUB_URL} className="btn btn-primary max-sm:hidden!">
            GitHub <span aria-hidden="true">↗</span>
          </a>
          <MobileMenu>
            <summary
              className="glass-control inline-flex size-11 items-center justify-center rounded-full"
              aria-label="Menu"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </summary>
            <nav
              aria-label="Mobile"
              className="glass-strong absolute right-0 mt-3 w-56 rounded-[var(--radius-region)] p-2"
            >
              <ul>
                {NAV.map((n) => (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      className="block rounded-[var(--radius-control)] px-3 py-3 font-medium text-ink no-underline hover:bg-[var(--glass-hover)]"
                    >
                      {n.label}
                    </Link>
                  </li>
                ))}
                <li className="mt-1">
                  <a href={GITHUB_URL} className="btn btn-primary w-full">
                    GitHub <span aria-hidden="true">↗</span>
                  </a>
                </li>
              </ul>
            </nav>
          </MobileMenu>
        </div>
      </div>
    </header>
  )
}
