import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Logo from '../common/Logo';

/** Contact for privacy requests and terms questions. */
export const CONTACT_EMAIL = 'privacy@mycarelocator.com';
const UPDATED = '11 December 2026';

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-brand-mint">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" aria-label="MyCareLocator home"><Logo size="sm" /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark hover:underline">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to search
          </Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">
        <article className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 sm:p-10 legal">
          <h1 className="text-3xl font-bold text-brand-dark">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">Last updated {UPDATED}</p>
          {children}
        </article>
      </main>
    </div>
  );
}

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-8 text-xl font-bold text-brand-dark">{children}</h2>
);
const P = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-slate-700 leading-relaxed">{children}</p>
);
const UL = ({ children }: { children: React.ReactNode }) => (
  <ul className="mt-3 list-disc pl-6 space-y-1.5 text-slate-700 leading-relaxed">{children}</ul>
);
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand underline">{children}</a>
);

export function PrivacyPolicy() {
  return (
    <Shell title="Privacy policy">
      <P>
        MyCareLocator (www.mycarelocator.com) helps you find health services near a UK postcode. It is an
        independent service, operated by Jelili Kazeem, and is not part of or endorsed by the NHS. This policy
        explains what happens to your information when you use it.
      </P>

      <H2>The short version</H2>
      <UL>
        <li>You don't need an account, and we don't keep a database of users.</li>
        <li>Your saved places, notes and history stay in your own browser.</li>
        <li>To find services near you, your postcode or location is sent to the lookup services listed below.</li>
        <li>We don't sell your data or use advertising cookies.</li>
      </UL>

      <H2>Your location</H2>
      <P>
        You can type a postcode or let your browser share your location. Your browser asks your permission first,
        and you can say no. We use your location only to find services near you:
      </P>
      <UL>
        <li>Your postcode is sent to <A href="https://postcodes.io/about">postcodes.io</A> to turn it into a map position.</li>
        <li>
          Most searches run against a copy of the map data held with the website, so your position isn't sent
          anywhere. If that copy is unavailable, your search area is sent to public OpenStreetMap servers
          (Overpass API).
        </li>
      </UL>
      <P>Your last location is saved in your browser so the app can remember it. It isn't stored on our servers.</P>

      <H2>Details about the places you look at</H2>
      <P>
        To fill in missing addresses and phone numbers, the app sends the name and location of a facility
        (not your location) to OpenStreetMap's Nominatim service, the NHS Organisation Data Service and, where
        enabled, Google Places. If the map view uses Google Maps, Google receives the usual information a
        browser sends when loading a map, including your IP address.
      </P>

      <H2>What is stored in your browser</H2>
      <UL>
        <li>Favourites, recently viewed places, notes you write, recent searches and your settings.</li>
        <li>Your last location and whether you've seen the welcome screen.</li>
        <li>Phone numbers we've already looked up, kept for up to 7 days to avoid repeat lookups.</li>
        <li>Copies of pages and data so the site loads faster and works with a weak signal.</li>
      </UL>
      <P>
        This stays on your device and we can't see it. You can delete it by clearing this site's data in your
        browser settings.
      </P>

      <H2>Health questions you answer</H2>
      <P>
        The symptom checker and the Pharmacy First checker work entirely in your browser. Your answers, such as
        a condition, age or sex, are not sent to us or stored.
      </P>

      <H2>Voice search</H2>
      <P>
        If you use voice search, your browser's built-in speech recognition turns speech into text. Some
        browsers, including Google Chrome, send the audio to their provider to do this.
      </P>

      <H2>Hosting and usage statistics</H2>
      <P>
        The site is hosted by Vercel, whose servers record standard technical logs (such as IP address and
        pages requested) to run and protect the service. We use Vercel Web Analytics to count page visits and
        which types of service are searched for (for example "pharmacy"). It doesn't use cookies or track you
        across other websites, and we never send it your postcode, location, notes or health answers.
      </P>

      <H2>Our legal basis</H2>
      <P>
        Under UK data protection law, we rely on legitimate interests to provide the search you ask for, keep the
        service secure and understand how it is used. Location from your device is only used when you allow it.
      </P>

      <H2>Your rights</H2>
      <P>
        You have rights under UK data protection law, including to ask what information we hold about you and
        to have it deleted. Because we don't keep user records, most information exists only in your own
        browser. To contact us, email <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand underline">{CONTACT_EMAIL}</a>.
        If you're unhappy with how we handle your information, you can complain to the{' '}
        <A href="https://ico.org.uk/make-a-complaint/">Information Commissioner's Office</A>.
      </P>

      <H2>Changes</H2>
      <P>We'll update this page if anything changes, and show the date at the top.</P>
    </Shell>
  );
}

export function TermsOfUse() {
  return (
    <Shell title="Terms of use">
      <P>
        By using MyCareLocator (www.mycarelocator.com) you agree to these terms. The service is operated by
        Jelili Kazeem and is independent of the NHS.
      </P>

      <H2>Not medical advice</H2>
      <P>
        MyCareLocator helps you find services. It doesn't give medical advice, diagnose conditions or decide
        what care you need. The symptom checker and Pharmacy First checker give general guidance only.
      </P>
      <UL>
        <li>In a life-threatening emergency, call <strong>999</strong>.</li>
        <li>For urgent advice, call <strong>NHS 111</strong> or use <A href="https://111.nhs.uk">111.nhs.uk</A>.</li>
      </UL>

      <H2>Information may be wrong or out of date</H2>
      <P>
        Listings come from OpenStreetMap, the NHS Organisation Data Service, postcodes.io and, where enabled,
        Google. Opening hours, phone numbers and services can change. Always check with the provider, ideally
        by phone, before you travel. We aren't responsible for the services listed or the care they give.
      </P>

      <H2>Other websites</H2>
      <P>Links to other websites, such as nhs.uk, are provided for convenience. We don't control their content.</P>

      <H2>Using the service</H2>
      <P>
        You may use MyCareLocator for personal, non-commercial purposes. Please don't misuse it, for example by
        scraping it automatically or trying to disrupt it.
      </P>

      <H2>Liability</H2>
      <P>
        The service is provided free and "as is". As far as the law allows, we aren't liable for any loss
        arising from your use of it. Nothing in these terms limits liability that can't be limited by law.
      </P>

      <H2>Data and credits</H2>
      <P>
        Map and facility data © <A href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</A>,
        available under the Open Database Licence. Postcode data from <A href="https://postcodes.io/about">postcodes.io</A>.
        NHS organisation data under the Open Government Licence.
      </P>

      <H2>Law and contact</H2>
      <P>
        These terms are governed by the law of England and Wales. Questions:{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand underline">{CONTACT_EMAIL}</a>.
      </P>
    </Shell>
  );
}
