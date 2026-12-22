import { PageHeader } from '@/components/Section'
import { pageMetadata } from '@/lib/seo'
import { OWNER_EMAIL } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Privacy policy',
  description:
    'How nolangrout.com handles analytics and leads: no cookies, no IP storage, and inquiry details used only in the CRM, email, phone and scheduling tools needed to reply.',
  path: '/privacy',
  ogKey: 'page/privacy',
})

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Privacy policy"
        intro="Plain language. Last updated December 22, 2026."
      />
      <div className="rail prose mt-10 max-w-3xl">
        <h2>Analytics without cookies</h2>
        <p>
          This site sets no cookies. To understand which pages are useful, it sends small anonymous
          events (a visit, a page view, a click on a call-to-action, a demo run, a form started or
          finished, a call booked) with the page path, the referring site and any campaign tags in
          the link. IP addresses are not stored and events are not tied to a person.
        </p>
        <p>
          To credit how you found the site, your browser’s local storage keeps a note of the first
          and the latest visit: the campaign tags, the referring site’s name, the page you landed on
          and the time (key <code>ng_attr</code>). The campaign tags go with the anonymous events
          above. The full note is only sent when you use the booking form. Session storage also
          keeps a random form ID and a visit marker until you close the tab. Clear your site data to
          remove all of it. Your theme choice is stored the same way.
        </p>
        <h2>When you use the booking form</h2>
        <p>
          The form asks about the problem you want fixed, your name, email, company, role, revenue
          range, budget and timing. It is saved when you continue past the email step, even if you
          don’t finish, and again when you submit. The visit note above is saved with it.
        </p>
        <p>
          Your answers go to my website’s back end and my CRM, which run on hosted services I use. I
          use them to decide whether a call makes sense, to prepare and to reply. An automated or
          AI-written email may be the first reply. Your answers are not sold. Campaign results are
          counted as totals, without names or contact details.
        </p>
        <h2>Texts and calls</h2>
        <p>
          A phone number is optional. I text or call only if you tick the matching box, and I keep a
          record of the wording you agreed to and when. Texts may be automated and calls may use an
          AI voice assistant. Reply STOP to end texts, or tell me to stop calling. Your number and
          your consent are not shared with anyone for their own marketing.
        </p>
        <h2>Scheduling and the AI front desk</h2>
        <p>
          Scheduling is handled by Cal.com under its own privacy policy. I pass it your name, email,
          the form ID and the campaign tags, so the booking matches your inquiry. If you share
          details with the AI front desk demo and agree to be contacted, they are saved the same way
          as the form.
        </p>
        <h2>Your choices</h2>
        <p>
          Email <a href={`mailto:${OWNER_EMAIL}`}>{OWNER_EMAIL}</a> to see, correct or delete what I
          hold about you.
        </p>
      </div>
    </>
  )
}
