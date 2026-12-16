import Link from 'next/link'
import { TITLE } from '@/lib/config'
import { regionLadder } from '@/lib/journey'
import { tiers } from '@/lib/tiers'
export const metadata = { title: 'About · ' + TITLE }
export default function About() {
  return (
    <main className="about h-dvh overflow-y-auto">
      <article className="max-w-2xl mx-auto px-6 py-12">
        <Link href="/">← {TITLE}</Link>
        <h1 className="display text-5xl mt-16 mb-6">How it works</h1>
        <p>
          Start in Singapore and play as many runs as you like. Each run has five prompts. Type one AWS
          service in 15 seconds and press Enter. Press Enter again or tap during the verdict to move on
          early.
        </p>
        <h2>How far can a ping go?</h2>
        <p>
          Each answer starts with a curated rarity. After 50 valid signed-in answers to a prompt, the game
          gradually gives more weight to how often that service was submitted. At 500, that share determines
          the entire tier. The displayed percentages use estimates until there are 50 valid answers.
        </p>
        <table className="w-full my-6">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Live share</th>
              <th>Points</th>
              <th>Run</th>
            </tr>
          </thead>
          <tbody>
            {tiers.slice(1).map((tier, i) => (
              <tr key={tier.rank}>
                <td style={{ color: tier.color }}>{tier.rank}</td>
                <td>{['≥30%', '15–30%', '8–15%', '3–8%', '1–3%', '<1%'][i]}</td>
                <td>{tier.points}</td>
                <td>{tier.points * 10} m</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          A missed or unrecognized answer drops the packet for zero points. Finish all five to keep your
          streak, even if time runs out. A perfect game earns 400 points.
        </p>
        <h2>Where does the packet go?</h2>
        <p>
          Pip starts at the Singapore data center and travels underground through all five prompts. Each
          point adds 10 meters to the journey. Common answers add 50 or 100 meters. A rare answer can take
          off again up to four times, reaching 800 meters in one turn. Each boost is faster. The next timer
          starts after the verdict. Simulated network kilometers are shown separately.
        </p>
        <p>
          Pip crosses reefs, deep water and kelp forests beneath the seabed. After the fifth answer, Pip
          surfaces in the farthest region your total meters unlock. A miss leaves your distance intact. The
          regions are ordered by distance from Singapore. The meters are game units, and the route, latency
          and hops are simulated.
        </p>
        <details className="my-6">
          <summary className="cursor-pointer">See all {regionLadder.length} regions and distances</summary>
          <table className="w-full my-4">
            <thead>
              <tr>
                <th>Minimum</th>
                <th>Region</th>
                <th>Code</th>
              </tr>
            </thead>
            <tbody>
              {regionLadder.map(({ city, code, meters }) => (
                <tr key={code}>
                  <td>{meters} m</td>
                  <td>{city}</td>
                  <td>{code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <h2>Play again and keep score</h2>
        <p>
          Choose Play again for a new set of prompts, or Replay to watch the same run. Only your best
          signed-in score each UTC day counts toward the leaderboard. Ties share a rank. Your public player
          name changes daily. Finishing more runs on the same day keeps your streak intact.
        </p>
        <p>
          Guest scores and streaks stay in this browser. The server checks each answer and keeps temporary
          timing records to prevent duplicate submissions. Sign in here to add today’s best verified guest
          run to your account. We save completed account runs and count signed-in answers to improve
          matching. Keep personal information out of the answer box.
        </p>
        <h2>Credits</h2>
        <p>
          Earth imagery from NASA Earth Observatory, including{' '}
          <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/">
            Blue Marble
          </a>{' '}
          by Reto Stöckli, NASA Goddard, the{' '}
          <a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">Black Marble</a>{' '}
          night lights by Joshua Stevens and NASA Earth Observatory, and{' '}
          <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/topography-bathymetry-maps/">
            GEBCO elevation
          </a>
          . Coastlines, water masks and borders use{' '}
          <a href="https://www.naturalearthdata.com/">Natural Earth</a> via World Atlas.
        </p>
        <p>
          Service names and Regions come from the <a href="https://aws.amazon.com/products/">AWS catalog</a>{' '}
          and the{' '}
          <a href="https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html">
            AWS Region list
          </a>
          . This independent game has no affiliation with AWS.
        </p>
        <Link href="/">Back to the planet →</Link>
      </article>
    </main>
  )
}
